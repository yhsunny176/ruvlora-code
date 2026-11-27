# ADR-001: Page-by-Page, Section-by-Section Storefront UI Development Plan

## Status

Accepted

## Date

2026-11-23

## Context

Phase 4 (`frontend/web` — Customer Storefront) was initially broken down by horizontal technical features (Header/Footer → Product Detail Page components → Shop catalog filter state → Cart Zustand store → Checkout form → SEO metadata).

However, the Ruvlora storefront design is being crafted and verified visually **page by page, section by section** from owner-provided reference screenshots in `ruvlora-design/` (starting with the Landing Page `/`). Jumping directly from the top Menu Header (`Task 4.1b`) to deep Product Detail Page internals (`Task 4.2a: Note Pyramid & Image Gallery`) without finishing the Landing Page layout creates disconnected components, prevents end-to-end visual inspection of the primary entry page, and conflicts with the screenshot-driven UI workflow in `ruvlora-workflow`.

## Decision

Restructure Phase 4 (`frontend/web`) in `tasks/plan.md` and `tasks/todo.md` to follow a **Page-by-Page, Section-by-Section** execution order, starting with the **Landing Page (`/`)**:

1. **Page 1 — Landing Page (`/`) (First Four Sections):**
   - **Section 1 — Menu Header (`Task 4.1a` & `Task 4.1b`, Completed):** Storefront shell, design tokens in `DESIGN.md`, and `StorefrontHeader` built to exact pixel measurements from `ruvlora-design/menu.jpg`.
   - **Section 2 — Menu Navigation Buttons (`Task 4.1c`, Next):** Secondary category/collection navigation buttons bar below the main header (`frontend/web/src/components/layout/menu-nav-bar.tsx`).
   - **Section 3 — Banner / Hero Section (`Task 4.1d`):** Above-the-fold editorial hero banner with primary CTA and optimised LCP imagery (`frontend/web/src/components/home/hero-banner.tsx`).
   - **Section 4 — Brand Logo Marquee Section (`Task 4.1e`):** Continuous/responsive brand showcase strip featuring fragrance house logos (`frontend/web/src/components/home/brand-logo-marquee.tsx`).
   - _(Additional Landing Page sections will be added sequentially as owner design references are supplied before moving to the next page.)_
2. **Page 2 — Shop & Catalog Browsing Page (`/shop`):** URL-driven filters (`nuqs`), desktop filter sidebar, mobile `vaul` filter drawer, and product card grid (`Task 4.2a`–`4.2b`).
3. **Page 3 — Product Detail Page (`/product/[slug]`):** RSC Fragrance Note Pyramid, responsive image gallery, and interactive bottle variant picker (`Task 4.3a`–`4.3b`).
4. **Add-to-Cart Sidebar & Cart State:** Auto-opening sliding cart sidebar with added items summary + persistent Zustand cart store (`Task 4.4a`–`4.4b`).
5. **Page 4 — View Cart Page (`/cart`):** Full-page cart review, quantity adjustments, and BDT order summary (`Task 4.5a`–`4.5b`).
6. **Page 5 — Guest COD Checkout Page (`/checkout` & `/order-success/[orderNumber]`):** Cloudflare Turnstile widget and COD checkout form (`Task 4.6a`–`4.6b`).
7. **Cross-Page SEO & Metadata (`Task 4.7a`–`4.7b`):** JSON-LD structured data, Open Graph metadata, dynamic `sitemap.ts`, and `robots.ts`.

## Alternatives Considered

### Feature-Slice / Component-First Order (Original Plan)

- **Pros:** Groups backend-heavy endpoints directly with specific isolated UI widgets (e.g., building `/product/[slug]` right after the header).
- **Cons:** Leaves the Landing Page (`/`) empty while building inner pages; breaks the visual design flow when the owner is supplying screenshots top-to-bottom per page.
- **Rejected:** Does not match the owner's page-by-page design workflow.

### Full-Page Monolithic Tasks (One Task per Entire Page)

- **Pros:** Fewer task IDs in `tasks/todo.md`.
- **Cons:** Large diffs that mix navigation, hero imagery, marquees, and product carousels in a single commit; harder to review pixel accuracy against individual section screenshots.
- **Rejected:** Violates incremental implementation and atomic commit rules.

## Consequences

- Each Landing Page section gets a dedicated, independently verifiable subtask (`Task 4.1b` through `Task 4.1e`), unit test, and conventional commit (`feat(web): ...`).
- Each section task requires checking `ruvlora-design/` for the owner's screenshot reference (or confirming visual specs with the owner) and updating `DESIGN.md` tokens before implementation.
- Future agents reading `tasks/HANDOFF.md`, `tasks/plan.md`, and `tasks/todo.md` will build the storefront top-to-bottom, page-by-page without jumping ahead to unscheduled pages.
