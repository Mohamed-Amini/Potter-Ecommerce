import { sql } from 'drizzle-orm';
import {
  boolean,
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
  'shipped',
  'completed',
  'expired',
  'cancelled',
]);

export const orderLanguage = pgEnum('order_language', ['en', 'ru']);

export const pickupSlots = pgTable(
  'pickup_slots',
  {
    id: id(),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
    capacity: integer('capacity').notNull(),
    reservedCount: integer('reserved_count').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: createdAt(),
  },
  (table) => [
    check('pickup_slots_end_after_start', sql`${table.endsAt} > ${table.startsAt}`),
    check('pickup_slots_capacity_positive', sql`${table.capacity} > 0`),
    check(
      'pickup_slots_reserved_within_capacity',
      sql`${table.reservedCount} >= 0 and ${table.reservedCount} <= ${table.capacity}`,
    ),
  ],
);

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
    pickupSlotId: uuid('pickup_slot_id').references(() => pickupSlots.id),
    language: orderLanguage('language').notNull().default('ru'),
    itemsTotalMinor: integer('items_total_minor').notNull(),
    agreedTotalMinor: integer('agreed_total_minor'),
    status: orderStatus('status').notNull().default('awaiting_payment'),
    paidAt: timestamp('paid_at', { withTimezone: true }),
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

export const contactMessages = pgTable('contact_messages', {
  id: id(),
  name: text('name').notNull(),
  email: varchar('email', { length: 254 }).notNull(),
  message: text('message').notNull(),
  createdAt: createdAt(),
});
