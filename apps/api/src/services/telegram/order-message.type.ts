import type { orderRequests, products } from '../../db/schema';

export type OrderForTgMessage = Pick<
  typeof orderRequests.$inferSelect,
  | 'referenceNumber'
  | 'customerPhone'
  | 'customerTelegram'
  | 'customerEmail'
  | 'itemsTotalMinor'
  | 'customerName'
  | 'pickupTime'
  | 'language'
>;

export interface LineForTgMessage {
  product: Pick<typeof products.$inferSelect, 'name' | 'priceMinor'>;
  quantity: number;
}
