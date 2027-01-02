import { z } from 'zod';
import { phoneNumberSchema } from './contact.schema';
import { languageSchema } from './language.schema';
import { productIdSchema } from './product.schema';

export const orderRequestIdSchema = z.uuid().brand<'OrderRequestId'>();
export type OrderRequestId = z.infer<typeof orderRequestIdSchema>;

export const telegramHandleSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/^(https?:\/\/)?(t\.me\/)?@?/i, '').toLowerCase())
  .pipe(
    z
      .string()
      .regex(
        /^[a-z][a-z0-9_]{3,30}[a-z0-9]$/,
        'A Telegram username is 5-32 characters, starts with a letter, and uses only letters, numbers and underscores',
      ),
  );

export const emailSchema = z
  .string()
  .trim()
  .max(254)
  .transform((value) => value.toLowerCase())
  .pipe(z.email('Enter a valid email address'));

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
  'preparing',
  'ready',
  'collected',
  'shipped',
  'completed',
  'expired',
  'cancelled',
]);
export type OrderStatus = z.infer<typeof orderStatusSchema>;

export const manualOrderStatusSchema = z.enum([
  'paid',
  'preparing',
  'ready',
  'collected',
  'cancelled',
]);
export type ManualOrderStatus = z.infer<typeof manualOrderStatusSchema>;

export const updateOrderStatusSchema = z.object({
  status: manualOrderStatusSchema,
  agreedTotalMinor: z.number().int().nonnegative().max(2_147_483_647).optional(),
});
export type UpdateOrderStatusPayload = z.infer<typeof updateOrderStatusSchema>;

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

export const createOrderResponseSchema = orderRequestSchema.extend({
  accessToken: z.string().min(32),
  accessTokenExpiresAt: z.iso.datetime(),
});
export type CreateOrderResponse = z.infer<typeof createOrderResponseSchema>;

export const customerOrderSchema = z.object({
  orderCode: z.string().length(6),
  referenceNumber: z.number().int().positive(),
  customerName: z.string().min(1),
  pickupTime: z.string().nullable(),
  language: languageSchema,
  itemsTotalMinor: z.number().int().nonnegative(),
  agreedTotalMinor: z.number().int().nonnegative().nullable(),
  status: orderStatusSchema,
  items: z.array(orderLineSchema).min(1),
  paidAt: z.iso.datetime().nullable(),
  preparingAt: z.iso.datetime().nullable(),
  readyAt: z.iso.datetime().nullable(),
  collectedAt: z.iso.datetime().nullable(),
  expiredAt: z.iso.datetime().nullable(),
  cancelledAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type CustomerOrder = z.infer<typeof customerOrderSchema>;

export const revokeOrderAccessResponseSchema = z.object({
  revokedCount: z.number().int().nonnegative(),
});
export type RevokeOrderAccessResponse = z.infer<typeof revokeOrderAccessResponseSchema>;

export const requestOrderLookupCodeSchema = z.object({
  email: emailSchema,
  language: languageSchema.optional(),
});
export type RequestOrderLookupCodePayload = z.infer<typeof requestOrderLookupCodeSchema>;

export const requestOrderLookupCodeResponseSchema = z.object({
  message: z.string(),
});
export type RequestOrderLookupCodeResponse = z.infer<typeof requestOrderLookupCodeResponseSchema>;

export const verifyOrderLookupCodeSchema = z.object({
  email: emailSchema,
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the 6-digit verification code'),
});
export type VerifyOrderLookupCodePayload = z.infer<typeof verifyOrderLookupCodeSchema>;

export const orderLookupSessionSchema = z.object({
  sessionToken: z.string().min(32),
  expiresAt: z.iso.datetime(),
});
export type OrderLookupSession = z.infer<typeof orderLookupSessionSchema>;

export const adminOrderSchema = orderRequestSchema.extend({
  paidAt: z.iso.datetime().nullable(),
  preparingAt: z.iso.datetime().nullable(),
  readyAt: z.iso.datetime().nullable(),
  collectedAt: z.iso.datetime().nullable(),
  expiredAt: z.iso.datetime().nullable(),
  cancelledAt: z.iso.datetime().nullable(),
  updatedAt: z.iso.datetime(),
});
export type AdminOrder = z.infer<typeof adminOrderSchema>;
