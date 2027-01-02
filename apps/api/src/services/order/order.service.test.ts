import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test';
import { eq } from 'drizzle-orm';
import { productIdSchema, type CreateOrderRequestPayload } from '@pottery/shared';
import { db } from '../../db/client';
import { categories, orderRequestItems, orderRequests, products } from '../../db/schema';
import { ConflictError, NotFoundError, OutOfStockError, ValidationError } from '../../errors';
import { createOrderRequest } from './order.service';

// ── Test data helpers ─────────────────────────────────────────────────────────

let categoryId: string;

async function addProduct(slug: string, priceMinor: number, stockCount: number) {
  const [row] = await db
    .insert(products)
    .values({
      categoryId,
      slug,
      name: slug,
      description: 'Handmade',
      material: 'Stoneware',
      sizeLabel: '320 ml',
      priceMinor,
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
    customerPhone: '+79236546020',
    customerTelegram: 'Hellokitty',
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

/** Waits for a promise that should fail, and returns what it failed with. */
async function failureOf(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('Expected this to fail, but it succeeded');
}

async function countOrders() {
  return (await db.select().from(orderRequests)).length;
}

// Every test starts from empty tables. Deleting orders also deletes their lines
// (ON DELETE CASCADE).
beforeEach(async () => {
  await db.delete(orderRequests);
  await db.delete(products);
  await db.delete(categories);
  const [category] = await db.insert(categories).values({ slug: 'mugs', name: 'Mugs' }).returning();
  if (!category) throw new Error('category insert returned no row');
  categoryId = category.id;
});

// ── The tests ─────────────────────────────────────────────────────────────────

describe('createOrderRequest', () => {
  it('saves the order, merges duplicate lines and takes the stock', async () => {
    const mug = await addProduct('mug', 160_000, 4);
    const vase = await addProduct('vase', 620_000, 1);

    const { order, lines } = await createOrderRequest(
      basket([mug.id, 1], [mug.id, 1], [vase.id, 1]),
    );

    // 2 mugs × 1 600 ₽ + 1 vase × 6 200 ₽ = 9 400 ₽
    expect(order.itemsTotalMinor).toBe(940_000);
    expect(order.referenceNumber).toBeGreaterThan(0);
    expect(order.customerEmail).toBe('masha@example.com');
    expect(order.pickupTime).toBeNull();
    expect(order.language).toBe('ru');

    // The two mug lines became one line with quantity 2.
    expect(lines).toHaveLength(2);
    const savedLines = await db
      .select()
      .from(orderRequestItems)
      .where(eq(orderRequestItems.orderRequestId, order.id));
    expect(savedLines).toHaveLength(2);
    expect(savedLines.find((line) => line.productId === mug.id)).toMatchObject({
      quantity: 2,
      nameSnapshot: 'mug',
      priceMinorSnapshot: 160_000,
    });

    expect(await stockOf(mug.id)).toBe(2);
    expect(await stockOf(vase.id)).toBe(0);
  });

  it('saves pickupTime and language when provided', async () => {
    const mug = await addProduct('mug', 160_000, 4);

    const { order } = await createOrderRequest({
      ...basket([mug.id, 1]),
      pickupTime: 'Sat, 16 Jan · 12:00–13:00',
      language: 'en',
    });

    expect(order.pickupTime).toBe('Sat, 16 Jan · 12:00–13:00');
    expect(order.language).toBe('en');

    const [savedOrder] = await db
      .select({
        pickupTime: orderRequests.pickupTime,
        language: orderRequests.language,
      })
      .from(orderRequests)
      .where(eq(orderRequests.id, order.id));
    expect(savedOrder).toEqual({
      pickupTime: 'Sat, 16 Jan · 12:00–13:00',
      language: 'en',
    });
  });

  it('rejects a basket with too little stock, lists every problem, and saves nothing', async () => {
    const mug = await addProduct('mug', 160_000, 2);
    const vase = await addProduct('vase', 620_000, 0);

    const error = await failureOf(createOrderRequest(basket([mug.id, 5], [vase.id, 1])));

    expect(error).toBeInstanceOf(OutOfStockError);
    expect(error).toMatchObject({
      issues: [
        { path: 'items.0.quantity', message: 'Only 2 left' },
        { path: 'items.1.quantity', message: 'Only 0 left' },
      ],
    });

    expect(await countOrders()).toBe(0);
    expect(await stockOf(mug.id)).toBe(2);
  });

  it('rejects a product that does not exist', async () => {
    const missing = '99999999-9999-4999-8999-999999999999';

    const error = await failureOf(createOrderRequest(basket([missing, 1])));

    expect(error).toBeInstanceOf(NotFoundError);
    expect(await countOrders()).toBe(0);
  });

  it('never sells the last piece twice when two orders arrive at the same moment', async () => {
    const vase = await addProduct('vase', 620_000, 1);

    const results = await Promise.allSettled([
      createOrderRequest(basket([vase.id, 1])),
      createOrderRequest(basket([vase.id, 1])),
    ]);

    const won = results.filter((result) => result.status === 'fulfilled');
    const lost = results.filter((result) => result.status === 'rejected');
    expect(won).toHaveLength(1);
    expect(lost).toHaveLength(1);
    expect(lost[0]?.reason).toBeInstanceOf(OutOfStockError);

    expect(await stockOf(vase.id)).toBe(0);
    expect(await countOrders()).toBe(1);
  });

  describe('when an order code is already taken', () => {
    // A fake generator hands out codes from a list, so a collision can be forced.
    const codesInOrder = (...codes: string[]) => {
      let next = 0;
      return () => codes[next++] ?? 'ZZZZZZ';
    };

    it('tries again with a new code and saves the order', async () => {
      const mug = await addProduct('mug', 160_000, 4);
      await createOrderRequest(basket([mug.id, 1]), { generateCode: codesInOrder('ABCDEF') });

      const { order } = await createOrderRequest(basket([mug.id, 1]), {
        generateCode: codesInOrder('ABCDEF', 'GHJKMN'),
      });

      expect(order.orderCode).toBe('GHJKMN');
      expect(await countOrders()).toBe(2);
      expect(await stockOf(mug.id)).toBe(2);
    });

    it('gives up after 3 attempts and leaves nothing behind', async () => {
      const mug = await addProduct('mug', 160_000, 4);
      await createOrderRequest(basket([mug.id, 1]), { generateCode: codesInOrder('ABCDEF') });

      const error = await failureOf(
        createOrderRequest(basket([mug.id, 1]), { generateCode: () => 'ABCDEF' }),
      );

      expect(error).toBeInstanceOf(Error);
      expect(await countOrders()).toBe(1);
      expect(await stockOf(mug.id)).toBe(3);
    });
  });

  describe('when the stock runs out after the check but before the order is saved', () => {
    // Simulates another customer buying the vase in the gap between the stock
    // check and the transaction, so the failure happens INSIDE the transaction,
    // after the mug has already been taken.
    let restoreTransaction: (() => void) | undefined;
    afterEach(() => restoreTransaction?.());

    it('undoes everything: no order, no lines, and the mug goes back on the shelf', async () => {
      const mug = await addProduct('mug', 160_000, 4);
      const vase = await addProduct('vase', 620_000, 1);

      const realTransaction = db.transaction.bind(db);
      const spy = spyOn(db, 'transaction').mockImplementation(async (work) => {
        await db.update(products).set({ stockCount: 0 }).where(eq(products.id, vase.id));
        return realTransaction(work);
      });
      restoreTransaction = () => {
        spy.mockRestore();
      };

      const error = await failureOf(createOrderRequest(basket([mug.id, 1], [vase.id, 1])));

      expect(error).toBeInstanceOf(OutOfStockError);
      expect(error).toMatchObject({
        issues: [{ path: 'items.1.quantity', message: 'vase has just sold out' }],
      });

      expect(await countOrders()).toBe(0);
      expect(await db.select().from(orderRequestItems)).toHaveLength(0);
      expect(await stockOf(mug.id)).toBe(4);
    });
  });
});

describe('createOrderRequest under concurrent orders', () => {
  it('saves every order when baskets list the same pieces in opposite order', async () => {
    const mug = await addProduct('mug', 160_000, 1_000);
    const vase = await addProduct('vase', 620_000, 1_000);

    const orders = Array.from({ length: 20 }, (_, index) =>
      index % 2 === 0
        ? createOrderRequest(basket([mug.id, 1], [vase.id, 1]))
        : createOrderRequest(basket([vase.id, 1], [mug.id, 1])),
    );
    const results = await Promise.allSettled(orders);

    expect(results.filter((result) => result.status === 'rejected')).toEqual([]);
    expect(await stockOf(mug.id)).toBe(980);
    expect(await stockOf(vase.id)).toBe(980);
  });
});

describe('createOrderRequest retries and total limits', () => {
  it('replays the original order on sequential retry even after the last piece is sold out', async () => {
    const vase = await addProduct('vase', 620_000, 1);

    const first = await createOrderRequest(basket([vase.id, 1]), {
      idempotencyKey: 'retry-seq-1',
    });
    const second = await createOrderRequest(basket([vase.id, 1]), {
      idempotencyKey: 'retry-seq-1',
    });

    expect(first.replayed).toBe(false);
    expect(second.replayed).toBe(true);
    expect(second.order.id).toBe(first.order.id);
    expect(second.order.orderCode).toBe(first.order.orderCode);
    expect(await stockOf(vase.id)).toBe(0);
    expect(await countOrders()).toBe(1);
  });

  it('deduplicates simultaneous double submits on the last piece and reserves stock once', async () => {
    const vase = await addProduct('vase', 620_000, 1);

    const [first, second] = await Promise.all([
      createOrderRequest(basket([vase.id, 1]), { idempotencyKey: 'retry-race-1' }),
      createOrderRequest(basket([vase.id, 1]), { idempotencyKey: 'retry-race-1' }),
    ]);

    expect(first.order.id).toBe(second.order.id);
    expect([first.replayed, second.replayed].sort()).toEqual([false, true]);
    expect(await stockOf(vase.id)).toBe(0);
    expect(await countOrders()).toBe(1);
  });

  it('rejects reusing an idempotency key with a different payload', async () => {
    const mug = await addProduct('mug', 160_000, 4);

    await createOrderRequest(basket([mug.id, 1]), { idempotencyKey: 'retry-diff-1' });
    const error = await failureOf(
      createOrderRequest(basket([mug.id, 2]), { idempotencyKey: 'retry-diff-1' }),
    );

    expect(error).toBeInstanceOf(ConflictError);
    expect(error).toMatchObject({ field: 'Idempotency-Key' });
    expect(await stockOf(mug.id)).toBe(3);
    expect(await countOrders()).toBe(1);
  });

  it('stores totals above PG integer max in bigint without overflow', async () => {
    const sculpture = await addProduct('sculpture', 1_500_000_000, 3);

    const { order } = await createOrderRequest(basket([sculpture.id, 2]));

    expect(order.itemsTotalMinor).toBe(3_000_000_000);
    expect(await stockOf(sculpture.id)).toBe(1);
  });

  it('rejects an order whose total exceeds the configured storage limit', async () => {
    const mug = await addProduct('mug', 160_000, 4);

    const error = await failureOf(
      createOrderRequest(basket([mug.id, 2]), { maxTotalMinor: 300_000 }),
    );

    expect(error).toBeInstanceOf(ValidationError);
    expect(error).toMatchObject({
      issues: [{ path: 'items', message: 'Order total exceeds the maximum supported amount.' }],
    });
    expect(await countOrders()).toBe(0);
    expect(await stockOf(mug.id)).toBe(4);
  });
});
