import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Link } from "wouter";
import {
  Clock,
  Coins,
  Target,
  ArrowRight,
  Layers,
} from "lucide-react";
import type { Sweep } from "@shared/schema";
import { formatDistanceToNow, format } from "date-fns";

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

function truncateAddress(address: string) {
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

export default function SweepCard({ sweep }: { sweep: Sweep }) {
  const budget = parseFloat(sweep.totalBudget);
  const spent = parseFloat(sweep.amountSpent);
  const progress = budget > 0 ? (spent / budget) * 100 : 0;
  const isActive = sweep.status === "active";
  const now = new Date();
  const endTime = new Date(sweep.endTime);
  const startTime = new Date(sweep.startTime);
  const timeInfo =
    now < startTime
      ? `Starts ${formatDistanceToNow(startTime, { addSuffix: true })}`
      : now < endTime
        ? `Ends ${formatDistanceToNow(endTime, { addSuffix: true })}`
        : `Ended ${formatDistanceToNow(endTime, { addSuffix: true })}`;

  return (
    <Card className={`hover-elevate transition-all duration-200 ${isActive ? "glow-blue" : ""}`} data-testid={`card-sweep-${sweep.id}`}>
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3 mb-4 flex-wrap">
          <div className="min-w-0 flex-1">
            <h3 className="font-semibold text-foreground text-base truncate" data-testid={`text-sweep-name-${sweep.id}`}>
              {sweep.collectionName || truncateAddress(sweep.collectionAddress)}
            </h3>
            <p className="text-xs text-muted-foreground font-mono mt-0.5" data-testid={`text-sweep-address-${sweep.id}`}>
              {truncateAddress(sweep.collectionAddress)}
            </p>
          </div>
          <Badge
            variant="outline"
            className={`${getStatusColor(sweep.status)} capitalize text-xs no-default-hover-elevate no-default-active-elevate`}
            data-testid={`badge-status-${sweep.id}`}
          >
            {sweep.status === "insufficient_funds" ? "Low Funds" : sweep.status}
          </Badge>
        </div>

        <div className="space-y-3">
          <div className="flex items-center gap-4 flex-wrap text-sm">
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <Coins className="w-3.5 h-3.5 text-primary" />
              <span data-testid={`text-budget-${sweep.id}`}>{parseFloat(sweep.totalBudget).toLocaleString()} APE</span>
            </div>
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <Target className="w-3.5 h-3.5 text-primary" />
              <span data-testid={`text-items-${sweep.id}`}>{sweep.itemsAcquired} items</span>
            </div>
            {sweep.maxQuantity && (
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <Layers className="w-3.5 h-3.5 text-primary" />
                <span>Max {sweep.maxQuantity}</span>
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between text-xs text-muted-foreground mb-1.5">
              <span>{spent.toFixed(2)} / {budget.toLocaleString()} APE spent</span>
              <span>{progress.toFixed(0)}%</span>
            </div>
            <Progress value={progress} className="h-1.5" />
          </div>

          <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Clock className="w-3 h-3" />
              <span>{timeInfo}</span>
            </div>
            <Link href={`/sweep/${sweep.id}`}>
              <Button variant="ghost" size="sm" className="gap-1 text-xs" data-testid={`button-view-sweep-${sweep.id}`}>
                View Details
                <ArrowRight className="w-3 h-3" />
              </Button>
            </Link>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
