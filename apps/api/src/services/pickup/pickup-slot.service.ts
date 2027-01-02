import { and, asc, eq, gt, lt, sql } from 'drizzle-orm';
import {
  PICKUP_TIMEZONE,
  pickupSlotListResponseSchema,
  pickupSlotSchema,
  type PickupSlot,
  type PickupSlotListResponse,
} from '@pottery/shared';
import { db } from '../../db/client';
import { pickupSlots } from '../../db/schema';
import { ConflictError, NotFoundError } from '../../errors';

export const DEFAULT_PICKUP_CUTOFF_MINUTES = 120;
export const PICKUP_BOOKING_ENABLED = false;

function toPickupSlot(row: typeof pickupSlots.$inferSelect): PickupSlot {
  const remainingPlaces = Math.max(0, row.capacity - row.reservedCount);
  return pickupSlotSchema.parse({
    id: row.id,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    capacity: row.capacity,
    remainingPlaces,
    available: row.isActive && remainingPlaces > 0,
    timezone: PICKUP_TIMEZONE,
  });
}

export async function listAvailablePickupSlots(
  now = new Date(),
  cutoffMinutes = DEFAULT_PICKUP_CUTOFF_MINUTES,
): Promise<PickupSlotListResponse> {
  const cutoff = new Date(now.getTime() + cutoffMinutes * 60 * 1000);
  const rows = await db
    .select()
    .from(pickupSlots)
    .where(and(eq(pickupSlots.isActive, true), gt(pickupSlots.startsAt, cutoff)))
    .orderBy(asc(pickupSlots.startsAt));

  return pickupSlotListResponseSchema.parse({
    bookingEnabled: PICKUP_BOOKING_ENABLED,
    cutoffMinutes,
    timezone: PICKUP_TIMEZONE,
    slots: rows.map(toPickupSlot),
  });
}

export async function reservePickupSlot(
  slotId: string,
  now = new Date(),
  cutoffMinutes = DEFAULT_PICKUP_CUTOFF_MINUTES,
): Promise<PickupSlot> {
  const cutoff = new Date(now.getTime() + cutoffMinutes * 60 * 1000);

  return db.transaction(async (tx) => {
    const [updated] = await tx
      .update(pickupSlots)
      .set({ reservedCount: sql`${pickupSlots.reservedCount} + 1` })
      .where(
        and(
          eq(pickupSlots.id, slotId),
          eq(pickupSlots.isActive, true),
          gt(pickupSlots.startsAt, cutoff),
          lt(pickupSlots.reservedCount, pickupSlots.capacity),
        ),
      )
      .returning();

    if (updated) {
      return toPickupSlot(updated);
    }

    const [existing] = await tx.select().from(pickupSlots).where(eq(pickupSlots.id, slotId));
    if (!existing) {
      throw new NotFoundError('Pickup slot', slotId);
    }

    if (!existing.isActive || existing.startsAt <= cutoff) {
      throw new ConflictError('pickupSlotId', 'This pickup slot is no longer open for booking.');
    }

    throw new ConflictError('pickupSlotId', 'This pickup slot is already full.');
  });
}

export async function releasePickupSlot(slotId: string): Promise<void> {
  await db
    .update(pickupSlots)
    .set({ reservedCount: sql`GREATEST(${pickupSlots.reservedCount} - 1, 0)` })
    .where(eq(pickupSlots.id, slotId));
}
