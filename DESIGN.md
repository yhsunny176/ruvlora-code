---
name: Ruvlora Admin — Apothecary Formulation Dossier
description: High-contrast fragrance compounding ledger and Cash-on-Delivery verification desk for Ruvlora Bangladesh operations.
colors:
  surface-canvas: '#f8f5f0'
  surface-linen: '#f1ece2'
  surface-paper: '#fcfbf8'
  surface-elevated: '#ffffff'
  ink-espresso: '#26150e'
  ink-walnut: '#5e4d44'
  ink-muted: '#7c6a5e'
  accent-amber: '#9a5b13'
  accent-amber-deep: '#7d470c'
  accent-amber-wash: '#f6ead8'
  border-ledger: '#ded5c5'
  border-strong: '#c6b9a3'
  status-warning-bg: '#faeed7'
  status-warning-ink: '#7c4306'
  status-warning-border: '#dfb97c'
  status-success-bg: '#e3f3ea'
  status-success-ink: '#135c37'
  status-success-border: '#8fc8a9'
  status-info-bg: '#e6eef7'
  status-info-ink: '#1c4a7e'
  status-info-border: '#9dbbe0'
  status-danger-bg: '#fae6e4'
  status-danger-ink: '#8f1d18'
  status-danger-border: '#e09c98'
typography:
  headline:
    fontFamily: 'Plus Jakarta Sans, ui-sans-serif, system-ui, sans-serif'
    fontSize: '1.25rem'
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: '-0.015em'
  title:
    fontFamily: 'Plus Jakarta Sans, ui-sans-serif, system-ui, sans-serif'
    fontSize: '1rem'
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: '-0.01em'
  body:
    fontFamily: 'Plus Jakarta Sans, ui-sans-serif, system-ui, sans-serif'
    fontSize: '0.875rem'
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: '0em'
  label:
    fontFamily: 'Plus Jakarta Sans, ui-sans-serif, system-ui, sans-serif'
    fontSize: '0.75rem'
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: '0em'
  mono:
    fontFamily: 'JetBrains Mono, ui-monospace, SFMono-Regular, monospace'
    fontSize: '0.75rem'
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: '0em'
rounded:
  xs: '2px'
  sm: '4px'
  md: '6px'
  lg: '8px'
spacing:
  xs: '4px'
  sm: '8px'
  md: '16px'
  lg: '24px'
  xl: '32px'
components:
  button-primary:
    backgroundColor: '{colors.accent-amber}'
    textColor: '{colors.surface-paper}'
    rounded: '{rounded.md}'
    padding: '6px 14px'
    height: '36px'
  button-primary-hover:
    backgroundColor: '{colors.accent-amber-deep}'
  button-espresso:
    backgroundColor: '{colors.ink-espresso}'
    textColor: '{colors.surface-paper}'
    rounded: '{rounded.md}'
    padding: '6px 14px'
    height: '36px'
  button-outline:
    backgroundColor: '{colors.surface-paper}'
    textColor: '{colors.ink-espresso}'
    rounded: '{rounded.md}'
    padding: '6px 14px'
    height: '36px'
  button-danger:
    backgroundColor: '{colors.status-danger-bg}'
    textColor: '{colors.status-danger-ink}'
    rounded: '{rounded.md}'
    padding: '6px 14px'
    height: '36px'
  badge-pending:
    backgroundColor: '{colors.status-warning-bg}'
    textColor: '{colors.status-warning-ink}'
    rounded: '{rounded.sm}'
    padding: '2px 8px'
  badge-confirmed:
    backgroundColor: '{colors.status-success-bg}'
    textColor: '{colors.status-success-ink}'
    rounded: '{rounded.sm}'
    padding: '2px 8px'
  badge-code:
    backgroundColor: '{colors.surface-linen}'
    textColor: '{colors.ink-espresso}'
    typography: '{typography.mono}'
    rounded: '{rounded.sm}'
    padding: '2px 8px'
  input-field:
    backgroundColor: '{colors.surface-paper}'
    textColor: '{colors.ink-espresso}'
    rounded: '{rounded.md}'
    padding: '6px 12px'
    height: '36px'
---

# Design System: Ruvlora Admin — Apothecary Formulation Dossier

## Overview

**Creative North Star: "The Apothecary Formulation Dossier"**

Ruvlora's administrative surface (`apps/admin`) operates as a precision fragrance compounding ledger and Cash-on-Delivery (COD) verification desk for a small Bangladeshi operations team (`owner`, `manager`, `staff`). Drawing from traditional fragrance house batch-control dossiers and bonded stock ledgers, the interface pairs warm unbleached cotton and linen grounds with the deep espresso rosewood ink (`{colors.ink-espresso}`) of the official Ruvlora crest and wordmark (`/logo/ruvlora-logo-primary.svg`).

Because Bangladeshi COD fulfillment depends on calling every customer before confirming an order and preventing return-to-origin (RTO) losses, operational scanability outranks ornament. Surfaces remain light-first and glare-resistant for bright office monitors and mobile staff verifying orders over 4G on 360px smartphone viewports. Every order number (`RL-YYYYMMDD-XXXX`), fragrance variant SKU (`DIOR-SAV-EDP-100`), `+880` tap-to-call link, and Bangladeshi Taka (`৳`) figure is set in tabular numerals inside crisp ruled ledger cells.

The system explicitly rejects generic indigo-on-slate SaaS templates, floating decorative metric cards, and gilded luxury storefront theatrics that slow down daily order verification.

**Key Characteristics:**

- Warm unbleached cotton canvas (`{colors.surface-canvas}`) and linen rail (`{colors.surface-linen}`) that eliminate white-screen glare while keeping contrast above WCAG 2.2 AA thresholds.
- Ruvlora Espresso Rosewood (`{colors.ink-espresso}`) as the authoritative primary ink, taken directly from the official brand SVG mark.
- Burnished Amber Resin (`{colors.accent-amber}`) reserved strictly for primary interactive actions, active queue triggers, and keyboard focus rings.
- Ruled 1px ledger borders (`{colors.border-ledger}` and `{colors.border-strong}`) that divide work areas cleanly without nested cards or heavy drop shadows.
- Dual-format operational responsiveness: dense ruled tables on desktop viewports and thumb-reachable tap-to-call cards with a persistent 4-item bottom bar on 360px phones.

## Colors

The palette follows a Restrained operational strategy: warm paper neutrals derived from fragrance compounding stock, deep espresso ink from the Ruvlora brand mark, one amber resin action accent, and four semantic verification state families.

### Primary

- **Amber Resin** (`{colors.accent-amber}`): Primary action buttons ("Start Call Queue", "Confirm Order"), tap-to-call phone links, and active keyboard focus rings.
- **Deep Burnished Amber** (`{colors.accent-amber-deep}`): Hover and active state for primary buttons and interactive borders.
- **Amber Resin Wash** (`{colors.accent-amber-wash}`): Text selection highlight and subtle active row tint.

### Secondary

- **Ruvlora Espresso Ink** (`{colors.ink-espresso}`): Primary typographic ink, brand logo fill, table headers, BDT currency totals, and secondary high-authority actions ("Packing Slip").
- **Roast Walnut Ink** (`{colors.ink-walnut}`): Secondary labels, table column headings, delivery zone metadata, and inactive navigation items.
- **Aged Cork Muted Ink** (`{colors.ink-muted}`): Input placeholders, relative timestamps, and helper captions.

### Neutral

- **Unbleached Cotton Canvas** (`{colors.surface-canvas}`): Main application background and table row hover surface.
- **Warm Linen Rail** (`{colors.surface-linen}`): Left navigation sidebar, table header strips, code badges, and disabled field backgrounds.
- **Crisp Parchment Sheet** (`{colors.surface-paper}`): Primary data table sheets, form inputs, top header bar, and active navigation items.
- **Ruled Ledger Hairline** (`{colors.border-ledger}`): Standard 1px cell dividers, table row rules, and section borders.
- **Reinforced Dossier Rule** (`{colors.border-strong}`): Outer container borders for primary operational sheets and form input strokes.

### Tertiary

- **Pending Verification Amber** (`{colors.status-warning-bg}` / `{colors.status-warning-ink}` / `{colors.status-warning-border}`): Pending COD orders awaiting phone confirmation and retry-call counters.
- **Confirmed Emerald Ink** (`{colors.status-success-bg}` / `{colors.status-success-ink}` / `{colors.status-success-border}`): Phone-verified COD orders, TOTP MFA verification indicators, and healthy stock badges.
- **Dispatched Courier Slate-Blue** (`{colors.status-info-bg}` / `{colors.status-info-ink}` / `{colors.status-info-border}`): Shipped parcels with courier tracking notes.
- **RTO & Low-Stock Crimson** (`{colors.status-danger-bg}` / `{colors.status-danger-ink}` / `{colors.status-danger-border}`): Cancelled or returned orders, duplicate-order suspicion flags, blocklist matches, and low/out-of-stock variant alerts.

### Named Rules

**The Action-Only Amber Rule.** `{colors.accent-amber}` appears only on elements the admin can press or focus (primary buttons, `tel:` links, active nav indicators, focus rings). Never spend it on decorative backgrounds or static headings.

**The Non-Color State Rule.** Every status badge pairs its semantic tint (`pending`, `confirmed`, `shipped`, `danger`) with an explicit text label and a leading vector icon so order state is unmistakable under glare or color-vision deficiency.

## Typography

**Display Font:** Plus Jakarta Sans (with `ui-sans-serif, system-ui, sans-serif` fallback)
**Body Font:** Plus Jakarta Sans (with `ui-sans-serif, system-ui, sans-serif` fallback)
**Label/Mono Font:** JetBrains Mono (with `ui-monospace, SFMono-Regular, monospace` fallback)

**Character:** A single high-legibility neo-grotesk workhorse (`Plus Jakarta Sans`) carries headings, navigation, form controls, and prose without decorative serif distraction, while `JetBrains Mono` locks order numbers, SKUs, Bangladesh phone numbers, and BDT currency figures to a strict tabular grid.

### Hierarchy

- **Headline** (`{typography.headline}` — 600 weight, 1.25rem / 20px, 1.3 line-height): Page title in the top workspace header bar (one `h1` per screen).
- **Title** (`{typography.title}` — 600 weight, 1rem / 16px, 1.4 line-height): Ledger section titles and dialog headers (`h2`, `h3`).
- **Body** (`{typography.body}` — 400/500 weight, 0.875rem / 14px, 1.5 line-height): Default table cell copy, customer names, delivery addresses, and form input values (65–75ch max measure for prose notes).
- **Label** (`{typography.label}` — 600 weight, 0.75rem / 12px, 1.35 line-height): Table column headers, sidebar group labels, and button text.
- **Mono** (`{typography.mono}` — 500/600 weight, 0.75rem / 12px, 1.4 line-height, `tabular-nums`): Order numbers (`RL-20261123-0041`), variant SKUs (`DIOR-SAV-EDP-100`), normalized phones (`+880 1712-345678`), call age (`18h`), and BDT amounts (`৳16,580`).

### Named Rules

**The Tabular Taka & SKU Rule.** All BDT prices (`৳1,250`), stock counts, call attempt counters, timestamps, phone numbers, and SKUs must render with `font-variant-numeric: tabular-nums` (and `JetBrains Mono` for identifiers and currency totals) so vertical columns align digit-for-digit.

**The Self-Sufficient Heading Rule.** Headings never carry an uppercase eyebrow or kicker label above them. The section heading (`h1`, `h2`, `h3`) states the operational job directly.

## Layout

The admin workspace uses a fixed structural shell built for two real operating environments:

1. **Desktop Operations (`lg: 1024px+`):** A persistent 248px warm-linen left navigation rail (`{colors.surface-linen}`) paired with a fluid main workspace (`max-width: 1400px`) padded on an 8px spatial scale (`16px` mobile, `24px` desktop).
2. **Mobile COD Verification (`360px–1023px`):** The left sidebar collapses into a fixed 4-item bottom navigation bar (`Dashboard · Orders · Queue · More`), and data tables transform into full-width ruled card lists with large one-tap `tel:+880...` buttons.

Work areas divide via 1px continuous ruled hairlines (`{colors.border-ledger}`) inside unified parchment sheets (`{colors.surface-paper}`) rather than grids of floating cards.

## Elevation & Depth

Depth is conveyed primarily through **tonal paper layering** (`{colors.surface-linen}` sidebar → `{colors.surface-canvas}` ground → `{colors.surface-paper}` active ledger sheet) and crisp 1px borders (`{colors.border-ledger}` and `{colors.border-strong}`). Shadows are subtle, warm-tinted with `{colors.ink-espresso}` rather than pure black, and reserved for active sheets and floating overlays.

### Shadow Vocabulary

- **Sheet Resting Elevation** (`box-shadow: 0 2px 8px rgba(38, 21, 14, 0.06)`): Applied to primary ledger sheets and the active navigation item in the sidebar.
- **Popover & Dialog Elevation** (`box-shadow: 0 8px 24px rgba(38, 21, 14, 0.12)`): Applied to status transition dialogs, side sheets, and dropdown menus.

### Named Rules

**The Ruled Ledger Over Floating Cards Rule.** Group related metrics or queue gates inside a single bordered sheet divided by 1px internal hairlines (`divide-x` / `divide-y` with `{colors.border-ledger}`) rather than spawning separate drop-shadowed cards.

## Shapes

Corners are crisp and utilitarian so dense tables and form grids align cleanly:

- **Micro Badges & Scrollbars (`{rounded.sm}` — 4px):** Status badges, SKU code pills, and scrollbar thumbs.
- **Interactive Controls (`{rounded.md}` — 6px):** Buttons, text inputs, select triggers, and sidebar navigation links.
- **Ledger Sheets & Dialogs (`{rounded.lg}` — 8px):** Outer ledger containers, the COD Call Verification Strip, and modal/sheet panels.
- **Full Borders Only:** Containers use complete 1px perimeter borders (`{colors.border-ledger}` or `{colors.border-strong}`). One-sided accent bars on rounded containers are prohibited.

## Components

### Buttons

Fast, tactile 36px (`h-9`) default height (`32px` compact `sm` inside table rows) with 150ms color transitions and a 2px offset `{colors.accent-amber}` focus ring.

- **Shape:** Sharp operational corners (`{rounded.md}` / 6px).
- **Primary (`button-primary`):** `{colors.accent-amber}` background with `{colors.surface-paper}` text and `{colors.accent-amber-deep}` 1px border; darkens to `{colors.accent-amber-deep}` on hover. Used for the primary screen action ("Start Call Queue", "Verify").
- **Espresso (`button-espresso`):** `{colors.ink-espresso}` background with `{colors.surface-paper}` text; shifts to `{colors.ink-walnut}` on hover. Used for secondary authoritative actions ("Packing Slip", "Save Product").
- **Outline (`button-outline`):** `{colors.surface-paper}` background with 1px `{colors.border-strong}` border and `{colors.ink-espresso}` text; shifts to `{colors.surface-linen}` on hover. Used for row-level `tel:` call buttons and filter triggers.
- **Danger (`button-danger`):** `{colors.status-danger-bg}` background with `{colors.status-danger-ink}` text and `{colors.status-danger-border}` border. Used for order cancellation, return restock, and blocklist actions.

### Chips

Compact status and identifier badges with 1px borders and leading 12px/14px vector icons.

- **Style:** `{rounded.sm}` (4px) radius, `2px 8px` padding, 12px medium tabular text.
- **State:** `pending` (amber tint + clock icon), `confirmed` (emerald tint + check/truck icon), `shipped` (slate-blue tint), `danger` (crimson tint + alert icon), and `code` (`{colors.surface-linen}` ground + `JetBrains Mono` 11px for SKUs and order prefixes).

### Cards / Containers

Unified parchment ledger sheets rather than decorative cards.

- **Corner Style:** `{rounded.lg}` (8px) on outer section sheets; `0px` on internal divided cells.
- **Background:** `{colors.surface-paper}` body with `{colors.surface-linen}` header bands.
- **Shadow Strategy:** `0 2px 8px rgba(38, 21, 14, 0.06)` on outer sheets; flat inside.
- **Border:** 1px solid `{colors.border-strong}` outer perimeter; 1px solid `{colors.border-ledger}` internal dividers.
- **Internal Padding:** `16px` (`{spacing.md}`) for gate cells and mobile cards; `10px 16px` for table cells.

### Inputs / Fields

High-contrast form controls built for rapid keyboard entry and barcode/SKU pasting.

- **Style:** 36px height, `{rounded.md}` (6px) radius, 1px solid `{colors.border-strong}` over `{colors.surface-paper}`, `{colors.ink-espresso}` text, `{colors.ink-muted}` placeholder.
- **Focus:** 2px solid `{colors.accent-amber}` focus ring with border shifting to `{colors.accent-amber}`.
- **Error / Disabled:** Disabled fields shift to `{colors.surface-linen}` at 60% opacity; invalid fields take `{colors.status-danger-border}` with an explicit recovery message below.

### Navigation

Role-filtered navigation (`owner`, `manager`, `staff`) where forbidden destinations are hidden rather than disabled.

- **Desktop Sidebar:** 248px fixed left rail on `{colors.surface-linen}` headed by `/logo/ruvlora-logo-primary.svg`. Active route wears a `{colors.surface-paper}` pill with 1px `{colors.border-strong}` border, `{colors.accent-amber}` icon, and 600 weight `{colors.ink-espresso}` label.
- **Mobile Bottom Bar:** Fixed bottom bar on `{colors.surface-paper}` with 1px top `{colors.border-strong}` rule and four thumb targets (`Dashboard`, `Orders`, `Queue`, `More`).

### COD Call Verification & Dispatch Strip

The signature operational component at the top of the dashboard and order workspace. A 3-cell ruled horizontal ledger (`Pending Phone Verification`, `Confirmed & Ready to Pack`, `Low-Stock Perfume SKUs`) that pairs live queue counts, oldest unverified order age, total BDT cash-to-collect, and direct action links in a single 5-second scan.

## Do's and Don'ts

### Do:

- **Do** render the official Ruvlora logo from `/logo/ruvlora-logo-primary.svg` in `{colors.ink-espresso}` on light parchment or linen surfaces.
- **Do** format every Bangladeshi Taka amount with `formatBdt()` (`৳1,250`, no `.00` decimals unless non-zero) and every customer phone number with `formatBdPhone()` (`+880 1XXX-XXXXXX`) wrapped in a clickable `tel:` link.
- **Do** pair every order or stock status badge with both a text label and a vector icon (`Clock`, `CheckCircle2`, `Truck`, `AlertTriangle`).
- **Do** keep Orders, Order Detail, and the Call Queue 100% operable on a 360px mobile viewport via the responsive card list and bottom navigation bar.
- **Do** theme browser defaults (`::selection`, `caret-color`, scrollbars, `:focus-visible`, and `tabular-nums`) using the CSS custom properties in `apps/admin/src/app/globals.css`.

### Don't:

- **Don't** place uppercase kicker or eyebrow labels above headings (`h1`, `h2`, `h3`).
- **Don't** use one-sided colored border stripes (`border-l-4`) on rounded containers, hard offset shadows (`4px 4px 0`), or nested cards.
- **Don't** use optimistic UI updates for order status transitions or inventory stock adjustments; always wait for the NestJS transactional response.
- **Don't** expose revenue totals to `staff` role sessions or show navigation links for routes the current role cannot access.
