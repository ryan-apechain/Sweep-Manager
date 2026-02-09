import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertSweepSchema } from "@shared/schema";
import { z } from "zod";
import { seedDatabase } from "./seed";
import { startSweepEngine } from "./sweep-engine";
import { getFulfillmentData } from "./opensea";
import { ethers } from "ethers";
import { SEAPORT_ABI } from "./seaport-abi";

const seaportInterface = new ethers.Interface(SEAPORT_ABI as unknown as any[]);

function sanitizeInputData(value: any): any {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') return value;
  if (Array.isArray(value)) return value.map(sanitizeInputData);
  if (typeof value === 'object') {
    if ('type' in value && value.type === 'BigNumber' && 'hex' in value) return value.hex;
    if ('hex' in value && typeof value.hex === 'string' && Object.keys(value).length <= 2) return value.hex;
    const result: Record<string, any> = {};
    for (const [k, v] of Object.entries(value)) {
      result[k] = sanitizeInputData(v);
    }
    return result;
  }
  return value;
}

function extractFunctionName(fnSig: string): string {
  const match = fnSig.match(/^(\w+)\s*\(/);
  return match ? match[1] : fnSig;
}

function orderParamsByAbi(fragment: ethers.FunctionFragment, inputData: Record<string, any>): any[] {
  const ordered: any[] = [];
  for (const input of fragment.inputs) {
    const paramName = input.name;
    if (paramName in inputData) {
      ordered.push(inputData[paramName]);
    } else {
      const keys = Object.keys(inputData);
      const idx = fragment.inputs.indexOf(input);
      if (idx < keys.length) {
        ordered.push(inputData[keys[idx]]);
      } else {
        ordered.push(undefined);
      }
    }
  }
  return ordered;
}

function tryEncodeCalldata(fnSig: string, inputData: any): string | null {
  const fnName = extractFunctionName(fnSig);
  const sanitized = sanitizeInputData(inputData);

  console.log(`[encode] Function: ${fnName}, input_data keys: ${JSON.stringify(Object.keys(inputData))}`);

  try {
    const fragment = seaportInterface.getFunction(fnName);
    if (!fragment) {
      console.log(`[encode] Function ${fnName} not found in Seaport ABI`);
      return null;
    }

    const orderedParams = orderParamsByAbi(fragment, sanitized);
    console.log(`[encode] Ordered ${orderedParams.length} params by ABI for ${fnName}: ${fragment.inputs.map(i => i.name).join(', ')}`);

    try {
      const encoded = seaportInterface.encodeFunctionData(fragment, orderedParams);
      console.log(`[encode] SUCCESS via Seaport ABI (name-ordered): ${fnName} (selector: ${encoded.slice(0, 10)}, length: ${encoded.length})`);
      return encoded;
    } catch (e: any) {
      console.log(`[encode] Seaport ABI name-ordered failed for ${fnName}: ${e.message?.slice(0, 200)}`);
    }

    try {
      const arrayParams = orderedParams.map(v => structToArray(v));
      const encoded = seaportInterface.encodeFunctionData(fragment, arrayParams);
      console.log(`[encode] SUCCESS via Seaport ABI (name-ordered + array-converted): ${fnName} (selector: ${encoded.slice(0, 10)})`);
      return encoded;
    } catch (e: any) {
      console.log(`[encode] Seaport ABI name-ordered + array-convert failed for ${fnName}: ${e.message?.slice(0, 200)}`);
    }

    const fallbackValues = Object.values(sanitized);
    try {
      const encoded = seaportInterface.encodeFunctionData(fragment, fallbackValues);
      console.log(`[encode] SUCCESS via Seaport ABI (Object.values fallback): ${fnName} (selector: ${encoded.slice(0, 10)})`);
      return encoded;
    } catch (e: any) {
      console.log(`[encode] Seaport ABI Object.values fallback failed: ${e.message?.slice(0, 200)}`);
    }
  } catch (e: any) {
    console.log(`[encode] Seaport ABI lookup failed for ${fnName}: ${e.message?.slice(0, 200)}`);
  }

  return null;
}

function structToArray(value: any): any {
  if (value === null || value === undefined) return value;
  if (typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(structToArray);
  return Object.values(value).map(structToArray);
}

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
      const { walletAddress, contractAddress: clientContract } = req.body;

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

      const escrowAddress = clientContract || process.env.ESCROW_CONTRACT_ADDRESS || null;
      const fulfillerForOpenSea = escrowAddress || walletAddress;
      console.log(`[fulfill] Using fulfiller: ${fulfillerForOpenSea} (escrow is msg.sender for zone validation)`);

      const fulfillment = await getFulfillmentData(
        purchase.orderHash,
        purchase.protocolAddress || "",
        fulfillerForOpenSea
      );

      if (!fulfillment) {
        await storage.updatePurchaseStatus(purchaseId, "failed");
        return res.status(502).json({ message: "Failed to get fulfillment data from OpenSea" });
      }

      const txn = fulfillment?.fulfillment_data?.transaction;

      if (txn?.input_data && escrowAddress && walletAddress.toLowerCase() !== escrowAddress.toLowerCase()) {
        const recipientKey = Object.keys(txn.input_data).find((k: string) => k.toLowerCase() === 'recipient');
        if (recipientKey) {
          const oldRecipient = txn.input_data[recipientKey];
          txn.input_data[recipientKey] = walletAddress;
          console.log(`[fulfill] Modified recipient: ${oldRecipient} -> ${walletAddress}`);
        }
      }

      if (txn && txn.input_data && txn.function) {
        console.log(`[fulfill] Encoding calldata. fn=${(txn.function as string).slice(0, 80)}, input_data keys=${JSON.stringify(Object.keys(txn.input_data))}`);
        const encoded = tryEncodeCalldata(txn.function as string, txn.input_data);
        if (encoded) {
          txn.data = encoded;
          console.log(`[fulfill] Encoded calldata successfully (${encoded.slice(0, 20)}...)`);
        } else {
          console.log(`[fulfill] Server encoding failed, passing raw input_data to client for encoding`);
        }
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

      const escrowAddress = clientContractAddress || process.env.ESCROW_CONTRACT_ADDRESS || null;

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

      const maxQty = sweep.maxQuantity || Infinity;
      const remainingSlots = Math.max(0, maxQty - sweep.itemsAcquired);
      const remainingBudget = parseFloat(sweep.totalBudget) - parseFloat(sweep.amountSpent);
      let budgetUsed = 0;
      const budgetLimited: typeof allPurchases = [];
      for (const p of allPurchases) {
        if (budgetLimited.length >= remainingSlots) break;
        const price = parseFloat(p.price);
        if (budgetUsed + price > remainingBudget) break;
        budgetUsed += price;
        budgetLimited.push(p);
      }
      const purchases = budgetLimited;

      if (purchases.length === 0) {
        console.log(`[batch-fulfill] Sweep ${id}: max quantity already reached (acquired: ${sweep.itemsAcquired}, max: ${maxQty})`);
        return res.json({ items: [], totalQueued: allPurchases.length });
      }

      console.log(`[batch-fulfill] Sweep ${id}: ${allPurchases.length} queued, fulfilling ${purchases.length} (max: ${maxQty}, acquired: ${sweep.itemsAcquired}), walletAddress=${walletAddress}, escrow=${escrowAddress}`);

      const items: Array<{ purchaseId: string; tokenId: string; price: string; fulfillment: any }> = [];
      const errors: string[] = [];

      for (const purchase of purchases) {
        try {
          console.log(`[batch-fulfill] Fetching fulfillment for purchase ${purchase.id}, orderHash=${purchase.orderHash}, protocolAddress=${purchase.protocolAddress}`);

          const fulfillerForOpenSea = escrowAddress || walletAddress;
          console.log(`[batch-fulfill] Using fulfiller: ${fulfillerForOpenSea} (escrow is msg.sender for Seaport zone validation, recipient will be set to ${walletAddress})`);

          const fulfillment = await getFulfillmentData(
            purchase.orderHash,
            purchase.protocolAddress || "",
            fulfillerForOpenSea
          );

          if (!fulfillment) {
            const msg = `Purchase ${purchase.id} (token ${purchase.tokenId}): OpenSea returned no fulfillment data`;
            console.log(`[batch-fulfill] ${msg}`);
            errors.push(msg);
            continue;
          }

          const txn = fulfillment?.fulfillment_data?.transaction;
          if (!txn) {
            const msg = `Purchase ${purchase.id} (token ${purchase.tokenId}): fulfillment response missing transaction. Keys: ${Object.keys(fulfillment).join(', ')}`;
            console.log(`[batch-fulfill] ${msg}`);
            errors.push(msg);
            continue;
          }

          if (txn.input_data && escrowAddress && walletAddress.toLowerCase() !== escrowAddress.toLowerCase()) {
            const recipientKey = Object.keys(txn.input_data).find(k => k.toLowerCase() === 'recipient');
            if (recipientKey) {
              const oldRecipient = txn.input_data[recipientKey];
              txn.input_data[recipientKey] = walletAddress;
              console.log(`[batch-fulfill] Modified recipient in input_data: ${oldRecipient} -> ${walletAddress} (NFTs go to user wallet)`);
            }
          }

          let encodedData = null;
          if (txn.input_data && txn.function) {
            console.log(`[batch-fulfill] Encoding calldata for purchase ${purchase.id}. fn=${(txn.function as string).slice(0, 80)}, input_data keys=${JSON.stringify(Object.keys(txn.input_data))}`);
            encodedData = tryEncodeCalldata(txn.function as string, txn.input_data);
            if (encodedData) {
              console.log(`[batch-fulfill] Encoded calldata for purchase ${purchase.id} (${encodedData.slice(0, 20)}...)`);
            } else {
              console.log(`[batch-fulfill] Server encoding failed for purchase ${purchase.id}, passing raw input_data to client`);
            }
          } else if (txn.data) {
            encodedData = txn.data;
          }

          if (txn.to) {
            if (encodedData) {
              fulfillment.fulfillment_data.transaction.data = encodedData;
            }
            console.log(`[batch-fulfill] Got fulfillment for purchase ${purchase.id}, target=${txn.to}, value=${txn.value}, hasData=${!!encodedData}, hasInputData=${!!txn.input_data}`);
            items.push({
              purchaseId: purchase.id,
              tokenId: purchase.tokenId,
              price: purchase.price,
              fulfillment,
            });
          } else {
            const msg = `Purchase ${purchase.id} (token ${purchase.tokenId}): missing target address`;
            console.log(`[batch-fulfill] ${msg}`);
            errors.push(msg);
          }
        } catch (err: any) {
          const msg = `Purchase ${purchase.id} (token ${purchase.tokenId}): ${err.message}`;
          console.error(`[batch-fulfill] ${msg}`);
          errors.push(msg);
        }
      }

      console.log(`[batch-fulfill] Returning ${items.length} valid items out of ${purchases.length} purchases. Errors: ${errors.length}`);

      res.json({ items, errors: errors.length > 0 ? errors : undefined, totalQueued: purchases.length });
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
