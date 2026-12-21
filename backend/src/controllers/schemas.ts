import { z } from 'zod';

/** Request body schemas for the API endpoints. */

export const intentSchema = z.object({
  text: z.string().max(500, 'Intent cannot exceed 500 characters.'),
});

export const structuredIntentSchema = z.object({
  rawText: z.string().max(500),
  components: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(80),
        sequence: z.number().finite(),
        themes: z.array(z.string().trim().max(80)).max(10).default([]),
      }),
    )
    .min(1)
    .max(12),
});

/** /api/bundle accepts either raw text or an already-structured intent. */
export const bundleSchema = z.union([
  z.object({ text: z.string().max(500) }),
  z.object({ intent: structuredIntentSchema }),
]);

export const crossSellSchema = z.object({
  intent: structuredIntentSchema,
});

/**
 * Checkout line item: strictly accepts only product identity + quantity.
 * Client-sent price, availability, category, name, and image are ignored.
 */
const checkoutItemSchema = z
  .object({
    productId: z.string().trim().min(1).max(160).optional(),
    id: z.string().trim().min(1).max(160).optional(),
    quantity: z.number().int().min(1).max(20).default(1),
  })
  .refine((item) => Boolean(item.productId || item.id), {
    message: 'Each item must include productId or id.',
  })
  .transform((item) => ({
    productId: (item.productId ?? item.id) as string,
    quantity: item.quantity,
  }));

export const checkoutSchema = z.object({
  items: z.array(checkoutItemSchema).min(1, 'Cart must contain at least one item.').max(50),
  paymentMethod: z.string().trim().max(80).optional(),
});

export const audioIntentSchema = z.object({
  durationMs: z.coerce.number().finite().positive().max(60000).optional(),
});

/** /api/shop, /api/quick, and /api/flash accept a capped intent and/or precomputed categories. */
export const modeSchema = z
  .object({
    intent: z.string().trim().min(1).max(200, 'Intent cannot exceed 200 characters.').optional(),
    categories: z.array(z.string().trim().min(1).max(60)).max(8, 'At most 8 categories allowed.').optional(),
  })
  .refine((v) => (v.intent && v.intent.length > 0) || (v.categories && v.categories.length > 0), {
    message: 'Provide an intent or a list of categories.',
  });

export type IntentBody = z.infer<typeof intentSchema>;
export type BundleBody = z.infer<typeof bundleSchema>;
export type CrossSellBody = z.infer<typeof crossSellSchema>;
export type CheckoutBody = z.infer<typeof checkoutSchema>;
