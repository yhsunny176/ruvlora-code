import { z } from 'zod';

/** Events the browser may report. Purchase is absent on purpose: only the API sends it. */
const META_EVENT_ID_PREFIX = {
  PageView: 'pv',
  ViewContent: 'vc',
  Search: 'sr',
  AddToCart: 'atc',
  InitiateCheckout: 'ic',
} as const;

export type MetaBrowserEventName = keyof typeof META_EVENT_ID_PREFIX;

export const metaEventIdPrefix = (name: MetaBrowserEventName): string => META_EVENT_ID_PREFIX[name];

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const contentId = z.string().min(1).max(64);
const money = z.number().nonnegative().max(10_000_000);

/** content_ids are variant UUIDs (Phase 1 decision). */
export const MetaCustomDataSchema = z
  .object({
    currency: z.literal('BDT'),
    value: money.positive(),
    content_type: z.literal('product'),
    content_ids: z.array(contentId).max(50),
    contents: z
      .array(
        z
          .object({ id: contentId, quantity: z.number().int().min(1).max(999), item_price: money })
          .partial({ item_price: true })
          .strict(),
      )
      .max(50),
    num_items: z.number().int().min(0).max(9999),
    search_string: z.string().max(200),
  })
  .partial()
  .strict();

export const MetaBrowserEventSchema = z
  .object({
    event_name: z.enum(
      Object.keys(META_EVENT_ID_PREFIX) as [MetaBrowserEventName, ...MetaBrowserEventName[]],
    ),
    event_id: z.string().max(80),
    event_source_url: z
      .string()
      .max(2048)
      .regex(/^https?:\/\//i),
    custom_data: MetaCustomDataSchema.optional(),
  })
  .strict()
  .refine(
    (e) => new RegExp(`^${META_EVENT_ID_PREFIX[e.event_name]}_${UUID}$`, 'i').test(e.event_id),
    { message: 'event_id does not match event_name', path: ['event_id'] },
  );

export type MetaCustomData = z.infer<typeof MetaCustomDataSchema>;
export type MetaBrowserEvent = z.infer<typeof MetaBrowserEventSchema>;
