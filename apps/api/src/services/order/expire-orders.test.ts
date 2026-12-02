import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test';
import { eq } from 'drizzle-orm';
import { productIdSchema, type CreateOrderRequestPayload } from '@pottery/shared';
import { db } from '../../db/client';
import { categories, orderRequests, products } from '../../db/schema';
import { createOrderRequest } from './order.service';
import { expireUnpaidOrders, HOLD_MINUTES } from './expire-orders';

// ── Test data helpers ─────────────────────────────────────────────────────────

let categoryId: string;

async function addProduct(slug: string, stockCount: number) {
  const [row] = await db
    .insert(products)
    .values({
      categoryId,
      slug,
      name: slug,
      description: 'Handmade',
      material: 'Stoneware',
      sizeLabel: '320 ml',
      priceMinor: 160_000,
      stockCount,
      images: ['https://example.com/a.jpg'],
    })
    .returning();
  if (!row) throw new Error('product insert returned no row');
  return row;
}

function basket(...items: [productId: string, quantity: number][]): CreateOrderRequestPayload {
  return {
    customerName: 'Masha',
    customerEmail: 'masha@example.com',
    customerPhone: '+79161234567',
    items: items.map(([productId, quantity]) => ({
      productId: productIdSchema.parse(productId),
      quantity,
    })),
  };
}

async function stockOf(productId: string) {
  const [row] = await db
    .select({ stockCount: products.stockCount })
    .from(products)
    .where(eq(products.id, productId));
  return row?.stockCount;
}

async function statusOf(orderId: string) {
  const [row] = await db
    .select({ status: orderRequests.status, expiredAt: orderRequests.expiredAt })
    .from(orderRequests)
    .where(eq(orderRequests.id, orderId));
  return row;
}

const minutes = (count: number) => count * 60 * 1000;
/** A moment well past the hold time, so any order created now counts as stale. */
const afterHold = () => new Date(Date.now() + minutes(HOLD_MINUTES + 60));

beforeEach(async () => {
  await db.delete(orderRequests);
  await db.delete(products);
  await db.delete(categories);
  const [category] = await db.insert(categories).values({ slug: 'mugs', name: 'Mugs' }).returning();
  if (!category) throw new Error('category insert returned no row');
  categoryId = category.id;
});

// ── The tests ─────────────────────────────────────────────────────────────────

describe('expireUnpaidOrders', () => {
  it('expires an order that waited past the hold time and gives its stock back', async () => {
    const mug = await addProduct('mug', 4);
    const vase = await addProduct('vase', 1);
    const { order } = await createOrderRequest(basket([mug.id, 2], [vase.id, 1]));
    expect(await stockOf(mug.id)).toBe(2);
    expect(await stockOf(vase.id)).toBe(0);

    const expired = await expireUnpaidOrders(afterHold());

    expect(expired).toBe(1);
    const row = await statusOf(order.id);
    expect(row?.status).toBe('expired');
    expect(row?.expiredAt).not.toBeNull();
    expect(await stockOf(mug.id)).toBe(4);
    expect(await stockOf(vase.id)).toBe(1);
  });

  it('leaves an order alone while it is still inside the hold time', async () => {
    const mug = await addProduct('mug', 4);
    const { order } = await createOrderRequest(basket([mug.id, 2]));

    // Just before the hold runs out.
    const almost = new Date(Date.now() + minutes(HOLD_MINUTES - 5));
    const expired = await expireUnpaidOrders(almost);

    expect(expired).toBe(0);
    expect((await statusOf(order.id))?.status).toBe('awaiting_payment');
    expect(await stockOf(mug.id)).toBe(2);
  });

  it('never expires a paid order or takes its stock back', async () => {
    const mug = await addProduct('mug', 4);
    const { order } = await createOrderRequest(basket([mug.id, 2]));
    await db
      .update(orderRequests)
      .set({ status: 'paid', paidAt: new Date() })
      .where(eq(orderRequests.id, order.id));

    const expired = await expireUnpaidOrders(afterHold());

    expect(expired).toBe(0);
    expect((await statusOf(order.id))?.status).toBe('paid');
    expect(await stockOf(mug.id)).toBe(2);
  });

  it('returns the stock only once, even if run again', async () => {
    const mug = await addProduct('mug', 4);
    await createOrderRequest(basket([mug.id, 2]));

    expect(await expireUnpaidOrders(afterHold())).toBe(1);
    expect(await expireUnpaidOrders(afterHold())).toBe(0);

    expect(await stockOf(mug.id)).toBe(4);
  });

  it('returns the stock only once when two runs happen at the same moment', async () => {
    const mug = await addProduct('mug', 4);
    await createOrderRequest(basket([mug.id, 2]));

    const counts = await Promise.all([
      expireUnpaidOrders(afterHold()),
      expireUnpaidOrders(afterHold()),
    ]);

    // One run wins the order, the other finds nothing left to do.
    expect(counts[0] + counts[1]).toBe(1);
    expect(await stockOf(mug.id)).toBe(4);
  });

  describe('when a payment arrives after the order was found but before it is updated', () => {
    // This is the dangerous moment. The job has already listed the order as stale; a
    // payment lands; only the `status = 'awaiting_payment'` guard in the UPDATE keeps
    // the job from expiring a paid order and handing its stock back.
    let restoreTransaction: (() => void) | undefined;
    afterEach(() => restoreTransaction?.());

    it('leaves the order paid and does not give its stock back', async () => {
      const mug = await addProduct('mug', 4);
      const { order } = await createOrderRequest(basket([mug.id, 2]));

      const realTransaction = db.transaction.bind(db);
      const spy = spyOn(db, 'transaction').mockImplementation(async (work) => {
        await db
          .update(orderRequests)
          .set({ status: 'paid', paidAt: new Date() })
          .where(eq(orderRequests.id, order.id));
        return realTransaction(work);
      });
      restoreTransaction = () => {
        spy.mockRestore();
      };

      const expired = await expireUnpaidOrders(afterHold());

      expect(expired).toBe(0);
      expect((await statusOf(order.id))?.status).toBe('paid');
      expect(await stockOf(mug.id)).toBe(2);
    });
  });
});
