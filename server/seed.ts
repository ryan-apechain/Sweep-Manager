import { db } from "./db";
import { sweeps } from "@shared/schema";
import { sql } from "drizzle-orm";

export async function seedDatabase() {
  const existing = await db.select({ count: sql<number>`count(*)` }).from(sweeps);
  if (existing[0].count > 0) {
    return;
  }

  const demoWallet = "0x742d35Cc6634C0532925a3b844Bc9e7595f2bD18";
  const now = new Date();

  await db.insert(sweeps).values([
    {
      walletAddress: demoWallet,
      collectionAddress: "0xBC4CA0EdA7647A8aB7C2061c2E118A18a936f13D",
      collectionName: "ApeChain Founders",
      totalBudget: "5000",
      maxPricePerItem: "250",
      maxQuantity: 25,
      startTime: new Date(now.getTime() - 2 * 60 * 60 * 1000),
      endTime: new Date(now.getTime() + 22 * 60 * 60 * 1000),
      intervalMinutes: 30,
      status: "active",
      depositTxHash: "0xa1b2c3d4e5f6789012345678901234567890abcdef1234567890abcdef123456",
      itemsAcquired: 7,
      amountSpent: "1425.50",
    },
    {
      walletAddress: demoWallet,
      collectionAddress: "0x60E4d786628Fea6478F785A6d7e704777c86a7c6",
      collectionName: "Jungle Mutants",
      totalBudget: "10000",
      maxPricePerItem: "500",
      maxQuantity: 50,
      startTime: new Date(now.getTime() + 4 * 60 * 60 * 1000),
      endTime: new Date(now.getTime() + 52 * 60 * 60 * 1000),
      intervalMinutes: 60,
      status: "deposited",
      depositTxHash: "0xf6e5d4c3b2a10987654321098765432109876543210fedcba9876543210fedcba",
      itemsAcquired: 0,
      amountSpent: "0",
    },
    {
      walletAddress: demoWallet,
      collectionAddress: "0xED5AF388653567Af2F388E6224dC7C4b3241C544",
      collectionName: "Portal Gems",
      totalBudget: "2000",
      maxQuantity: 10,
      startTime: new Date(now.getTime() - 48 * 60 * 60 * 1000),
      endTime: new Date(now.getTime() - 24 * 60 * 60 * 1000),
      intervalMinutes: 120,
      status: "completed",
      depositTxHash: "0x1234abcd5678ef901234abcd5678ef901234abcd5678ef901234abcd5678ef90",
      itemsAcquired: 10,
      amountSpent: "1850.75",
    },
    {
      walletAddress: demoWallet,
      collectionAddress: "0x23581767a106ae21c074b2276D25e5C3e136a68b",
      collectionName: "Chain Runners",
      totalBudget: "3000",
      maxPricePerItem: "150",
      startTime: new Date(now.getTime() + 24 * 60 * 60 * 1000),
      endTime: new Date(now.getTime() + 72 * 60 * 60 * 1000),
      intervalMinutes: 15,
      status: "pending",
      itemsAcquired: 0,
      amountSpent: "0",
    },
    {
      walletAddress: demoWallet,
      collectionAddress: "0x49cF6f5d44E70224e2E23fDcdd2C053F30aDA28B",
      collectionName: "Vine Spirits",
      totalBudget: "8000",
      maxPricePerItem: "400",
      maxQuantity: 30,
      startTime: new Date(now.getTime() - 10 * 60 * 60 * 1000),
      endTime: new Date(now.getTime() + 14 * 60 * 60 * 1000),
      intervalMinutes: 60,
      status: "paused",
      depositTxHash: "0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890",
      itemsAcquired: 4,
      amountSpent: "1200.00",
    },
  ]);

  console.log("Seed data inserted successfully");
}
