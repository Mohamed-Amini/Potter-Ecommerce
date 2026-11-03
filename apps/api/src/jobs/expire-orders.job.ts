import { expireUnpaidOrders } from '../services/order/expire-orders';

const EVERY_MS = 60 * 1000;

/** Runs expireUnpaidOrders once a minute, for as long as the server is up. */
export function startExpireOrdersJob(): void {
    let running = false;

    const tick = (): void => {
        // If a run is slow, skip this tick instead of starting a second one on top of it.
        if (running) return;
        running = true;

        // Nobody awaits a timer callback, so every failure is caught here and logged:
        // an uncaught rejection would shut the whole server down.
        void expireUnpaidOrders()
            .then((count) => {
                if (count > 0) console.log(`Expired ${String(count)} unpaid order(s)`);
            })
            .catch((error: unknown) => {
                console.error('Expiring unpaid orders failed', error);
            })
            .finally(() => {
                running = false;
            });
    };

    setInterval(tick, EVERY_MS);
}
