import { z } from 'zod';

export const PICKUP_TIMEZONE = 'Asia/Krasnoyarsk' as const;

export const pickupSlotIdSchema = z.uuid().brand<'PickupSlotId'>();
export type PickupSlotId = z.infer<typeof pickupSlotIdSchema>;

export const createPickupSlotSchema = z
  .object({
    startsAt: z.iso.datetime(),
    endsAt: z.iso.datetime(),
    capacity: z.number().int().positive().max(100),
  })
  .refine((slot) => new Date(slot.endsAt).getTime() > new Date(slot.startsAt).getTime(), {
    path: ['endsAt'],
    message: 'endsAt must be after startsAt',
  });
export type CreatePickupSlotPayload = z.infer<typeof createPickupSlotSchema>;

export const pickupSlotSchema = z.object({
  id: pickupSlotIdSchema,
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  capacity: z.number().int().positive(),
  remainingPlaces: z.number().int().nonnegative(),
  available: z.boolean(),
  timezone: z.literal(PICKUP_TIMEZONE),
});
export type PickupSlot = z.infer<typeof pickupSlotSchema>;

export const pickupSlotListResponseSchema = z.object({
  bookingEnabled: z.boolean(),
  cutoffMinutes: z.number().int().nonnegative(),
  timezone: z.literal(PICKUP_TIMEZONE),
  slots: z.array(pickupSlotSchema),
});
export type PickupSlotListResponse = z.infer<typeof pickupSlotListResponseSchema>;
