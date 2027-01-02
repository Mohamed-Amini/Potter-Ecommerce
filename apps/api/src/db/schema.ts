import { sql } from 'drizzle-orm';
import {
  check,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

const id = () => uuid('id').primaryKey().defaultRandom();
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();

export const categories = pgTable('categories', {
  id: id(),
  slug: varchar('slug', { length: 200 }).notNull().unique(),
  name: text('name').notNull(),
});

export const products = pgTable('products', {
  id: id(),
  categoryId: uuid('category_id')
    .notNull()
    .references(() => categories.id),
  slug: varchar('slug', { length: 200 }).notNull().unique(),
  name: varchar('name', { length: 50 }).notNull(),
  description: text('description').notNull(),
  material: varchar('material', { length: 50 }).notNull(),
  sizeLabel: varchar('size_label', { length: 50 }).notNull(),
  priceMinor: integer('price_minor').notNull(),
  currency: varchar('currency', { length: 6 }).notNull().default('RUB'),
  stockCount: integer('stock_count').notNull().default(0),
  images: text('images').array().notNull(),
  createdAt: createdAt(),
});

export const orderStatus = pgEnum('order_status', [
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

export const orderLanguage = pgEnum('order_language', ['en', 'ru']);

export const orderRequests = pgTable(
  'order_requests',
  {
    id: id(),
    orderCode: varchar('order_code', { length: 6 }).notNull().unique(),
    referenceNumber: integer('reference_number').generatedAlwaysAsIdentity(),
    customerName: varchar('customer_name', { length: 100 }).notNull(),
    customerEmail: varchar('customer_email', { length: 254 }).notNull(),
    customerPhone: varchar('customer_phone', { length: 16 }).notNull(),
    customerTelegram: varchar('customer_telegram', { length: 32 }),
    note: text('note'),
    pickupTime: varchar('pickup_time', { length: 120 }),
    language: orderLanguage('language').notNull().default('ru'),
    itemsTotalMinor: integer('items_total_minor').notNull(),
    agreedTotalMinor: integer('agreed_total_minor'),
    status: orderStatus('status').notNull().default('awaiting_payment'),
    paidAt: timestamp('paid_at', { withTimezone: true }),
    preparingAt: timestamp('preparing_at', { withTimezone: true }),
    readyAt: timestamp('ready_at', { withTimezone: true }),
    collectedAt: timestamp('collected_at', { withTimezone: true }),
    expiredAt: timestamp('expired_at', { withTimezone: true }),
    shippedAt: timestamp('shipped_at', { withTimezone: true }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check(
      'order_requests_pickup_time_not_blank',
      sql`${table.pickupTime} is null or ${table.pickupTime} ~ '\\S'`,
    ),
  ],
);

export const orderRequestItems = pgTable('order_request_items', {
  id: id(),
  orderRequestId: uuid('order_request_id')
    .notNull()
    .references(() => orderRequests.id, { onDelete: 'cascade' }),
  productId: uuid('product_id')
    .notNull()
    .references(() => products.id),
  nameSnapshot: varchar('name_snapshot', { length: 50 }).notNull(),
  priceMinorSnapshot: integer('price_minor_snapshot').notNull(),
  quantity: integer('quantity').notNull().default(1),
});

export const orderAccessTokens = pgTable('order_access_tokens', {
  id: id(),
  orderRequestId: uuid('order_request_id')
    .notNull()
    .references(() => orderRequests.id, { onDelete: 'cascade' }),
  tokenHash: varchar('token_hash', { length: 64 }).notNull().unique(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  createdAt: createdAt(),
});

export const orderLookupOtps = pgTable('order_lookup_otps', {
  id: id(),
  email: varchar('email', { length: 254 }).notNull(),
  codeHash: varchar('code_hash', { length: 64 }).notNull(),
  attempts: integer('attempts').notNull().default(0),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  consumedAt: timestamp('consumed_at', { withTimezone: true }),
  createdAt: createdAt(),
});

export const orderLookupSessions = pgTable('order_lookup_sessions', {
  id: id(),
  email: varchar('email', { length: 254 }).notNull(),
  tokenHash: varchar('token_hash', { length: 64 }).notNull().unique(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  createdAt: createdAt(),
});

export const contactMessages = pgTable('contact_messages', {
  id: id(),
  name: text('name').notNull(),
  email: varchar('email', { length: 254 }).notNull(),
  message: text('message').notNull(),
  createdAt: createdAt(),
});
