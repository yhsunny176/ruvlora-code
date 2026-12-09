# Policy Pages: Research Note (R3.1d)

Drafts live in `docs/policy-drafts/*.md` and are loaded into `cms_pages` as **unpublished** pages with
`pnpm --filter @ruvlora/api db:seed:policy-drafts` (`--dry-run` only validates). The script inserts
missing slugs and fills the admin's empty placeholder drafts; it never overwrites an edited or
published page. Seeded on the dev DB 2026-12-09.

**Not legal advice.** Wording is original, written for Ruvlora's operations. A Bangladeshi lawyer
should review the Terms and Privacy Policy before launch.

## How to finish (owner, Checkpoint R3)

1. In admin `/content/footer-contact`, open each page and search for `[CONFIRM:` (shown in bold).
2. Replace each marker with the real fact, or delete the sentence if it does not apply.
3. Publish. The storefront page appears after revalidation.

Totals after the owner's answers (2026-12-09): refund-returns 11, shipping-details 2,
terms-and-conditions 1, cancellation-policy 1, privacy-policy 0 markers.

## Facts taken from the code (no confirmation needed)

- BDT only, Cash on Delivery only; nothing is charged online (`orders.payment_method = 'COD'`).
- Zones (migration `0014`): Inside Dhaka (Dhaka city) ৳70; Sub Dhaka (Savar, Keraniganj, Dhamrai,
  Dohar, Nawabganj, Gazipur, Narayanganj) ৳100, 1-2 days; Outside Dhaka ৳120. Inside/Outside
  delivery days are left as `[CONFIRM]` because they are editable settings.
- Every order stays `pending` until staff confirm it by phone (`PRODUCT.md`); unreachable orders are
  cancelled; refused or returned parcels restore stock.
- Data stored: name, phone, optional email, address/district, note, coupon; order IP + user agent;
  auth IP/user agent for sign-in and reset; hashed passwords (scrypt); cart in `localStorage`.
- Fraud checks: courier delivery history looked up by phone via SmartPOS (`fraud-check` module);
  repeat offenders can be blocked (`blocked_entities`). Cloudflare Turnstile on auth forms.
- Hosting: Vercel, Supabase Postgres (ap-southeast-1, Singapore), Cloudflare R2 media. GA4/GTM only
  load when IDs are saved in SEO settings (R2.4).
- One coupon per order (`orders.coupon_id`). Admin two-factor exists.

## Industry patterns used (paraphrased, not copied)

- **Opened perfume is not returnable for change of mind**: near-universal for fragrance retailers on
  hygiene and authenticity grounds; seal or cellophane intact is the usual test.
- **Short windows for damage claims**, often with photo or unboxing video evidence; BD shops use
  around 3 days.
- **Check-at-door before paying** is standard COD practice in Bangladesh; couriers do not accept a
  return when the product seal was opened.
- **COD refunds go to mobile wallet or bank**, after the return passes a quality check.
- **Repeated parcel refusals** lead shops to ask for advance delivery charge.

## Legal context checked

- Digital Commerce Operation Guidelines 2021: release for delivery within 48 h of payment; delivery
  within 5 days in the same city, 10 days elsewhere; refund costs borne by the seller. Guidelines,
  enforceability debated. Ruvlora's 1-5 day estimates sit inside these limits.
- Consumer Rights Protection Act 2009: drafts state that the policies do not limit these rights.
- Personal Data Protection Ordinance 2025 (gazetted Nov 2025): consent or contract necessity as the
  legal basis, cross-border transfer limits, a National Data Governance Authority. The privacy
  draft names the overseas processors; a lawyer should check whether order data counts as
  "confidential" data that must be stored in Bangladesh (Supabase is in Singapore).

## Sources

- Daily Star, overview of the Digital Commerce Operation Guidelines 2021: https://www.thedailystar.net/law-our-rights/news/overview-the-digital-commerce-operation-guidelines-2021-2128871
- TBS, e-commerce must deliver within 5 days: https://www.tbsnews.net/economy/e-commerce-cos-must-deliver-products-within-5-days-268159
- Daily Star, PDPO 2025 key takeaways: https://www.thedailystar.net/tech-startup/news/bangladeshs-personal-data-protection-ordinance-2025-key-takeaways-4015401
- Mahbub & Co, PDPO 2025 highlights for businesses: https://mahbub-law.com/key-highlights-of-the-personal-data-protection-ordinance-2025-for-businesses
- Daraz BD returns and refunds: https://www.daraz.com.bd/return-policy , https://www.daraz.com.bd/refunds-policy/
- Paperfly (courier) return/refund policy: https://paperfly.com.bd/return-refund-policy/
- Aromatica (BD decants) FAQ: https://aromatica.one/faqs
- Othoba cancellation and returns: https://othoba.com/cancellation-and-returns
- FragranceNet returns: https://www.fragrancenet.com/help/returns_cancellations
- The Perfume Shop returns: https://theperfumeshop.com/returns-and-refunds
- Soghaat, opened fragrance returns explained: https://soghaat.co.uk/pages/opened-fragrance-returns-policy-explained
- Scentsplit refund policy: https://www.scentsplit.com/pages/refund-policy
