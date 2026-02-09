import {
  type Sweep, type InsertSweep, sweeps,
  type User, type InsertUser, users,
  type SweepActivityLog, sweepActivityLogs,
  type SweepPurchase, sweepPurchases,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, inArray, sql } from "drizzle-orm";

export interface IStorage {
  getSweepsByWallet(walletAddress: string): Promise<Sweep[]>;
  getSweep(id: string): Promise<Sweep | undefined>;
  createSweep(sweep: InsertSweep): Promise<Sweep>;
  updateSweepStatus(id: string, status: string): Promise<Sweep | undefined>;
  updateSweepDeposit(id: string, txHash: string): Promise<Sweep | undefined>;
  getActiveSweeps(): Promise<Sweep[]>;
  updateSweepLastChecked(id: string): Promise<void>;
  updateSweepProgress(id: string, itemsAcquired: number, amountSpent: string): Promise<Sweep | undefined>;
  addActivityLog(sweepId: string, action: string, message: string, listingsFound?: number, itemsPurchased?: number): Promise<SweepActivityLog>;
  getActivityLogs(sweepId: string, limit?: number): Promise<SweepActivityLog[]>;
  createPurchase(purchase: { sweepId: string; orderHash: string; tokenId: string; collectionAddress: string; price: string; protocolAddress?: string; fulfillmentData?: string }): Promise<SweepPurchase>;
  getQueuedPurchases(sweepId: string): Promise<SweepPurchase[]>;
  updatePurchaseStatus(id: string, status: string, txHash?: string): Promise<SweepPurchase | undefined>;
  getExistingOrderHashes(sweepId: string): Promise<string[]>;
  getQueuedPurchaseCount(sweepId: string): Promise<number>;
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
}

export class DatabaseStorage implements IStorage {
  async getSweepsByWallet(walletAddress: string): Promise<Sweep[]> {
    return db.select().from(sweeps).where(eq(sweeps.walletAddress, walletAddress)).orderBy(desc(sweeps.createdAt));
  }

  async getSweep(id: string): Promise<Sweep | undefined> {
    const [sweep] = await db.select().from(sweeps).where(eq(sweeps.id, id));
    return sweep;
  }

  async createSweep(sweep: InsertSweep): Promise<Sweep> {
    const [created] = await db.insert(sweeps).values(sweep).returning();
    return created;
  }

  async updateSweepStatus(id: string, status: string): Promise<Sweep | undefined> {
    const [updated] = await db.update(sweeps).set({ status }).where(eq(sweeps.id, id)).returning();
    return updated;
  }

  async updateSweepDeposit(id: string, txHash: string): Promise<Sweep | undefined> {
    const [updated] = await db
      .update(sweeps)
      .set({ depositTxHash: txHash, status: "deposited" })
      .where(eq(sweeps.id, id))
      .returning();
    return updated;
  }

  async getActiveSweeps(): Promise<Sweep[]> {
    return db.select().from(sweeps).where(eq(sweeps.status, "active"));
  }

  async updateSweepLastChecked(id: string): Promise<void> {
    await db.update(sweeps).set({ lastCheckedAt: new Date() }).where(eq(sweeps.id, id));
  }

  async updateSweepProgress(id: string, itemsAcquired: number, amountSpent: string): Promise<Sweep | undefined> {
    const [updated] = await db.update(sweeps).set({ itemsAcquired, amountSpent }).where(eq(sweeps.id, id)).returning();
    return updated;
  }

  async addActivityLog(sweepId: string, action: string, message: string, listingsFound = 0, itemsPurchased = 0): Promise<SweepActivityLog> {
    const [log] = await db.insert(sweepActivityLogs).values({ sweepId, action, message, listingsFound, itemsPurchased }).returning();
    return log;
  }

  async getActivityLogs(sweepId: string, limit = 50): Promise<SweepActivityLog[]> {
    return db.select().from(sweepActivityLogs).where(eq(sweepActivityLogs.sweepId, sweepId)).orderBy(desc(sweepActivityLogs.createdAt)).limit(limit);
  }

  async createPurchase(purchase: { sweepId: string; orderHash: string; tokenId: string; collectionAddress: string; price: string; protocolAddress?: string; fulfillmentData?: string }): Promise<SweepPurchase> {
    const [created] = await db.insert(sweepPurchases).values(purchase).returning();
    return created;
  }

  async getQueuedPurchases(sweepId: string): Promise<SweepPurchase[]> {
    return db.select().from(sweepPurchases)
      .where(and(eq(sweepPurchases.sweepId, sweepId), inArray(sweepPurchases.status, ["queued", "pending_signature"])))
      .orderBy(sweepPurchases.createdAt);
  }

  async updatePurchaseStatus(id: string, status: string, txHash?: string): Promise<SweepPurchase | undefined> {
    const updates: any = { status };
    if (txHash) updates.txHash = txHash;
    const [updated] = await db.update(sweepPurchases).set(updates).where(eq(sweepPurchases.id, id)).returning();
    return updated;
  }

  async getExistingOrderHashes(sweepId: string): Promise<string[]> {
    const rows = await db.select({ orderHash: sweepPurchases.orderHash })
      .from(sweepPurchases)
      .where(eq(sweepPurchases.sweepId, sweepId));
    return rows.map(r => r.orderHash);
  }

  async getQueuedPurchaseCount(sweepId: string): Promise<number> {
    const rows = await db.select({ count: sql<number>`count(*)::int` })
      .from(sweepPurchases)
      .where(and(
        eq(sweepPurchases.sweepId, sweepId),
        inArray(sweepPurchases.status, ["queued", "pending_signature"])
      ));
    return rows[0]?.count ?? 0;
  }

  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }
}

export const storage = new DatabaseStorage();
