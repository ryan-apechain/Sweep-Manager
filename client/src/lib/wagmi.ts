import { getDefaultConfig } from "@rainbow-me/rainbowkit";
import { http } from "wagmi";
import { defineChain } from "viem";

export const apeChain = defineChain({
  id: 33139,
  name: "ApeChain",
  nativeCurrency: {
    decimals: 18,
    name: "ApeCoin",
    symbol: "APE",
  },
  rpcUrls: {
    default: {
      http: ["https://apechain.calderachain.xyz/http"],
    },
  },
  blockExplorers: {
    default: {
      name: "Apescan",
      url: "https://apescan.io",
    },
  },
});

const walletConnectProjectId = import.meta.env.VITE_WALLETCONNECT_PROJECT_ID || "";

export const wagmiConfig = getDefaultConfig({
  appName: "ApeChain Sweep Manager",
  projectId: walletConnectProjectId,
  chains: [apeChain],
  transports: {
    [apeChain.id]: http("https://apechain.calderachain.xyz/http"),
  },
});
