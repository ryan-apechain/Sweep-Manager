import { Card, CardContent } from "@/components/ui/card";
import {
  Zap,
  Coins,
  Target,
  TrendingUp,
} from "lucide-react";
import type { Sweep } from "@shared/schema";

export default function StatsOverview({ sweeps }: { sweeps: Sweep[] }) {
  const activeSweeps = sweeps.filter((s) => s.status === "active" || s.status === "deposited").length;
  const totalBudget = sweeps.reduce((acc, s) => acc + parseFloat(s.totalBudget), 0);
  const totalSpent = sweeps.reduce((acc, s) => acc + parseFloat(s.amountSpent), 0);
  const totalItems = sweeps.reduce((acc, s) => acc + s.itemsAcquired, 0);

  const stats = [
    {
      label: "Active Sweeps",
      value: activeSweeps.toString(),
      icon: Zap,
      accent: "text-emerald-400",
      bgAccent: "bg-emerald-500/10",
    },
    {
      label: "Total Budget",
      value: `${totalBudget.toLocaleString(undefined, { maximumFractionDigits: 0 })} APE`,
      icon: Coins,
      accent: "text-primary",
      bgAccent: "bg-primary/10",
    },
    {
      label: "Amount Spent",
      value: `${totalSpent.toLocaleString(undefined, { maximumFractionDigits: 2 })} APE`,
      icon: TrendingUp,
      accent: "text-violet-400",
      bgAccent: "bg-violet-500/10",
    },
    {
      label: "Items Acquired",
      value: totalItems.toString(),
      icon: Target,
      accent: "text-amber-400",
      bgAccent: "bg-amber-500/10",
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {stats.map((stat) => (
        <Card key={stat.label} data-testid={`card-stat-${stat.label.toLowerCase().replace(/\s/g, "-")}`}>
          <CardContent className="p-4">
            <div className="flex items-start justify-between gap-2 mb-2">
              <p className="text-xs text-muted-foreground font-medium">{stat.label}</p>
              <div className={`w-7 h-7 rounded-md ${stat.bgAccent} flex items-center justify-center flex-shrink-0`}>
                <stat.icon className={`w-3.5 h-3.5 ${stat.accent}`} />
              </div>
            </div>
            <p className="text-xl font-bold text-foreground tracking-tight">{stat.value}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
