import { and, eq, lt, sql } from 'drizzle-orm';
import { db } from '../../db/client';
import { orderRequestItems, orderRequests, products } from '../../db/schema';

// How long an unpaid order holds its stock. 24 hours while payment is manual
// (Alina sends the link in the chat); 15 minutes once YooKassa confirms
// payments automatically.
export const HOLD_MINUTES = 24 * 60;

/**
 * Expires every order that has waited for payment longer than HOLD_MINUTES and
 * gives its stock back. Returns how many orders were expired.
 *
 * `now` is a parameter so a test can pass a time in the future instead of waiting.
 */
export async function expireUnpaidOrders(now = new Date()): Promise<number> {
    // The moment HOLD_MINUTES before now. getTime() is in milliseconds.
    const cutoff = new Date(now.getTime() - HOLD_MINUTES * 60 * 1000);

    const staleOrders = await db
        .select({ id: orderRequests.id })
        .from(orderRequests)
        .where(and(eq(orderRequests.status, 'awaiting_payment'), lt(orderRequests.createdAt, cutoff)));

    let expiredCount = 0;

    // for…of and not forEach: there is an await inside, and forEach would not wait for it.
    for (const { id } of staleOrders) {
        // One transaction per order: the status change and the stock return succeed
        // together or not at all, and one failing order can't block the others.
        const wasExpired = await db.transaction(async (tx) => {
            // The guard `status = 'awaiting_payment'` is what makes this safe. If a payment
            // marked the order paid in the meantime, or another copy of this job got here
            // first, this changes 0 rows and we must NOT give the stock back.
            const updated = await tx
                .update(orderRequests)
                .set({ status: 'expired', expiredAt: now, updatedAt: now })
                .where(and(eq(orderRequests.id, id), eq(orderRequests.status, 'awaiting_payment')))
                .returning({ id: orderRequests.id });

            if (updated.length === 0) return false;

            const lines = await tx
                .select({ productId: orderRequestItems.productId, quantity: orderRequestItems.quantity })
                .from(orderRequestItems)
                .where(eq(orderRequestItems.orderRequestId, id));

            for (const line of lines) {
                await tx
                    .update(products)
                    .set({ stockCount: sql`${products.stockCount} + ${line.quantity}` })
                    .where(eq(products.id, line.productId));
            }

            return true;
        });

        if (wasExpired) expiredCount++;
    }

    return expiredCount;
}
