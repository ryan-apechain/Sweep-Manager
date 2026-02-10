import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertSweepSchema } from "@shared/schema";
import { z } from "zod";
import { seedDatabase } from "./seed";
import { startSweepEngine } from "./sweep-engine";
import { getFulfillmentData, constructBatchSeaportTransaction } from "./opensea";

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
    status: z.enum(["pending", "active", "paused", "completed", "cancelled", "insufficient_funds"]),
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

      console.log(`[fulfill] Using fulfiller: ${walletAddress} (direct wallet payment)`);

      const fulfillment = await getFulfillmentData(
        purchase.orderHash,
        purchase.protocolAddress || "",
        walletAddress
      );

      if (!fulfillment || fulfillment._error) {
        if (fulfillment?._error === "not_found") {
          await storage.updatePurchaseStatus(purchaseId, "expired");
          return res.status(502).json({ message: "This listing is no longer available on OpenSea (likely already sold or cancelled)" });
        }
        return res.status(502).json({ message: "Failed to get fulfillment data from OpenSea — try again shortly" });
      }

      const txn = fulfillment?.fulfillment_data?.transaction;
      if (!txn) {
        return res.status(502).json({ message: "Fulfillment response missing transaction data — try again shortly" });
      }

      console.log(`[fulfill] Got fulfillment for purchase ${purchaseId}, target=${txn.to}, value=${txn.value}, hasData=${!!txn.data}`);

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

      const allPurchases = await storage.getQueuedPurchases(id);
      if (allPurchases.length === 0) {
        return res.json({ items: [] });
      }

      const requestedIds: string[] | undefined = req.body.purchaseIds;
      const filteredByIds = requestedIds && requestedIds.length > 0
        ? allPurchases.filter(p => requestedIds.includes(p.id))
        : allPurchases;

      const maxQty = sweep.maxQuantity || Infinity;
      const remainingSlots = Math.max(0, maxQty - sweep.itemsAcquired);
      const remainingBudget = parseFloat(sweep.totalBudget) - parseFloat(sweep.amountSpent);
      let budgetUsed = 0;
      const budgetLimited: typeof allPurchases = [];
      for (const p of filteredByIds) {
        if (budgetLimited.length >= remainingSlots) break;
        const price = parseFloat(p.price);
        if (budgetUsed + price > remainingBudget) break;
        budgetUsed += price;
        budgetLimited.push(p);
      }
      const purchases = budgetLimited;

      if (purchases.length === 0) {
        console.log(`[batch-fulfill] Sweep ${id}: budget or quantity limit reached`);
        return res.json({ items: [], totalQueued: allPurchases.length });
      }

      console.log(`[batch-fulfill] Sweep ${id}: ${allPurchases.length} queued, fulfilling ${purchases.length}, wallet=${walletAddress} (direct payment)`);

      const items: Array<{ purchaseId: string; tokenId: string; price: string; fulfillment: any }> = [];
      const errors: string[] = [];
      let expiredCount = 0;

      for (const purchase of purchases) {
        try {
          console.log(`[batch-fulfill] Fetching fulfillment for purchase ${purchase.id}, orderHash=${purchase.orderHash}`);

          const fulfillment = await getFulfillmentData(
            purchase.orderHash,
            purchase.protocolAddress || "",
            walletAddress
          );

          if (!fulfillment || fulfillment._error) {
            if (fulfillment?._error === "not_found") {
              await storage.updatePurchaseStatus(purchase.id, "expired");
              expiredCount++;
              const msg = `Token #${purchase.tokenId}: listing no longer available`;
              console.log(`[batch-fulfill] ${msg}`);
              errors.push(msg);
            } else {
              const msg = `Token #${purchase.tokenId}: temporary API error, will retry`;
              console.log(`[batch-fulfill] ${msg}`);
              errors.push(msg);
            }
            continue;
          }

          const txn = fulfillment?.fulfillment_data?.transaction;
          if (!txn || !txn.to || !txn.data) {
            const msg = `Token #${purchase.tokenId}: fulfillment missing transaction data`;
            console.log(`[batch-fulfill] ${msg}`);
            errors.push(msg);
            continue;
          }

          console.log(`[batch-fulfill] Got fulfillment for purchase ${purchase.id}, target=${txn.to}, value=${txn.value}`);
          items.push({
            purchaseId: purchase.id,
            tokenId: purchase.tokenId,
            price: purchase.price,
            fulfillment,
          });
        } catch (err: any) {
          const msg = `Purchase ${purchase.id} (token ${purchase.tokenId}): ${err.message}`;
          console.error(`[batch-fulfill] ${msg}`);
          errors.push(msg);
        }
      }

      console.log(`[batch-fulfill] Returning ${items.length} valid items out of ${purchases.length} purchases. Expired: ${expiredCount}, Errors: ${errors.length}`);

      if (items.length > 1) {
        const batchTx = constructBatchSeaportTransaction(
          items.map(item => ({
            purchaseId: item.purchaseId,
            fulfillment: item.fulfillment,
            value: item.fulfillment?.fulfillment_data?.transaction?.value?.toString() || "0",
          })),
          walletAddress
        );

        if (batchTx) {
          const batchedSet = new Set(batchTx.purchaseIds);
          const batchedItems = items.filter(i => batchedSet.has(i.purchaseId));
          const unbatchedItems = items.filter(i => !batchedSet.has(i.purchaseId));
          console.log(`[batch-fulfill] Constructed batch Seaport tx: ${batchedItems.length} batched, ${unbatchedItems.length} unbatched, target=${batchTx.to}, value=${batchTx.value}`);
          return res.json({
            mode: "batch",
            batchTransaction: batchTx,
            items: batchedItems.map(i => ({ purchaseId: i.purchaseId, tokenId: i.tokenId, price: i.price })),
            unbatchedItems: unbatchedItems.length > 0 ? unbatchedItems : undefined,
            errors: errors.length > 0 ? errors : undefined,
            expiredCount,
            totalQueued: purchases.length,
          });
        } else {
          console.log(`[batch-fulfill] Batch encoding failed, falling back to individual transactions`);
        }
      }

      res.json({ mode: "individual", items, errors: errors.length > 0 ? errors : undefined, expiredCount, totalQueued: purchases.length });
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

  return httpServer;
}
