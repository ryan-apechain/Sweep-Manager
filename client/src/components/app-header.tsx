import { ConnectButton } from "@rainbow-me/rainbowkit";
import { Link, useLocation } from "wouter";
import { Shield, Plus, LayoutDashboard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function AppHeader() {
  const [location] = useLocation();

  return (
    <header className="sticky top-0 z-50 border-b border-border/50" style={{ backdropFilter: "blur(16px) saturate(180%)", backgroundColor: "hsla(224, 40%, 5%, 0.85)" }}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4 h-16">
          <div className="flex items-center gap-6 flex-wrap">
            <Link href="/" data-testid="link-home">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-md bg-primary flex items-center justify-center">
                  <Shield className="w-4 h-4 text-primary-foreground" />
                </div>
                <span className="font-bold text-lg tracking-tight text-foreground hidden sm:inline">
                  ApeChain <span className="text-muted-foreground font-normal">Sweeps</span>
                </span>
              </div>
            </Link>

            <nav className="flex items-center gap-1">
              <Link href="/">
                <Button
                  variant="ghost"
                  size="sm"
                  className={cn(
                    "gap-1.5",
                    location === "/" && "bg-secondary"
                  )}
                  data-testid="link-dashboard"
                >
                  <LayoutDashboard className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Dashboard</span>
                </Button>
              </Link>
              <Link href="/create">
                <Button
                  variant="ghost"
                  size="sm"
                  className={cn(
                    "gap-1.5",
                    location === "/create" && "bg-secondary"
                  )}
                  data-testid="link-create-sweep"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">New Sweep</span>
                </Button>
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-3" data-testid="wallet-connect-area">
            <ConnectButton
              chainStatus="icon"
              showBalance={true}
              accountStatus={{
                smallScreen: "avatar",
                largeScreen: "full",
              }}
            />
          </div>
        </div>
      </div>
    </header>
  );
}
