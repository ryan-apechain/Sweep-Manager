import { type Sweep, type InsertSweep, sweeps, type User, type InsertUser, users } from "@shared/schema";
import { db } from "./db";
import { eq, desc } from "drizzle-orm";
import { randomUUID } from "crypto";

export interface IStorage {
  getSweepsByWallet(walletAddress: string): Promise<Sweep[]>;
  getSweep(id: string): Promise<Sweep | undefined>;
  createSweep(sweep: InsertSweep): Promise<Sweep>;
  updateSweepStatus(id: string, status: string): Promise<Sweep | undefined>;
  updateSweepDeposit(id: string, txHash: string): Promise<Sweep | undefined>;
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
