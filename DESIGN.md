# Design System: Ruvlora Storefront & Platform

> **Source of Truth:** Owner-supplied UI design screenshots in `ruvlora-design/` (starting with `ruvlora-design/menu.jpg`).
> **Brand Asset:** `assets/logo/ruvlora-logo-primary.svg` (`1000 × 321` viewBox rendered at `192 × 41` layout box, `#26150E` deep espresso ink).
> **Icon Package:** `@deemlol/next-icons` across `frontend/web` and `frontend/admin`, paired with exact-match SVG primitives where screenshot iconography requires custom geometry (such as the folded-collar shopping bag in `menu.jpg`).
> **Motion & Scroll Stack:** `gsap` + `@gsap/react` (strictly restrained editorial motion) + `lenis` (smooth wheel scroll synced with GSAP ticker). Official GreenSock agent skills are installed under `.agents/skills/gsap-*` (`gsap-react`, `gsap-scrolltrigger`, `gsap-performance`, `gsap-core`, `gsap-timeline`, `gsap-utils`, `gsap-plugins`, `gsap-frameworks`). See **§5** and [ADR-002](docs/decisions/ADR-002-restrained-gsap-motion-and-lenis-smooth-scroll.md).

---

## 1. Visual Direction & Aesthetic Philosophy

Ruvlora's customer storefront uses a **minimal, quiet-luxury editorial aesthetic**:

- **High-key porcelain canvas (`#FDFDFD`)** that gives product photography, typography, and delicate line iconography breathing room.
- **Hairline architectural borders (`#EEEDE9` and `#A1A09C`)** with restrained corner radii (`4px` on inputs) instead of heavy shadows, gradients, or pill shapes.
- **Warm charcoal & espresso inks (`#26150E` brand mark, `#343430` UI controls, `#86837C` / `#9E9D99` muted search placeholders)** that maintain warmth without visual noise.

---

## 2. Color Tokens

| Token                          | Hex       | Usage                                                         |
| :----------------------------- | :-------- | :------------------------------------------------------------ |
| `--color-surface-background`   | `#FDFDFD` | Primary storefront header & page background                   |
| `--color-surface-elevated`     | `#FFFFFF` | Active inputs, dropdowns, drawers                             |
| `--color-surface-subtle`       | `#F7F6F2` | Subtle hover states & secondary containers                    |
| `--color-surface-warm`         | `#FEF9EF` | Warm ivory alternate section background (Seasonal Fragrances) |
| `--color-surface-services`     | `#F3EEE8` | Warm linen-sandstone background (Our Services trust strip)    |
| `--color-surface-promo`        | `#4A320C` | Warm dark bronze-umber editorial panel (Promotion Banner)     |
| `--color-ink-brand`            | `#26150E` | Ruvlora crest & wordmark primary ink                          |
| `--color-ink-primary`          | `#343430` | Primary UI text, item count (`3 Items`), and action icons     |
| `--color-ink-secondary`        | `#6E6D68` | Secondary labels and supporting copy                          |
| `--color-ink-muted`            | `#86837C` | Search magnifying glass icon & muted accents                  |
| `--color-ink-placeholder`      | `#9E9D99` | Search input placeholder (`Try Searching “liquid brun”`)      |
| `--color-ink-editorial-active` | `#26150E` | Editorial statement active word ink (`TextSection`)           |
| `--color-ink-editorial-muted`  | `#9E9D99` | Editorial statement resting muted stone ink (`TextSection`)   |
| `--color-border-hairline`      | `#EEEDE9` | Full-bleed header bottom divider (`1px solid`)                |
| `--color-border-navbar`        | `#C3C2C0` | Full-bleed primary navigation bar bottom divider (`1px`)      |
| `--color-border-input`         | `#A1A09C` | Search box resting border (`1px solid`)                       |
| `--color-border-focus`         | `#26150E` | Focused input border & keyboard focus ring                    |
| `--color-accent-gold`          | `#CE9933` | Primary nav hover underline (`6px` bar) & gold accents        |
| `--color-badge-discount`       | `#B92B27` | Catalog discount pill badge (`17% Off`) & `+N More` highlight |
| `--color-surface-footer`       | `#1C1505` | Dark espresso-obsidian storefront footer background           |
| `--color-ink-on-dark`          | `#FFFFFF` | Primary headings, tagline & bottom-bar text on dark footer    |
| `--color-ink-on-dark-muted`    | `#EEEDE9` | Footer navigation links & contact details on dark footer      |
| `--color-border-footer`        | `#EEEDE9` | Full-bleed `1px` footer bottom hairline divider               |

---

## 3. Typography

- **Primary UI Sans (`--font-sans`):** `Plus Jakarta Sans` (weights `300`, `400`, `500`, `600`, `700`, `display: swap`).
  - Clean geometric proportions with a single-story lowercase `g`, vertical `S` terminals, and open counters matching `Try Searching “liquid brun”` and `3 Items`.
- **Editorial Display Serif (`--font-serif`):** `Instrument Serif` (weight `400`, `normal` & `italic`, `display: swap`, mapped via `--font-storefront-serif`).
  - Condensed high-contrast editorial serif used for Hero Banner headlines and upcoming storefront section titles.
- **Type Scale (Storefront Header & Banner Reference):**
  - **Search Input & Placeholder:** `15px` (`0.9375rem`), weight `400`, line-height `1.4`, color `--color-ink-placeholder` (`#9E9D99`), input text `--color-ink-primary` (`#343430`).
  - **Header Item Count (`3 Items`):** `15px` (`0.9375rem`), weight `400`, line-height `1`, `font-variant-numeric: tabular-nums`, color `--color-ink-primary` (`#343430`).
  - **Hero Banner Title:** `34px` (`320px`) → `40px` (`375px`) → `48px` (`sm`) → `56px` (`md`) → `66px` (`lg`) → `76px` (`xl`/`1440px`), `Instrument Serif` weight `400`, line-height `1.08` (`1.1` `375px`, `1.12` `sm`, `1.15` `lg`, `1.18` desktop), `#FFFFFF`.
  - **Hero Banner Subtitle:** `11.5px`–`15px` uppercase `Plus Jakarta Sans`, tracking `0.04em`, `#FFFFFF` (`rgba(255,255,255,0.9)`).

---

## 4. Layout, Spacing & Component Specs

### 4.0 Responsive Breakpoint & Container Grid Contract

Every `frontend/web` section is delivered as a **Desktop → Responsive (`-r`) task pair** per `ruvlora-workflow` §3 and verified across Tailwind CSS breakpoints (`320px`, `768px`, `1024px`, `1440px`):

- **Unified Page Gutter Scale:** `max-w-[1440px] mx-auto px-3 sm:px-6 md:px-8 lg:px-12 xl:px-20` (`12px` mobile → `24px` `sm` → `32px` `md` → `48px` `lg` → `80px` `xl`/`1440px`).
- **Desktop Fidelity:** At `xl` / `1440px`, layout, padding, typography, and spacing match the owner's screenshots pixel-for-pixel.
- **Mobile & Tablet Guarantees:** Zero horizontal page overflow (`overflow-x-clip` shell + contained scroll strips where needed), `≥ 40–44px` tap targets on mobile interactive controls, and non-wrapping typography scales at intermediate `md` (`768px`) and `lg` (`1024px`) viewports.

### 4.1 Storefront Menu Header (`ruvlora-design/menu.jpg`)

Measured directly from the `2880 × 182` (`1440 × 91` CSS px @ 2x) reference:

- **Header Bar:**
  - Height: `64px` (`< 640px`), `72px` (`sm`), `91px` (`md+`), full-width `bg-[#FDFDFD]` with `1px solid #EEEDE9` bottom border.
  - Inner Container: `max-w-[1440px] mx-auto px-3 sm:px-6 md:px-8 lg:px-12 xl:px-20` (`80px` horizontal padding at `xl`/`1440px`).
  - Layout: Flex row on mobile (`< md`), 3-column balanced alignment (`md:grid md:grid-cols-[1fr_auto_1fr]`) on `md+`.
- **Left — Brand Identity:**
  - Official `ruvlora-logo-primary.svg` scaling cleanly (`26px` at `320px`, `30px` at `375px+`, `36px` at `sm`/`md`, `41px` at `lg+` / `192 × 41` px desktop), linking to `/`.
- **Center — Search Box:**
  - Width: `260px` (`md`) → `360px` (`lg`) → `384px` (`xl`/`1440px`), height `42px` (`h-[42px]`), plus collapsible full-width mobile search drawer below `md`.
  - Border & Radius: `1px solid #A1A09C`, `rounded-[4px]` (`4px` corner radius), background `#FDFDFD`.
  - Search Icon: `20px` magnifying glass positioned `18px` from the left edge, stroke `#86837C` (`1.6px` stroke width).
  - Input Padding: `pl-[46px] pr-3.5`, placeholder `Try Searching “liquid brun”`.
- **Right — Customer Actions:**
  - Aligned to the right edge (`80px` inset at `xl`/`1440px`) with `h-10 w-10` mobile touch targets below `md`.
  - **Cart Trigger:** Displays `{count}` on `< 380px` and `{count} Items` on `380px+` (`15px`, `#343430`) paired with the folded-top shopping bag icon (`20 × 22` px, `1.65px` stroke).
  - **Wishlist Trigger:** Heart outline icon (`22 × 20` px, `1.65px` stroke, `#343430`).
  - **Account Trigger:** User profile outline icon (`18 × 20` px, `1.65px` stroke, `#343430`).

### 4.2 Primary Menu Navigation Bar (`ruvlora-design/navbar.jpg`)

Measured directly from the `1440 × 93` CSS px reference:

- **Navigation Bar:**
  - Dimensions: `52px` (`< 640px`), `60px` (`sm`), `76px` (`md`), `92px` (`lg+`) bar interior + `1px solid #C3C2C0` bottom divider (`93px` total on desktop), full-width `bg-[#FDFDFD]` (`--color-surface-background`).
  - Inner Container: `max-w-[1440px] mx-auto lg:px-12 xl:px-20` (`80px` horizontal inset at `xl`/`1440px`, matching `StorefrontHeader`).
  - Desktop Grid: `md:grid md:grid-cols-7` creating 7 equal-width columns (`~183px` per column at `1440px`).
- **Navigation Items (in order, uppercase, single line, centered):**
  - `HOME` (`/`), `ALL PERFUMES` (`/shop`), `NEW ARRIVALS` (`/shop?sort=newest`), `BRANDS` (`/shop?view=brands`), `MEN` (`/shop?gender=male`), `WOMEN` (`/shop?gender=female`), `SALE` (`/shop?sale=true`).
- **Typography:**
  - `Plus Jakarta Sans`, `13px` (`< 640px`), `14px` (`sm`), `12px` (`md`), `14px` (`lg`), `16px` (`xl`/`1440px`), weight `400`, `leading-none`, `tracking-[0.02em]`, `uppercase`, ink `--color-ink-primary` (`#343430`), hover ink `--color-ink-brand` (`#26150E`).
- **Hover Indicator:**
  - `6px` tall (`4px` on `< md`) `#CE9933` (`--color-accent-gold`) square-edge bar spanning `100%` of the hovered column (`183px` at `1440px`), positioned flush above the bottom hairline; hidden at rest (`opacity-0`) and driven on hover (pointer/mouse only, ignoring `touch` taps) via a single shared GPU-composited GSAP bar (`x`, `scaleX`, `opacity`) alongside a subtle staggered item entrance (`y: 8 → 0`, `0.45s`, `0.045s` stagger, `prefers-reduced-motion` compliant).
- **Mobile (`320px–767px`):**
  - Renders a `52px` (`< 640px`) / `56px` (`sm`) bar with a `44px`-tall hamburger Menu trigger (`aria-expanded`, `aria-controls="storefront-mobile-nav-drawer"`) + `Menu`, opening `MobileNavDrawer` (`role="dialog"`, `aria-modal="true"`, `data-lenis-prevent`, `max-w-[320px]`, `52px` touch rows, GSAP slide-in + link stagger).
  - Only nav items that have a mega-menu (`BRANDS`) render a chevron indicator (`ChevronRightIcon` rotating `90°` when expanded) and toggle an accessible `Brands` accordion (`aria-expanded`, `aria-controls="storefront-mobile-brands-submenu"`) with `≥ 44px` links for `Brands A-Z`, `Featured`, and `Brand of the Month`, separated by `gap-6` and bold (`font-bold`) section titles.

#### 4.2.1 Expanded Brands Mega-Menu (`ruvlora-design/expanded-navbar.jpg`)

- **Placement & Trigger:**
  - Full-width overlay panel (`absolute inset-x-0 top-full z-40 hidden md:block`) anchored directly beneath `MenuNavBar` on `md+` desktop viewports when hovering or keyboard-focusing `BRANDS` (`aria-expanded`, `aria-controls="storefront-brands-mega-menu"`, `aria-haspopup="true"`, `data-lenis-prevent`).
  - Uses a `1px` top separation stroke (`border-t border-[var(--color-border-navbar)]`) directly beneath the `MenuNavBar` gold hover bar so the boundary between main nav and mega-menu remains clearly defined.
  - Keeps the `6px` `#CE9933` gold underline locked on the `BRANDS` column while pointer or keyboard focus remains inside the trigger or mega-menu panel; supports `Escape` key dismissal returning focus to `BRANDS`.
- **Responsive 3-Column Editorial Layout (`max-w-[1440px] px-6 py-8 md:px-8 md:py-9 lg:px-12 lg:py-11 xl:px-20 xl:py-[48px]`):**
  - **Column 1 (`Brands A-Z`):** Standalone semibold `14px–16px` link navigating to `/shop?view=brands` with no brand list underneath, matching `ruvlora-design/expanded-navbar.jpg`.
  - **Column 2 (`Featured`):** Semibold `14px–16px` heading + vertical list of the 5 featured houses in exact screenshot order (`Armaf`, `French Avenue`, `Lattafa`, `Rasasi`, `Rayhaan`).
  - **Column 3 (`Brand of the Month`):** Semibold `14px–16px` heading, featured house name (`French Avenue`), `aspect-[16/10]` spotlight image scaling smoothly across `md`/`lg`/`xl` (`max-w-[200px] lg:max-w-[240px] xl:max-w-[268px]`, `/products/product-luquid-brun-french-avenue.webp`), and underlined `Explore Now` link (`/shop?brand=french-avenue`).
- **GSAP Reveal:** Restrained `useGSAP()` panel fade/drop (`y: -8 → 0`, `0.26s`, `power2.out`) and column stagger (`y: 8 → 0`, `0.32s`, `0.05s` stagger) wrapped in `gsap.matchMedia()` (`(min-width: 768px) and (prefers-reduced-motion: no-preference)`).

### 4.3 Hero Banner Carousel (`ruvlora-design/banner-section.jpg`)

Measured for `16:9` widescreen presentation (`720px` at `xl`, `800px` at `1440px+`):

- **Banner Frame & Assets:**
  - Full-bleed responsive carousel container (`h-[380px] min-[375px]:h-[410px] sm:h-[460px] md:h-[520px] lg:h-[600px] xl:h-[720px] min-[1440px]:h-[800px]`, `bg-[#1D1510]`, `touch-pan-y`, visible `focus-visible:outline-2`), backed by `/banner/banner-ruvlora.webp` (Slide 1, `loading="eager"`, `fetchPriority="high"`, never hidden at `opacity: 0`), `/banner/banner-02.webp` (Slide 2, `loading="lazy"`), and `/banner/banner-03.webp` (Slide 3, `loading="lazy"`), with full-frame `16:9` centering on `lg+` (`object-[66%_58%] sm:object-[62%_60%] md:object-[58%_60%] lg:object-center` on Slide 1; `object-[70%_52%] sm:object-[64%_54%] md:object-[58%_54%] lg:object-center` on Slides 2–3) and adaptive left-side legibility scrim (`from-[#17100B]/75` on mobile → `sm:from-[#17100B]/50` → `lg:from-[#17100B]/28` on desktop).
  - Inner copy container uses the unified storefront gutter (`max-w-[1440px] mx-auto flex-col justify-end px-3 pt-6 pb-[80px] sm:px-6 sm:pt-8 md:px-8 lg:px-12 xl:px-20`), anchoring copy and CTA `80px` from the bottom edge with `80px` left inset on `1440px`.
- **Editorial Copy & CTA (Per-Slide Content):**
  - **Slide 1 (`signature-collection`):** `The Real Signature / Starts Here` (`Instrument Serif`, `34px` at `320px` → `76px` at `xl`), `ICONIC SCENTS FROM LEADING HOUSES, GUARANTEED GENUINE.` (`11.5px`–`15px`), `Shop Now` (`44px × ≥124px` thumb-accessible mobile → `46px` `sm` → `50px` `md` → `54px` `lg` → `173 × 59px` at `xl`, `#CE9933`, `4px` radius, `13.5px`–`18px` label, `/shop`).
  - **Slide 2 (`timeless-scents`):** `A Scent That / Speaks Before You` (`Instrument Serif`), `DISCOVER AUTHENTIC DESIGNER & NICHE FRAGRANCES CURATED FOR EVERY MOMENT.`, `Explore New Arrivals` (`/shop?sort=newest`).
  - **Slide 3 (`curated-houses`):** `Find Your Next / Unforgettable Scent` (`Instrument Serif`), `TRUSTED FRAGRANCE HOUSES, GENUINE BOTTLES & NATIONWIDE CASH ON DELIVERY.`, `Browse All Brands` (`/shop?view=brands`).
- **Carousel Controls & Touch Swipe:**
  - **Auto-Slide:** Advances automatically every `6s` (`HERO_AUTOPLAY_INTERVAL_MS = 6000`) by default and pauses on desktop pointer hover, keyboard focus, active pointer drag, hidden browser tab, or `prefers-reduced-motion: reduce`.
  - **Mobile & Desktop Swipe:** Unified pointer-event swipe (`HERO_SWIPE_THRESHOLD_PX = 48`) with live `gsap.set` horizontal drag feedback while preserving vertical page scroll (`touch-pan-y`).
  - **Desktop Hover-Only Buttons:** Prev/Next chevron buttons (`@deemlol/next-icons`) hidden on mobile (`hidden md:inline-flex`) and **hidden by default on desktop** (`opacity-0 pointer-events-none`), revealed only on banner hover (`group-hover:opacity-100`) or keyboard focus (`focus-visible:opacity-100`).
  - **Pagination & Accessibility:** Bottom-centered hairline tab indicators (`role="tablist"`) with `44 × 44px` (`min-h-[44px] min-w-[44px]`) WCAG 2.2 AA touch targets, `ArrowLeft`/`ArrowRight` keyboard navigation, and polite `aria-live` slide announcements.

### 4.4 Brand Logo Marquee (`ruvlora-design/marquee-section.jpg`)

Measured directly from the `1440 × 112` CSS px reference:

- **Marquee Band & Palette:**
  - Full-bleed band in deep espresso ink `--color-ink-brand` (`#26150E`), sitting flush beneath the Hero Banner, scaling cleanly from `72px` (`< 640px`) → `84px` (`sm`) → `92px` (`md`) → `102px` (`lg`) → `112px` (`xl`/`1440px`).
  - Mobile & tablet (`< xl`) include subtle `20px–40px` left/right `#26150E` gradient edge masks (`xl:hidden`, `motion-reduce:hidden`) while desktop (`xl`/`1440px`) remains crisp edge-to-edge.
  - Brand logos render in `--color-accent-gold` (`#CE9933`) with a subtle `150ms` hover/focus shift to `#E0AF4F`, applied via CSS `mask-image` over the `193 × 112` SVG artboards in `frontend/web/public/brand-logos/` so original source vectors remain untouched.
- **Brand Roster & Slot Geometry:**
  - 9 partner perfume houses ordered left-to-right per screenshot (`Al Haramain`, `French Avenue`, `Afnan`, `Ahmed Al Maghribi`, `Rayhaan`, `Rasasi`, `Lattafa`, `Khadlaj`, `Armaf`), each linking to `/shop?brand=<slug>` inside a proportional `193:112` cell (`124 × 72px` at `320px` → `145 × 84px` `sm` → `159 × 92px` `md` → `176 × 102px` `lg` → `193 × 112px` `xl`/`1440px`) with `min-h-[44px] min-w-[44px]` touch targets.
- **GSAP Motion & Accessibility:**
  - Continuous GPU-composited `xPercent: -100` linear GSAP loop (`32s` desktop / `26s` mobile via `gsap.matchMedia()`, `ease: 'none'`, `repeat: -1`), smoothly decelerating `timeScale` to `0` (`0.45s`, `power2.out`) on desktop pointer hover or keyboard focus and resuming (`0.55s`) on leave/blur.
  - Primary `<ul>` announces each brand once (`Shop <Brand> perfumes`); 2 cloned tracks carry `aria-hidden="true"`, `tabIndex={-1}` on links, and `motion-reduce:hidden`, falling back to a single snap-scrollable strip (`motion-reduce:overflow-x-auto`, `motion-reduce:snap-x`, `motion-reduce:touch-pan-x`) aligned to the storefront gutter when `prefers-reduced-motion: reduce` is active.

### 4.5 Best Selling Fragrances — Concave Carousel (`ruvlora-design/best-selling.jpg`)

Measured from `ruvlora-design/best-selling.jpg` for card & header styling while showcasing items on a custom GSAP 3D concave gallery wall:

- **Section Header & Bottom CTA:**
  - Container uses the unified storefront gutter (`max-w-[1440px] mx-auto px-3 sm:px-6 md:px-8 lg:px-12 xl:px-20`), `py-16 md:py-20 xl:py-[96px]` on `#FDFDFD`.
  - Centered Header: `Best Selling Fragrances` in `Instrument Serif` (`26px` `320px` → `30px` `375px` → `34px` `sm` → `40px` `md` → `44px` `xl`), `--color-ink-brand` (`#26150E`), flanked symmetrically by responsive gold hairlines (`24px` → `32px` `sm` → `40px` `md+`, `--color-accent-gold`).
  - Bottom Centered CTA: `Explore All Fragrances` linking to `/shop?sort=best-selling`, styled as a `48px`-tall outline button at rest (`1.5px solid #26150E`, `bg-transparent`, `4px` radius, `15px` `Plus Jakarta Sans`) that fills to solid `--color-ink-brand` (`#26150E`) with `#FFFFFF` ink on hover (`duration-300 ease-[var(--ease-editorial)]`).
- **Product Card (`best-selling.jpg` fidelity + Quick Actions):**
  - Borderless editorial card (`296px` wide inside the 3D stage): `aspect-[302/360]` cool studio image container (`#F0F0F4`), `object-cover` bottle photography (`/products/product-luquid-brun-french-avenue.webp`, `/products/product-rayhaan-lion.webp`), `pt-4` metadata with single-line product title (`17px`, `#343430`) and `৳` (BDT) pricing (`16px`, `tabular-nums`, optional `line-through` compare-at price in `#6E6D68`).
  - Top-right **Add to Favourite** toggle (`40 × 40px` frosted circle, `top-3 right-3`) renders an outlined heart at rest (`#343430`), fills `#CE9933` gold when active, and animates on hover with `duration-[250ms] ease-[var(--ease-editorial)] hover:scale-110`, subtle shadow, and inner heart SVG micro-bloom (`group-hover/fav:scale-110`).
  - Bottom **Add to Cart** solid button (`min-h-[44px]`, `#26150E` fill, white text, `#CE9933` hover) is visible by default on mobile & tablet (`< lg`) and smoothly reveals on desktop (`lg+`) card hover/focus (`lg:translate-y-3 lg:scale-[0.98] lg:opacity-0` → `translate-y-0 scale-100 opacity-100`, `duration-300 ease-[var(--ease-editorial)]`).
- **GSAP 3D Concave Gallery Wall & Accessibility:**
  - `perspective: 1400px`, concave arc radius `1220px`, `16.5°` angular step (`x = R * sin(θ)`, `z = min(R * (1 - cos(θ)), 380)`, `rotationY = -θ`) driven via `gsap.set()` / `gsap.to()` inside `useGSAP()` + one-time `ScrollTrigger` section reveal (`y: 16 → 0`, `0.6s`, `power2.out`).
  - Edge gradient masks (`w-6 sm:w-14 md:w-20 lg:w-28`) are strictly scoped to the `data-bestseller-viewport` card wrapper (`h-[496px] sm:h-[516px]`), and the controls row below uses inward mobile framing (`max-w-[360px] px-10 sm:max-w-[1440px] sm:px-12 lg:px-16 xl:px-20`) so Prev/Next arrows and `01 / 08` stay crisp and unobstructed.
  - Supports pointer drag with horizontal axis lock & momentum snap, `5.5s` auto-advance (pausing on hover, focus, drag, hidden tab, or reduced motion), `44 × 44px` Prev/Next controls + hairline pagination tabs, and a `motion-reduce:grid` 4-column static gallery fallback.

### 4.6 Seasonal Fragrances — Normal Editorial Grid (`Winter’s Most Wanted Scents`)

Marks the transition to standard flat editorial product card grids (no concave 3D gallery-wall design) set on the warm ivory alternate surface:

- **Section Surface & Container:**
  - Full-bleed background in `--color-surface-warm` (`#FEF9EF`), inner container aligned to the unified storefront gutter (`max-w-[1440px] mx-auto px-3 sm:px-6 md:px-8 lg:px-12 xl:px-20`), vertical rhythm `py-16 md:py-20 xl:py-[96px]`.
- **Section Header:**
  - Centered `Instrument Serif` heading (`Winter’s Most Wanted Scents` for the active winter season; `26px` `320px` → `30px` `375px` → `34px` `sm` → `40px` `md` → `44px` `xl`), `--color-ink-brand` (`#26150E`), flanked symmetrically by `#CE9933` gold hairlines (`w-6 sm:w-8 md:w-[40px]`), with no supporting subtitle.
- **Normal Responsive 12-Card Grid & Quick Actions:**
  - Flat CSS Grid showing **12 curated winter fragrances** on `sm+` (`grid-cols-1 gap-8 sm:grid-cols-2 sm:gap-6 md:gap-6 lg:grid-cols-4 xl:gap-[24px]`: 1 card per row on mobile `< 640px` capped to the first 4 items via `hidden sm:block` on indices `4+`, 2 cards per row on `sm`/`md`, and 4 cards per row on `lg+` desktop) using the shared `ProductCard` component (`aspect-[302/360]` `#F0F0F4` frame, single-line title scaling `16px` → `17px`, `৳` (BDT) pricing, top-right Add to Favourite with micro-bloom, bottom solid Add to Cart visible on `< lg` and smoothly revealed on `lg+` hover/focus per §5.1.1).
- **Bottom CTA & GSAP Motion:**
  - Bottom centered outline-to-solid CTA (`View All Winter Collection` → `/shop?season=winter`, `min-h-[48px]`, `1.5px solid #26150E`) allowing mobile and desktop visitors to explore the full winter collection on `/shop`.
  - Restrained `useGSAP()` + `ScrollTrigger` (`once: true`, wrapped in `gsap.matchMedia()` for `(prefers-reduced-motion: no-preference)`): header reveal (`y: 16 → 0`, `0.6s`), `ScrollTrigger.batch()` (`batchMax: 4`) row-by-row staggered `0.07s` card entrance (`y: 16 → 0`, `0.6s`, `power2.out`, `clearProps: 'transform,opacity'`), and subtle CTA fade-in (`y: 12 → 0`, `0.5s`). Users with `prefers-reduced-motion: reduce` see all elements immediately at rest.

### 4.7 Storefront Footer (`ruvlora-design/footer.jpg`)

Measured directly from the `2880 × 802` (`1440 × 401` CSS px @ 2x) reference:

- **Surface & Geometry:**
  - Full-bleed dark espresso-obsidian background `--color-surface-footer` (`#1C1505`), `text-[var(--color-ink-on-dark)]` (`#FFFFFF`), aligned to the unified storefront container (`max-w-[1440px] mx-auto px-3 sm:px-6 md:px-8 lg:px-12 xl:px-20`, `xl:pt-[64px] xl:pb-[48px]`).
  - Responsive layout stacks cleanly (`grid-cols-1` on `< 640px`, `sm:grid-cols-3` on `sm`/`md`, `lg:flex-row` side-by-side at `lg+`), with `min-h-[44px]` (`md:min-h-0`) mobile touch targets across all footer, phone, and social links.
- **Left — Gold Brand Crest & Tagline:**
  - `192 × 41px` gold Ruvlora emblem/wordmark (`--color-accent-gold` `#CE9933`) rendered via CSS `mask-image: url(/logo/ruvlora-logo-primary.svg)` so the shared espresso source SVG remains untouched.
  - Authentic fragrances tagline (`mt-[30px] max-w-[404px]`, `15px`, `leading-[1.6]`, `#FFFFFF`): `Your Scent, Sourced From The World’s Best. Arabian, Designer & Niche Fragrances, 100% Authentic, Brought In From Authentic Sources To Your Doorstep In Bangladesh.`
- **Right — Three Navigation & Contact Columns (`xl:w-[628px] xl:grid-cols-[218px_217px_193px]`):**
  - **Column 1 (`Information`):** `Refund & Returns`, `Shipping Details`, `Cancellation Policy`, `Privacy Policy`, `Terms & Conditions` (`16px` medium heading `#FFFFFF`, `14px` `#EEEDE9` links with `18px` vertical rhythm).
  - **Column 2 (`Useful Links`):** `All Perfumes`, `Brands`, `Men`, `Women`, `Sale`.
  - **Column 3 (`Get In Touch`):** Phone `+8801751832763` (`tel:+8801751832763`), `Bashundhara R/A, 1219`, `Dhaka, Bangladesh` inside `<address>`.
- **Full-Bleed Bottom Hairline & Bar (`xl:py-[32px]`):**
  - Full-width `1px solid #EEEDE9` (`--color-border-footer`) hairline divider separating copyright (`© 2026 Ruvlora. All Rights Reserved.`) on the left and `Follow Us:` (`Facebook`, `Instagram` with `@deemlol/next-icons` thin-stroke icons) on the right.
- **GSAP Scroll Reveal:**
  - Restrained `useGSAP()` + `ScrollTrigger` (`once: true`, wrapped in `gsap.matchMedia()` for `(prefers-reduced-motion: no-preference)`): column stagger (`y: 16 → 0`, `0.6s`, `0.07s` stagger) and bottom bar reveal (`y: 10 → 0`, `0.5s`, `power2.out`, `clearProps: 'transform,opacity'`).

### 4.8 Editorial Text Section (`ruvlora-design/text-section.jpg`)

Measured directly from the `1440 × 322` CSS px reference:

- **Surface & Container:**
  - Full-bleed porcelain background `--color-surface-background` (`#FDFDFD`) with `overflow-x-clip`, inner container aligned to the unified storefront gutter (`max-w-[1440px] mx-auto px-3 sm:px-6 md:px-8 lg:px-12 xl:px-20`), and responsive vertical rhythm (`py-12` `320px` → `py-14` `sm` → `py-16` `md` → `py-20` `lg` → `py-[88px]` `xl`/`1440px`).
- **Centered Editorial Statement:**
  - Centered paragraph with `text-balance` and fluid `Instrument Serif` (`--font-serif`, `font-normal`, `tracking-[-0.005em]`): `30px` (`320px`, `max-w-[380px]`, `leading-[1.34]`) → `32px` (`375px`) → `34px` (`sm`, `max-w-[600px]`, `leading-[1.35]`) → `36px` (`md`, `max-w-[720px]`, `leading-[1.36]`) → `38px` (`lg`, `max-w-[800px]`, `leading-[1.36]`) → `38px` (`xl`/`1440px`, `max-w-[860px]`, `leading-[1.38]`): `"Bringing together Middle Eastern, niche and designer fragrances under RUVLORA, with every bottle 100% authentic and a collection curated for those who want to smell as premium as they look."`
  - Uses active dark espresso ink `--color-ink-editorial-active` (`#26150E`) at rest for SSR and reduced-motion accessibility, transitioning from muted warm stone `--color-ink-editorial-muted` (`#9E9D99`) word-by-word on scroll.
- **GSAP Scroll Reveal:**
  - Non-pinned `ScrollTrigger` (`scrub: 0.6`, `start: 'top 82%'`, `end: 'bottom 48%'`, `ease: 'none'`, `stagger: 0.12`, `invalidateOnRefresh: true`) wrapped in `gsap.matchMedia()` for `(prefers-reduced-motion: no-preference)`. Users with `prefers-reduced-motion: reduce` see full readable `#26150E` contrast immediately.

### 4.9 Our Services Section (`ruvlora-design/our-services.jpg`)

Measured directly from the `1440 × 176` CSS px reference:

- **Surface & Container:**
  - Full-bleed warm linen-sandstone surface `--color-surface-services` (`#F3EEE8`) with `overflow-x-clip`, responsive vertical rhythm (`py-9 sm:py-10 md:py-11 lg:py-12 xl:py-[52px]`), and inner unified storefront gutter (`max-w-[1440px] mx-auto px-3 sm:px-6 md:px-8 lg:px-12 xl:px-20`).
- **Responsive Trust Pillar Grid & Adaptive Dividers:**
  - Adapts cleanly across breakpoints (`grid-cols-1` on `< sm` → `sm:grid-cols-2` on `sm`/`md` → `lg:grid-cols-4 items-center` on `lg+`/`xl`).
  - Stacked mobile rows (`< sm`) use subtle horizontal hairlines (`border-b border-[var(--color-accent-gold)]/30 pb-6`), `sm`/`md` renders center vertical dividers only on left-column items (`hidden sm:block` on even indices) so right-column cards never show orphaned borders, and `lg+`/`xl` renders 3 vertical `1px × 64px` (`xl:h-[72px]`) `#CE9933` (`--color-accent-gold`) hairline dividers.
  - Each pillar pairs a double-ring circular `#CE9933` gold icon badge (`56px` mobile / `60px` `sm` / `54px` `lg` / `68 × 68px` `xl` outer `1.5px` ring + `36px` / `38px` / `34px` / `42 × 42px` inner filled gold circle + `18px` / `20px` crisp white stroke SVG icon) beside `Plus Jakarta Sans` copy (`15px` / `13.5px` `lg` / `15px` `xl` semibold `#26150E` title, `13.5px` / `14px` / `12.5px` `lg` / `14px` `xl` regular `#6E6D68` description).
  - Exact 4 pillars: `Straight From The Source` (`100% Genuine Fragrances, From Trusted Suppliers.`), `Delivered To Your Doorstep` (`Anywhere Across Bangladesh, All 64 Districts.`), `Top Brands, One Place` (`Designer, Niche & Arabian Perfumes In One Store.`), and `Cash On Delivery` (`Pay When It Reaches You.`).
- **GSAP Scroll Reveal:**
  - Restrained `useGSAP()` + `ScrollTrigger` (`once: true`, `invalidateOnRefresh: true`, wrapped in `gsap.matchMedia()` for `(prefers-reduced-motion: no-preference)`): staggered pillar lift (`y: 16 → 0`, `0.6s`, `0.07s` stagger, `power2.out`) and vertical divider draw (`scaleY: 0 → 1`, `0.5s`, `0.07s` stagger, `delay: 0.12s`).

### 4.10 Men Collection — Hairline-Ruled 8-Card Boutique Gallery (`The Gentleman's Collection`)

Responsive (`320px–1440px`) architectural boutique showcase displaying all 8 men's fragrances simultaneously inside a single unified gallery section (`Task 4.1l` + `Task 4.1l-r`):

- **Surface & Container:**
  - Full-bleed porcelain background `--color-surface-background` (`#FDFDFD`) framed by `border-y border-[var(--color-border-hairline)]`, inner container aligned to the unified storefront gutter scale (`max-w-[1440px] mx-auto px-3 sm:px-6 md:px-8 lg:px-12 xl:px-20`, `py-14 sm:py-16 md:py-20 xl:py-[96px]`).
- **Centered Editorial Header, Filter Bar & Bottom CTA:**
  - Centered `The Gentleman's Collection` in `Instrument Serif` (`26px` / `min-[375px]:30px` / `sm:36px` / `md:42px` / `lg:44px` / `xl:48px`, `leading-[1.15]` / `xl:leading-[1.1]`, `tracking-[-0.015em]`, `--color-ink-brand` `#26150E`), flanked symmetrically by `24px` (`sm:32px`, `md:40px`) `#CE9933` gold hairlines (title only — no eyebrows, subtitles, or numeric counts).
  - Architectural scent-family filter bar (`role="tablist"`: `All`, `Oud & Wood`, `Warm & Spiced`, `Fresh & Citrus`, `min-h-[44px]` touch-safe `shrink-0 whitespace-nowrap` tabs, horizontally scrollable with `overflow-x-auto scrollbar-none` on `< sm` and centered on `sm+`, `#CE9933` active bottom hairline over a full-width `#EEEDE9` bottom rule), plus a bottom-centered outline-to-solid `Explore All Men's` CTA (`/shop?gender=male`, `min-h-[48px]`, `w-full max-w-[320px] sm:w-auto`) below the gallery grid.
- **Hairline-Ruled Responsive Gallery Grid (8 Cards):**
  - `grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-l border-[var(--color-border-hairline)]` (`min-w-0` and `p-3 sm:p-4 lg:p-5 xl:p-6` per cell) with shared `1px` architectural grid lines, top `2px` `#CE9933` hover/focus hairline reveal on each cell, and shared `ProductCard` (`mobileLayout="horizontal"` rendering a `< sm` horizontal split card with a left `114px` / `min-[375px]:128px` `aspect-[302/360]` `#F0F0F4` frame and right-side title, `৳` BDT pricing, quiet 1-line olfactory `noteSummary`, and solid `≥ 44px` Add to Cart button, transitioning at `sm+` to the vertical editorial gallery card with `lg+` hover/focus Add to Cart reveal per §5.1.1 and Add to Favourite micro-bloom).
- **GSAP Scroll & Interactive Motion:**
  - Restrained `useGSAP()` + `ScrollTrigger` (`once: true`, wrapped in `gsap.matchMedia()` for `(prefers-reduced-motion: no-preference)`): centered header lift + symmetrical gold hairline draw (`scaleX: 0 → 1`), `ScrollTrigger.batch()` (`batchMax: 4`) staggered gallery cell entrance (`y: 18 → 0`, `0.55s`, `0.055s` stagger), subtle bottom CTA reveal (`y: 12 → 0`), and `contextSafe` fade-lift transitions with `ScrollTrigger.refresh()` when switching scent families.

### 4.13 Shop & Catalog Page (`ruvlora-design/shop.jpg`)

Measured from `ruvlora-design/shop.jpg` (`Task 4.2a` desktop catalog + `Task 4.2b` responsive mobile `vaul` drawer & mobile cleanup):

- **Container & Header Row:**
  - Unified storefront container (`max-w-[1440px] mx-auto px-3 sm:px-6 md:px-8 lg:px-12 xl:px-20`, `pt-4 pb-16 lg:pt-7 lg:pb-20`).
  - Top hairline-separated header row aligns the breadcrumb (`Home > Shop > All Products`, `lg:w-[244px]`) above the filter sidebar and the `Instrument Serif` title (`Our Collection of Perfumes “For You”`, `24px`–`32px`) alongside a quiet inline item count on `< lg`.
- **Desktop Filter Sidebar (`ShopFilterSidebar`, `w-[244px]`) & Mobile `vaul` Filter Drawer (`ShopFilterDrawer`):**
  - Desktop (`lg+`) renders `Filters` + `Clear All` header, `Categories` (`< All Categories`, `< Middle Eastern`, `< Designer`, `< Niche`), `Brands` (top 7 with gold `#CE9933` checkboxes + `+{N} More` toggle), 8 `Price` brackets (`৳500 to ৳1,499` through `৳60,000 to ৳100,000`), `Sizes` (`10 ml`–`200 ml`), and collapsible `Gender`, `Concentration`, and `Fragrance Notes` sections synced via `nuqs`.
  - Mobile & tablet (`< lg`) hides the header's mobile search bar (`hideMobileSearch` on `/shop`) and renders a single live filter-as-you-type search input (`h-[44px]`) directly above a 2-column `Filters` (`vaul` bottom sheet, `max-h-[85dvh]`, `data-lenis-prevent`, sticky `Show {totalCount} Perfumes` footer, `≥ 42px` touch rows) + `Sort` bar (`grid-cols-2`, `h-[44px]`).
- **Toolbar, Active Filter Chips & 2→4 Column Catalog Grid:**
  - Desktop toolbar (`lg+`) pairs keyword search (`Try Searching “Liquid Brun”`), `Showing [20] Per Page`, and `Sort by: [Most Popular]` controls above removable filter pills (`Brand: Afnan ×`, `Size: 100 ml ×`) and `{count} Products Found`; mobile shows active pills only when filters are active in a single horizontally scrollable strip.
  - Product grid renders `grid-cols-2` (`gap-x-3 gap-y-6`) on mobile (`320px+`), scaling to `lg:grid-cols-3` and `xl:grid-cols-4` (`gap-x-5 gap-y-8`).
  - `ShopProductCard` renders a `4:5` (`sm:aspect-[302/320]`) `#F0F0F4` studio frame, top-left `--color-badge-discount` (`#B92B27`) discount badge, top-right circular favourite toggle (§5.1.1 micro-bloom), 2-line title, concise concentration/size metadata on `< sm` (expanding to brand + concentration + size on `sm+`), `৳` BDT pricing with compare-at strikethrough, outlined gold Cart button, and solid `--color-accent-gold` `Buy Now` CTA, followed by `Showing {current} of {total} pages` pagination.
- **GSAP Motion:**
  - One-time (`once: true`, `prefers-reduced-motion: no-preference`) header lift (`y: 12 → 0`, `0.5s`) and `ScrollTrigger.batch()` (`batchMax: 4`) staggered card entrance (`y: 14 → 0`, `0.5s`, `0.045s` stagger, `clearProps: 'transform,opacity'`).

### 4.11 Promotion Banner Section (`ruvlora-design/promotion-banner-section.jpg`)

Measured directly from the `1440 × 619` CSS px reference:

- **Surface & Container:**
  - Full-bleed porcelain outer background `--color-surface-background` (`#FDFDFD`) with `overflow-hidden`, responsive vertical rhythm (`py-10 sm:py-12 md:py-16 lg:py-20 xl:py-[80px]`), and unified storefront gutter (`max-w-[1440px] px-3 sm:px-6 md:px-8 lg:px-12 xl:px-20`) framing a `1280 × 459px` split banner on `xl`/`1440px`.
- **Responsive Stacking & Split Editorial Card (`grid-cols-1 lg:grid-cols-[1.55fr_1fr] xl:grid-cols-[845fr_435fr]`):**
  - **Photographic Panel (`aspect-[16/10]` mobile / `sm:aspect-[16/9]` tablet / `845 × 459px` at `1440px`):** Edge-cropped editorial portrait (`/banner/couple-holding-perfumes.webp`, `object-cover object-[center_20%]`) inside an `overflow-hidden` frame stacked above copy on `< lg` and side-by-side on `lg+`.
  - **Editorial Copy Panel (`435px` at `1440px`):** Solid warm dark bronze-umber surface `--color-surface-promo` (`#4A320C`), `px-5 pt-7 pb-6 sm:px-8 md:px-10 lg:px-9 xl:px-[48px] xl:pt-[52px] xl:pb-[48px]`, adaptive gold seam (`h-px w-full` on `< lg`, `lg:h-full lg:w-px` on `lg+`), vertical `justify-between` alignment:
    - Heading: `Scent for Everyone` in `Instrument Serif` (`32px` mobile → `36px` `sm` → `40px` `md` → `38px` `lg` → `44px` `xl`, `leading-[1.15]`, `tracking-[-0.01em]`, `#FFFFFF`).
    - Body Copy: `14px`–`15px` `Plus Jakarta Sans` (`leading-[1.6]`, `--color-ink-on-dark-muted` `#EEEDE9`, `mt-4 sm:mt-5 lg:mt-6 xl:mt-[28px]`).
    - Bottom CTA: Underlined `Shop Your Fragrance` link (`/shop`, `min-h-[44px] md:min-h-0` touch target, `15px`–`16px` medium `#FFFFFF`, animated `1.5px` hairline underline shifting smoothly to `--color-accent-gold` `#CE9933` on hover).
- **GSAP Scroll Reveal (Desktop Zoom-Out Only):**
  - **Desktop (`lg+`, `(min-width: 1024px) and (prefers-reduced-motion: no-preference)`):** Pure GPU-composited scroll-scrubbed full-width-to-card zoom-out choreography (`100vw` → `845 × 459px` left card slot via `x`, `y`, `scale`, `power2.inOut`, plus inner portrait `scale: 1.08 → 1` & brightness `0.88 → 1`, `scrub: 0.9`, `start: 'top 95%'`, `end: 'center 50%'`), lifting an atmospheric amber scrim while drawing the vertical `#CE9933` split seam (`scaleY: 0 → 1`), rising `Scent for Everyone` word-by-word out of baseline masks (`yPercent: 115 → 0`), fading supporting copy (`y: 18 → 0`), and drawing the CTA hairline (`scaleX: 0 → 1`).
  - **Mobile & Tablet (`< lg`, `(max-width: 1023px) and (prefers-reduced-motion: no-preference)`):** No image zoom-out animation; uses a light one-time (`once: true`) `ScrollTrigger` panel reveal (`scaleX: 0 → 1` seam draw, masked heading word rise, and subtle copy/CTA fade-lift).

### 4.12 Women Collection — Hairline-Ruled 8-Card Boutique Gallery (`Her Signature Scent`)

Responsive (`320px–1440px`) architectural boutique showcase displaying 8 women's fragrances simultaneously inside a single unified gallery section (`Task 4.1n` + `Task 4.1n-r`), mirroring `MenCollectionSection`:

- **Surface & Container:**
  - Full-bleed porcelain background `--color-surface-background` (`#FDFDFD`) framed by `border-y border-[var(--color-border-hairline)]`, inner container aligned to the unified storefront gutter scale (`max-w-[1440px] mx-auto px-3 sm:px-6 md:px-8 lg:px-12 xl:px-20`, `py-14 sm:py-16 md:py-20 xl:py-[96px]`).
- **Centered Editorial Header, Filter Bar & Bottom CTA:**
  - Centered `Her Signature Scent` in `Instrument Serif` (`26px` / `min-[375px]:30px` / `sm:36px` / `md:42px` / `lg:44px` / `xl:48px`, `leading-[1.15]` / `xl:leading-[1.1]`, `tracking-[-0.015em]`, `--color-ink-brand` `#26150E`), flanked symmetrically by `24px` (`sm:32px`, `md:40px`) `#CE9933` gold hairlines (title only — no eyebrows, subtitles, or numeric counts).
  - Architectural scent-family filter bar (`role="tablist"`: `All`, `Floral & Musk`, `Sweet & Gourmand`, `Warm & Amber`, `min-h-[44px]` touch-safe `shrink-0 whitespace-nowrap` tabs, horizontally scrollable with `overflow-x-auto scrollbar-none` on `< sm` and centered on `sm+`, `#CE9933` active bottom hairline over a full-width `#EEEDE9` bottom rule), plus a bottom-centered outline-to-solid `Explore All Women's` CTA (`/shop?gender=female`, `min-h-[48px]`, `w-full max-w-[320px] sm:w-auto`) below the gallery grid.
- **Hairline-Ruled Responsive Gallery Grid (8 Cards):**
  - `grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-l border-[var(--color-border-hairline)]` (`min-w-0` and `p-3 sm:p-4 lg:p-5 xl:p-6` per cell) with shared `1px` architectural grid lines, top `2px` `#CE9933` hover/focus hairline reveal on each cell, and shared `ProductCard` (`mobileLayout="horizontal"` rendering a `< sm` horizontal split card with a left `114px` / `min-[375px]:128px` `aspect-[302/360]` `#F0F0F4` frame and right-side title, `৳` BDT pricing, quiet 1-line olfactory `noteSummary`, and solid `≥ 44px` Add to Cart button, transitioning at `sm+` to the vertical editorial gallery card with `lg+` hover/focus Add to Cart reveal per §5.1.1 and Add to Favourite micro-bloom).
- **GSAP Scroll & Interactive Motion:**
  - Restrained `useGSAP()` + `ScrollTrigger` (`once: true`, wrapped in `gsap.matchMedia()` for `(prefers-reduced-motion: no-preference)`): centered header lift + symmetrical gold hairline draw (`scaleX: 0 → 1`), `ScrollTrigger.batch()` (`batchMax: 4`) staggered gallery cell entrance (`y: 18 → 0`, `0.55s`, `0.055s` stagger), subtle bottom CTA reveal (`y: 12 → 0`), and `contextSafe` fade-lift transitions with `ScrollTrigger.refresh()` when switching scent families.

### 4.13 Shop & Catalog Page (`ruvlora-design/shop.jpg`)

Measured from `ruvlora-design/shop.jpg` (`Task 4.2a` desktop catalog + `Task 4.2b` responsive mobile `vaul` drawer & mobile cleanup):

- **Container & Header Row:**
  - Unified storefront container (`max-w-[1440px] mx-auto px-3 sm:px-6 md:px-8 lg:px-12 xl:px-20`, `pt-4 pb-16 lg:pt-7 lg:pb-20`).
  - Top hairline-separated header row aligns the breadcrumb (`Home > Shop > All Products`, `lg:w-[244px]`) above the filter sidebar and the `Instrument Serif` title (`Our Collection of Perfumes “For You”`, `24px`–`32px`) alongside a quiet inline item count on `< lg`.
- **Desktop Filter Sidebar (`ShopFilterSidebar`, `w-[244px]`) & Mobile `vaul` Filter Drawer (`ShopFilterDrawer`):**
  - Desktop (`lg+`) renders `Filters` + `Clear All` header, `Categories` (`< All Categories`, `< Middle Eastern`, `< Designer`, `< Niche`), `Brands` (top 7 with gold `#CE9933` checkboxes + `+{N} More` toggle), 8 `Price` brackets (`৳500 to ৳1,499` through `৳60,000 to ৳100,000`), `Sizes` (`10 ml`–`200 ml`), and collapsible `Gender`, `Concentration`, and `Fragrance Notes` sections synced via `nuqs`.
  - Mobile & tablet (`< lg`) hides the header's mobile search bar (`hideMobileSearch` on `/shop`) and renders a single live filter-as-you-type search input (`h-[44px]`) directly above a 2-column `Filters` (`vaul` bottom sheet, `max-h-[85dvh]`, `data-lenis-prevent`, sticky `Show {totalCount} Perfumes` footer, `≥ 42px` touch rows) + `Sort` bar (`grid-cols-2`, `h-[44px]`).
- **Toolbar, Active Filter Chips & 2→4 Column Catalog Grid:**
  - Desktop toolbar (`lg+`) pairs keyword search (`Try Searching “Liquid Brun”`), `Showing [20] Per Page`, and `Sort by: [Most Popular]` controls above removable filter pills (`Brand: Afnan ×`, `Size: 100 ml ×`) and `{count} Products Found`; mobile shows active pills only when filters are active in a single horizontally scrollable strip.
  - Product grid renders `grid-cols-2` (`gap-x-3 gap-y-6`) on mobile (`320px+`), scaling to `lg:grid-cols-3` and `xl:grid-cols-4` (`gap-x-5 gap-y-8`).
  - `ShopProductCard` renders a `4:5` (`sm:aspect-[302/320]`) `#F0F0F4` studio frame, top-left `--color-badge-discount` (`#B92B27`) discount badge, top-right circular favourite toggle (§5.1.1 micro-bloom), 2-line title, concise concentration/size metadata on `< sm` (expanding to brand + concentration + size on `sm+`), `৳` BDT pricing with compare-at strikethrough, outlined gold Cart button, and solid `--color-accent-gold` `Buy Now` CTA, followed by `Showing {current} of {total} pages` pagination.
- **GSAP Motion:**
  - One-time (`once: true`, `prefers-reduced-motion: no-preference`) header lift (`y: 12 → 0`, `0.5s`) and `ScrollTrigger.batch()` (`batchMax: 4`) staggered card entrance (`y: 14 → 0`, `0.5s`, `0.045s` stagger, `clearProps: 'transform,opacity'`).

### 4.14 Product Detail Page (`/product/[slug]`)

Minimal, sales-focused fragrance adaptation of `ruvlora-design/product-details.jpg` (`Task 4.3a` + `Task 4.3b`):

- **Upper Hero & Gallery (`ImageGallery` + `VariantPicker` + inline `NotePyramid`, 6/6 split on `lg+`):**
  - Left column renders an unobstructed, LCP-safe (`loading="eager"`, `fetchPriority="high"`, never hidden at `opacity: 0`) `aspect-square` `#F0F0F4` frame with only a top-right circular favourite toggle (§5.1.1 micro-bloom) and 4 clean angle thumbnails underneath.
  - Right column follows a spacious conversion hierarchy: solid crimson `bg-badge-discount` `{discountPercent}% OFF` badge + `Save ৳{savings}` callout + Brand link → `Instrument Serif` title → prominent BDT price with crimson compare-at strikethrough → 1-line meta + 2 minimal trust pills → horizontal bottle size chips → 50/50 `Add to Cart` + solid gold `Buy Now` → full-width `Order on WhatsApp` → quiet 1-line COD note, followed directly underneath by the 100% RSC 3-row **Fragrance Notes** (`Top Notes`, `Heart Notes`, `Base Notes`).
- **Lower Details Split (`ProductDetailsAccordion` Left + `ProductReviews` Right):**
  - Left column uses native HTML `<details>` / `<summary>` accordions (`Features` open by default; `Description` and `FAQ` collapsed) with zero client hydration.
  - Right column pairs a prominent `Reviews` header (`★ 4.9` warm gold pill + `Verified Reviews` + Prev/Next arrows) above a warm-tinted review card (`Verified · {ml} ml` badge) and `Bought This Perfume Recently?` → `Leave a Review` card, followed by a 4-column `Similar Perfumes You May Like` shelf (`ShopProductCard`).
- **GSAP Motion:**
  - Thin `ProductDetailAnimator` wrapper runs `useGSAP()` + `ScrollTrigger` (`once: true`, `prefers-reduced-motion: no-preference`) on `[data-pdp-pyramid-tier]`, `[data-pdp-reveal]`, and `[data-pdp-similar-card]` without ever hiding the above-the-fold bottle image.

### 4.15 Cart Sidebar (`ruvlora-design/cart-sidebar.jpg`)

Fragrance-adapted persistent sliding Cart Sidebar (`CartDrawer` + `CartItemRow` backed by Zustand `useCartStore`, `Tasks 4.4a` + `4.4b`):

- **Responsive `vaul` Drawer Shell (`data-lenis-prevent="true"`):**
  - Desktop (`md+`, `direction="right"`): `440px` max-width right-docked drawer (`bg-surface`, `border-l border-hairline`, `shadow-[-12px_0_32px_rgba(38,21,14,0.12)]`).
  - Mobile (`< md`, `direction="bottom"`): bottom sheet (`max-h-[88dvh]`, `rounded-t-[16px]`, `border-t border-hairline`, top drag handle) that auto-opens whenever `addItem` is triggered from any product card or `/product/[slug]`, and opens on header shopping bag click.
- **Fragrance Line-Item Card (`CartItemRow`):**
  - Quiet `#F7F6F2` (`bg-surface-subtle`, `rounded-[4px]`, `p-3.5 sm:p-4`) card housing an unobstructed `78 × 92px` `#F0F0F4` bottle thumbnail, single-line semibold title (`text-brand`), top-right trash removal trigger (`hover:text-badge-discount`), fragrance metadata (`{brand} · {concentration}` + `Size: {sizeMl} ml` with stock-cap notice), compact bordered quantity stepper (`- Qty {n} +`, capped at `maxStock`, `tabular-nums`), and right-aligned BDT line total (`৳ {amount}`).
- **Pinned Summary & Dual CTAs:**
  - Footer displays `{count} Item(s) in cart`, `Subtotal : ৳ {subtotal}`, quiet COD notice (`Cash on Delivery · Delivery charge calculated at checkout`), and 50/50 actions: outline espresso `View Cart` (`/cart`) and solid gold `Checkout` (`/checkout`) using `duration-[250ms] ease-editorial`.

---

## 5. Motion & Smooth Scroll System (GSAP + Lenis — "Not Too Much")

Ruvlora uses **Lenis** (`lenis`) for smooth page scrolling and **GSAP** (`gsap` + `@gsap/react`) for subtle, quiet-luxury editorial motion. **Restraint is mandatory** — motion must feel effortless and refined, never loud, bouncy, or intrusive.

### 5.1 Motion Tokens & Defaults (`MOTION_CONFIG`)

Defined in `frontend/web/src/components/providers/smooth-scroll-provider.tsx` and `frontend/web/src/app/globals.css`:

| Parameter                | Value                                              | Rule                                                                                |
| :----------------------- | :------------------------------------------------- | :---------------------------------------------------------------------------------- |
| **Reveal Duration**      | `0.6s` (`500ms–750ms` max)                         | Short, composed transitions that never block user reading or clicking               |
| **Reveal Y-Offset**      | `16px` (`y: 16` → `0`)                             | Subtle vertical lift; never exceed `24px` travel distance                           |
| **Easing Curve**         | `power2.out` / `cubic-bezier(0.22, 1, 0.36, 1)`    | Smooth editorial deceleration; **never** use `bounce`, `elastic`, or `back` easings |
| **Sibling Stagger**      | `0.07s` (`60ms–80ms`)                              | Gentle cascade across cards or navigation pills (max 4–6 items per stagger group)   |
| **Lenis Wheel Inertia**  | `duration: 1.05`, `lerp: 0.1`, `smoothWheel: true` | Composed desktop smooth wheel scrolling synced to `gsap.ticker`                     |
| **Lenis Touch Behavior** | `syncTouch: false`                                 | Preserves native zero-latency touch scrolling on mobile 4G devices                  |

### 5.1.1 Standard Product Card & Button Micro-Interaction Contract (Mandatory for All Future Cards & Buttons)

All future product cards (`/shop`, related products, brand/category collections, search results) and all interactive buttons across `frontend/web` MUST follow these standardized CSS motion tokens from `globals.css` (`--duration-button: 250ms`, `--duration-card-action: 300ms`, `--ease-editorial: cubic-bezier(0.22, 1, 0.36, 1)`):

1. **Product Card Add to Cart Reveal:**
   - **Desktop (`lg+`):** Hidden at rest (`lg:pointer-events-none lg:translate-y-3 lg:scale-[0.98] lg:opacity-0`) and smoothly revealed on card hover (`lg:group-hover:*`) or keyboard focus (`lg:group-focus-within:*`) to `translate-y-0 scale-100 opacity-100` using `transition-[opacity,transform,background-color,border-color,color] duration-300 ease-[var(--ease-editorial)]`.
   - **Mobile & Tablet (`< lg`):** Visible by default as a solid filled button (`bg-[var(--color-ink-brand)] text-white`, `min-h-[44px]`) — never outline-only on touch viewports.
2. **Product Card Favourite Button Hover:**
   - Top-right circular toggle (`40 × 40px`, `top-3 right-3`, `group/fav`) with `transition-[transform,background-color,color,box-shadow] duration-[250ms] ease-[var(--ease-editorial)] hover:scale-110 hover:shadow-[0_4px_12px_rgba(38,21,14,0.12)] active:scale-95` and inner heart SVG micro-bloom (`group-hover/fav:scale-110`).
3. **Universal Button Transition Rule:**
   - Every interactive `<button>` and button-styled `<Link>` CTA MUST use a smooth transition duration (`250ms–300ms`, `duration-[250ms]` / `duration-300`) paired with `ease-[var(--ease-editorial)]` (`cubic-bezier(0.22, 1, 0.36, 1)`), subtle tactile press (`active:scale-95` or `active:scale-[0.98]`), and `motion-reduce:transition-none`.

### 5.2 Approved GSAP Use Cases (Where to Use GSAP)

Each storefront section should include a suitable, restrained GSAP animation chosen and built using the installed `.agents/skills/gsap-*` skills (`gsap-react`, `gsap-core`, `gsap-scrolltrigger`, `gsap-timeline`, `gsap-performance`, `gsap-plugins`, `gsap-utils`) in compliance with §5.3 guardrails.

1. **Primary Navigation Bar (`Task 4.1c`) & Brands Mega-Menu (`Task 4.1h`):**
   - Subtle staggered mount settle (`y: 8 → 0`, `0.45s`, `0.045s` stagger) and a single shared GPU-composited (`x`, `scaleX`, `opacity`) `#CE9933` hover underline gliding across columns inside `useGSAP()` with `gsap.matchMedia()`.
   - Restrained `BrandsMegaMenu` panel entrance (`opacity: 0 → 1`, `y: -8 → 0`, `0.26s`, `power2.out`) and 3-column stagger (`y: 8 → 0`, `0.05s` stagger) on `md+` desktop hover/focus.
2. **Below-the-Fold Section Reveals:**
   - One-time (`once: true`) `ScrollTrigger` fade-and-lift (`opacity: 0 → 1`, `y: 16 → 0`) on section headings and product card grids.
3. **Brand Logo Marquee (`Task 4.1e`):**
   - Seamless horizontal GSAP ticker loop with smooth timeScale deceleration/pause on hover or focus.
4. **Hero Banner Carousel (`Task 4.1d`):**
   - GSAP `xPercent` horizontal slide transitions (`0.6s`, `power2.out`) with live pointer-drag tracking and subtle staggered entrance on hero text/CTA only (while the primary Slide 0 LCP image renders immediately at full opacity).
5. **Fragrance Note Pyramid (`Task 4.3a`):**
   - Gentle sequential reveal of Top, Heart, and Base note tiers when scrolled into view on `/product/[slug]`.
6. **Storefront Footer (`Task 4.1i`):**
   - One-time (`once: true`) `ScrollTrigger` staggered column reveal (`y: 16 → 0`, `0.6s`, `0.07s` stagger) and bottom copyright/social bar fade-lift (`y: 10 → 0`, `0.5s`, `power2.out`) wrapped in `gsap.matchMedia()`.
7. **Editorial Text Section (`Task 4.1j`):**
   - Non-pinned `ScrollTrigger` (`scrub: 0.6`, `start: 'top 82%'`, `end: 'bottom 48%'`) progressive word-by-word ink transition (`#9E9D99` → `#26150E`, `stagger: 0.12`, `ease: 'none'`) wrapped in `gsap.matchMedia()` with full contrast at rest for `prefers-reduced-motion: reduce`.
8. **Our Services Section (`Task 4.1k`):**
   - One-time (`once: true`) `ScrollTrigger` staggered pillar lift (`y: 16 → 0`, `0.6s`, `0.07s` stagger) and vertical divider draw (`scaleY: 0 → 1`, `0.5s`, `0.07s` stagger) wrapped in `gsap.matchMedia()` for `(prefers-reduced-motion: no-preference)`.
9. **Men Collection Section (`Task 4.1l`):**
   - One-time (`once: true`) `ScrollTrigger` centered header lift (`y: 16 → 0`, `0.6s`, `power2.out`) + symmetrical gold hairline draw (`scaleX: 0 → 1`, `0.6s`), `ScrollTrigger.batch()` (`batchMax: 4`) staggered gallery cell entrance (`y: 18 → 0`, `0.55s`, `0.055s` stagger, `clearProps: 'transform,opacity'`), bottom CTA reveal (`y: 12 → 0`, `0.5s`), and `contextSafe` scent-family filter fade-lift (`y: 10 → 0`, `0.32s`, `0.04s` stagger) wrapped in `gsap.matchMedia()` for `(prefers-reduced-motion: no-preference)`.
10. **Promotion Banner Section (`Task 4.1m` & `4.1m-r`):**
    - Desktop (`min-width: 1024px`) pure GPU-composited scroll-scrubbed full-width-to-card zoom-out reveal (`x`, `y`, `scale`, `power2.inOut`, inner portrait `scale: 1.08 → 1` & brightness `0.88 → 1`, `scrub: 0.9`, `start: 'top 95%'`, `end: 'center 50%'`, `invalidateOnRefresh: true`) lifting an atmospheric amber scrim, drawing a vertical `#CE9933` split seam (`scaleY: 0 → 1`), rising masked serif heading words (`yPercent: 115 → 0`), fading body copy, and drawing the CTA underline (`scaleX: 0 → 1`).
    - Mobile & tablet (`max-width: 1023px`) omits image zoom-out and runs a light one-time (`once: true`) editorial panel reveal (`scaleX` gold seam + masked word rise + copy fade-lift), wrapped in `gsap.matchMedia()` for `(prefers-reduced-motion: no-preference)`.
11. **Women Collection Section (`Task 4.1n` & `4.1n-r`):**
    - One-time (`once: true`) `ScrollTrigger` centered header lift (`y: 16 → 0`, `0.6s`, `power2.out`) + symmetrical gold hairline draw (`scaleX: 0 → 1`, `0.6s`), `ScrollTrigger.batch()` (`batchMax: 4`) staggered gallery cell entrance (`y: 18 → 0`, `0.55s`, `0.055s` stagger, `clearProps: 'transform,opacity'`), bottom CTA reveal (`y: 12 → 0`, `0.5s`), and `contextSafe` scent-family filter fade-lift (`y: 10 → 0`, `0.32s`, `0.04s` stagger) wrapped in `gsap.matchMedia()` for `(prefers-reduced-motion: no-preference)`.

### 5.3 Strict Guardrails for AI Agents (What NOT to Do)

- **NEVER animate the primary LCP Hero image from `opacity: 0`:** Hiding the above-the-fold hero visual until JS hydrates destroys Mobile LCP (< 2.0s budget).
- **NEVER use scroll-jacking or pinned horizontal sections:** The shopper must always remain in natural control of page scroll speed and direction.
- **NEVER use GSAP for basic UI hover/focus states or form controls:** Search inputs, buttons, filter checkboxes, cart steppers, and COD checkout fields must use instant CSS transitions (`150ms`).
- **ALWAYS isolate GSAP in small `'use client'` leaf components:** Use `useGSAP(() => { ... }, { scope: containerRef })` from `@gsap/react` for automatic cleanup, keeping page layouts and static markup as React Server Components (RSC).
- **ALWAYS add `data-lenis-prevent` to scrollable overlays:** Any modal, `vaul` drawer (cart drawer, mobile filter drawer), or scrollable dropdown must include `data-lenis-prevent` so inner scrolling does not scroll the background page.
- **ALWAYS respect `prefers-reduced-motion: reduce`:** Wrap scroll animations in `gsap.matchMedia()` (`(prefers-reduced-motion: no-preference)`) so users who prefer reduced motion see all content immediately in its final state.
