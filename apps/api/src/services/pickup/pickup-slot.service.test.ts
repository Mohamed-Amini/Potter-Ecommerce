import { beforeEach, describe, expect, it } from 'bun:test';
import { eq } from 'drizzle-orm';
import { app } from '../../app';
import { db } from '../../db/client';
import { orderRequests, pickupSlots } from '../../db/schema';
import { ConflictError, NotFoundError } from '../../errors';
import {
  listAvailablePickupSlots,
  releasePickupSlot,
  reservePickupSlot,
} from './pickup-slot.service';

async function failureOf(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('Expected this to fail, but it succeeded');
}

async function createSlot(hoursFromNow: number, capacity: number) {
  const startsAt = new Date(Date.now() + hoursFromNow * 60 * 60 * 1000);
  const endsAt = new Date(startsAt.getTime() + 60 * 60 * 1000);
  const [slot] = await db.insert(pickupSlots).values({ startsAt, endsAt, capacity }).returning();
  if (!slot) throw new Error('slot insert returned no row');
  return slot;
}

beforeEach(async () => {
  await db.delete(orderRequests);
  await db.delete(pickupSlots);
});

describe('scheduled pickup slots contract', () => {
  it('allows only one customer to win the last place when two reserve concurrently', async () => {
    const slot = await createSlot(6, 1);

    const results = await Promise.allSettled([
      reservePickupSlot(slot.id),
      reservePickupSlot(slot.id),
    ]);

    const won = results.filter((r) => r.status === 'fulfilled');
    const lost = results.filter((r) => r.status === 'rejected');
    expect(won).toHaveLength(1);
    expect(lost).toHaveLength(1);
    expect(lost[0]?.reason).toBeInstanceOf(ConflictError);
    expect(lost[0]?.reason).toMatchObject({ field: 'pickupSlotId' });

    const [saved] = await db.select().from(pickupSlots).where(eq(pickupSlots.id, slot.id));
    expect(saved?.reservedCount).toBe(1);

    await releasePickupSlot(slot.id);
    const [afterRelease] = await db.select().from(pickupSlots).where(eq(pickupSlots.id, slot.id));
    expect(afterRelease?.reservedCount).toBe(0);
  });

  it('rejects slots inside the cutoff window and unknown slot IDs', async () => {
    const tooSoon = await createSlot(1, 3);
    const error = await failureOf(reservePickupSlot(tooSoon.id));
    expect(error).toBeInstanceOf(ConflictError);

    const missing = await failureOf(reservePickupSlot('00000000-0000-4000-8000-000000000099'));
    expect(missing).toBeInstanceOf(NotFoundError);
  });

  it('lists upcoming slots past cutoff via GET /pickup-slots with bookingEnabled false', async () => {
    await createSlot(1, 2);
    const openSlot = await createSlot(8, 3);

    const res = await app.handle(new Request('http://localhost/pickup-slots'));
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      bookingEnabled: boolean;
      timezone: string;
      slots: { id: string; capacity: number; remainingPlaces: number; available: boolean }[];
    };
    expect(body.bookingEnabled).toBe(false);
    expect(body.timezone).toBe('Asia/Krasnoyarsk');
    expect(body.slots).toHaveLength(1);
    expect(body.slots[0]).toMatchObject({
      id: openSlot.id,
      capacity: 3,
      remainingPlaces: 3,
      available: true,
    });

    const listed = await listAvailablePickupSlots();
    expect(listed.slots).toHaveLength(1);
  });
});
