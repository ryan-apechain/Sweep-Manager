# ApeChain Sweep Manager

## Overview
A web3 application for setting up and managing automated NFT collection sweeps on ApeChain. Users can configure sweeps with budget, timing, and parameter constraints, then deposit funds into escrow for automated execution.

## Tech Stack
- **Frontend**: React + TypeScript + Vite, Tailwind CSS dark theme
- **Wallet**: RainbowKit + wagmi + viem (ApeChain network, chain ID 33139)
- **Backend**: Express.js, PostgreSQL with Drizzle ORM
- **UI Components**: Shadcn/ui

## Architecture
- `client/src/` - React frontend
  - `pages/` - Dashboard, Create Sweep, Sweep Detail
  - `components/` - Header, SweepCard, StatsOverview, EmptyState
  - `lib/wagmi.ts` - RainbowKit/wagmi configuration for ApeChain
- `server/` - Express backend
  - `routes.ts` - API endpoints for sweep CRUD
  - `storage.ts` - Database storage interface
  - `db.ts` - PostgreSQL connection
  - `seed.ts` - Demo seed data
- `shared/schema.ts` - Drizzle schema + Zod validation

## API Routes
- `GET /api/sweeps/:walletAddress` - Get sweeps by wallet
- `GET /api/sweeps/detail/:id` - Get single sweep
- `POST /api/sweeps` - Create sweep
- `PATCH /api/sweeps/:id/status` - Update sweep status (validated against enum)
- `POST /api/sweeps/:id/deposit` - Record deposit tx hash

## Branding
- ApeChain brand: dark navy backgrounds, primary blue (#0054FA), DM Sans typography
- All styling in dark theme by default

## Environment Variables
- `DATABASE_URL` - PostgreSQL connection
- `VITE_WALLETCONNECT_PROJECT_ID` - WalletConnect project ID for RainbowKit

## Recent Changes
- 2026-02-08: Initial MVP build with RainbowKit wallet connection, sweep CRUD, ApeChain branding
