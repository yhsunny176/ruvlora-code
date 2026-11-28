# Session Handoff — Ruvlora

- **Branch:** `dev`
- **Last Completed:** Sonner toasts for action feedback in both apps. `sonner@^2.0.8` added to `frontend/admin` and `frontend/web`; outlets are `admin/src/components/ui/toaster.tsx` (top-right, status-* tokens) and `web/src/components/providers/toaster.tsx` (top-center), mounted in each root layout with `unstyled` + Tailwind classNames. Rule: **action results** (save/publish/delete/upload/sign-in/sign-out/API failures, cart & favourite actions, review submitted) use `toast.*` from `sonner`; **per-field validation, client-side form validation banners (brand modal, variants, FAQ), Turnstile errors, full-page states (reset/verify/forgot "sent" screens, load-error states) and the product publish-blockers checklist stay inline.** Product editor: `toastMessage`/`errorBanner` removed from the workspace context; `clearFeedback` -> `clearPublishErrors`. Cart page: the removal banner is now a toast with an Undo action. Not yet visually checked in the browser. Before: unslop pass on add-product tabs; Variants redesign slice (a); main variant via `product_variants.is_main` (migration `0007`).
- **Active Workstreams:**
  - **Admin Panel (`frontend/admin` — ACTIVE):** Next up is **Phase 5.3 (Order Operations & COD Call Queue)** (`tasks/todo.md` lines 1950–2156). New mutations there should use `toast` from `sonner`.
  - **Storefront UI (`frontend/web`):** Major pages complete; `Task 4.7a`–`4.7b` (SEO/Sitemap) deferred until after Admin Product Management.
  - **Auth (`tasks/plan-auth.md`):** Phases 1–5b complete; Phase 6 (`Task A6`: Bangladesh SMS OTP) deferred.

## Next Task

1. **[ ] Next:** **Phase 5.3 (Order Operations & COD Call Queue)**, `tasks/todo.md` lines 1950–2156.

- **Skills to Use:** `ruvlora-workflow`, `frontend-ui-engineering`, `test-driven-development`

## Environment & Tooling Notes (Do Not Re-Debug)

- Local Node `26.13.1`, `pnpm@12.21.0`. PowerShell 5.1 chains with `; if ($?) { ... }`, not `&&`.
- `pnpm add` rewrites `pnpm-lock.yaml` in pnpm's own style; run `pnpm exec prettier --write pnpm-lock.yaml` afterwards to keep the diff small.
- Tailwind CSS v4 rule (`GEMINI.md`): never use `[var(--...)]` bracket syntax for design tokens; use `@theme` / `@theme inline` utilities.
- Tiptap `useEditor` must pass `immediatelyRender: false` for Next.js 16 SSR compatibility.
- Cloudflare R2 (`ruvlora-media-dev`) verified live; keep `CLOUDFLARE_R2_PUBLIC_DOMAIN` hostname-only in `backend/api/.env` and `NEXT_PUBLIC_MEDIA_URL` with `https://` in `frontend/admin/.env` & `frontend/web/.env`.
