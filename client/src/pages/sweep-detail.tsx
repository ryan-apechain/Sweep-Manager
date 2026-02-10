import { useQuery, useMutation } from "@tanstack/react-query";
import { useRoute, Link } from "wouter";
import { useAccount } from "wagmi";
import { waitForTransactionReceipt, sendTransaction } from "@wagmi/core";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { wagmiConfig } from "@/lib/wagmi";
import {
  ArrowLeft,
  Coins,
  Clock,
  Target,
  Shield,
  Copy,
  ExternalLink,
  Pause,
  Play,
  XCircle,
  Layers,
  Timer,
  CalendarClock,
  Wallet,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Activity,
  ShoppingCart,
  Search,
  Zap,
  Bot,
} from "lucide-react";
import type { Sweep, SweepActivityLog, SweepPurchase } from "@shared/schema";
import { format, formatDistanceToNow } from "date-fns";
import { useEffect, useState, useCallback, useRef } from "react";

function getStatusColor(status: string) {
  switch (status) {
    case "active":
      return "bg-emerald-500/15 text-emerald-400 border-emerald-500/20";
    case "pending":
      return "bg-amber-500/15 text-amber-400 border-amber-500/20";
    case "completed":
      return "bg-violet-500/15 text-violet-400 border-violet-500/20";
    case "paused":
      return "bg-orange-500/15 text-orange-400 border-orange-500/20";
    case "cancelled":
      return "bg-red-500/15 text-red-400 border-red-500/20";
    case "insufficient_funds":
      return "bg-red-500/15 text-red-400 border-red-500/20";
    default:
      return "bg-muted text-muted-foreground";
  }
}

function InfoRow({ icon: Icon, label, value, mono = false }: { icon: any; label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div className="flex items-center gap-2 text-muted-foreground text-sm min-w-0">
        <Icon className="w-4 h-4 flex-shrink-0 text-primary/70" />
        <span>{label}</span>
      </div>
      <span className={`text-sm text-foreground text-right break-all ${mono ? "font-mono text-xs" : ""}`}>
        {value}
      </span>
    </div>
  );
}

function formatInterval(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 1440) {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  }
  const d = Math.floor(minutes / 1440);
  return `${d} day${d > 1 ? "s" : ""}`;
}

function TxStatusBanner({ isPending, isConfirming, hash, error, onReset, label }: {
  isPending: boolean;
  isConfirming: boolean;
  hash?: string;
  error: Error | null;
  onReset: () => void;
  label: string;
}) {
  if (!isPending && !isConfirming && !error) return null;

  return (
    <Card className={error ? "border-destructive/30" : "border-primary/30"}>
      <CardContent className="p-4 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          {error ? (
            <AlertCircle className="w-4 h-4 text-destructive flex-shrink-0" />
          ) : (
            <Loader2 className="w-4 h-4 animate-spin text-primary flex-shrink-0" />
          )}
          <div>
            <p className="text-sm font-medium text-foreground">
              {error ? `${label} failed` :
               isPending ? `Confirm ${label} in wallet...` :
               `Confirming ${label} on-chain...`}
            </p>
            {hash && (
              <a
                href={`https://apescan.io/tx/${hash}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-primary flex items-center gap-1 mt-0.5"
              >
                {hash.slice(0, 14)}...
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
            {error && (
              <p className="text-xs text-muted-foreground mt-0.5">{error.message.slice(0, 200)}</p>
            )}
          </div>
        </div>
        {error && (
          <Button variant="outline" size="sm" onClick={onReset} data-testid="button-dismiss-error">
            Dismiss
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

function getActivityIcon(action: string) {
  switch (action) {
    case "scan": return Search;
    case "queued": return ShoppingCart;
    case "purchased": return CheckCircle2;
    case "failed": return AlertCircle;
    case "completed": return CheckCircle2;
    default: return Activity;
  }
}

function getActivityColor(action: string) {
  switch (action) {
    case "scan": return "text-blue-400";
    case "queued": return "text-amber-400";
    case "purchased": return "text-emerald-400";
    case "failed": return "text-red-400";
    case "completed": return "text-violet-400";
    default: return "text-muted-foreground";
  }
}

function SweepActivitySection({ sweepId }: { sweepId: string }) {
  const { data: logs, isLoading } = useQuery<SweepActivityLog[]>({
    queryKey: ["/api/sweeps", sweepId, "activity"],
    queryFn: async () => {
      const res = await fetch(`/api/sweeps/${sweepId}/activity?limit=30`);
      if (!res.ok) throw new Error("Failed to fetch activity");
      return res.json();
    },
    refetchInterval: 15000,
  });

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-5">
          <Skeleton className="h-32" />
        </CardContent>
      </Card>
    );
  }

  if (!logs || logs.length === 0) return null;

  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-foreground mb-1">
          <Activity className="w-4 h-4 text-primary" />
          Activity Log
        </div>

        <div className="space-y-0 divide-y divide-border">
          {logs.map((log) => {
            const Icon = getActivityIcon(log.action);
            const color = getActivityColor(log.action);
            return (
              <div key={log.id} className="flex items-start gap-3 py-3" data-testid={`activity-log-${log.id}`}>
                <Icon className={`w-4 h-4 flex-shrink-0 mt-0.5 ${color}`} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-foreground">{log.message}</p>
                  <div className="flex items-center gap-3 mt-1">
                    <span className="text-xs text-muted-foreground">
                      {formatDistanceToNow(new Date(log.createdAt), { addSuffix: true })}
                    </span>
                    {(log.listingsFound ?? 0) > 0 && (
                      <span className="text-xs text-blue-400">{log.listingsFound} found</span>
                    )}
                    {(log.itemsPurchased ?? 0) > 0 && (
                      <span className="text-xs text-amber-400">{log.itemsPurchased} purchased</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

type ExecutionStatus = "fetching" | "executing" | "confirming";
interface ExecutionProgress {
  total: number;
  completed: number;
  failed: number;
  currentItem: string;
  status: ExecutionStatus;
}

type SpreadStatus = "idle" | "waiting" | "buying" | "fetching" | "confirming" | "paused";
interface SpreadState {
  status: SpreadStatus;
  total: number;
  completed: number;
  failed: number;
  currentChunk: number;
  totalChunks: number;
  chunkSize: number;
  chunkTokenIds: string[];
  secondsRemaining: number;
  intervalSeconds: number;
}

function formatCountdown(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function PurchaseQueueSection({ sweepId, sweep }: { sweepId: string; sweep: Sweep }) {
  const { address } = useAccount();
  const { toast } = useToast();

  const [progress, setProgress] = useState<ExecutionProgress | null>(null);
  const [autoBuyEnabled, setAutoBuyEnabled] = useState(false);
  const autoBuyRef = useRef(false);
  const isExecutingRef = useRef(false);
  const lastAutoBuyIdsRef = useRef<string>("");

  const [spreadState, setSpreadState] = useState<SpreadState | null>(null);
  const [spreadBatchSize, setSpreadBatchSize] = useState(1);
  const spreadActiveRef = useRef(false);
  const spreadTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const spreadResolveRef = useRef<(() => void) | null>(null);

  const { data: purchases, isLoading } = useQuery<SweepPurchase[]>({
    queryKey: ["/api/sweeps", sweepId, "purchases"],
    queryFn: async () => {
      const res = await fetch(`/api/sweeps/${sweepId}/purchases`);
      if (!res.ok) throw new Error("Failed to fetch purchases");
      return res.json();
    },
    refetchInterval: autoBuyEnabled ? 5000 : 10000,
  });

  const invalidateAll = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ["/api/sweeps/detail", sweepId] });
    queryClient.invalidateQueries({ queryKey: ["/api/sweeps", sweepId, "purchases"] });
    queryClient.invalidateQueries({ queryKey: ["/api/sweeps", sweepId, "activity"] });
  }, [sweepId]);

  const recordPurchaseResults = useCallback(async (
    purchaseItems: Array<{ purchaseId: string }>,
    txHash: string,
    status: "confirmed" | "failed"
  ) => {
    for (const item of purchaseItems) {
      try {
        await apiRequest("POST", `/api/sweeps/${sweepId}/purchases/${item.purchaseId}/complete`, {
          txHash,
          status,
          walletAddress: address,
        });
      } catch (err) {
        console.error(`Failed to record ${status} for ${item.purchaseId}:`, err);
      }
    }
  }, [sweepId, address]);

  const stopSpreadBuy = useCallback(() => {
    spreadActiveRef.current = false;
    if (spreadTimerRef.current) {
      clearInterval(spreadTimerRef.current);
      spreadTimerRef.current = null;
    }
    if (spreadResolveRef.current) {
      spreadResolveRef.current();
      spreadResolveRef.current = null;
    }
    setSpreadState(prev => {
      if (prev && prev.completed > 0) {
        toast({
          title: "Spread Buy stopped",
          description: `${prev.completed} of ${prev.total} items purchased before stopping.`,
        });
      }
      return null;
    });
    isExecutingRef.current = false;
    invalidateAll();
  }, [invalidateAll, toast]);

  useEffect(() => {
    return () => {
      if (spreadTimerRef.current) {
        clearInterval(spreadTimerRef.current);
      }
    };
  }, []);

  const executeSinglePurchase = useCallback(async (purchase: SweepPurchase): Promise<"confirmed" | "failed" | "cancelled" | "insufficient_funds"> => {
    if (!address) return "failed";

    try {
      setSpreadState(prev => prev ? { ...prev, status: "buying", chunkTokenIds: [purchase.tokenId] } : null);

      const res = await apiRequest("POST", `/api/sweeps/${sweepId}/purchases/${purchase.id}/fulfill`, {
        walletAddress: address,
      });
      const data = await res.json();
      const txData = data?.fulfillment?.fulfillment_data?.transaction;

      if (!txData?.to || !txData?.data) {
        console.warn(`[spread-buy] Missing tx data for ${purchase.id}`, JSON.stringify(data).slice(0, 500));
        return "failed";
      }

      const value = txData.value ? BigInt(txData.value) : BigInt(0);
      const hash = await sendTransaction(wagmiConfig, {
        to: txData.to as `0x${string}`,
        data: txData.data as `0x${string}`,
        value,
      });

      setSpreadState(prev => prev ? { ...prev, status: "confirming" } : null);
      const receipt = await waitForTransactionReceipt(wagmiConfig, { hash, confirmations: 1 });

      const status = receipt.status === "success" ? "confirmed" : "failed";
      await recordPurchaseResults([{ purchaseId: purchase.id }], receipt.transactionHash, status);
      return status;
    } catch (err: any) {
      const msg = err?.message || String(err);
      if (msg.includes("insufficient funds") || msg.includes("exceeds the balance")) {
        apiRequest("PATCH", `/api/sweeps/${sweepId}/status`, { status: "insufficient_funds" }).catch(() => {});
        return "insufficient_funds";
      }
      if (msg.includes("User rejected") || msg.includes("denied")) {
        return "cancelled";
      }
      console.error(`[spread-buy] Error for ${purchase.id}:`, msg.slice(0, 300));
      return "failed";
    }
  }, [address, sweepId, recordPurchaseResults]);

  const handleTxError = useCallback((msg: string, itemCount: number) => {
    if (msg.includes("insufficient funds") || msg.includes("exceeds the balance")) {
      toast({
        title: "Insufficient wallet funds",
        description: `Your wallet doesn't have enough APE to purchase ${itemCount} items.`,
        variant: "destructive",
      });
      apiRequest("PATCH", `/api/sweeps/${sweepId}/status`, { status: "insufficient_funds" }).catch(() => {});
    } else if (msg.includes("User rejected") || msg.includes("denied")) {
      toast({
        title: "Transaction cancelled",
        description: "You rejected the transaction. No items were purchased.",
      });
    } else {
      toast({
        title: "Transaction failed",
        description: msg.length > 200 ? msg.slice(0, 200) + "..." : msg,
        variant: "destructive",
      });
    }
  }, [sweepId, toast]);

  const startSpreadBuy = useCallback(async () => {
    if (!address || !purchases || purchases.length === 0 || isExecutingRef.current) return;
    isExecutingRef.current = true;
    spreadActiveRef.current = true;

    const intervalSec = Math.max(sweep.intervalMinutes * 60, 10);
    const batchSize = spreadBatchSize;
    const purchaseList = [...purchases];

    const chunks: typeof purchaseList[] = [];
    for (let i = 0; i < purchaseList.length; i += batchSize) {
      chunks.push(purchaseList.slice(i, i + batchSize));
    }

    setSpreadState({
      status: batchSize > 1 ? "fetching" : "buying",
      total: purchaseList.length,
      completed: 0,
      failed: 0,
      currentChunk: 0,
      totalChunks: chunks.length,
      chunkSize: batchSize,
      chunkTokenIds: chunks[0].map(p => p.tokenId),
      secondsRemaining: 0,
      intervalSeconds: intervalSec,
    });

    for (let ci = 0; ci < chunks.length; ci++) {
      if (!spreadActiveRef.current) break;

      const chunk = chunks[ci];
      const tokenIds = chunk.map(p => p.tokenId);

      setSpreadState(prev => prev ? {
        ...prev,
        currentChunk: ci,
        chunkTokenIds: tokenIds,
        status: chunk.length > 1 ? "fetching" : "buying",
        secondsRemaining: 0,
      } : null);

      let chunkSucceeded = 0;
      let chunkFailed = 0;
      let shouldBreak = false;

      if (chunk.length === 1) {
        const result = await executeSinglePurchase(chunk[0]);

        if (result === "cancelled") {
          toast({
            title: "Spread Buy stopped",
            description: `Transaction rejected.`,
          });
          shouldBreak = true;
        } else if (result === "insufficient_funds") {
          toast({
            title: "Insufficient wallet funds",
            description: `Wallet ran out of APE.`,
            variant: "destructive",
          });
          shouldBreak = true;
        } else {
          chunkSucceeded = result === "confirmed" ? 1 : 0;
          chunkFailed = result === "failed" ? 1 : 0;
        }
      } else {
        try {
          const res = await apiRequest("POST", `/api/sweeps/${sweepId}/purchases/batch-fulfill`, {
            walletAddress: address,
            purchaseIds: chunk.map(p => p.id),
          });
          const data = await res.json();
          const items: Array<{ purchaseId: string; tokenId: string; price: string; fulfillment?: any }> = data?.items || [];
          const mode: string = data?.mode || "individual";
          const batchTransaction = data?.batchTransaction;

          if (items.length === 0) {
            chunkFailed = chunk.length;
          } else if (mode === "batch" && batchTransaction) {
            setSpreadState(prev => prev ? { ...prev, status: "buying" } : null);

            try {
              const hash = await sendTransaction(wagmiConfig, {
                to: batchTransaction.to as `0x${string}`,
                data: batchTransaction.data as `0x${string}`,
                value: BigInt(batchTransaction.value),
              });

              setSpreadState(prev => prev ? { ...prev, status: "confirming" } : null);
              const receipt = await waitForTransactionReceipt(wagmiConfig, { hash, confirmations: 1 });

              if (receipt.status === "success") {
                chunkSucceeded = items.length;
                await recordPurchaseResults(items, receipt.transactionHash, "confirmed");
              } else {
                chunkFailed = items.length;
                await recordPurchaseResults(items, receipt.transactionHash, "failed");
              }
            } catch (txErr: any) {
              const msg = txErr?.message || String(txErr);
              if (msg.includes("insufficient funds") || msg.includes("exceeds the balance")) {
                handleTxError(msg, items.length);
                shouldBreak = true;
              } else if (msg.includes("User rejected") || msg.includes("denied")) {
                toast({ title: "Transaction cancelled", description: "You rejected the transaction." });
                shouldBreak = true;
              } else {
                chunkFailed = items.length;
              }
            }
          } else {
            setSpreadState(prev => prev ? { ...prev, status: "buying" } : null);

            for (const item of items) {
              if (!spreadActiveRef.current) break;
              const txData = item.fulfillment?.fulfillment_data?.transaction;
              if (!txData?.to || !txData?.data) { chunkFailed++; continue; }

              try {
                const hash = await sendTransaction(wagmiConfig, {
                  to: txData.to as `0x${string}`,
                  data: txData.data as `0x${string}`,
                  value: txData.value ? BigInt(txData.value) : BigInt(0),
                });

                setSpreadState(prev => prev ? { ...prev, status: "confirming" } : null);
                const receipt = await waitForTransactionReceipt(wagmiConfig, { hash, confirmations: 1 });

                if (receipt.status === "success") {
                  chunkSucceeded++;
                  await recordPurchaseResults([item], receipt.transactionHash, "confirmed");
                } else {
                  chunkFailed++;
                  await recordPurchaseResults([item], receipt.transactionHash, "failed");
                }
                setSpreadState(prev => prev ? { ...prev, status: "buying" } : null);
              } catch (txErr: any) {
                const msg = txErr?.message || String(txErr);
                if (msg.includes("insufficient funds") || msg.includes("exceeds the balance")) {
                  handleTxError(msg, items.length);
                  shouldBreak = true;
                  break;
                }
                if (msg.includes("User rejected") || msg.includes("denied")) {
                  toast({ title: "Transaction cancelled", description: "You rejected the transaction." });
                  shouldBreak = true;
                  break;
                }
                chunkFailed++;
              }
            }
          }
        } catch (err: any) {
          console.error("[spreadBuy] Batch fulfill error:", err.message);
          chunkFailed = chunk.length;
        }
      }

      if (shouldBreak) break;

      setSpreadState(prev => prev ? {
        ...prev,
        completed: prev.completed + chunkSucceeded,
        failed: prev.failed + chunkFailed,
      } : null);

      invalidateAll();

      if (ci < chunks.length - 1 && spreadActiveRef.current) {
        setSpreadState(prev => prev ? {
          ...prev,
          status: "waiting",
          secondsRemaining: intervalSec,
        } : null);

        await new Promise<void>((resolve) => {
          spreadResolveRef.current = resolve;
          let remaining = intervalSec;
          spreadTimerRef.current = setInterval(() => {
            remaining--;
            setSpreadState(prev => prev ? { ...prev, secondsRemaining: remaining } : null);
            if (remaining <= 0 || !spreadActiveRef.current) {
              if (spreadTimerRef.current) {
                clearInterval(spreadTimerRef.current);
                spreadTimerRef.current = null;
              }
              spreadResolveRef.current = null;
              resolve();
            }
          }, 1000);
        });
      }
    }

    const finalState = spreadActiveRef.current;
    spreadActiveRef.current = false;
    isExecutingRef.current = false;

    setSpreadState(prev => {
      if (prev && finalState) {
        const totalDone = prev.completed + prev.failed;
        if (totalDone > 0) {
          toast({
            title: prev.failed > 0 && prev.completed === 0 ? "All purchases failed" : "Spread Buy complete",
            description: prev.failed > 0
              ? `${prev.completed} purchased, ${prev.failed} failed out of ${prev.total} items.`
              : `Successfully purchased ${prev.completed} item${prev.completed !== 1 ? "s" : ""} over time.`,
            variant: prev.failed > 0 && prev.completed === 0 ? "destructive" : "default",
          });
        }
      }
      return null;
    });

    invalidateAll();
  }, [address, purchases, sweep.intervalMinutes, spreadBatchSize, sweepId, executeSinglePurchase, invalidateAll, toast, recordPurchaseResults, handleTxError]);

  const executeBatch = useCallback(async () => {
    if (!address || isExecutingRef.current) return;
    isExecutingRef.current = true;

    try {
      setProgress({ total: 0, completed: 0, failed: 0, currentItem: "Preparing purchases...", status: "fetching" });

      const res = await apiRequest("POST", `/api/sweeps/${sweepId}/purchases/batch-fulfill`, {
        walletAddress: address,
      });
      const data = await res.json();
      const items: Array<{ purchaseId: string; tokenId: string; price: string; fulfillment?: any }> = data?.items || [];
      const fulfillErrors: string[] = data?.errors || [];
      const totalQueued: number = data?.totalQueued || 0;
      const mode: string = data?.mode || "individual";
      const batchTransaction = data?.batchTransaction;
      const expiredCount: number = data?.expiredCount || 0;

      if (items.length === 0) {
        const desc = expiredCount > 0
          ? `${expiredCount} listing${expiredCount !== 1 ? "s were" : " was"} no longer available on OpenSea (already sold or cancelled). They've been removed from your queue.`
          : totalQueued > 0 && fulfillErrors.length > 0
            ? `${totalQueued} queued items failed to get fulfillment data. First error: ${fulfillErrors[0]?.split(': ').slice(-1)[0] || 'Unknown error'}`
            : "All queued items have been processed or none are available.";
        toast({ title: "No purchases to execute", description: desc, variant: expiredCount > 0 ? "default" : fulfillErrors.length > 0 ? "destructive" : "default" });
        setProgress(null);
        isExecutingRef.current = false;
        invalidateAll();
        return;
      }

      if (expiredCount > 0) {
        toast({
          title: `${expiredCount} listing${expiredCount !== 1 ? "s" : ""} expired`,
          description: `${expiredCount} item${expiredCount !== 1 ? "s were" : " was"} no longer available and removed from queue. Proceeding with ${items.length} valid item${items.length !== 1 ? "s" : ""}.`,
        });
      }

      const tokenIds = items.map(i => `#${i.tokenId}`).join(", ");

      if (mode === "batch" && batchTransaction) {
        setProgress({
          total: items.length,
          completed: 0,
          failed: 0,
          currentItem: `Sign once to buy ${items.length} items`,
          status: "executing",
        });

        console.log(`[executeBatch] Seaport batch: ${items.length} items, target=${batchTransaction.to}, value=${batchTransaction.value}`);

        try {
          const hash = await sendTransaction(wagmiConfig, {
            to: batchTransaction.to as `0x${string}`,
            data: batchTransaction.data as `0x${string}`,
            value: BigInt(batchTransaction.value),
          });

          setProgress(prev => prev ? {
            ...prev,
            status: "confirming",
            currentItem: `Confirming ${items.length} purchases on-chain...`,
          } : null);

          const receipt = await waitForTransactionReceipt(wagmiConfig, { hash, confirmations: 1 });

          if (receipt.status === "success") {
            setProgress(prev => prev ? { ...prev, completed: items.length } : null);
            await recordPurchaseResults(items, receipt.transactionHash, "confirmed");
            toast({
              title: "Batch purchase complete",
              description: `Successfully purchased ${items.length} items (${tokenIds}) in a single transaction.`,
            });
            console.log(`[executeBatch] All ${items.length} purchases succeeded: ${receipt.transactionHash}`);
          } else {
            setProgress(prev => prev ? { ...prev, failed: items.length } : null);
            await recordPurchaseResults(items, receipt.transactionHash, "failed");
            toast({ title: "Batch purchase failed", description: "The transaction was reverted on-chain. No items were purchased.", variant: "destructive" });
          }
        } catch (txErr: any) {
          const msg = txErr?.message || String(txErr);
          console.error(`[executeBatch] Batch tx error:`, msg.slice(0, 500));
          handleTxError(msg, items.length);
        }
      } else {
        let succeeded = 0;
        let failedCount = 0;

        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          const txData = item.fulfillment?.fulfillment_data?.transaction;

          if (!txData?.to || !txData?.data) {
            console.warn(`[executeBatch] Skipping item ${item.purchaseId}: missing target or calldata`);
            failedCount++;
            continue;
          }

          setProgress({
            total: items.length,
            completed: succeeded,
            failed: failedCount,
            currentItem: `Token #${item.tokenId} (${i + 1}/${items.length})`,
            status: "executing",
          });

          try {
            const value = txData.value ? BigInt(txData.value) : BigInt(0);
            console.log(`[executeBatch] Sending tx ${i + 1}/${items.length}: target=${txData.to}, value=${value.toString()}`);

            const hash = await sendTransaction(wagmiConfig, {
              to: txData.to as `0x${string}`,
              data: txData.data as `0x${string}`,
              value,
            });

            setProgress(prev => prev ? { ...prev, status: "confirming", currentItem: `Confirming Token #${item.tokenId}...` } : null);
            const receipt = await waitForTransactionReceipt(wagmiConfig, { hash, confirmations: 1 });

            if (receipt.status === "success") {
              succeeded++;
              await recordPurchaseResults([item], receipt.transactionHash, "confirmed");
            } else {
              failedCount++;
              await recordPurchaseResults([item], receipt.transactionHash, "failed");
            }
          } catch (txErr: any) {
            const msg = txErr?.message || String(txErr);
            console.error(`[executeBatch] Tx error for ${item.purchaseId}:`, msg.slice(0, 300));

            if (msg.includes("insufficient funds") || msg.includes("exceeds the balance")) {
              handleTxError(msg, items.length - i);
              break;
            }
            if (msg.includes("User rejected") || msg.includes("denied")) {
              toast({
                title: "Transaction cancelled",
                description: `You rejected the transaction. ${succeeded} of ${items.length} items purchased.`,
              });
              break;
            }
            failedCount++;
          }
        }

        if (succeeded > 0 || failedCount > 0) {
          toast({
            title: failedCount > 0 && succeeded === 0 ? "All purchases failed" : "Purchases complete",
            description: failedCount > 0
              ? `${succeeded} purchased, ${failedCount} failed out of ${items.length} items.`
              : `Successfully purchased ${succeeded} item${succeeded !== 1 ? 's' : ''}.`,
            variant: failedCount > 0 && succeeded === 0 ? "destructive" : "default",
          });
        }
      }

      setProgress(null);
    } catch (err: any) {
      const msg = err?.message || String(err);
      console.error(`[executeBatch] Error:`, msg);
      toast({
        title: "Execution error",
        description: msg.length > 300 ? msg.slice(0, 300) + "..." : msg,
        variant: "destructive",
      });
      setProgress(null);
    } finally {
      isExecutingRef.current = false;
      invalidateAll();
    }
  }, [address, sweepId, invalidateAll, toast, recordPurchaseResults, handleTxError]);

  useEffect(() => {
    autoBuyRef.current = autoBuyEnabled;
    if (!autoBuyEnabled || !purchases || purchases.length === 0 || isExecutingRef.current || !address) return;
    const currentIds = purchases.map(p => p.id).sort().join(",");
    if (currentIds === lastAutoBuyIdsRef.current) return;
    lastAutoBuyIdsRef.current = currentIds;
    executeBatch();
  }, [autoBuyEnabled, purchases, address, executeBatch]);

  const isOwner = address?.toLowerCase() === sweep.walletAddress.toLowerCase();
  const isRunning = !!progress || !!spreadState;

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-5">
          <Skeleton className="h-20" />
        </CardContent>
      </Card>
    );
  }

  const hasPurchases = purchases && purchases.length > 0;
  const totalCost = purchases?.reduce((sum, p) => sum + parseFloat(p.price), 0) || 0;

  if (!hasPurchases && !autoBuyEnabled) return null;

  return (
    <Card className="border-blue-500/20">
      <CardContent className="p-5">
        <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <ShoppingCart className="w-4 h-4 text-blue-400" />
            {hasPurchases ? `Pending Purchases (${purchases.length})` : "Purchase Queue"}
          </div>

          {isOwner && (
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <Bot className="w-3.5 h-3.5 text-muted-foreground" />
                <span className="text-xs text-muted-foreground">Auto-Buy</span>
                <Switch
                  checked={autoBuyEnabled}
                  onCheckedChange={(val) => {
                    if (!val) lastAutoBuyIdsRef.current = "";
                    setAutoBuyEnabled(val);
                  }}
                  disabled={isRunning || !!spreadState}
                  data-testid="switch-auto-buy"
                />
              </div>
            </div>
          )}
        </div>

        {autoBuyEnabled && !hasPurchases && !isRunning && (
          <div className="flex items-center gap-2 p-3 rounded-md bg-emerald-500/10 border border-emerald-500/20 mb-3">
            <Bot className="w-4 h-4 text-emerald-400 flex-shrink-0" />
            <p className="text-xs text-emerald-400">
              Auto-Buy is active. Purchases will be executed automatically as the sweep engine finds eligible listings.
            </p>
          </div>
        )}

        {progress && (
          <div className="mb-4 p-3 rounded-md bg-primary/5 border border-primary/20">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-primary" />
                <span className="text-sm font-medium text-foreground">
                  {progress.status === "fetching" ? "Preparing purchases..." :
                   progress.status === "confirming" ? progress.currentItem :
                   `Purchasing ${progress.currentItem}...`}
                </span>
              </div>
            </div>
            <Progress value={progress.total > 0 ? ((progress.completed + progress.failed) / progress.total) * 100 : 0} className="h-1.5" />
            <div className="flex items-center gap-3 text-xs mt-2">
              {progress.completed > 0 && (
                <span className="text-emerald-400">{progress.completed} bought</span>
              )}
              {progress.failed > 0 && (
                <span className="text-red-400">{progress.failed} failed</span>
              )}
              {progress.status === "executing" && (
                <span className="text-muted-foreground">Approve the transaction in your wallet</span>
              )}
            </div>
          </div>
        )}

        {spreadState && (
          <div className="mb-4 p-3 rounded-md bg-violet-500/5 border border-violet-500/20">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2">
                {spreadState.status === "waiting" ? (
                  <Timer className="w-4 h-4 text-violet-400" />
                ) : (
                  <Loader2 className="w-4 h-4 animate-spin text-violet-400" />
                )}
                <span className="text-sm font-medium text-foreground">
                  {spreadState.status === "waiting"
                    ? `Next batch in ${formatCountdown(spreadState.secondsRemaining)}`
                    : spreadState.status === "fetching"
                    ? `Preparing ${spreadState.chunkTokenIds.length} items...`
                    : spreadState.status === "confirming"
                    ? `Confirming ${spreadState.chunkTokenIds.length > 1 ? `${spreadState.chunkTokenIds.length} items` : `Token #${spreadState.chunkTokenIds[0]}`}...`
                    : spreadState.chunkTokenIds.length > 1
                    ? `Purchasing ${spreadState.chunkTokenIds.length} items (batch ${spreadState.currentChunk + 1}/${spreadState.totalChunks})...`
                    : `Purchasing Token #${spreadState.chunkTokenIds[0]}...`}
                </span>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={stopSpreadBuy}
                className="gap-1.5 text-destructive"
                data-testid="button-stop-spread"
              >
                <XCircle className="w-3.5 h-3.5" />
                Stop
              </Button>
            </div>
            <Progress
              value={spreadState.total > 0 ? ((spreadState.completed + spreadState.failed) / spreadState.total) * 100 : 0}
              className="h-1.5"
            />
            <div className="flex items-center gap-3 text-xs mt-2 flex-wrap">
              <span className="text-muted-foreground">
                Batch {spreadState.currentChunk + 1} of {spreadState.totalChunks} ({spreadState.completed + spreadState.failed}/{spreadState.total} items)
              </span>
              {spreadState.completed > 0 && (
                <span className="text-emerald-400">{spreadState.completed} bought</span>
              )}
              {spreadState.failed > 0 && (
                <span className="text-red-400">{spreadState.failed} failed</span>
              )}
              <span className="text-violet-400">
                {formatInterval(sweep.intervalMinutes)} between batches
              </span>
            </div>
          </div>
        )}

        {hasPurchases && (
          <>
            <div className="space-y-2">
              {purchases.map((purchase, idx) => {
                const price = parseFloat(purchase.price);
                const isBatchCurrent = progress?.currentItem?.includes(purchase.tokenId);
                const chunkStart = spreadState ? spreadState.currentChunk * spreadState.chunkSize : 0;
                const chunkEnd = spreadState ? chunkStart + spreadState.chunkSize : 0;
                const isInCurrentChunk = spreadState && idx >= chunkStart && idx < chunkEnd && spreadState.status !== "waiting";
                const isSpreadDone = spreadState && idx < chunkStart;
                const isUpNext = spreadState?.status === "waiting" && idx >= chunkStart && idx < chunkEnd;
                const isCurrent = isBatchCurrent || isInCurrentChunk;
                return (
                  <div
                    key={purchase.id}
                    className={`flex items-center justify-between gap-3 p-3 rounded-md ${
                      isCurrent ? "bg-primary/10 border border-primary/20" :
                      isSpreadDone ? "bg-emerald-500/5 border border-emerald-500/10" :
                      isUpNext ? "bg-violet-500/5 border border-violet-500/10" :
                      "bg-muted/30"
                    }`}
                    data-testid={`purchase-item-${purchase.id}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {isCurrent && <Loader2 className="w-3.5 h-3.5 animate-spin text-primary flex-shrink-0" />}
                      {isSpreadDone && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />}
                      <div>
                        <p className="text-sm font-medium text-foreground">Token #{purchase.tokenId}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{price.toFixed(4)} APE</p>
                      </div>
                    </div>
                    {isCurrent && (
                      <Badge variant="outline" className="no-default-hover-elevate no-default-active-elevate text-xs bg-primary/10 text-primary border-primary/20">
                        {(progress?.status === "confirming" || spreadState?.status === "confirming") ? "Confirming" :
                         spreadState?.status === "fetching" ? "Preparing" : "Signing"}
                      </Badge>
                    )}
                    {isSpreadDone && (
                      <Badge variant="outline" className="no-default-hover-elevate no-default-active-elevate text-xs bg-emerald-500/10 text-emerald-400 border-emerald-500/20">
                        Done
                      </Badge>
                    )}
                    {isUpNext && (
                      <Badge variant="outline" className="no-default-hover-elevate no-default-active-elevate text-xs bg-violet-500/10 text-violet-400 border-violet-500/20">
                        Up Next
                      </Badge>
                    )}
                  </div>
                );
              })}
            </div>

            {isOwner && !isRunning && (
              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <p className="text-xs text-muted-foreground">
                    Total: {totalCost.toFixed(4)} APE for {purchases.length} items (paid from wallet)
                  </p>
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5">
                      <Button
                        variant="outline"
                        onClick={() => startSpreadBuy()}
                        disabled={isRunning}
                        className="gap-1.5 rounded-r-none border-r-0"
                        data-testid="button-spread-buy"
                      >
                        <Timer className="w-4 h-4" />
                        Spread Buy
                      </Button>
                      <select
                        value={spreadBatchSize}
                        onChange={(e) => setSpreadBatchSize(Number(e.target.value))}
                        disabled={isRunning}
                        className="min-h-9 rounded-md rounded-l-none border border-input bg-background px-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                        data-testid="select-spread-batch-size"
                      >
                        <option value={1}>1 at a time</option>
                        <option value={2}>2 at a time</option>
                        <option value={3}>3 at a time</option>
                        <option value={5}>5 at a time</option>
                        <option value={10}>10 at a time</option>
                      </select>
                    </div>
                    <Button
                      onClick={() => executeBatch()}
                      disabled={isRunning}
                      className="gap-1.5"
                      data-testid="button-execute-all"
                    >
                      <Zap className="w-4 h-4" />
                      Execute All ({purchases.length})
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {isOwner && !autoBuyEnabled && !isRunning && hasPurchases && (
          <p className="text-xs text-muted-foreground mt-3">
            <strong>Execute All</strong> buys everything in one transaction. <strong>Spread Buy</strong> purchases items in batches every {formatInterval(sweep.intervalMinutes)} — select how many per batch. Multi-item batches use a single wallet signature per batch.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

export default function SweepDetail() {
  const [match, params] = useRoute("/sweep/:id");
  const { address, isConnected } = useAccount();
  const { toast } = useToast();
  const id = params?.id || "";

  const { data: sweep, isLoading } = useQuery<Sweep>({
    queryKey: ["/api/sweeps/detail", id],
    enabled: !!id,
    refetchInterval: 15000,
  });

  const updateStatusMutation = useMutation({
    mutationFn: async (newStatus: string) => {
      const res = await apiRequest("PATCH", `/api/sweeps/${id}/status`, { status: newStatus });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sweeps"] });
      queryClient.invalidateQueries({ queryKey: ["/api/sweeps/detail", id] });
      queryClient.invalidateQueries({ queryKey: ["/api/sweeps", id, "activity"] });
      toast({ title: "Sweep updated" });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const copyAddress = (addr: string) => {
    navigator.clipboard.writeText(addr);
    toast({ title: "Copied to clipboard" });
  };

  if (isLoading) {
    return (
      <div className="max-w-2xl mx-auto pt-8 space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 rounded-md" />
        <Skeleton className="h-48 rounded-md" />
      </div>
    );
  }

  if (!sweep) {
    return (
      <div className="max-w-2xl mx-auto pt-8 text-center py-20">
        <h2 className="text-xl font-bold text-foreground mb-2">Sweep not found</h2>
        <p className="text-muted-foreground text-sm mb-4">This sweep may have been removed or doesn't exist.</p>
        <Link href="/">
          <Button variant="outline" className="gap-2" data-testid="button-back-not-found">
            <ArrowLeft className="w-4 h-4" />
            Back to Dashboard
          </Button>
        </Link>
      </div>
    );
  }

  const budget = parseFloat(sweep.totalBudget);
  const spent = parseFloat(sweep.amountSpent);
  const progressPct = budget > 0 ? (spent / budget) * 100 : 0;
  const remaining = budget - spent;
  const isOwner = isConnected && address?.toLowerCase() === sweep.walletAddress.toLowerCase();
  const canActivate = sweep.status === "pending" && isOwner;
  const canPause = sweep.status === "active";
  const canResume = sweep.status === "paused" || sweep.status === "insufficient_funds";
  const canCancel = ["pending", "active", "paused", "insufficient_funds"].includes(sweep.status) && isOwner;
  const anyTxPending = updateStatusMutation.isPending;

  return (
    <div className="max-w-2xl mx-auto pt-8 space-y-5">
      <div>
        <Link href="/">
          <Button variant="ghost" size="sm" className="gap-1.5 mb-4 text-muted-foreground" data-testid="button-back-detail">
            <ArrowLeft className="w-3.5 h-3.5" />
            Back
          </Button>
        </Link>

        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold text-foreground tracking-tight" data-testid="text-sweep-detail-name">
              {sweep.collectionName || "Unnamed Collection"}
            </h1>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-xs text-muted-foreground font-mono" data-testid="text-detail-address">
                {sweep.collectionAddress}
              </span>
              <button onClick={() => copyAddress(sweep.collectionAddress)} className="text-muted-foreground" data-testid="button-copy-address">
                <Copy className="w-3 h-3" />
              </button>
              <a
                href={`https://apescan.io/address/${sweep.collectionAddress}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted-foreground"
                data-testid="link-explorer"
              >
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
          <Badge
            variant="outline"
            className={`${getStatusColor(sweep.status)} capitalize text-sm no-default-hover-elevate no-default-active-elevate`}
            data-testid="badge-detail-status"
          >
            {sweep.status === "insufficient_funds" ? "Low Funds" : sweep.status}
          </Badge>
        </div>
      </div>

      {sweep.status === "insufficient_funds" && (
        <Card className="border-red-500/30">
          <CardContent className="p-4 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-red-400">Insufficient Wallet Funds</p>
              <p className="text-xs text-muted-foreground mt-1">
                Your wallet ran out of APE to continue purchasing. Add more APE to your wallet and resume the sweep to continue.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      <Card className={sweep.status === "active" ? "glow-blue" : ""}>
        <CardContent className="p-5 space-y-1">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground mb-3">
            <Coins className="w-4 h-4 text-primary" />
            Budget Progress
          </div>

          <div className="flex items-end justify-between gap-2 mb-2">
            <div>
              <p className="text-3xl font-bold text-foreground tracking-tight" data-testid="text-detail-spent">
                {spent.toLocaleString(undefined, { maximumFractionDigits: 2 })}
              </p>
              <p className="text-xs text-muted-foreground">
                of {budget.toLocaleString()} APE budget
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm font-semibold text-foreground">{progressPct.toFixed(1)}%</p>
              <p className="text-xs text-muted-foreground">{remaining.toLocaleString(undefined, { maximumFractionDigits: 2 })} APE left</p>
            </div>
          </div>
          <Progress value={progressPct} className="h-2" />

          <div className="flex items-center gap-4 pt-3 text-sm flex-wrap">
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <Target className="w-3.5 h-3.5 text-primary" />
              <span data-testid="text-detail-items">{sweep.itemsAcquired} items acquired</span>
            </div>
            {sweep.maxQuantity && (
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <Layers className="w-3.5 h-3.5 text-primary" />
                <span>Target: {sweep.maxQuantity} items</span>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {sweep.status === "active" && (
        <PurchaseQueueSection sweepId={id} sweep={sweep} />
      )}

      <SweepActivitySection sweepId={id} />

      <Card>
        <CardContent className="p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground mb-1">
            <Clock className="w-4 h-4 text-primary" />
            Configuration
          </div>

          <div className="divide-y divide-border">
            <InfoRow icon={Wallet} label="Wallet" value={sweep.walletAddress.slice(0, 8) + "..." + sweep.walletAddress.slice(-6)} mono />
            <InfoRow icon={Coins} label="Total Budget" value={`${parseFloat(sweep.totalBudget).toLocaleString()} APE`} />
            {sweep.maxPricePerItem && (
              <InfoRow icon={Target} label="Max Price / Item" value={`${parseFloat(sweep.maxPricePerItem).toLocaleString()} APE`} />
            )}
            {sweep.maxQuantity && (
              <InfoRow icon={Layers} label="Max Quantity" value={`${sweep.maxQuantity} items`} />
            )}
            <InfoRow icon={CalendarClock} label="Start" value={format(new Date(sweep.startTime), "PPp")} />
            <InfoRow icon={CalendarClock} label="End" value={format(new Date(sweep.endTime), "PPp")} />
            <InfoRow icon={Timer} label="Interval" value={formatInterval(sweep.intervalMinutes)} />
            <InfoRow icon={Shield} label="Created" value={formatDistanceToNow(new Date(sweep.createdAt), { addSuffix: true })} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground mb-4">
            <Shield className="w-4 h-4 text-primary" />
            Actions
          </div>

          <div className="flex flex-wrap gap-3">
            {canActivate && (
              <Button
                onClick={() => updateStatusMutation.mutate("active")}
                disabled={anyTxPending}
                className="gap-2"
                data-testid="button-activate"
              >
                <Play className="w-4 h-4" />
                Activate Sweep
              </Button>
            )}

            {canPause && (
              <Button
                variant="secondary"
                onClick={() => updateStatusMutation.mutate("paused")}
                disabled={anyTxPending}
                className="gap-2"
                data-testid="button-pause"
              >
                <Pause className="w-4 h-4" />
                Pause
              </Button>
            )}

            {canResume && (
              <Button
                onClick={() => updateStatusMutation.mutate("active")}
                disabled={anyTxPending}
                className="gap-2"
                data-testid="button-resume"
              >
                <Play className="w-4 h-4" />
                Resume
              </Button>
            )}

            {canCancel && (
              <Button
                variant="outline"
                onClick={() => updateStatusMutation.mutate("cancelled")}
                disabled={anyTxPending}
                className="gap-2 text-destructive"
                data-testid="button-cancel-sweep"
              >
                <XCircle className="w-4 h-4" />
                Cancel Sweep
              </Button>
            )}
          </div>

          {canActivate && (
            <p className="text-xs text-muted-foreground mt-3">
              Activating will start the sweep engine scanning for eligible listings. Purchases will be paid directly from your connected wallet.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
