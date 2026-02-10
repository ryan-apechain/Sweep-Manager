# ApeChain Sweep Manager

## Overview
A web3 application for setting up and managing automated NFT collection sweeps on ApeChain. Users can configure sweeps with collection address, budget, per-item price limit, maximum items, and timing. A server-side sweep engine queries OpenSea API v2 for eligible listings and queues purchases. Users execute purchases directly from their connected wallet — no escrow contract needed.

## Tech Stack
- **Frontend**: React + TypeScript + Vite, Tailwind CSS dark theme
- **Wallet**: RainbowKit + wagmi + viem (ApeChain network, chain ID 33139)
- **Backend**: Express.js, PostgreSQL with Drizzle ORM
- **NFT Marketplace**: OpenSea API v2 (ApeChain chain)
- **UI Components**: Shadcn/ui

## Architecture
- `client/src/` - React frontend
  - `pages/` - Dashboard, Create Sweep, Sweep Detail (with activity log + purchase queue)
  - `components/` - Header, SweepCard, StatsOverview, EmptyState
  - `lib/wagmi.ts` - RainbowKit/wagmi configuration for ApeChain
- `server/` - Express backend
  - `routes.ts` - API endpoints for sweep CRUD, activity logs, purchases, fulfillment
  - `storage.ts` - Database storage interface
  - `opensea.ts` - OpenSea API v2 client for ApeChain listing queries + fulfillment
  - `sweep-engine.ts` - Automated sweep engine with interval-based polling
  - `db.ts` - PostgreSQL connection
  - `seed.ts` - Demo seed data
- `shared/schema.ts` - Drizzle schema + Zod validation (sweeps, activity_logs, purchases)

## Sweep Engine
- Runs every 30 seconds, checks all active sweeps
- For each sweep due for a check (based on intervalMinutes):
  1. Queries OpenSea API for collection listings on ApeChain
  2. Filters by maxPricePerItem, remaining budget, max quantity
  3. De-duplicates against already-queued orders
  4. Queues eligible listings as purchases
- Auto-completes sweeps when: time window expires, budget spent, or max quantity reached
- All activity logged to sweep_activity_logs table

## Purchase Flow
1. Engine finds eligible listings → queues as `sweep_purchases` (status: queued)
2. User sees pending purchases on sweep detail page
3. Three execution modes:
   - **Execute All**: User clicks once, server batch-fetches fulfillment data from OpenSea, constructs a single Seaport `fulfillAvailableAdvancedOrders` call combining all orders — one wallet signature buys all items
   - **Spread Buy**: Purchases one item at a time, waiting the sweep's configured interval between each purchase. Gets fresh fulfillment data per purchase. Shows countdown timer between purchases, progress tracking, and a stop button. Each purchase requires a wallet signature.
   - **Auto-Buy**: Toggle on the sweep detail page. When enabled, client auto-executes any new queued purchases as the engine finds them (polling every 5s)
4. Flow: server gets OpenSea fulfillment data per order → extracts full Seaport order structs → encodes single `fulfillAvailableAdvancedOrders` batch call → client sends one tx from wallet → server records results
5. Fallback: If batch encoding fails (e.g., missing order data), falls back to individual transactions (one per item)
6. Purchases are paid directly from the user's connected wallet
7. If wallet runs out of APE mid-batch, sweep is marked as `insufficient_funds` status
8. On confirmation, server updates sweep progress (items acquired, amount spent)

## Sweep Lifecycle
- `pending` → User creates sweep, not yet scanning
- `active` → Engine is scanning and queuing purchases
- `paused` → User paused the sweep
- `completed` → Budget exhausted, max quantity reached, or time window expired
- `cancelled` → User cancelled the sweep
- `insufficient_funds` → Wallet ran out of APE during purchases; user can resume after adding funds

## API Routes
- `GET /api/sweeps/:walletAddress` - Get sweeps by wallet
- `GET /api/sweeps/detail/:id` - Get single sweep
- `POST /api/sweeps` - Create sweep
- `PATCH /api/sweeps/:id/status` - Update sweep status (validated against enum)
- `GET /api/sweeps/:id/activity` - Get sweep activity logs
- `GET /api/sweeps/:id/purchases` - Get queued purchases
- `POST /api/sweeps/:id/purchases/:purchaseId/fulfill` - Get OpenSea fulfillment data
- `POST /api/sweeps/:id/purchases/batch-fulfill` - Batch-fetch fulfillment data for all queued purchases
- `POST /api/sweeps/:id/purchases/:purchaseId/complete` - Record purchase result

## Database Tables
- `sweeps` - Sweep configurations with budget, timing, status, progress
- `sweep_activity_logs` - Engine activity log (scans, queued items, purchases, errors)
- `sweep_purchases` - Individual purchase queue items with order hash, price, status, tx hash

## Branding
- ApeChain brand: dark navy backgrounds, primary blue (#0054FA), DM Sans typography
- All styling in dark theme by default

## Environment Variables
- `DATABASE_URL` - PostgreSQL connection
- `VITE_WALLETCONNECT_PROJECT_ID` - WalletConnect project ID for RainbowKit
- `OPENSEA_API_KEY` - OpenSea API key for marketplace queries

## Recent Changes
- 2026-02-10: Fixed Execute All batch Seaport construction — properly aggregates consideration fulfillments by (itemType, token, recipient) per Seaport protocol, reducing gas and preventing reverts
- 2026-02-09: Added batch size selector to Spread Buy — users choose how many items to purchase per interval (1, 2, 3, 5, or 10), multi-item batches use single wallet signature via Seaport batching
- 2026-02-09: Added Spread Buy mode — purchases items in configurable batch sizes at the sweep's interval with countdown timer, stop button, and per-batch progress
- 2026-02-09: Rewrote batch Seaport construction to properly extract advancedOrder from OpenSea API input_data
- 2026-02-09: Fixed fulfillerConduitKey extraction (was looking at wrong path in response)
- 2026-02-09: Added criteriaResolvers aggregation from individual fulfillment responses
- 2026-02-09: Batch now skips non-batchable items (basic orders, criteria items) instead of aborting entire batch
- 2026-02-09: Handles multiple orders per fulfillment response for proper batching
- 2026-02-09: Fixed auto-buy to properly trigger when toggled on (was not firing due to missing dependency)
- 2026-02-09: Added purchase ID tracking to prevent auto-buy from re-triggering on same items
- 2026-02-09: Removed escrow contract from purchase flow — purchases now paid directly from wallet
- 2026-02-09: Simplified server endpoints to pass OpenSea's pre-encoded transaction data directly
- 2026-02-09: Removed contract-address endpoints and DeployContract UI component
- 2026-02-09: Added `insufficient_funds` status for when wallet runs out of APE
- 2026-02-09: Removed `deposited` status from sweep lifecycle (no longer needed without escrow)
- 2026-02-09: Simplified sweep lifecycle: pending → active (no deposit step required)
- 2026-02-08: Added automated sweep engine with OpenSea API v2 integration
- 2026-02-08: Added purchase queue, fulfillment flow, and activity logging
- 2026-02-08: Initial MVP build with RainbowKit wallet connection, sweep CRUD, ApeChain branding
