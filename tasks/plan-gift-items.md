# Implementation Plan: Gift items in admin manual orders

Status: **approved by owner 2026-12-15** (schema change OK; open questions take the recommended answers until the owner says otherwise).
Tasks: `tasks/todo-gift-items.md`.

## Overview

Staff sometimes send a free product with an order (usually a decant or tester, sometimes a full
bottle for a giveaway). Today the only workaround is a discount, which hides what happened: the
invoice shows a cheaper product, the report counts it as a discount and nobody can see later
that a gift went out. This adds a real **gift line**: a catalog variant at ৳0 that still takes
stock, shows as "Gift" everywhere the order is shown, and stays out of revenue and discount
figures.

## Architecture decisions

- **One column: `order_items.is_gift boolean not null default false`.** A gift line stores
  `unit_price = 0`, `total_price = 0`, `original_unit_price = catalog price` (its "worth").
  No new table; old orders read as `false`. Migration is additive and safe.
- **The API sets the price, never the client.** `isGift: true` on an item makes the repository
  price it at 0. The storefront checkout schema does not get `isGift` (admin schemas only).
- **A variant may appear twice: once paid, once gift** (e.g. buy 2, get 1 free). Uniqueness key
  becomes `(variantId, isGift)`. Stock is checked on the **sum** of both lines under the same
  `FOR UPDATE` lock, so it can't oversell.
- **Gifts are not a discount.** Reports and the sales-orders query skip gift lines in discount
  sums; best-seller counts (`soldQuantitySql`) skip them; Meta Purchase `contents` skip them.
  Stock movement, packing and invoices include them.
- **Order history** records gifts in the creation note ("Includes gift: 5 ml · Decant of X").

## UX design (admin `/orders/new` and `/orders/:id/edit`)

Gifts live in their own sub-section of the **Products** card, below the paid lines. Kept apart
so staff never confuse a ৳0 line with a pricing mistake, and the summary stays honest.

```
┌ Products ─────────────────────────────────────────────────────────────┐
│ [🔍 Search product, brand or SKU (2+ letters)                      ]  │
│ ┌──┐ Lattafa Khamrah            ৳2,550 each   [-] 1 [+]   ৳2,550  🗑 │
│ └──┘ 100 ml · Full · LAT-KH-100 · 4 in stock                          │
│ ───────────────────────────────────────────────────────────────────── │
│ Free gifts                                                             │
│ ┌──┐ Rasasi Hawas  [🎁 Gift]    ~~৳350~~ Free [-] 1 [+]     Free  🗑 │
│ └──┘ 5 ml · Decant · RAS-HW-5 · 12 in stock                           │
│ [🎁 + Add a free gift]                                                 │
│   Decant, tester or full bottle at ৳0. Stock still goes down.          │
└────────────────────────────────────────────────────────────────────────┘
```

- **Collapsed by default.** Only an outline button "Add a free gift" (lucide `Gift` icon) plus
  one helper line. Clicking it (`aria-expanded`) opens the same `VariantPicker` in gift mode,
  focused, placeholder "Search the gift: product, brand or SKU". The picker stays open after an
  add (staff often add 2 decants); a "Done" text button or Esc closes it.
- **Gift row = paid row layout** (same image, name, label, stepper, remove) so nothing new to
  learn, plus: a **"Gift" badge** (success tokens + icon + text, not colour alone), price shown
  as struck-through worth + "Free", line total "Free".
- **Stock shared with a paid line of the same variant:** the row says "3 left after paid line"
  and both steppers cap at the combined stock.
- **Summary panel** gets one row under Subtotal: `Free gifts · 2 items   ৳0` with a muted
  "worth ৳700" beneath. Total is unchanged by gifts.
- **Gift-only order** (giveaway winner): allowed. The Products empty-state copy changes to
  "Add a product or a free gift". Delivery charge still applies unless staff use the existing
  delivery override.
- **Locked (shipped) orders:** gift rows render read-only with the badge, like paid rows.
- **Elsewhere:** admin order detail, A4 invoice and thermal receipt list gifts after paid lines
  with "Gift" + "Free" (receipt: plain "GIFT", monochrome). Storefront `/account/orders/:id`
  shows a "Gift" pill and "Free".
- **A11y:** gift block is a `<section aria-labelledby>` with an `h3` "Free gifts"; all controls
  are buttons with labels ("Remove gift Rasasi Hawas"); badge text is read out; 44px targets on
  mobile; 320/768/1024/1440 checked in the `-r` task.

## Task list

### Phase 1: Create an order with a gift

- [x] T1: DB column + shared schema (`isGift`, uniqueness key, gift-only allowed)
- [x] T2: API creates gift lines (price 0, combined stock lock, history note, detail mapper)
- [ ] T3: Admin form: gift section, picker mode, summary row

### Checkpoint A: owner creates a real gift order in the browser

### Phase 2: Gifts everywhere the order shows

- [ ] T4: Edit order keeps and edits gifts (API + admin)
- [ ] T5: Admin order detail + invoice + thermal receipt show gifts
- [ ] T6: Storefront customer order view shows gifts
- [ ] T7: Reports, best sellers, Meta Purchase skip gift lines

### Checkpoint B: numbers check

### Phase 3: Polish

- [ ] T3-r: responsive + keyboard pass, e2e

### Checkpoint C: complete

## Risks and mitigations

| Risk                                                                              | Impact | Mitigation                                                             |
| --------------------------------------------------------------------------------- | ------ | ---------------------------------------------------------------------- |
| Same variant paid + gift oversells                                                | High   | Lock once, check summed qty; test with stock = 1                       |
| Gift worth counted as discount in reports                                         | Med    | T7 filters `is_gift`; test with a fixture order                        |
| Edit flow keys lines by `variantId` only (repo ~line 1478) and merges paid + gift | High   | T4 keys by `(variantId, isGift)`; test                                 |
| Storefront checkout accepts `isGift`                                              | High   | Field only on admin schemas; API test that checkout ignores/rejects it |

## Open questions (recommended answer in brackets)

1. Allow gift-only orders for giveaways? **[yes]**
2. Show the gift's worth to the customer on invoice and account page ("~~৳350~~ Free")? **[yes]**
3. Count gifts in best-seller "sold" numbers? **[no]**
4. Add a "Gifts given (worth ৳X)" figure to the sales report? **[later, not in this plan]**
5. Any limit on gift value or who can add gifts (e.g. staff max 1 full bottle)? **[no limit; anyone with `orders.create`]**

## Not doing

Gift message / gift wrap, "make this line a gift" toggle on paid rows, gifts at storefront
checkout, automatic gift rules (spend X get Y).
