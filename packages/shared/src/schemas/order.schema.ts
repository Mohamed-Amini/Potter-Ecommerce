import { z } from 'zod';
import { emailSchema, phoneNumberSchema, telegramHandleSchema } from './contact.schema';
import { languageSchema } from './language.schema';
import { productIdSchema } from './product.schema';

export { emailSchema, telegramHandleSchema };

export const orderRequestIdSchema = z.uuid().brand<'OrderRequestId'>();
export type OrderRequestId = z.infer<typeof orderRequestIdSchema>;

export const pickupTimeSchema = z
  .string()
  .trim()
  .max(500)
  .transform((value) => value.replace(/\s+/g, ' '))
  .pipe(z.string().min(1, 'Enter a pickup time').max(120));

export const orderLineInputSchema = z.object({
  productId: productIdSchema,
  quantity: z.number().int().positive().max(99),
});
export type OrderLineInput = z.infer<typeof orderLineInputSchema>;

export const createOrderRequestSchema = z.object({
  customerName: z.string().trim().min(1).max(100),
  customerEmail: emailSchema,
  customerPhone: phoneNumberSchema,
  customerTelegram: telegramHandleSchema.optional(),
  note: z.string().trim().max(1000).optional(),
  pickupTime: pickupTimeSchema.optional(),
  language: languageSchema.optional(),
  items: z.array(orderLineInputSchema).min(1).max(50),
});
export type CreateOrderRequestPayload = z.infer<typeof createOrderRequestSchema>;

export const orderStatusSchema = z.enum([
  'awaiting_payment',
  'paid',
  'shipped',
  'completed',
  'expired',
  'cancelled',
]);
export type OrderStatus = z.infer<typeof orderStatusSchema>;

export const orderLineSchema = z.object({
  productId: productIdSchema,
  name: z.string().min(1),
  priceMinor: z.number().int().nonnegative(),
  quantity: z.number().int().positive(),
});
export type OrderLine = z.infer<typeof orderLineSchema>;

export const orderRequestSchema = z.object({
  id: orderRequestIdSchema,
  orderCode: z.string().length(6),
  referenceNumber: z.number().int().positive(),
  customerName: z.string().min(1),
  customerEmail: emailSchema,
  customerPhone: phoneNumberSchema,
  customerTelegram: telegramHandleSchema.nullable(),
  note: z.string().nullable(),
  pickupTime: z.string().nullable(),
  language: languageSchema,
  itemsTotalMinor: z.number().int().nonnegative(),
  agreedTotalMinor: z.number().int().nonnegative().nullable(),
  status: orderStatusSchema,
  items: z.array(orderLineSchema).min(1),
  createdAt: z.iso.datetime(),
});
export type OrderRequest = z.infer<typeof orderRequestSchema>;
