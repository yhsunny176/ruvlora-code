# ADR-003: Server-side WebP conversion with per-image quality and draft batches

- **Status:** Accepted (2026-11-30)
- **Plan:** [tasks/plan-media-converter.md](../../tasks/plan-media-converter.md)

## Context

The owner wants every admin upload stored as WebP, as small as possible, without visible quality
loss, and a way to convert many images at once with a before/after preview. Uploads previously went
through one fixed sharp pipeline (q80/85/90, 1200 px max, no EXIF rotation) one file at a time.

## Decision

1. **Only the API encodes.** The browser previews originals locally and orchestrates uploads; it never
   re-encodes (browser WebP encoders differ, and a second lossy step costs quality).
2. **Per-image quality, perceptual target.** `image-encoder.ts` decodes once (EXIF rotation, sRGB,
   metadata dropped) and binary-searches a 78-92 quality ladder on the largest copy, scoring each probe
   with SSIM over detailed 8x8 windows only (`image-quality.ts`). The target is **0.98**, chosen by the
   owner from a side-by-side review (option B: about 30-40 % smaller than the old q90, no visible change
   at 2x). q78 is a hard floor. Flat or transparent graphics also try lossless and keep it if smaller.
3. **Original dimensions are kept.** Each upload stores a compressed master at the uploaded
   width/height plus 150/600/1200 px copies (banners 640/1280/2560). The original file is not kept
   (owner decision); the master reuses the 1200 copy when the upload is no wider.
4. **Draft batches.** `POST /admin/media/convert` stores results as `status = 'draft'`, idempotent on
   `(batch_id, client_id)`; the admin saves (`/batches/:id/commit`) or discards them. Drafts never appear
   in the library, picker or storefront; drafts older than 24 h are swept hourly.
5. **Bounded load.** A FIFO semaphore (`MEDIA_ENCODE_CONCURRENCY`, default cores-1 capped at 3) limits
   concurrent encodes; inputs over 40 MP are rejected (422); each request has a 30 s budget (503).
   The admin uploads 3 files at a time and retries network/5xx errors with the same client id.

## Consequences

- Product photos are smaller and sideways phone photos come out upright; quality varies per image.
- A 12 MP photo takes about 1.85 s to encode on a 16-core dev machine (master at effort 4, copies at
  effort 6); slower hosts take longer but the semaphore keeps memory bounded. Each encode holds one
  decoded image: about 48 MB at 12 MP, up to about 160 MB at the 40 MP limit.
- SSIM is luma-only, so colour bleeding on fine coloured text is not scored; `smartSubsample` reduces
  it and the floor bounds the worst case.
- Files uploaded before this change have no master and cannot get one (their originals were not kept).
  They are not re-encoded automatically: re-compressing an already-lossy WebP adds loss for little
  gain. Re-upload the original photo through the converter to replace them.
- Vercel staging caps request bodies at about 4.5 MB, so larger uploads only work on the VPS.
