# Implementation Plan: Admin Bulk Image Converter & Compressor

Source: owner request 2026-11-30 ("smaller files, quality must not be ruined; bulk, one click, preview before/after").
Tasks: [todo-media-converter.md](todo-media-converter.md)

## Overview

Admins drop up to 50 images, press **Convert all**, review each result against its original
(slider + zoom, with sizes), then **Save to library** or **Discard**. The API turns every image into
WebP at the _smallest size that still looks the same_ (per-image quality search with a hard floor).
The storefront is untouched except that it receives smaller files; the admin page is code-split and
adds no dependencies.

## What exists today (reuse, don't rebuild)

- API `MediaService.processAndUploadImage` (`backend/api/src/modules/media/media.service.ts`):
  sharp → 3 WebP tiers (150/600/1200 px, fixed q80/85/90, effort 4) → R2 → `media_assets` row.
  No EXIF rotation, one size preset for all folders.
- Fastify multipart, 10 MB per file; global throttle 100 req/min (bulk would hit it).
- Admin `/media` page uploads files **sequentially** through `uploadAdminMediaAsset`; uploader panel,
  detail modal and picker modal exist in `frontend/admin/src/components/media/`.
- Benchmarks (2026-11-30, 1200 px tier): q90→q82 saves 32–56 % with no visible change; text-heavy
  images degrade sooner than photos, so one fixed quality is wrong for some images.

## Architecture Decisions

1. **The server is the only encoder.** The browser never re-encodes (canvas WebP differs by browser,
   Safari is unreliable, and a second lossy step would cost quality). The browser only previews the
   original locally and orchestrates the queue.
2. **One request per file, not one giant batch request.** A failed file never fails the batch, each
   file can be retried, progress is per file, and request bodies stay small. Client runs a pool of
   3 concurrent uploads.
3. **Convert → review → commit (draft assets).** Convert stores the real final WebP files in R2 and a
   `media_assets` row with `status = 'draft'`, so the preview shows exactly what will ship (no
   double processing). **Save** flips drafts to `ready`; **Discard** deletes them. Drafts are hidden
   from the library, pickers and storefront. Stale drafts (> 24 h) are swept lazily when a new batch
   starts and on a 1-hour timer in the API process (no new scheduler dependency).
4. **Perceptual quality search, with a floor.** Decode once, `.rotate()` (EXIF), sRGB, strip metadata.
   On the largest tier, probe qualities by binary search over 92…78 at `effort: 4`, scoring each probe
   with SSIM on a ≤600 px luma copy, counting only detailed 8×8 windows so blank backgrounds cannot hide damage; take the lowest quality meeting the target (calibrated with the
   owner: **0.98**, option B, chosen 2026-11-30). Encode all tiers once at `effort: 6, smartSubsample` with that quality.
   Never below q78. Images with alpha or few colours (logos, cut-outs) also try lossless and keep the
   smaller result. Brand SVGs keep the existing SVG path.
5. **Original dimensions are kept (owner decision 4).** Every upload stores a compressed **master**
   WebP at the exact uploaded width/height (only file size changes). Smaller copies are still made for
   fast pages: products 150/600/1200, banners 640/1280/2560, never upscaled. The storefront keeps
   using the 1200 copy on product pages; the master is for zoom and future re-crops. The quality
   search runs on the largest copy (≤ 2560 px) and the chosen quality is reused for the master, so
   a 12 MP photo is not probed at full size.
6. **Bounded server load.** An in-process semaphore limits concurrent encodes
   (`MEDIA_ENCODE_CONCURRENCY`, default `min(3, cpus-1)`), `sharp.cache(false)`,
   `limitInputPixels` (decompression-bomb guard), 30 s per-file timeout. Excess requests wait in the
   semaphore queue instead of exhausting RAM.
7. **Idempotent, compensating writes.** Convert takes `batchId` + `clientId`; a retry returns the
   existing draft instead of creating a duplicate. If the DB insert fails after R2 uploads, the
   uploaded objects are deleted.
8. **Rate limit fits the workflow.** Media admin routes get their own throttle (e.g. 300/min,
   authenticated admins only) instead of the public 100/min.
9. **Admin UI is lean.** New code-split route `/media/convert` with no new dependencies; queue
   state in a `useReducer` hook; XHR for upload progress (fetch has none); list thumbnails come from
   `createImageBitmap(file, { resizeWidth })` before conversion and the server thumbnail after, so
   50 large photos never sit decoded at full size in memory. Object URLs are revoked on remove/unmount.
10. **Existing upload paths keep working.** `/admin/media/upload` (product editor, picker) is
    re-implemented as convert + commit in one step, so every upload benefits from the new encoder.

## Data model change (approved by owner 2026-11-30)

`media_assets` gains: `status` (`draft` | `ready`, default `ready`), `batch_id` uuid null,
`client_id` varchar(64) null, `original_size_bytes` int null, `original_mime` varchar(50) null,
`encode_quality` smallint null, `master_url` text null, `master_key` text null,
`master_width` / `master_height` int null, `master_size_bytes` int null; unique index on
(`batch_id`, `client_id`); index on (`status`, `created_at`). Existing rows become `ready` with no
master (their originals were never kept). Additive only, no data rewrite.

## API contract (Zod in `@ruvlora/shared`)

| Method | Path                                   | Purpose                                                                                                                                                                                               |
| ------ | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST   | `/admin/media/convert`                 | multipart: `file`, `folder`, `assetRole`, `tags`, `batchId`, `clientId` → draft asset + stats `{ originalBytes, tiers: { thumb, card, full } bytes, quality, lossless, width, height, savedPercent }` |
| POST   | `/admin/media/batches/:batchId/commit` | body `{ ids?: uuid[] }` → drafts become `ready`; returns count                                                                                                                                        |
| DELETE | `/admin/media/batches/:batchId`        | delete all remaining drafts of the batch (R2 + rows)                                                                                                                                                  |
| DELETE | `/admin/media/:id`                     | existing; also used to drop one draft                                                                                                                                                                 |

Errors per file: 400 unsupported/corrupt, 413 too large, 422 too many pixels, 503 encoder busy
timeout. The client retries only network errors and 5xx (max 2, backoff 1 s/3 s).

## Frontend UI architecture (`frontend/admin`)

```
app/(dashboard)/media/convert/page.tsx          route shell (server), metadata, links back to /media
components/media/converter/
  bulk-converter.tsx                            container: wires hook → presentational parts
  converter-drop-zone.tsx                       drop zone + "Choose images" button, settings (folder/role/tags)
  converter-queue-table.tsx                     rows: thumb, name, status, before → after size, saved %, actions
  converter-summary-bar.tsx                     totals + Convert all / Retry failed / Save all / Discard
  compare-dialog.tsx                            before/after slider, zoom 100/200 %, stats, prev/next
  use-conversion-queue.ts                       React hook: useSyncExternalStore + previews + beforeunload guard
  conversion-queue.ts                           sync store, reducer, file screening, retry policy, summary
  conversion-runner.ts                          pool of 3, retries with backoff, abort (no React)
lib/admin-media-client.ts                       + convertMediaFile (XHR progress), commitBatch, discardBatch
```

- **Item states:** `queued → uploading(%) → converting → converted | failed(reason) → saved | discarded`.
  Status is text + icon, never colour alone; an `aria-live="polite"` region announces batch progress.
- **One click:** "Convert all" starts the pool; "Save all to library" commits every converted item;
  per-row Retry / Remove / Compare.
- **Compare dialog:** original (local object URL) vs WebP (`fullUrl`) in one frame with a draggable
  divider backed by a native `<input type="range">` (keyboard/AT accessible); Fit / 100 % / 200 % zoom
  with synced panning; shows dimensions, original vs WebP size, quality used, saved %. Keys: ←/→ move
  divider, `[`/`]` previous/next image, Esc closes, focus trapped and restored.
- **Limits surfaced up front:** max 50 files per batch, 20 MB per file, JPG/PNG/WebP/AVIF (SVG only for
  brands); rejected files are listed with the reason instead of silently dropped.
- **Design (owner decision 1):** no screenshot; follow the existing admin pattern (All Products table
  components, media modal tokens, `all-products.jpg`) and improve the UX where it helps: batch totals
  ("182 MB → 3.1 MB, −98 %"), per-row inline progress, keyboard shortcuts, clear failure reasons,
  undo-safe Discard confirmation, and a post-save link to the Media Library filtered to the batch.
- **Responsive:** table from 1280 px; below that each row is a card (same markup, CSS grid). The
  action bar spans the width above the mobile tab bar on phones; the compare dialog is full screen
  below 640 px (portal into `<body>`).

## Task List

See [todo-media-converter.md](todo-media-converter.md) for full acceptance criteria.

### Phase 1: Encoder foundation (API, highest risk first)

- [x] MC-1 SSIM scorer + quality search (pure)
- [x] MC-2 Encoder: rotation, presets, adaptive quality, lossless-if-smaller; existing upload uses it (master stored from MC-4)
- [x] MC-3 Encode concurrency guard, timeouts, sharp tuning

### Checkpoint A: owner approves before/after of real product photos; SSIM target fixed ✅ (0.98, option B)

### Phase 2: Draft → commit API

- [x] MC-4 DB migration (draft + master fields, `0009`) + library/picker exclude drafts; master stored on upload
- [x] MC-5 `POST /admin/media/convert` (idempotent, compensating) + media throttle + shared schema + 20 MB / 413
- [x] MC-6 Commit / discard batch endpoints + stale draft sweep (hourly, 24 h)

### Checkpoint B: API flow verified (convert 3, retry no duplicate, commit, discard, sweep) ✅

### Phase 3: Admin UI

- [x] MC-7 Admin client (XHR progress) + queue store/reducer + runner + `useConversionQueue`
- [x] MC-8 Bulk Converter page `/media/convert`: drop zone + settings, stat cards, queue table, floating action bar, sidebar item, link from Media Library
- [x] MC-9 Before/after compare dialog
- [x] MC-9-r Responsive + accessibility pass

### Checkpoint C: 20 real photos end to end in the browser; owner review

### Phase 4: Wrap-up

- [x] MC-10 Existing images left as-is (no originals; see ADR-003); ADR-003 + `.env.example` + runbook note

## Risks and Mitigations

| Risk                                                                                       | Impact            | Mitigation                                                                                                                                  |
| ------------------------------------------------------------------------------------------ | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Quality search makes each upload slow (several encodes)                                    | Med               | Probe at effort 4 on one tier only, ≤3 probes; final effort-6 encode once; measure p95 per image in MC-2 (budget ≤ 2 s at 12 MP on the VPS) |
| SSIM is luma-only: colour bleeding on fine coloured text is not scored (finding from MC-1) | Med               | `smartSubsample` on every encode; owner checks coloured labels at Checkpoint A                                                              |
| SSIM misjudges text/labels as fine                                                         | High              | Hard floor q78; calibrate target on real bottle-label photos with owner at Checkpoint A                                                     |
| Bulk uploads exhaust API memory                                                            | High              | Semaphore + `limitInputPixels` + `sharp.cache(false)`; 413/422 early                                                                        |
| Upload bandwidth dominates (BD connections)                                                | Med               | Pool of 3, per-file progress, resumable by retrying failed only; no client re-encode                                                        |
| Abandoned drafts fill R2                                                                   | Low               | Discard on leave prompt, 24 h sweep                                                                                                         |
| Vercel staging caps bodies at ~4.5 MB                                                      | Low (prod is VPS) | Documented; optional later: presigned direct-to-R2 upload                                                                                   |
| Throttler blocks bulk                                                                      | Med               | Media-route throttle override in MC-5                                                                                                       |
| sharp binary missing on Vercel staging (503)                                               | Low               | Existing behaviour; UI shows the reason per file                                                                                            |

## Owner Decisions (2026-11-30)

1. **Design:** no screenshot; follow the existing admin pattern and enhance the UX.
2. **DB change (MC-4):** approved.
3. **Originals:** not kept (the uploaded file is discarded after encoding).
4. **Dimensions:** keep the original width/height; compress file size only. Smaller copies are still
   generated for listings (owner chose "original size + small copies"); banner copies up to 2560 px.
5. **Limits:** 50 files per batch, 20 MB per file.
