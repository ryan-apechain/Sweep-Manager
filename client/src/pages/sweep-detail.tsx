import { useQuery, useMutation } from "@tanstack/react-query";
import { useRoute, Link } from "wouter";
import { useAccount } from "wagmi";
import { waitForTransactionReceipt } from "@wagmi/core";
import { formatEther, decodeEventLog } from "viem";
import { SWEEP_ESCROW_ABI } from "@/lib/contract";
import { SEAPORT_ABI } from "@/lib/seaport-abi";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import {
  useDeposit,
  useWithdraw,
  useCancelEscrow,
  useEscrowBalance,
  useBatchExecutePurchases,
  getStoredContractAddress,
} from "@/lib/useEscrow";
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
  ArrowDownToLine,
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
    case "deposited":
      return "bg-blue-500/15 text-blue-400 border-blue-500/20";
    case "pending":
      return "bg-amber-500/15 text-amber-400 border-amber-500/20";
    case "completed":
      return "bg-violet-500/15 text-violet-400 border-violet-500/20";
    case "paused":
      return "bg-orange-500/15 text-orange-400 border-orange-500/20";
    case "cancelled":
      return "bg-red-500/15 text-red-400 border-red-500/20";
    default:
      return "bg-muted text-muted-foreground";
  }
}

function sanitizeValues(value: any): any {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') return value;
  if (Array.isArray(value)) return value.map(sanitizeValues);
  if (typeof value === 'object') {
    if ('type' in value && value.type === 'BigNumber' && 'hex' in value) return value.hex;
    if ('hex' in value && typeof value.hex === 'string' && Object.keys(value).length <= 2) return value.hex;
    const result: Record<string, any> = {};
    for (const [k, v] of Object.entries(value)) {
      result[k] = sanitizeValues(v);
    }
    return result;
  }
  return value;
}

function structToArray(value: any): any {
  if (value === null || value === undefined) return value;
  if (typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(structToArray);
  return Object.values(value).map(structToArray);
}

function InfoRow({ icon: Icon, label, value, mono = false }: { icon: any; label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div className="flex items-center gap-2 text-muted-foreground text-sm min-w-0">
        <Icon className="w-4 h-4 flex-shrink-0 text-primary/70" />
        <span>{label}</span>
      </div>
      <span className={`text-sm text-foreground text-right ${mono ? "font-mono" : ""}`}>{value}</span>
    </div>
  );
}

function formatInterval(minutes: number) {
  if (minutes < 60) return `Every ${minutes} min`;
  if (minutes === 60) return "Every hour";
  if (minutes < 1440) return `Every ${minutes / 60} hours`;
  return `Every ${minutes / 1440} days`;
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
    <Card className="border-primary/30">
      <CardContent className="p-4">
        {isPending && (
          <div className="flex items-center gap-3">
            <Loader2 className="w-5 h-5 text-primary animate-spin" />
            <div>
              <p className="text-sm font-medium text-foreground">Confirm in your wallet</p>
              <p className="text-xs text-muted-foreground">Please approve the {label} transaction in your wallet</p>
            </div>
          </div>
        )}
        {isConfirming && hash && (
          <div className="flex items-center gap-3">
            <Loader2 className="w-5 h-5 text-primary animate-spin" />
            <div>
              <p className="text-sm font-medium text-foreground">Transaction submitted</p>
              <div className="flex items-center gap-1">
                <p className="text-xs text-muted-foreground font-mono">{hash.slice(0, 14)}...{hash.slice(-8)}</p>
                <a
                  href={`https://apescan.io/tx/${hash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary"
                  data-testid="link-pending-tx"
                >
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">Waiting for confirmation on ApeChain...</p>
            </div>
          </div>
        )}
        {error && (
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-destructive">Transaction failed</p>
              <p className="text-xs text-muted-foreground break-words">{error.message.slice(0, 200)}</p>
              <Button variant="ghost" size="sm" onClick={onReset} className="mt-2 gap-1.5" data-testid="button-try-again">
                Try again
              </Button>
            </div>
          </div>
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
    case "completed": return CheckCircle2;
    case "failed": return AlertCircle;
    case "error": return AlertCircle;
    default: return Activity;
  }
}

function getActivityColor(action: string) {
  switch (action) {
    case "purchased": return "text-emerald-400";
    case "completed": return "text-violet-400";
    case "queued": return "text-blue-400";
    case "scan": return "text-muted-foreground";
    case "failed":
    case "error": return "text-destructive";
    default: return "text-muted-foreground";
  }
}

function SweepActivitySection({ sweepId }: { sweepId: string }) {
  const { data: logs, isLoading } = useQuery<SweepActivityLog[]>({
    queryKey: ["/api/sweeps", sweepId, "activity"],
    queryFn: async () => {
      const res = await fetch(`/api/sweeps/${sweepId}/activity?limit=20`);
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

  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-foreground mb-4">
          <Activity className="w-4 h-4 text-primary" />
          Sweep Activity
        </div>

        {!logs || logs.length === 0 ? (
          <div className="text-center py-6">
            <Search className="w-8 h-8 text-muted-foreground/40 mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">No activity yet</p>
            <p className="text-xs text-muted-foreground mt-1">The sweep engine will scan for listings at each interval</p>
          </div>
        ) : (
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
                        <span className="text-xs text-muted-foreground">
                          {log.listingsFound} found
                        </span>
                      )}
                      {(log.itemsPurchased ?? 0) > 0 && (
                        <Badge variant="outline" className="text-xs no-default-hover-elevate no-default-active-elevate bg-emerald-500/10 text-emerald-400 border-emerald-500/20">
                          +{log.itemsPurchased} queued
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

type ExecutionStatus = "idle" | "fetching" | "executing" | "confirming";
interface ExecutionProgress {
  total: number;
  completed: number;
  failed: number;
  currentTokenId: string;
  status: ExecutionStatus;
}

function PurchaseQueueSection({ sweepId, sweep, contractAddress }: { sweepId: string; sweep: Sweep; contractAddress: `0x${string}` | null }) {
  const { address } = useAccount();
  const { toast } = useToast();
  const { batchExecute } = useBatchExecutePurchases(contractAddress);

  const [progress, setProgress] = useState<ExecutionProgress | null>(null);
  const [autoBuyEnabled, setAutoBuyEnabled] = useState(false);
  const autoBuyRef = useRef(false);
  const isExecutingRef = useRef(false);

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

  const executeBatch = useCallback(async () => {
    if (!address || !contractAddress || isExecutingRef.current) return;
    isExecutingRef.current = true;

    try {
      setProgress({ total: 0, completed: 0, failed: 0, currentTokenId: "", status: "fetching" });

      const res = await apiRequest("POST", `/api/sweeps/${sweepId}/purchases/batch-fulfill`, {
        walletAddress: address,
        contractAddress,
      });
      const data = await res.json();
      const batchItems: Array<{ purchaseId: string; tokenId: string; price: string; fulfillment: any }> = data?.items || [];
      const fulfillErrors: string[] = data?.errors || [];
      const totalQueued: number = data?.totalQueued || 0;

      if (batchItems.length === 0) {
        const desc = totalQueued > 0 && fulfillErrors.length > 0
          ? `${totalQueued} queued items failed to get fulfillment data. First error: ${fulfillErrors[0]?.split(': ').slice(-1)[0] || 'Unknown error'}`
          : "All queued items have been processed or none are available.";
        toast({ title: "No purchases to execute", description: desc, variant: fulfillErrors.length > 0 ? "destructive" : "default" });
        setProgress(null);
        isExecutingRef.current = false;
        return;
      }

      const targets: `0x${string}`[] = [];
      const calldatas: `0x${string}`[] = [];
      const values: bigint[] = [];
      const purchaseIds: string[] = [];

      for (const item of batchItems) {
        const txData = item.fulfillment?.fulfillment_data?.transaction;
        if (!txData?.to) {
          console.warn("Skipping item with missing target address:", item.purchaseId);
          continue;
        }

        let calldata = txData.data as `0x${string}` | undefined;

        if (!calldata && txData.input_data && txData.function) {
          try {
            const { Interface } = await import('ethers');
            const fnSig = txData.function as string;
            const fnName = fnSig.match(/^(\w+)\s*\(/)?.[1] || fnSig;
            const inputData = { ...txData.input_data };

            if (address && contractAddress) {
              const recipientKey = Object.keys(inputData).find(k => k.toLowerCase() === 'recipient');
              if (recipientKey && inputData[recipientKey]?.toLowerCase() === contractAddress.toLowerCase()) {
                console.log(`[executeBatch] Client modifying recipient: ${inputData[recipientKey]} -> ${address}`);
                inputData[recipientKey] = address;
              }
            }

            const sanitized = sanitizeValues(inputData);

            const seaportIface = new Interface(SEAPORT_ABI as unknown as any[]);
            const fragment = seaportIface.getFunction(fnName);
            if (fragment) {
              const orderedParams: any[] = [];
              for (const input of fragment.inputs) {
                if (input.name in sanitized) {
                  orderedParams.push(sanitized[input.name]);
                } else {
                  const keys = Object.keys(sanitized);
                  const idx = fragment.inputs.indexOf(input);
                  orderedParams.push(idx < keys.length ? sanitized[keys[idx]] : undefined);
                }
              }

              try {
                calldata = seaportIface.encodeFunctionData(fragment, orderedParams) as `0x${string}`;
                console.log(`Client encoded via Seaport ABI (name-ordered) for ${item.purchaseId}: ${calldata.slice(0, 20)}...`);
              } catch {
                try {
                  calldata = seaportIface.encodeFunctionData(fragment, orderedParams.map(structToArray)) as `0x${string}`;
                  console.log(`Client encoded via Seaport ABI (name-ordered + array) for ${item.purchaseId}: ${calldata.slice(0, 20)}...`);
                } catch {
                  calldata = seaportIface.encodeFunctionData(fragment, Object.values(sanitized)) as `0x${string}`;
                  console.log(`Client encoded via Seaport ABI (fallback) for ${item.purchaseId}: ${calldata.slice(0, 20)}...`);
                }
              }
            } else {
              console.warn(`Function ${fnName} not in Seaport ABI for ${item.purchaseId}`);
            }
          } catch (encErr: any) {
            console.warn(`Client Seaport ABI encoding failed for ${item.purchaseId}:`, encErr.message?.slice(0, 200));
          }
          if (!calldata) continue;
        }

        if (!calldata) {
          console.warn("Skipping item with no calldata:", item.purchaseId);
          continue;
        }

        const itemValue = txData.value ? BigInt(txData.value) : BigInt(0);
        console.log(`[executeBatch] Item ${item.purchaseId}: target=${txData.to}, value=${txData.value} (raw) -> ${itemValue.toString()} (BigInt), calldata length=${calldata.length}`);
        targets.push(txData.to as `0x${string}`);
        calldatas.push(calldata);
        values.push(itemValue);
        purchaseIds.push(item.purchaseId);
      }

      if (targets.length === 0) {
        toast({ title: "No valid purchases", description: "None of the queued items had valid fulfillment data." });
        setProgress(null);
        isExecutingRef.current = false;
        return;
      }

      setProgress({
        total: targets.length,
        completed: 0,
        failed: 0,
        currentTokenId: `${targets.length} items`,
        status: "executing",
      });

      const hash = await batchExecute(
        sweepId,
        address,
        targets,
        calldatas,
        values
      );

      setProgress(prev => prev ? { ...prev, status: "confirming" } : null);

      const receipt = await waitForTransactionReceipt(wagmiConfig, { hash, confirmations: 1 });

      if (receipt.status === "success") {
        const purchaseEvents: { target: string; value: bigint; success: boolean }[] = [];
        for (const log of receipt.logs) {
          try {
            const decoded = decodeEventLog({
              abi: SWEEP_ESCROW_ABI,
              data: log.data,
              topics: log.topics,
            });
            if (decoded.eventName === "PurchaseExecuted") {
              const args = decoded.args as { target: string; value: bigint; success: boolean };
              purchaseEvents.push(args);
            }
          } catch {
          }
        }

        let succeeded = 0;
        let failedCount = 0;
        for (let i = 0; i < purchaseIds.length; i++) {
          const event = purchaseEvents[i];
          const itemSucceeded = event?.success === true;
          if (itemSucceeded) {
            succeeded++;
            try {
              await apiRequest("POST", `/api/sweeps/${sweepId}/purchases/${purchaseIds[i]}/complete`, {
                txHash: receipt.transactionHash,
                status: "confirmed",
                walletAddress: address,
              });
            } catch (err) {
              console.error("Failed to record purchase completion:", err);
            }
          } else {
            failedCount++;
          }
        }

        setProgress(prev => prev ? { ...prev, completed: succeeded, failed: failedCount } : null);
        toast({
          title: "Batch purchase complete",
          description: failedCount > 0
            ? `${succeeded} purchased, ${failedCount} failed (will be retried) out of ${batchItems.length} items.`
            : `Successfully purchased ${succeeded} items from escrow funds with a single transaction.`,
          variant: failedCount > 0 && succeeded === 0 ? "destructive" : "default",
        });
      } else {
        setProgress(prev => prev ? { ...prev, failed: batchItems.length } : null);
        toast({
          title: "Batch purchase failed",
          description: "The transaction was reverted on-chain. Items remain queued for retry.",
          variant: "destructive",
        });
      }

      setProgress(null);
    } catch (err: any) {
      const msg = err?.message || String(err);
      const isRejection = msg.includes("User rejected") || msg.includes("denied");
      const isWalletDisconnect = msg.includes("runtime.sendMessage") ||
        msg.includes("Cannot read properties of undefined") ||
        msg.includes("disconnected") ||
        msg.includes("getChainId");
      const isPreflightError = msg.includes("Sweep not found") ||
        msg.includes("Sweep is not active") ||
        msg.includes("Sweep owner mismatch") ||
        msg.includes("Insufficient escrow");
      const isSimError = msg.includes("Transaction would fail");

      console.error(`[executeBatch] Error:`, msg);

      toast({
        title: isRejection ? "Transaction cancelled" :
               isWalletDisconnect ? "Wallet connection lost" :
               isPreflightError ? "Escrow check failed" :
               isSimError ? "Transaction simulation failed" :
               "Batch execution error",
        description: isRejection ? "You rejected the transaction in your wallet." :
                     isWalletDisconnect ? "Your wallet extension lost connection. Please refresh the page and try again." :
                     isPreflightError ? msg :
                     isSimError ? msg :
                     msg.length > 300 ? msg.slice(0, 300) + "..." : msg,
        variant: "destructive",
      });
      setProgress(null);
    } finally {
      isExecutingRef.current = false;
      invalidateAll();
    }
  }, [address, contractAddress, sweepId, batchExecute, invalidateAll, toast]);

  useEffect(() => {
    autoBuyRef.current = autoBuyEnabled;
  }, [autoBuyEnabled]);

  useEffect(() => {
    if (!autoBuyRef.current || !purchases || purchases.length === 0 || isExecutingRef.current || !address || !contractAddress) return;
    executeBatch();
  }, [purchases, address, contractAddress, executeBatch]);

  const isOwner = address?.toLowerCase() === sweep.walletAddress.toLowerCase();
  const isRunning = !!progress;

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
                  onCheckedChange={setAutoBuyEnabled}
                  disabled={isRunning}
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
                  {progress.status === "fetching" ? "Preparing batch transaction..." :
                   progress.status === "confirming" ? "Confirming batch transaction on-chain..." :
                   `Signing batch purchase (${progress.total} items)...`}
                </span>
              </div>
            </div>
            <Progress value={progress.status === "confirming" ? 75 : progress.status === "fetching" ? 25 : 50} className="h-1.5" />
            <div className="flex items-center gap-3 text-xs mt-2">
              {progress.completed > 0 && (
                <span className="text-emerald-400">{progress.completed} bought</span>
              )}
              {progress.failed > 0 && (
                <span className="text-red-400">{progress.failed} failed</span>
              )}
              {progress.status === "executing" && (
                <span className="text-muted-foreground">Approve the single transaction in your wallet to buy all items from escrow</span>
              )}
            </div>
          </div>
        )}

        {hasPurchases && (
          <>
            <div className="space-y-2">
              {purchases.map((purchase) => {
                const price = parseFloat(purchase.price);
                const isCurrent = progress?.currentTokenId === purchase.tokenId;
                return (
                  <div
                    key={purchase.id}
                    className={`flex items-center justify-between gap-3 p-3 rounded-md ${isCurrent ? "bg-primary/10 border border-primary/20" : "bg-muted/30"}`}
                    data-testid={`purchase-item-${purchase.id}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {isCurrent && <Loader2 className="w-3.5 h-3.5 animate-spin text-primary flex-shrink-0" />}
                      <div>
                        <p className="text-sm font-medium text-foreground">Token #{purchase.tokenId}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{price.toFixed(4)} APE</p>
                      </div>
                    </div>
                    {isCurrent && (
                      <Badge variant="outline" className="no-default-hover-elevate no-default-active-elevate text-xs bg-primary/10 text-primary border-primary/20">
                        {progress?.status === "confirming" ? "Confirming" : "Signing"}
                      </Badge>
                    )}
                  </div>
                );
              })}
            </div>

            {isOwner && !isRunning && (
              <div className="mt-4 flex items-center justify-between gap-3 flex-wrap">
                <p className="text-xs text-muted-foreground">
                  Total: {totalCost.toFixed(4)} APE for {purchases.length} items
                </p>
                <Button
                  onClick={() => executeBatch()}
                  disabled={isRunning || !contractAddress}
                  className="gap-1.5"
                  data-testid="button-execute-all"
                >
                  <Zap className="w-4 h-4" />
                  Execute All ({purchases.length})
                </Button>
              </div>
            )}
          </>
        )}

        {isOwner && !autoBuyEnabled && !isRunning && (
          <p className="text-xs text-muted-foreground mt-3">
            Click "Execute All" to buy all queued items in a single transaction using your escrow deposit. Enable Auto-Buy to purchase automatically as listings are found.
          </p>
        )}

        {isOwner && !contractAddress && (
          <div className="flex items-center gap-2 p-3 rounded-md bg-amber-500/10 border border-amber-500/20 mt-3">
            <AlertCircle className="w-4 h-4 text-amber-400 flex-shrink-0" />
            <p className="text-xs text-amber-400">
              Deploy an escrow contract and deposit funds before executing purchases. Purchases are paid from your escrow balance.
            </p>
          </div>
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

  const [contractAddress, setContractAddress] = useState<`0x${string}` | null>(null);

  const { data: serverContract } = useQuery<{ contractAddress: string | null }>({
    queryKey: ["/api/contract-address"],
  });

  useEffect(() => {
    const stored = getStoredContractAddress();
    if (serverContract?.contractAddress) {
      setContractAddress(serverContract.contractAddress as `0x${string}`);
    } else if (stored) {
      setContractAddress(stored);
    }
  }, [serverContract]);

  const { data: sweep, isLoading } = useQuery<Sweep>({
    queryKey: ["/api/sweeps/detail", id],
    enabled: !!id,
    refetchInterval: 15000,
  });

  const sweepWallet = sweep?.walletAddress;
  const depositHook = useDeposit(contractAddress, id, address);
  const withdrawHook = useWithdraw(contractAddress, id, address);
  const cancelHook = useCancelEscrow(contractAddress, id, address);
  const { balance: escrowBalance, refetch: refetchBalance } = useEscrowBalance(contractAddress, id, sweepWallet);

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

  const recordDepositMutation = useMutation({
    mutationFn: async (txHash: string) => {
      const res = await apiRequest("POST", `/api/sweeps/${id}/deposit`, { txHash });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sweeps"] });
      queryClient.invalidateQueries({ queryKey: ["/api/sweeps/detail", id] });
      refetchBalance();
    },
  });

  useEffect(() => {
    if (depositHook.isSuccess && depositHook.hash) {
      recordDepositMutation.mutate(depositHook.hash);
      toast({
        title: "Deposit confirmed",
        description: "Your APE has been deposited into escrow. The sweep is now ready to activate.",
      });
      depositHook.reset();
    }
  }, [depositHook.isSuccess]);

  useEffect(() => {
    if (withdrawHook.isSuccess && withdrawHook.hash) {
      refetchBalance();
      toast({ title: "Withdrawal confirmed", description: "Your funds have been withdrawn from escrow." });
      withdrawHook.reset();
    }
  }, [withdrawHook.isSuccess]);

  useEffect(() => {
    if (cancelHook.isSuccess && cancelHook.hash) {
      updateStatusMutation.mutate("cancelled");
      refetchBalance();
      toast({ title: "Sweep cancelled", description: "Your remaining funds have been refunded from escrow." });
      cancelHook.reset();
    }
  }, [cancelHook.isSuccess]);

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
  const progress = budget > 0 ? (spent / budget) * 100 : 0;
  const remaining = budget - spent;
  const isOwner = isConnected && address?.toLowerCase() === sweep.walletAddress.toLowerCase();
  const canDeposit = sweep.status === "pending" && isOwner;
  const canActivate = sweep.status === "deposited";
  const canPause = sweep.status === "active";
  const canResume = sweep.status === "paused";
  const canCancel = ["pending", "deposited", "active", "paused"].includes(sweep.status) && isOwner;
  const canWithdraw = ["deposited", "completed", "cancelled"].includes(sweep.status) && isOwner;
  const hasContract = !!contractAddress;
  const hasEscrowBalance = escrowBalance !== undefined && escrowBalance > BigInt(0);
  const anyTxPending = depositHook.isPending || depositHook.isConfirming || withdrawHook.isPending || withdrawHook.isConfirming || cancelHook.isPending || cancelHook.isConfirming;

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
            {sweep.status}
          </Badge>
        </div>
      </div>

      <TxStatusBanner
        isPending={depositHook.isPending}
        isConfirming={depositHook.isConfirming}
        hash={depositHook.hash}
        error={depositHook.error}
        onReset={depositHook.reset}
        label="deposit"
      />
      <TxStatusBanner
        isPending={withdrawHook.isPending}
        isConfirming={withdrawHook.isConfirming}
        hash={withdrawHook.hash}
        error={withdrawHook.error}
        onReset={withdrawHook.reset}
        label="withdrawal"
      />
      <TxStatusBanner
        isPending={cancelHook.isPending}
        isConfirming={cancelHook.isConfirming}
        hash={cancelHook.hash}
        error={cancelHook.error}
        onReset={cancelHook.reset}
        label="cancellation"
      />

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
              <p className="text-sm font-semibold text-foreground">{progress.toFixed(1)}%</p>
              <p className="text-xs text-muted-foreground">{remaining.toLocaleString(undefined, { maximumFractionDigits: 2 })} APE left</p>
            </div>
          </div>
          <Progress value={progress} className="h-2" />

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

          {hasContract && hasEscrowBalance && (
            <div className="flex items-center gap-1.5 pt-2 text-sm">
              <Shield className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-emerald-400 font-medium" data-testid="text-escrow-balance">
                {parseFloat(formatEther(escrowBalance)).toLocaleString(undefined, { maximumFractionDigits: 4 })} APE in escrow
              </span>
            </div>
          )}
        </CardContent>
      </Card>

      {sweep.status === "active" && (
        <PurchaseQueueSection sweepId={id} sweep={sweep} contractAddress={contractAddress} />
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
            {sweep.depositTxHash && (
              <div className="flex items-start justify-between gap-4 py-3">
                <div className="flex items-center gap-2 text-muted-foreground text-sm">
                  <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-400" />
                  <span>Deposit Tx</span>
                </div>
                <a
                  href={`https://apescan.io/tx/${sweep.depositTxHash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-primary font-mono flex items-center gap-1"
                  data-testid="link-deposit-tx"
                >
                  {sweep.depositTxHash.slice(0, 10)}...
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground mb-4">
            <Shield className="w-4 h-4 text-primary" />
            Actions
          </div>

          {!hasContract && canDeposit && (
            <div className="flex items-start gap-3 p-3 rounded-md bg-amber-500/10 border border-amber-500/20 mb-4">
              <AlertCircle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm text-amber-400 font-medium">Escrow contract not deployed</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Deploy the escrow contract first from the Dashboard settings to enable on-chain deposits.
                </p>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            {canDeposit && hasContract && (
              <Button
                onClick={() => depositHook.deposit(sweep.totalBudget)}
                disabled={anyTxPending}
                className="gap-2"
                data-testid="button-deposit"
              >
                {depositHook.isPending || depositHook.isConfirming ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Coins className="w-4 h-4" />
                )}
                {depositHook.isPending ? "Confirm in wallet..." : depositHook.isConfirming ? "Confirming..." : `Deposit ${budget} APE`}
              </Button>
            )}

            {canActivate && (
              <Button
                onClick={() => updateStatusMutation.mutate("active")}
                disabled={updateStatusMutation.isPending || anyTxPending}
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
                disabled={updateStatusMutation.isPending || anyTxPending}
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
                disabled={updateStatusMutation.isPending || anyTxPending}
                className="gap-2"
                data-testid="button-resume"
              >
                <Play className="w-4 h-4" />
                Resume
              </Button>
            )}

            {canWithdraw && hasContract && hasEscrowBalance && (
              <Button
                variant="secondary"
                onClick={() => withdrawHook.withdraw()}
                disabled={anyTxPending}
                className="gap-2"
                data-testid="button-withdraw"
              >
                {withdrawHook.isPending || withdrawHook.isConfirming ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ArrowDownToLine className="w-4 h-4" />
                )}
                {withdrawHook.isPending ? "Confirm..." : "Withdraw Funds"}
              </Button>
            )}

            {canCancel && (
              <>
                {hasContract && hasEscrowBalance ? (
                  <Button
                    variant="outline"
                    onClick={() => cancelHook.cancel()}
                    disabled={anyTxPending}
                    className="gap-2 text-destructive"
                    data-testid="button-cancel-sweep"
                  >
                    {cancelHook.isPending || cancelHook.isConfirming ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <XCircle className="w-4 h-4" />
                    )}
                    {cancelHook.isPending ? "Confirm..." : "Cancel & Refund"}
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    onClick={() => updateStatusMutation.mutate("cancelled")}
                    disabled={updateStatusMutation.isPending || anyTxPending}
                    className="gap-2 text-destructive"
                    data-testid="button-cancel-sweep"
                  >
                    <XCircle className="w-4 h-4" />
                    Cancel Sweep
                  </Button>
                )}
              </>
            )}
          </div>

          {canDeposit && hasContract && (
            <p className="text-xs text-muted-foreground mt-3">
              Depositing will send {budget} APE from your wallet to the escrow smart contract on ApeChain. You can withdraw unspent funds anytime.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
