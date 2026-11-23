# Design System: Ruvlora Storefront & Platform

> **Source of Truth:** Owner-supplied UI design screenshots in `ruvlora-design/` (starting with `ruvlora-design/menu.jpg`).
> **Brand Asset:** `assets/logo/ruvlora-logo-primary.svg` (`192 × 41` viewBox, `#26150E` deep espresso ink).
> **Icon Package:** `@deemlol/next-icons` across `frontend/web` and `frontend/admin`, paired with exact-match SVG primitives where screenshot iconography requires custom geometry (such as the folded-collar shopping bag in `menu.jpg`).

---

## 1. Visual Direction & Aesthetic Philosophy

Ruvlora's customer storefront uses a **minimal, quiet-luxury editorial aesthetic**:

- **High-key porcelain canvas (`#FDFDFD`)** that gives product photography, typography, and delicate line iconography breathing room.
- **Hairline architectural borders (`#EEEDE9` and `#A1A09C`)** with restrained corner radii (`4px` on inputs) instead of heavy shadows, gradients, or pill shapes.
- **Warm charcoal & espresso inks (`#26150E` brand mark, `#343430` UI controls, `#86837C` / `#9E9D99` muted search placeholders)** that maintain warmth without visual noise.

---

## 2. Color Tokens

| Token                        | Hex       | Usage                                                     |
| :--------------------------- | :-------- | :-------------------------------------------------------- |
| `--color-surface-background` | `#FDFDFD` | Primary storefront header & page background               |
| `--color-surface-elevated`   | `#FFFFFF` | Active inputs, dropdowns, drawers                         |
| `--color-surface-subtle`     | `#F7F6F2` | Subtle hover states & secondary containers                |
| `--color-ink-brand`          | `#26150E` | Ruvlora crest & wordmark primary ink                      |
| `--color-ink-primary`        | `#343430` | Primary UI text, item count (`3 Items`), and action icons |
| `--color-ink-secondary`      | `#6E6D68` | Secondary labels and supporting copy                      |
| `--color-ink-muted`          | `#86837C` | Search magnifying glass icon & muted accents              |
| `--color-ink-placeholder`    | `#9E9D99` | Search input placeholder (`Try Searching “liquid brun”`)  |
| `--color-border-hairline`    | `#EEEDE9` | Full-bleed header bottom divider (`1px solid`)            |
| `--color-border-input`       | `#A1A09C` | Search box resting border (`1px solid`)                   |
| `--color-border-focus`       | `#26150E` | Focused input border & keyboard focus ring                |

---

## 3. Typography

- **Primary UI Sans (`--font-sans`):** `Plus Jakarta Sans` (weights `300`, `400`, `500`, `600`, `display: swap`).
  - Clean geometric proportions with a single-story lowercase `g`, vertical `S` terminals, and open counters matching `Try Searching “liquid brun”` and `3 Items`.
- **Type Scale (Storefront Header Reference):**
  - **Search Input & Placeholder:** `15px` (`0.9375rem`), weight `400`, line-height `1.4`, color `--color-ink-placeholder` (`#9E9D99`), input text `--color-ink-primary` (`#343430`).
  - **Header Item Count (`3 Items`):** `15px` (`0.9375rem`), weight `400`, line-height `1`, `font-variant-numeric: tabular-nums`, color `--color-ink-primary` (`#343430`).

---

## 4. Layout, Spacing & Component Specs

### 4.1 Storefront Menu Header (`ruvlora-design/menu.jpg`)

Measured directly from the `2880 × 182` (`1440 × 91` CSS px @ 2x) reference:

- **Header Bar:**
  - Height: `91px` on desktop (`h-[91px]`), `72px` on mobile, full-width `bg-[#FDFDFD]` with `1px solid #EEEDE9` bottom border.
  - Inner Container: `max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-20` (`80px` horizontal padding at `1440px`).
  - Layout: 3-column balanced alignment (`grid-cols-[auto_1fr_auto]` or flex with centered search).
- **Left — Brand Identity:**
  - Official `ruvlora-logo-primary.svg` rendered at `192 × 41` px on desktop (`154 × 33` px on mobile), linking to `/`.
- **Center — Search Box:**
  - Width: `384px` (`w-full max-w-[384px]`), height: `42px` (`h-[42px]`).
  - Border & Radius: `1px solid #A1A09C`, `rounded-[4px]` (`4px` corner radius), background `#FDFDFD`.
  - Search Icon: `19px` magnifying glass positioned `19px` from the left edge, stroke `#86837C` (`1.6px` stroke width).
  - Input Padding: `pl-[45px] pr-3.5`, placeholder `Try Searching “liquid brun”`.
- **Right — Customer Actions:**
  - Aligned to the right edge (`80px` inset at `1440px`).
  - **Cart Trigger:** Displays `{count} Items` (`15px`, `#343430`) separated by `14px` (`gap-3.5`) from the custom folded-top shopping bag icon (`20 × 22` px, `1.75px` stroke).
  - **Wishlist Trigger:** Heart outline icon (`22 × 20` px, `1.75px` stroke, `#343430`), `26px` to the right of the shopping bag.
  - **Account Trigger:** User profile outline icon (`18 × 20` px, `1.75px` stroke, `#343430`), `28px` to the right of the wishlist icon.
