import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAccount } from "wagmi";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import {
  useDeployEscrow,
  getStoredContractAddress,
  setStoredContractAddress,
} from "@/lib/useEscrow";
import {
  Shield,
  Loader2,
  CheckCircle2,
  ExternalLink,
  Copy,
  AlertCircle,
  Rocket,
} from "lucide-react";

export default function DeployContract() {
  const { isConnected } = useAccount();
  const { toast } = useToast();
  const [manualAddress, setManualAddress] = useState("");

  const { data: serverContract, isLoading: loadingContract } = useQuery<{ contractAddress: string | null }>({
    queryKey: ["/api/contract-address"],
  });

  const deployHook = useDeployEscrow();

  const saveAddressMutation = useMutation({
    mutationFn: async (address: string) => {
      const res = await apiRequest("POST", "/api/contract-address", { address });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/contract-address"] });
      toast({ title: "Contract address saved" });
    },
  });

  useEffect(() => {
    if (deployHook.contractAddress) {
      saveAddressMutation.mutate(deployHook.contractAddress);
      setStoredContractAddress(deployHook.contractAddress);
    }
  }, [deployHook.contractAddress]);

  const currentAddress = serverContract?.contractAddress || getStoredContractAddress();

  const handleSaveManual = () => {
    if (/^0x[a-fA-F0-9]{40}$/.test(manualAddress)) {
      saveAddressMutation.mutate(manualAddress);
      setStoredContractAddress(manualAddress);
      setManualAddress("");
    } else {
      toast({ title: "Invalid address", description: "Please enter a valid Ethereum address", variant: "destructive" });
    }
  };

  const copyAddress = () => {
    if (currentAddress) {
      navigator.clipboard.writeText(currentAddress);
      toast({ title: "Copied to clipboard" });
    }
  };

  if (loadingContract) return null;

  if (currentAddress) {
    return (
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2 min-w-0">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
              <span className="text-sm font-medium text-foreground">Escrow Contract</span>
              <span className="text-xs text-muted-foreground font-mono truncate" data-testid="text-contract-address">
                {currentAddress.slice(0, 10)}...{currentAddress.slice(-8)}
              </span>
              <button onClick={copyAddress} className="text-muted-foreground flex-shrink-0" data-testid="button-copy-contract">
                <Copy className="w-3 h-3" />
              </button>
              <a
                href={`https://apescan.io/address/${currentAddress}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted-foreground flex-shrink-0"
                data-testid="link-contract-explorer"
              >
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-primary/20">
      <CardContent className="p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-foreground mb-3">
          <Shield className="w-4 h-4 text-primary" />
          Escrow Smart Contract
        </div>

        <p className="text-sm text-muted-foreground mb-4">
          Deploy the escrow contract to ApeChain to enable on-chain fund deposits for your sweeps.
          This only needs to be done once.
        </p>

        {deployHook.error && (
          <div className="flex items-start gap-2 p-3 rounded-md bg-destructive/10 border border-destructive/20 mb-4">
            <AlertCircle className="w-4 h-4 text-destructive flex-shrink-0 mt-0.5" />
            <p className="text-xs text-destructive break-words">{deployHook.error.message.slice(0, 200)}</p>
          </div>
        )}

        {deployHook.hash && !deployHook.contractAddress && (
          <div className="flex items-center gap-2 p-3 rounded-md bg-primary/10 border border-primary/20 mb-4">
            <Loader2 className="w-4 h-4 text-primary animate-spin flex-shrink-0" />
            <div>
              <p className="text-sm text-foreground">Deploying contract...</p>
              <a
                href={`https://apescan.io/tx/${deployHook.hash}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-primary font-mono flex items-center gap-1"
                data-testid="link-deploy-tx"
              >
                {deployHook.hash.slice(0, 14)}...
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        )}

        <div className="space-y-3">
          {isConnected && (
            <Button
              onClick={deployHook.deploy}
              disabled={deployHook.isPending || deployHook.isConfirming}
              className="gap-2 w-full"
              data-testid="button-deploy-contract"
            >
              {deployHook.isPending || deployHook.isConfirming ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Rocket className="w-4 h-4" />
              )}
              {deployHook.isPending
                ? "Confirm in wallet..."
                : deployHook.isConfirming
                  ? "Deploying..."
                  : "Deploy Escrow Contract"}
            </Button>
          )}

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-card px-2 text-muted-foreground">or enter existing address</span>
            </div>
          </div>

          <div className="flex gap-2">
            <Input
              placeholder="0x..."
              value={manualAddress}
              onChange={(e) => setManualAddress(e.target.value)}
              className="font-mono text-xs"
              data-testid="input-contract-address"
            />
            <Button
              variant="secondary"
              onClick={handleSaveManual}
              disabled={!manualAddress || saveAddressMutation.isPending}
              data-testid="button-save-contract"
            >
              Save
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
