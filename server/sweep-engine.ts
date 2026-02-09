import { storage } from "./storage";
import { getListingsByContract, type ParsedListing } from "./opensea";
import { log } from "./index";
import type { Sweep } from "@shared/schema";

const CHECK_INTERVAL_MS = 30_000;
let engineRunning = false;

export function startSweepEngine() {
  if (engineRunning) return;
  engineRunning = true;
  log("Sweep engine started", "sweep-engine");

  setInterval(async () => {
    try {
      await runSweepCycle();
    } catch (err: any) {
      log(`Sweep cycle error: ${err.message}`, "sweep-engine");
    }
  }, CHECK_INTERVAL_MS);

  setTimeout(() => runSweepCycle().catch(e => log(`Initial sweep cycle error: ${e.message}`, "sweep-engine")), 5000);
}

async function runSweepCycle() {
  const activeSweeps = await storage.getActiveSweeps();
  if (activeSweeps.length === 0) return;

  const now = new Date();

  for (const sweep of activeSweeps) {
    try {
      if (now < new Date(sweep.startTime)) continue;

      if (now > new Date(sweep.endTime)) {
        await storage.updateSweepStatus(sweep.id, "completed");
        await storage.addActivityLog(sweep.id, "completed", "Sweep ended: time window has elapsed.");
        log(`Sweep ${sweep.id} completed (time expired)`, "sweep-engine");
        continue;
      }

      if (sweep.maxQuantity && sweep.itemsAcquired >= sweep.maxQuantity) {
        await storage.updateSweepStatus(sweep.id, "completed");
        await storage.addActivityLog(sweep.id, "completed", `Sweep completed: acquired ${sweep.itemsAcquired}/${sweep.maxQuantity} items.`);
        log(`Sweep ${sweep.id} completed (max quantity reached)`, "sweep-engine");
        continue;
      }

      const budget = parseFloat(sweep.totalBudget);
      const spent = parseFloat(sweep.amountSpent);
      if (spent >= budget) {
        await storage.updateSweepStatus(sweep.id, "completed");
        await storage.addActivityLog(sweep.id, "completed", "Sweep completed: budget fully spent.");
        log(`Sweep ${sweep.id} completed (budget spent)`, "sweep-engine");
        continue;
      }

      if (!isDueForCheck(sweep, now)) continue;

      await processSweep(sweep);
    } catch (err: any) {
      log(`Error processing sweep ${sweep.id}: ${err.message}`, "sweep-engine");
      await storage.addActivityLog(sweep.id, "error", `Engine error: ${err.message}`);
    }
  }
}

function isDueForCheck(sweep: Sweep, now: Date): boolean {
  if (!sweep.lastCheckedAt) return true;
  const lastChecked = new Date(sweep.lastCheckedAt);
  const intervalMs = sweep.intervalMinutes * 60 * 1000;
  return now.getTime() - lastChecked.getTime() >= intervalMs;
}

async function processSweep(sweep: Sweep) {
  log(`Processing sweep ${sweep.id} for collection ${sweep.collectionAddress}`, "sweep-engine");
  await storage.updateSweepLastChecked(sweep.id);

  const listings = await getListingsByContract(sweep.collectionAddress);

  if (listings.length === 0) {
    await storage.addActivityLog(sweep.id, "scan", "No active listings found on OpenSea for this collection.", 0, 0);
    log(`Sweep ${sweep.id}: no listings found`, "sweep-engine");
    return;
  }

  const budget = parseFloat(sweep.totalBudget);
  const spent = parseFloat(sweep.amountSpent);
  const remainingBudget = budget - spent;
  const maxPrice = sweep.maxPricePerItem ? parseFloat(sweep.maxPricePerItem) : Infinity;
  const maxQty = sweep.maxQuantity || Infinity;
  const alreadyQueuedCount = await storage.getQueuedPurchaseCount(sweep.id);
  const remainingQty = maxQty - sweep.itemsAcquired - alreadyQueuedCount;

  if (remainingQty <= 0) {
    log(`Sweep ${sweep.id}: max quantity limit reached (acquired: ${sweep.itemsAcquired}, queued: ${alreadyQueuedCount}, max: ${maxQty})`, "sweep-engine");
    await storage.addActivityLog(sweep.id, "scan", `Skipped: already have ${sweep.itemsAcquired} acquired + ${alreadyQueuedCount} queued of ${maxQty} max items.`);
    return;
  }

  const existingHashes = await storage.getExistingOrderHashes(sweep.id);
  const existingHashSet = new Set(existingHashes);

  const eligible = listings
    .filter(l => l.priceEth <= maxPrice)
    .filter(l => l.priceEth <= remainingBudget)
    .filter(l => !existingHashSet.has(l.orderHash))
    .sort((a, b) => a.priceEth - b.priceEth);

  if (eligible.length === 0) {
    await storage.addActivityLog(
      sweep.id,
      "scan",
      `Scanned ${listings.length} listings, none match criteria (max price: ${maxPrice} APE, remaining budget: ${remainingBudget.toFixed(2)} APE).`,
      listings.length,
      0
    );
    log(`Sweep ${sweep.id}: ${listings.length} listings, 0 eligible`, "sweep-engine");
    return;
  }

  let queuedCount = 0;
  let totalQueuedPrice = 0;

  for (const listing of eligible) {
    if (queuedCount >= remainingQty) break;
    if (totalQueuedPrice + listing.priceEth > remainingBudget) break;

    await storage.createPurchase({
      sweepId: sweep.id,
      orderHash: listing.orderHash,
      tokenId: listing.tokenId,
      collectionAddress: listing.collectionAddress,
      price: listing.priceEth.toString(),
      protocolAddress: listing.protocolAddress,
    });

    queuedCount++;
    totalQueuedPrice += listing.priceEth;
  }

  await storage.addActivityLog(
    sweep.id,
    "queued",
    `Found ${listings.length} listings, ${eligible.length} eligible. Queued ${queuedCount} items for purchase (total: ${totalQueuedPrice.toFixed(4)} APE).`,
    listings.length,
    queuedCount
  );

  log(`Sweep ${sweep.id}: queued ${queuedCount} purchases from ${eligible.length} eligible listings`, "sweep-engine");
}
