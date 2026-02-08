import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { WagmiProvider } from "wagmi";
import { RainbowKitProvider, darkTheme } from "@rainbow-me/rainbowkit";
import { wagmiConfig } from "./lib/wagmi";
import NotFound from "@/pages/not-found";
import Dashboard from "@/pages/dashboard";
import CreateSweep from "@/pages/create-sweep";
import SweepDetail from "@/pages/sweep-detail";
import AppHeader from "@/components/app-header";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/create" component={CreateSweep} />
      <Route path="/sweep/:id" component={SweepDetail} />
      <Route component={NotFound} />
    </Switch>
  );
}

const rainbowTheme = darkTheme({
  accentColor: "#0054FA",
  accentColorForeground: "white",
  borderRadius: "medium",
  fontStack: "system",
});

rainbowTheme.colors.modalBackground = "hsl(222, 33%, 8%)";
rainbowTheme.colors.profileForeground = "hsl(222, 33%, 8%)";

function App() {
  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider theme={rainbowTheme} locale="en-US">
          <TooltipProvider>
            <div className="min-h-screen bg-background bg-grid">
              <AppHeader />
              <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
                <Router />
              </main>
            </div>
            <Toaster />
          </TooltipProvider>
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}

export default App;
