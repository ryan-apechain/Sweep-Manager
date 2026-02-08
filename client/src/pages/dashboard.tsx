import { useQuery } from "@tanstack/react-query";
import { useAccount } from "wagmi";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, Shield, Wallet } from "lucide-react";
import SweepCard from "@/components/sweep-card";
import StatsOverview from "@/components/stats-overview";
import EmptyState from "@/components/empty-state";
import DeployContract from "@/components/deploy-contract";
import type { Sweep } from "@shared/schema";

function LoadingSkeleton() {
  return (
    <div className="space-y-6 pt-8">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-24 rounded-md" />
        ))}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-52 rounded-md" />
        ))}
      </div>
    </div>
  );
}

function WalletPrompt() {
  return (
    <div className="flex flex-col items-center justify-center py-24 px-4 text-center" data-testid="wallet-prompt">
      <div className="w-20 h-20 rounded-2xl bg-primary/10 glow-blue flex items-center justify-center mb-6">
        <Wallet className="w-10 h-10 text-primary" />
      </div>
      <h2 className="text-2xl font-bold text-foreground mb-2">Connect Your Wallet</h2>
      <p className="text-muted-foreground text-sm max-w-md mb-2">
        Connect your wallet to view and manage your ApeChain sweeps.
      </p>
      <p className="text-muted-foreground text-xs max-w-sm">
        Use the connect button in the header to get started.
      </p>
    </div>
  );
}

export default function Dashboard() {
  const { address, isConnected } = useAccount();

  const { data: sweeps, isLoading } = useQuery<Sweep[]>({
    queryKey: ["/api/sweeps", address],
    enabled: isConnected && !!address,
  });

  return (
    <div className="space-y-6 pt-8">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Shield className="w-5 h-5 text-primary" />
            <h1 className="text-2xl font-bold text-foreground tracking-tight" data-testid="text-page-title">
              Sweep Dashboard
            </h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Manage your automated NFT collection sweeps on ApeChain
          </p>
        </div>
        {isConnected && (
          <Link href="/create">
            <Button className="gap-2" data-testid="button-new-sweep">
              <Plus className="w-4 h-4" />
              New Sweep
            </Button>
          </Link>
        )}
      </div>

      {!isConnected ? (
        <WalletPrompt />
      ) : isLoading ? (
        <LoadingSkeleton />
      ) : (
        <>
          <DeployContract />
          {!sweeps || sweeps.length === 0 ? (
            <EmptyState />
          ) : (
            <>
              <StatsOverview sweeps={sweeps} />
              <div>
                <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3" data-testid="text-sweeps-heading">
                  Your Sweeps ({sweeps.length})
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {sweeps.map((sweep) => (
                    <SweepCard key={sweep.id} sweep={sweep} />
                  ))}
                </div>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
