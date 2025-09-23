// PropertyCard.jsx
import React from "react";
import { useWeb3 } from "../web3/Web3Context"; // Ensure the import path is correct

/** Card action button: if not connected → connect; else → call onBuy(property) */
export default function PropertyCard({ property, onBuy }) {
  const { account, connect } = useWeb3();
  const connected = Boolean(account);

  async function handleClick() {
    if (!connected) {
      await connect();
      return;
    }
    // If connected → buy
    await onBuy?.(property);
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`px-3 py-2 rounded text-sm font-medium transition-colors ${
        connected
          ? "bg-black text-white hover:bg-gray-900"
          : "bg-gray-200 text-black" // Changed the disconnected style for better UX
      }`}
    >
      {connected ? "Buy Shares" : "Connect Wallet to Buy"}
    </button>
  );
}