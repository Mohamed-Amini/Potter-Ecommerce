import { Elysia } from 'elysia';
import { pickupSlotListResponseSchema } from '@pottery/shared';
import { listAvailablePickupSlots } from '../services/pickup/pickup-slot.service';

export const pickupSlotsRoutes = new Elysia({ prefix: '/pickup-slots' }).get(
  '/',
  async () => listAvailablePickupSlots(),
  {
    response: {
      200: pickupSlotListResponseSchema,
    },
  },
);
