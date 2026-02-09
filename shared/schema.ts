import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, timestamp, numeric } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const sweepStatusEnum = ["pending", "active", "paused", "completed", "cancelled", "insufficient_funds"] as const;
export type SweepStatus = typeof sweepStatusEnum[number];

export const sweeps = pgTable("sweeps", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  walletAddress: text("wallet_address").notNull(),
  collectionAddress: text("collection_address").notNull(),
  collectionName: text("collection_name"),
  totalBudget: numeric("total_budget", { precision: 30, scale: 18 }).notNull(),
  maxPricePerItem: numeric("max_price_per_item", { precision: 30, scale: 18 }),
  maxQuantity: integer("max_quantity"),
  startTime: timestamp("start_time").notNull(),
  endTime: timestamp("end_time").notNull(),
  intervalMinutes: integer("interval_minutes").notNull().default(60),
  status: text("status").notNull().default("pending"),
  depositTxHash: text("deposit_tx_hash"),
  itemsAcquired: integer("items_acquired").notNull().default(0),
  amountSpent: numeric("amount_spent", { precision: 30, scale: 18 }).notNull().default("0"),
  lastCheckedAt: timestamp("last_checked_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertSweepSchema = createInsertSchema(sweeps).omit({
  id: true,
  createdAt: true,
  itemsAcquired: true,
  amountSpent: true,
  lastCheckedAt: true,
}).extend({
  totalBudget: z.string().min(1, "Budget is required"),
  collectionAddress: z.string().regex(/^0x[a-fA-F0-9]{40}$/, "Invalid contract address"),
  walletAddress: z.string().regex(/^0x[a-fA-F0-9]{40}$/, "Invalid wallet address"),
  startTime: z.coerce.date(),
  endTime: z.coerce.date(),
  intervalMinutes: z.number().min(1).max(10080),
  maxPricePerItem: z.string().optional().nullable(),
  maxQuantity: z.number().min(1).optional().nullable(),
  status: z.enum(sweepStatusEnum).default("pending"),
});

export type InsertSweep = z.infer<typeof insertSweepSchema>;
export type Sweep = typeof sweeps.$inferSelect;

export const sweepActivityLogs = pgTable("sweep_activity_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sweepId: varchar("sweep_id").notNull(),
  action: text("action").notNull(),
  message: text("message").notNull(),
  listingsFound: integer("listings_found").default(0),
  itemsPurchased: integer("items_purchased").default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type SweepActivityLog = typeof sweepActivityLogs.$inferSelect;

export const purchaseQueueStatusEnum = ["queued", "pending_signature", "submitted", "confirmed", "failed", "expired"] as const;
export type PurchaseQueueStatus = typeof purchaseQueueStatusEnum[number];

export const sweepPurchases = pgTable("sweep_purchases", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sweepId: varchar("sweep_id").notNull(),
  orderHash: text("order_hash").notNull(),
  tokenId: text("token_id").notNull(),
  collectionAddress: text("collection_address").notNull(),
  price: numeric("price", { precision: 30, scale: 18 }).notNull(),
  currency: text("currency").default("APE"),
  protocolAddress: text("protocol_address"),
  fulfillmentData: text("fulfillment_data"),
  status: text("status").notNull().default("queued"),
  txHash: text("tx_hash"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type SweepPurchase = typeof sweepPurchases.$inferSelect;

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
