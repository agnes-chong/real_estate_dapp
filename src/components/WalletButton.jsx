import React from "react";
import { useWeb3 } from "../web3/Web3Context"; // adjust path if yours differs

const CHAIN_LABELS = { 1337: "Ganache", 31337: "Hardhat" };

export default function WalletButton() {
  const { account, chainId, connect, disconnect } = useWeb3();
  const label = chainId ? (CHAIN_LABELS[chainId] ?? `Chain ${chainId}`) : "";

  return (
    <button
      onClick={account ? disconnect : connect}
      className="px-3 py-2 rounded border flex items-center gap-2"
      title={account ? `Connected to ${label}` : "Connect wallet"}
    >
      <span className={`w-2 h-2 rounded-full ${account ? "bg-green-500" : "bg-red-500"}`} />
      {account ? `${account.slice(0,6)}…${account.slice(-4)} • ${label}` : "Connect Wallet"}
    </button>
  );
}
