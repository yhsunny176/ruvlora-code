# Tasks: Admin Bulk Image Converter & Compressor

Plan: [plan-media-converter.md](plan-media-converter.md). API tests: `pnpm --filter api test`; admin tests:
`pnpm --filter admin exec vitest run`; shared: `pnpm --filter @ruvlora/shared build` after schema edits.

---

### Task MC-1: SSIM scorer and quality search

**Description:** Pure functions to score a WebP candidate against its reference (SSIM on a ≤600 px luma
copy) and binary-search the lowest quality in 92…78 that meets a target score.

**Acceptance criteria:**

- [x] `ssimLuma(ref, candidate)` returns 1 for identical buffers and drops monotonically with blur/noise.
- [x] `findQuality(encodeProbe, score, { min: 78, max: 92, target })` uses ≤ 3 probes and never returns < 78.
- [x] Subtle-grain fixture lands at a higher quality than a smooth gradient (clean black text survives q78 untouched, verified by eye at 4x).

**Verification:**

- [x] `pnpm --filter api test -- image-quality` passes
- [x] Typecheck clean

**Dependencies:** None
**Files likely touched:** `backend/api/src/modules/media/image-quality.ts`, `backend/api/test/image-quality.spec.ts`
**Estimated scope:** S

---

### Task MC-2: Encoder with presets and adaptive quality

**Description:** `encodeImage(buffer, folder)` decodes once, applies EXIF rotation, sRGB and metadata
strip, resizes to the folder preset, picks quality via MC-1, encodes all tiers at effort 6, and tries
lossless for alpha/flat images keeping the smaller. `MediaService.processAndUploadImage` switches to it.

**Acceptance criteria:**

- [x] A portrait JPEG with EXIF orientation 6 comes out upright.
- [x] A master WebP keeps the exact uploaded width/height; banner copies are 640/1280/2560 and product copies 150/600/1200; nothing is upscaled.
- [x] On the benchmark set, full-tier output is ≥ 25 % smaller than today's q90 with SSIM ≥ target (target 0.98, owner option B: q82–q85, −30 to −40 %).
- [x] Result reports quality, lossless flag, original and per-tier bytes.

**Verification:**

- [x] `pnpm --filter api test -- image-encoder media` passes
- [x] Timing log: p95 ≤ 2 s for a 12 MP photo on the dev machine (1.82–1.87 s on 16 cores; master uses effort 4, copies effort 6)
- [x] Manual: side-by-side PNG of 3 images reviewed by owner (chose B)

**Dependencies:** MC-1
**Files likely touched:** `backend/api/src/modules/media/image-encoder.ts`, `media.service.ts`, `backend/api/test/image-encoder.spec.ts`, `backend/api/test/media.service.spec.ts`
**Estimated scope:** M

---

### Task MC-3: Encode concurrency guard

**Description:** Semaphore around encodes (`MEDIA_ENCODE_CONCURRENCY`), `sharp.cache(false)`,
`limitInputPixels`, 30 s timeout per file, mapped to clear HTTP errors.

**Acceptance criteria:**

- [x] With concurrency 2, a third encode waits until one finishes (test with fake encoder).
- [x] An oversized-pixel image is rejected with 422 before full decode (done in MC-2).
- [x] A timed-out request returns 503; a queued one is dropped, a running one keeps its slot until sharp finishes (sharp cannot be cancelled, so freeing early would oversubscribe the CPU).

**Verification:**

- [x] `pnpm --filter api test -- encode-limiter` passes
- [x] `.env.example` documents `MEDIA_ENCODE_CONCURRENCY`

**Dependencies:** MC-2
**Files likely touched:** `backend/api/src/modules/media/encode-limiter.ts`, `media.service.ts`, `backend/api/test/encode-limiter.spec.ts`, `backend/api/.env.example`
**Estimated scope:** S

---

## Checkpoint A: Encoder approved

- [x] API tests and typecheck pass
- [x] Owner approved option B (2026-11-30): `QUALITY_TARGET = 0.98`

---

### Task MC-4: Draft and master fields on media assets (DB change approved 2026-11-30)

**Description:** Additive migration (`status`, `batch_id`, `client_id`, `original_size_bytes`,
`original_mime`, `encode_quality`, indexes). Library list, pickers, product images and the public
catalog only see `ready` assets.

**Acceptance criteria:**

- [x] Migration applies to dev DB; existing rows are `ready` with no master; new uploads store master URL/key/size/dimensions.
- [x] A `draft` row never appears in `GET /admin/media`, the media picker or any public response (list query filters `status = ready`; the public catalog never reads `media_assets`, and products only attach assets picked from the library).

**Verification:**

- [x] `pnpm db:generate && pnpm db:migrate` (backend/api) succeed
- [x] `pnpm --filter api test -- media` passes

**Dependencies:** Checkpoint A
**Files likely touched:** `backend/api/src/database/schema/system.ts`, new migration, `media.service.ts`, `backend/api/test/media.service.spec.ts`
**Estimated scope:** M

---

### Task MC-5: Convert endpoint

**Description:** `POST /admin/media/convert` stores a draft and returns the asset plus stats.
Idempotent on (`batchId`, `clientId`); deletes uploaded R2 objects if the DB write fails; media
routes get their own throttle. Response schema lives in `@ruvlora/shared`.

**Acceptance criteria:**

- [x] Same `batchId` + `clientId` twice → one row, same response (also when two retries race: unique index + re-read).
- [x] Forced DB failure leaves no R2 objects behind (mocked client).
- [x] Media routes allow 300/min (class-level `@Throttle`); anonymous convert returns 401 on the live dev API. Over-limit files now return 413 (were 500).

**Verification:**

- [x] `pnpm --filter api test -- media` passes; shared builds
- [x] Convert on dev DB + R2 verified at Checkpoint B (service level); the HTTP route is live and guarded (401 without session); full HTTP path gets exercised by the admin UI in MC-8.

**Dependencies:** MC-4
**Files likely touched:** `media.controller.ts`, `media.service.ts`, `packages/shared/src/schemas/media.ts`, `backend/api/test/media-convert.spec.ts`
**Estimated scope:** M

---

### Task MC-6: Commit, discard and stale-draft sweep

**Description:** Commit (all or selected ids) flips drafts to `ready` in one UPDATE; discard deletes a
batch's drafts (R2 + rows); drafts older than 24 h are swept when a batch starts and hourly.
`/admin/media/upload` becomes convert + commit.

**Acceptance criteria:**

- [x] Commit only touches drafts of that batch; returns the count.
- [x] Discard removes R2 objects and rows; committed assets untouched (rows kept if R2 fails, so nothing is orphaned).
- [x] Sweep deletes only drafts older than 24 h (hourly timer, 200 per run).
- [ ] Product editor upload still works (unit-tested; manual check at Checkpoint B). `/upload` already writes `ready` assets, so it needed no change.

**Verification:**

- [x] `pnpm --filter api test -- media` passes
- [ ] Manual: product editor image upload on dev

**Dependencies:** MC-5
**Files likely touched:** `media.controller.ts`, `media.service.ts`, `backend/api/test/media-batch.spec.ts`
**Estimated scope:** M

---

## Checkpoint B: API flow

- [x] Convert 3 files, retry one (no duplicate), commit 2, discard 1 verified on dev DB + R2 (2026-11-30, service-level run; masters served 200, discarded file 404, drafts hidden from library; test assets removed). Sweep covered by unit tests.
- [x] All API + shared tests pass (185 API, 48 shared)

---

### Task MC-7: Admin client and conversion queue

**Description:** `convertMediaFile` (XHR upload progress, abort), `commitMediaBatch`,
`discardMediaBatch`; pure queue reducer and `useConversionQueue` (pool of 3, retry network/5xx up to 2
times, abort, revoke object URLs, `beforeunload` guard while work is unsaved).

**Acceptance criteria:**

- [x] Never more than 3 uploads in flight (fake transport test).
- [x] A 400 fails that item only; a 503 retries (same clientId, so no duplicates) then fails with the reason after 3 attempts.
- [x] Removing an item aborts its request and revokes its URL; removing a converted item also discards its draft. XHR progress transport is exercised in the browser at MC-8.

**Verification:**

- [x] `pnpm --filter admin exec vitest run conversion-queue` passes
- [x] Admin typecheck + lint clean

**Dependencies:** MC-5 (contract), MC-6
**Files likely touched:** `frontend/admin/src/lib/admin-media-client.ts`, `components/media/converter/conversion-queue.reducer.ts`, `components/media/converter/use-conversion-queue.ts`, `frontend/admin/test/conversion-queue.spec.ts`
**Estimated scope:** M

---

### Task MC-8: Bulk Converter page

**Description:** `/media/convert` with drop zone + settings, queue table (All Products style), summary
bar with Convert all / Retry failed / Save all / Discard, per-row actions, rejected-file list, link
from the Media Library.

**Acceptance criteria:**

- [x] Dropping images converts them right away ("Optimise as soon as they're added", on by default; off = one "Convert N images" click); rows show before → after size, saved %, dimensions and quality.
- [x] Save all commits the batch (one request); Discard asks inline, then deletes the drafts. Verified with a mocked API in headless Edge.
- [x] Unsupported or > 20 MB files are listed with a reason, not uploaded.

**Verification:**

- [x] Admin tests pass (render tests; queue interaction tests from MC-7)
- [x] Manual: headless Edge run with mocked API (4 converted, 1 corrupt failed without retry, 1 .txt rejected, save), no console errors. Real-API run still needs an owner login.

**Dependencies:** MC-7
**Files likely touched:** `app/(dashboard)/media/convert/page.tsx`, `components/media/converter/bulk-converter.tsx`, `converter-drop-zone.tsx`, `converter-queue-table.tsx`, `converter-summary-bar.tsx`
**Estimated scope:** M

---

### Task MC-9: Before/after compare dialog

**Description:** Slider comparison (range input), Fit/100 %/200 % zoom with synced pan, stats, prev/next,
keyboard shortcuts, focus trap/restore.

**Acceptance criteria:**

- [x] Arrow keys move the divider; `[`/`]` switch images; Esc closes and returns focus to the row (verified in headless Edge; focus trapped while open, page scroll locked).
- [x] Shows dimensions, original size, WebP size, product-page copy size, quality, saved %.
- [x] At 200 % both sides pan together (one scroll container; pixelated rendering at 200 %).

**Verification:**

- [x] Admin tests pass
- [x] Manual keyboard run (scripted in Edge: drag 62 %, ← 57 %, ] next, Esc closes, focus back on Compare)

**Dependencies:** MC-8
**Files likely touched:** `components/media/converter/compare-dialog.tsx`, `bulk-converter.tsx`, `frontend/admin/test/compare-dialog.spec.tsx`
**Estimated scope:** S

---

### Task MC-9-r: Responsive and accessibility pass

**Acceptance criteria:**

- [x] No horizontal overflow at 320/640/768/1024/1280/1440 (page and dialog); rows are cards below 1280 (the table needs ~880 px next to the 240 px sidebar). Fixed an sr-only header escaping the scroll box, bar sizing (`w-max`), bar above the 64 px mobile tab bar, dialog full-screen on phones via a portal.
- [x] Status never conveyed by colour alone; live region announces progress; no target under 24 px at any width.

**Verification:**

- [x] Headless Edge sweep at 6 widths (`pw/conv-sweep.mjs`); keyboard pass (`pw/compare.mjs`). axe not installed (not added: no new deps).

**Dependencies:** MC-9
**Estimated scope:** S

---

## Checkpoint C: End to end

- [ ] 20 real photos converted, reviewed and saved in the browser on dev; timings and total savings recorded
- [ ] Owner review

---

### Task MC-10: Existing images and docs

**Description:** Re-encode the existing product images (or owner re-uploads), ADR for the media
pipeline, runbook note on limits and the Vercel body cap.

**Acceptance criteria:**

- [x] Decided not to re-encode existing images (3 product WebPs ≤ 696 px, ~33 KB; 11 SVG logos): no originals were kept, so re-compressing lossy WebP adds loss for little gain and no master can be made. Owner re-uploads originals through the converter when convenient (ADR-003).
- [x] ADR-003 written; `.env.example` (MC-3) and the runbook (20 MB, VPS encode memory/concurrency) updated.

**Dependencies:** Checkpoint C
**Estimated scope:** S
