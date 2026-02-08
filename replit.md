# ApeChain Sweep Manager

## Overview
A web3 application for setting up and managing automated NFT collection sweeps on ApeChain. Users can configure sweeps with budget, timing, and parameter constraints, then deposit funds into an on-chain escrow smart contract for automated execution.

## Tech Stack
- **Frontend**: React + TypeScript + Vite, Tailwind CSS dark theme
- **Wallet**: RainbowKit + wagmi + viem (ApeChain network, chain ID 33139)
- **Backend**: Express.js, PostgreSQL with Drizzle ORM
- **Smart Contract**: Solidity ^0.8.20 (SweepEscrow.sol) compiled via solc
- **UI Components**: Shadcn/ui

## Architecture
- `client/src/` - React frontend
  - `pages/` - Dashboard, Create Sweep, Sweep Detail
  - `components/` - Header, SweepCard, StatsOverview, EmptyState, DeployContract
  - `lib/wagmi.ts` - RainbowKit/wagmi configuration for ApeChain
  - `lib/useEscrow.ts` - Wagmi hooks for contract deploy, deposit, withdraw, cancel
  - `lib/contract.ts` - Compiled ABI + bytecode for SweepEscrow contract
- `contracts/` - Solidity smart contracts
  - `SweepEscrow.sol` - Escrow contract for holding sweep funds
  - `compile.cjs` - Compilation script using solc
- `server/` - Express backend
  - `routes.ts` - API endpoints for sweep CRUD + contract address management
  - `storage.ts` - Database storage interface
  - `db.ts` - PostgreSQL connection
  - `seed.ts` - Demo seed data
- `shared/schema.ts` - Drizzle schema + Zod validation

## Smart Contract
- **SweepEscrow.sol**: Holds APE deposits per sweep, tracks owner/balance/totalDeposited/active
- Functions: deposit(bytes32), withdraw(bytes32), cancel(bytes32), getSweep(bytes32), getBalance(bytes32)
- Sweep IDs on-chain are keccak256(walletAddress + sweepUUID) to prevent ownership hijacking
- Contract address is stored server-side and can only be set once (immutable after first set)

## API Routes
- `GET /api/sweeps/:walletAddress` - Get sweeps by wallet
- `GET /api/sweeps/detail/:id` - Get single sweep
- `POST /api/sweeps` - Create sweep
- `PATCH /api/sweeps/:id/status` - Update sweep status (validated against enum)
- `POST /api/sweeps/:id/deposit` - Record deposit tx hash
- `GET /api/contract-address` - Get deployed escrow contract address
- `POST /api/contract-address` - Set contract address (one-time, immutable)

## Branding
- ApeChain brand: dark navy backgrounds, primary blue (#0054FA), DM Sans typography
- All styling in dark theme by default

## Environment Variables
- `DATABASE_URL` - PostgreSQL connection
- `VITE_WALLETCONNECT_PROJECT_ID` - WalletConnect project ID for RainbowKit
- `ESCROW_CONTRACT_ADDRESS` - (optional) Pre-deployed escrow contract address

## Recent Changes
- 2026-02-08: Added SweepEscrow smart contract with on-chain deposit/withdraw/cancel
- 2026-02-08: Integrated wagmi hooks for real blockchain transactions
- 2026-02-08: Added contract deployment flow and address management
- 2026-02-08: Initial MVP build with RainbowKit wallet connection, sweep CRUD, ApeChain branding
