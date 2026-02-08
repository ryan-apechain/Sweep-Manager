import { useState, useEffect, useCallback } from "react";
import {
  useWriteContract,
  useWaitForTransactionReceipt,
  useReadContract,
  useDeployContract,
  useAccount,
  useSwitchChain,
} from "wagmi";
import { parseEther, keccak256, encodePacked } from "viem";
import { SWEEP_ESCROW_ABI, SWEEP_ESCROW_BYTECODE } from "./contract";
import { apeChain } from "./wagmi";

async function ensureApeChain(chainId: number | undefined, switchChainAsync: (args: { chainId: number }) => Promise<any>) {
  if (chainId !== apeChain.id) {
    await switchChainAsync({ chainId: apeChain.id });
  }
}

const CONTRACT_ADDRESS_KEY = "sweepEscrowContractAddress";

export function getStoredContractAddress(): `0x${string}` | null {
  const stored = localStorage.getItem(CONTRACT_ADDRESS_KEY);
  if (stored && /^0x[a-fA-F0-9]{40}$/.test(stored)) {
    return stored as `0x${string}`;
  }
  return null;
}

export function setStoredContractAddress(address: string) {
  localStorage.setItem(CONTRACT_ADDRESS_KEY, address);
}

export function sweepIdToBytes32(sweepId: string, walletAddress?: string): `0x${string}` {
  if (walletAddress) {
    return keccak256(encodePacked(["address", "string"], [walletAddress as `0x${string}`, sweepId]));
  }
  return keccak256(encodePacked(["string"], [sweepId]));
}

export function useDeployEscrow() {
  const { deployContract, data: hash, isPending, error, reset } = useDeployContract();
  const { chainId } = useAccount();
  const { switchChainAsync } = useSwitchChain();

  const { data: receipt, isLoading: isConfirming } = useWaitForTransactionReceipt({
    hash,
  });

  useEffect(() => {
    if (receipt?.contractAddress) {
      setStoredContractAddress(receipt.contractAddress);
    }
  }, [receipt]);

  const deploy = useCallback(async () => {
    await ensureApeChain(chainId, switchChainAsync);
    deployContract({
      abi: SWEEP_ESCROW_ABI,
      bytecode: SWEEP_ESCROW_BYTECODE,
    });
  }, [deployContract, chainId, switchChainAsync]);

  return {
    deploy,
    hash,
    contractAddress: receipt?.contractAddress || null,
    isPending,
    isConfirming,
    error,
    reset,
  };
}

export function useDeposit(contractAddress: `0x${string}` | null, sweepId: string, walletAddress?: string) {
  const bytes32Id = sweepIdToBytes32(sweepId, walletAddress);
  const { chainId } = useAccount();
  const { switchChainAsync } = useSwitchChain();

  const { writeContract, data: hash, isPending, error, reset } = useWriteContract();

  const { data: receipt, isLoading: isConfirming } = useWaitForTransactionReceipt({
    hash,
  });

  const deposit = useCallback(
    async (amountInApe: string) => {
      if (!contractAddress) return;
      await ensureApeChain(chainId, switchChainAsync);
      writeContract({
        address: contractAddress,
        abi: SWEEP_ESCROW_ABI,
        functionName: "deposit",
        args: [bytes32Id],
        value: parseEther(amountInApe),
        chainId: apeChain.id,
      });
    },
    [contractAddress, bytes32Id, writeContract, chainId, switchChainAsync]
  );

  return {
    deposit,
    hash,
    receipt,
    isPending,
    isConfirming,
    isSuccess: !!receipt,
    error,
    reset,
  };
}

export function useWithdraw(contractAddress: `0x${string}` | null, sweepId: string, walletAddress?: string) {
  const bytes32Id = sweepIdToBytes32(sweepId, walletAddress);
  const { chainId } = useAccount();
  const { switchChainAsync } = useSwitchChain();

  const { writeContract, data: hash, isPending, error, reset } = useWriteContract();

  const { data: receipt, isLoading: isConfirming } = useWaitForTransactionReceipt({
    hash,
  });

  const withdraw = useCallback(async () => {
    if (!contractAddress) return;
    await ensureApeChain(chainId, switchChainAsync);
    writeContract({
      address: contractAddress,
      abi: SWEEP_ESCROW_ABI,
      functionName: "withdraw",
      args: [bytes32Id],
      chainId: apeChain.id,
    });
  }, [contractAddress, bytes32Id, writeContract, chainId, switchChainAsync]);

  return {
    withdraw,
    hash,
    receipt,
    isPending,
    isConfirming,
    isSuccess: !!receipt,
    error,
    reset,
  };
}

export function useCancelEscrow(contractAddress: `0x${string}` | null, sweepId: string, walletAddress?: string) {
  const bytes32Id = sweepIdToBytes32(sweepId, walletAddress);
  const { chainId } = useAccount();
  const { switchChainAsync } = useSwitchChain();

  const { writeContract, data: hash, isPending, error, reset } = useWriteContract();

  const { data: receipt, isLoading: isConfirming } = useWaitForTransactionReceipt({
    hash,
  });

  const cancel = useCallback(async () => {
    if (!contractAddress) return;
    await ensureApeChain(chainId, switchChainAsync);
    writeContract({
      address: contractAddress,
      abi: SWEEP_ESCROW_ABI,
      functionName: "cancel",
      args: [bytes32Id],
      chainId: apeChain.id,
    });
  }, [contractAddress, bytes32Id, writeContract, chainId, switchChainAsync]);

  return {
    cancel,
    hash,
    receipt,
    isPending,
    isConfirming,
    isSuccess: !!receipt,
    error,
    reset,
  };
}

export function useEscrowBalance(contractAddress: `0x${string}` | null, sweepId: string, walletAddress?: string) {
  const bytes32Id = sweepIdToBytes32(sweepId, walletAddress);

  const { data, isLoading, refetch } = useReadContract({
    address: contractAddress || undefined,
    abi: SWEEP_ESCROW_ABI,
    functionName: "getBalance",
    args: [bytes32Id],
    query: {
      enabled: !!contractAddress,
    },
  });

  return {
    balance: data as bigint | undefined,
    isLoading,
    refetch,
  };
}

export function useBatchExecutePurchases(contractAddress: `0x${string}` | null) {
  const { writeContractAsync } = useWriteContract();
  const { chainId } = useAccount();
  const { switchChainAsync } = useSwitchChain();

  const batchExecute = useCallback(
    async (
      sweepId: string,
      walletAddress: string,
      targets: `0x${string}`[],
      calldatas: `0x${string}`[],
      values: bigint[]
    ) => {
      if (!contractAddress) throw new Error("No escrow contract deployed");
      await ensureApeChain(chainId, switchChainAsync);
      const bytes32Id = sweepIdToBytes32(sweepId, walletAddress);
      return writeContractAsync({
        address: contractAddress,
        abi: SWEEP_ESCROW_ABI,
        functionName: "batchExecutePurchases",
        args: [bytes32Id, targets, calldatas, values],
        chainId: apeChain.id,
      });
    },
    [contractAddress, writeContractAsync, chainId, switchChainAsync]
  );

  return { batchExecute };
}

export function useEscrowSweep(contractAddress: `0x${string}` | null, sweepId: string, walletAddress?: string) {
  const bytes32Id = sweepIdToBytes32(sweepId, walletAddress);

  const { data, isLoading, refetch } = useReadContract({
    address: contractAddress || undefined,
    abi: SWEEP_ESCROW_ABI,
    functionName: "getSweep",
    args: [bytes32Id],
    query: {
      enabled: !!contractAddress,
    },
  });

  return {
    data: data as [string, bigint, bigint, boolean] | undefined,
    isLoading,
    refetch,
  };
}
