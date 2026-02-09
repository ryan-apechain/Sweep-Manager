# ApeChain Sweep Manager

## Overview
A web3 application for setting up and managing automated NFT collection sweeps on ApeChain. Users can configure sweeps with budget, timing, and parameter constraints, then deposit funds into an on-chain escrow smart contract. A server-side sweep engine queries OpenSea for eligible listings and queues purchases for the user's wallet to execute.

## Tech Stack
- **Frontend**: React + TypeScript + Vite, Tailwind CSS dark theme
- **Wallet**: RainbowKit + wagmi + viem (ApeChain network, chain ID 33139)
- **Backend**: Express.js, PostgreSQL with Drizzle ORM
- **Smart Contract**: Solidity ^0.8.20 (SweepEscrow.sol) compiled via solc
- **NFT Marketplace**: OpenSea API v2 (ApeChain chain)
- **UI Components**: Shadcn/ui

## Architecture
- `client/src/` - React frontend
  - `pages/` - Dashboard, Create Sweep, Sweep Detail (with activity log + purchase queue)
  - `components/` - Header, SweepCard, StatsOverview, EmptyState, DeployContract
  - `lib/wagmi.ts` - RainbowKit/wagmi configuration for ApeChain
  - `lib/useEscrow.ts` - Wagmi hooks for contract deploy, deposit, withdraw, cancel
  - `lib/contract.ts` - Compiled ABI + bytecode for SweepEscrow contract
  - `lib/seaport-abi.ts` - Seaport 1.6 ABI for calldata encoding
- `contracts/` - Solidity smart contracts
  - `SweepEscrow.sol` - Escrow contract for holding sweep funds
  - `compile.cjs` - Compilation script using solc
- `server/` - Express backend
  - `routes.ts` - API endpoints for sweep CRUD, activity logs, purchases, fulfillment
  - `storage.ts` - Database storage interface
  - `opensea.ts` - OpenSea API v2 client for ApeChain listing queries + fulfillment
  - `seaport-abi.ts` - Seaport 1.6 ABI for server-side calldata encoding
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
3. Two execution modes:
   - **Execute All**: User clicks once, client batch-fetches fulfillment data from server, then calls `batchExecutePurchases` on the escrow contract — all items purchased in a single transaction with one wallet signature, using escrowed funds
   - **Auto-Buy**: Toggle on the sweep detail page. When enabled, client auto-executes any new queued purchases as the engine finds them (polling every 5s), using the same batch escrow transaction approach
4. Flow: server gets OpenSea fulfillment data (using escrow contract as fulfiller for zone validation) → modifies recipient to user wallet → encodes calldata via Seaport ABI → client builds arrays of (target, calldata, value) → client calls escrow `batchExecutePurchases` → single wallet signature → escrow contract forwards each Seaport call with escrowed funds → server records results
5. Purchases are paid from escrow deposits, not directly from the wallet
6. **Fulfiller Strategy**: OpenSea fulfillment API is called with escrow contract address as the fulfiller (since escrow is msg.sender when calling Seaport). The `recipient` parameter in the Seaport calldata is then modified to the user's wallet address so NFTs go directly to the user.
7. On confirmation, server updates sweep progress (items acquired, amount spent)

## Smart Contract
- **SweepEscrow.sol**: Holds APE deposits per sweep, tracks owner/balance/totalDeposited/active
- Functions: deposit(bytes32), withdraw(bytes32), cancel(bytes32), batchExecutePurchases(bytes32, address[], bytes[], uint256[]), getSweep(bytes32), getBalance(bytes32), forwardNFT(bytes32, address, uint256)
- `batchExecutePurchases`: Takes arrays of Seaport contract targets, calldata, and values. Executes all purchases in a single transaction using escrowed funds. Each failed sub-call refunds its value back to the sweep balance; successful calls deduct from balance.
- Implements ERC721/ERC1155 receiver callbacks (onERC721Received, onERC1155Received, onERC1155BatchReceived) for safety
- `forwardNFT`: Allows sweep owner to claim any NFTs accidentally sent to the escrow contract
- Sweep IDs on-chain are keccak256(walletAddress + sweepUUID) to prevent ownership hijacking
- Contract address is stored server-side and can only be set once (immutable after first set)
- **Calldata Encoding**: Uses Seaport 1.6 ABI (server/seaport-abi.ts) with ethers.Interface for proper encoding of complex nested tuple types from OpenSea fulfillment data. Parameters are ordered by ABI field names, not JSON key order.

## API Routes
- `GET /api/sweeps/:walletAddress` - Get sweeps by wallet
- `GET /api/sweeps/detail/:id` - Get single sweep
- `POST /api/sweeps` - Create sweep
- `PATCH /api/sweeps/:id/status` - Update sweep status (validated against enum)
- `POST /api/sweeps/:id/deposit` - Record deposit tx hash
- `GET /api/sweeps/:id/activity` - Get sweep activity logs
- `GET /api/sweeps/:id/purchases` - Get queued purchases
- `POST /api/sweeps/:id/purchases/:purchaseId/fulfill` - Get OpenSea fulfillment data
- `POST /api/sweeps/:id/purchases/batch-fulfill` - Batch-fetch fulfillment data for all queued purchases
- `POST /api/sweeps/:id/purchases/:purchaseId/complete` - Record purchase result
- `GET /api/contract-address` - Get deployed escrow contract address
- `POST /api/contract-address` - Set contract address (one-time, immutable)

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
- `ESCROW_CONTRACT_ADDRESS` - (optional) Pre-deployed escrow contract address

## Recent Changes
- 2026-02-09: Fixed fulfiller address for OpenSea API - now uses escrow contract as fulfiller (for Seaport zone validation), then modifies recipient to user wallet in calldata
- 2026-02-09: Fixed Seaport calldata encoding - replaced raw function signature parsing with proper Seaport 1.6 ABI encoding using ethers.Interface with name-ordered parameters
- 2026-02-09: Enhanced escrow contract with ERC721/ERC1155 receiver callbacks, NFT forwarding, and receive() fallback
- 2026-02-08: Redesigned purchase execution to use escrow contract's batchExecutePurchases - single signature buys all items using escrowed funds
- 2026-02-08: Added automated sweep engine with OpenSea API v2 integration
- 2026-02-08: Added purchase queue, fulfillment flow, and activity logging
- 2026-02-08: Added sweep_activity_logs and sweep_purchases database tables
- 2026-02-08: Added SweepEscrow smart contract with on-chain deposit/withdraw/cancel
- 2026-02-08: Initial MVP build with RainbowKit wallet connection, sweep CRUD, ApeChain branding
