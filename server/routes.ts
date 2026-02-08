import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertSweepSchema } from "@shared/schema";
import { z } from "zod";
import { seedDatabase } from "./seed";
import { startSweepEngine } from "./sweep-engine";
import { getFulfillmentData } from "./opensea";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  await seedDatabase().catch((err) => console.error("Seed error:", err));

  startSweepEngine();

  app.get("/api/sweeps/:walletAddress", async (req, res) => {
    try {
      const { walletAddress } = req.params;
      const sweeps = await storage.getSweepsByWallet(walletAddress);
      res.json(sweeps);
    } catch (error) {
      console.error("Error fetching sweeps:", error);
      res.status(500).json({ message: "Failed to fetch sweeps" });
    }
  });

  app.get("/api/sweeps/detail/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const sweep = await storage.getSweep(id);
      if (!sweep) {
        return res.status(404).json({ message: "Sweep not found" });
      }
      res.json(sweep);
    } catch (error) {
      console.error("Error fetching sweep:", error);
      res.status(500).json({ message: "Failed to fetch sweep" });
    }
  });

  app.post("/api/sweeps", async (req, res) => {
    try {
      const parsed = insertSweepSchema.parse(req.body);
      const sweep = await storage.createSweep(parsed);
      res.status(201).json(sweep);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors.map(e => e.message).join(", ") });
      }
      console.error("Error creating sweep:", error);
      res.status(500).json({ message: "Failed to create sweep" });
    }
  });

  const statusUpdateSchema = z.object({
    status: z.enum(["pending", "deposited", "active", "paused", "completed", "cancelled"]),
  });

  app.patch("/api/sweeps/:id/status", async (req, res) => {
    try {
      const { id } = req.params;
      const parsed = statusUpdateSchema.parse(req.body);
      const sweep = await storage.updateSweepStatus(id, parsed.status);
      if (!sweep) {
        return res.status(404).json({ message: "Sweep not found" });
      }
      res.json(sweep);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors.map(e => e.message).join(", ") });
      }
      console.error("Error updating sweep:", error);
      res.status(500).json({ message: "Failed to update sweep" });
    }
  });

  app.post("/api/sweeps/:id/deposit", async (req, res) => {
    try {
      const { id } = req.params;
      const { txHash } = req.body;
      if (!txHash) {
        return res.status(400).json({ message: "Transaction hash is required" });
      }
      const sweep = await storage.updateSweepDeposit(id, txHash);
      if (!sweep) {
        return res.status(404).json({ message: "Sweep not found" });
      }
      res.json(sweep);
    } catch (error) {
      console.error("Error recording deposit:", error);
      res.status(500).json({ message: "Failed to record deposit" });
    }
  });

  app.get("/api/sweeps/:id/activity", async (req, res) => {
    try {
      const { id } = req.params;
      const limit = parseInt(req.query.limit as string) || 50;
      const logs = await storage.getActivityLogs(id, limit);
      res.json(logs);
    } catch (error) {
      console.error("Error fetching activity:", error);
      res.status(500).json({ message: "Failed to fetch activity" });
    }
  });

  app.get("/api/sweeps/:id/purchases", async (req, res) => {
    try {
      const { id } = req.params;
      const purchases = await storage.getQueuedPurchases(id);
      res.json(purchases);
    } catch (error) {
      console.error("Error fetching purchases:", error);
      res.status(500).json({ message: "Failed to fetch purchases" });
    }
  });

  app.post("/api/sweeps/:id/purchases/:purchaseId/fulfill", async (req, res) => {
    try {
      const { id, purchaseId } = req.params;
      const { walletAddress } = req.body;

      if (!walletAddress) {
        return res.status(400).json({ message: "Wallet address required" });
      }

      const sweep = await storage.getSweep(id);
      if (!sweep) {
        return res.status(404).json({ message: "Sweep not found" });
      }

      if (sweep.walletAddress.toLowerCase() !== walletAddress.toLowerCase()) {
        return res.status(403).json({ message: "Not authorized" });
      }

      const purchases = await storage.getQueuedPurchases(id);
      const purchase = purchases.find(p => p.id === purchaseId);
      if (!purchase) {
        return res.status(404).json({ message: "Purchase not found or already processed" });
      }

      const fulfillment = await getFulfillmentData(
        purchase.orderHash,
        purchase.protocolAddress || "",
        walletAddress
      );

      if (!fulfillment) {
        await storage.updatePurchaseStatus(purchaseId, "failed");
        return res.status(502).json({ message: "Failed to get fulfillment data from OpenSea" });
      }

      await storage.updatePurchaseStatus(purchaseId, "pending_signature");

      res.json({ fulfillment, purchaseId });
    } catch (error) {
      console.error("Error getting fulfillment:", error);
      res.status(500).json({ message: "Failed to get fulfillment data" });
    }
  });

  app.post("/api/sweeps/:id/purchases/batch-fulfill", async (req, res) => {
    try {
      const { id } = req.params;
      const { walletAddress, contractAddress: clientContractAddress } = req.body;

      if (!walletAddress) {
        return res.status(400).json({ message: "Wallet address required" });
      }

      const sweep = await storage.getSweep(id);
      if (!sweep) {
        return res.status(404).json({ message: "Sweep not found" });
      }

      if (sweep.walletAddress.toLowerCase() !== walletAddress.toLowerCase()) {
        return res.status(403).json({ message: "Not authorized" });
      }

      const purchases = await storage.getQueuedPurchases(id);
      if (purchases.length === 0) {
        return res.json({ items: [] });
      }

      const escrowAddress = clientContractAddress || process.env.ESCROW_CONTRACT_ADDRESS;
      const fulfillerAddr = escrowAddress || walletAddress;

      const items: Array<{ purchaseId: string; tokenId: string; price: string; fulfillment: any }> = [];

      for (const purchase of purchases) {
        try {
          const fulfillment = await getFulfillmentData(
            purchase.orderHash,
            purchase.protocolAddress || "",
            fulfillerAddr
          );

          if (fulfillment?.fulfillment_data?.transaction) {
            items.push({
              purchaseId: purchase.id,
              tokenId: purchase.tokenId,
              price: purchase.price,
              fulfillment,
            });
          } else {
            console.log(`[opensea] Fulfillment missing transaction data for purchase ${purchase.id}, skipping (stays queued)`);
          }
        } catch (err: any) {
          console.error(`[opensea] Fulfillment error for purchase ${purchase.id}: ${err.message}`);
        }
      }

      res.json({ items });
    } catch (error) {
      console.error("Error in batch fulfillment:", error);
      res.status(500).json({ message: "Failed to process batch fulfillment" });
    }
  });

  app.post("/api/sweeps/:id/purchases/:purchaseId/complete", async (req, res) => {
    try {
      const { id, purchaseId } = req.params;
      const { txHash, status, walletAddress } = req.body;

      if (!walletAddress) {
        return res.status(400).json({ message: "Wallet address required" });
      }

      const sweep = await storage.getSweep(id);
      if (!sweep) {
        return res.status(404).json({ message: "Sweep not found" });
      }

      if (sweep.walletAddress.toLowerCase() !== walletAddress.toLowerCase()) {
        return res.status(403).json({ message: "Not authorized" });
      }

      const validStatuses = ["confirmed", "failed"];
      if (!validStatuses.includes(status)) {
        return res.status(400).json({ message: "Invalid status" });
      }

      const purchase = await storage.updatePurchaseStatus(
        purchaseId,
        status,
        txHash
      );

      if (!purchase) {
        return res.status(404).json({ message: "Purchase not found" });
      }

      if (status === "confirmed" && txHash) {
        const newItemsAcquired = sweep.itemsAcquired + 1;
        const purchasePrice = parseFloat(purchase.price);
        const newAmountSpent = (parseFloat(sweep.amountSpent) + purchasePrice).toString();
        await storage.updateSweepProgress(id, newItemsAcquired, newAmountSpent);

        await storage.addActivityLog(
          id,
          "purchased",
          `Purchased token #${purchase.tokenId} for ${purchasePrice.toFixed(4)} APE (tx: ${txHash?.slice(0, 10)}...)`,
          0,
          1
        );

        if (sweep.maxQuantity && newItemsAcquired >= sweep.maxQuantity) {
          await storage.updateSweepStatus(id, "completed");
          await storage.addActivityLog(id, "completed", `Target quantity of ${sweep.maxQuantity} items reached.`);
        }
      } else if (status === "failed") {
        await storage.addActivityLog(
          id,
          "failed",
          `Purchase of token #${purchase.tokenId} failed.`
        );
      }

      res.json(purchase);
    } catch (error) {
      console.error("Error completing purchase:", error);
      res.status(500).json({ message: "Failed to complete purchase" });
    }
  });

  let contractAddress: string | null = process.env.ESCROW_CONTRACT_ADDRESS || null;
  let contractAddressLocked = !!contractAddress;

  app.get("/api/contract-address", (_req, res) => {
    res.json({ contractAddress, locked: contractAddressLocked });
  });

  app.post("/api/contract-address", (req, res) => {
    if (contractAddressLocked) {
      return res.status(403).json({ message: "Contract address is permanently set and cannot be changed." });
    }
    const { address } = req.body;
    if (!address || !/^0x[a-fA-F0-9]{40}$/.test(address)) {
      return res.status(400).json({ message: "Invalid contract address" });
    }
    contractAddress = address;
    contractAddressLocked = true;
    res.json({ contractAddress, locked: true });
  });

  return httpServer;
}
