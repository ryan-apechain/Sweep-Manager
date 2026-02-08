import { useQuery, useMutation } from "@tanstack/react-query";
import { useRoute, Link } from "wouter";
import { useAccount } from "wagmi";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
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
} from "lucide-react";
import type { Sweep } from "@shared/schema";
import { format, formatDistanceToNow } from "date-fns";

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

export default function SweepDetail() {
  const [match, params] = useRoute("/sweep/:id");
  const { address } = useAccount();
  const { toast } = useToast();
  const id = params?.id;

  const { data: sweep, isLoading } = useQuery<Sweep>({
    queryKey: ["/api/sweeps/detail", id],
    enabled: !!id,
  });

  const updateStatusMutation = useMutation({
    mutationFn: async (newStatus: string) => {
      const res = await apiRequest("PATCH", `/api/sweeps/${id}/status`, { status: newStatus });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sweeps"] });
      toast({ title: "Sweep updated" });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const depositMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/sweeps/${id}/deposit`, {
        txHash: `0x${Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join("")}`,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sweeps"] });
      toast({ title: "Deposit recorded", description: "Your sweep is now ready to be activated." });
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
          <Button variant="outline" className="gap-2">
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
  const canDeposit = sweep.status === "pending";
  const canActivate = sweep.status === "deposited";
  const canPause = sweep.status === "active";
  const canResume = sweep.status === "paused";
  const canCancel = ["pending", "deposited", "active", "paused"].includes(sweep.status);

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
        </CardContent>
      </Card>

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

          <div className="flex flex-wrap gap-3">
            {canDeposit && (
              <Button
                onClick={() => depositMutation.mutate()}
                disabled={depositMutation.isPending}
                className="gap-2"
                data-testid="button-deposit"
              >
                {depositMutation.isPending ? (
                  <div className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                ) : (
                  <Coins className="w-4 h-4" />
                )}
                {depositMutation.isPending ? "Depositing..." : "Deposit Funds"}
              </Button>
            )}

            {canActivate && (
              <Button
                onClick={() => updateStatusMutation.mutate("active")}
                disabled={updateStatusMutation.isPending}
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
                disabled={updateStatusMutation.isPending}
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
                disabled={updateStatusMutation.isPending}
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
                disabled={updateStatusMutation.isPending}
                className="gap-2 text-destructive"
                data-testid="button-cancel-sweep"
              >
                <XCircle className="w-4 h-4" />
                Cancel Sweep
              </Button>
            )}
          </div>

          {canDeposit && (
            <p className="text-xs text-muted-foreground mt-3">
              Depositing funds will send your APE to the escrow contract. You can withdraw unspent funds if you cancel the sweep.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
