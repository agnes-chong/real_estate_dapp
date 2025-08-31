// src/components/ClaimDividends.jsx
import React, { useState } from "react";
import { ethers } from "ethers";
import dividendAbi from "../contracts/DividendManager.json";

const ClaimDividends = ({ propertyId }) => {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function handleClaim() {
    try {
      setLoading(true);
      setMessage("");

      if (!window.ethereum) {
        throw new Error("MetaMask not installed");
      }

      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();

      const contract = new ethers.Contract(
        import.meta.env.VITE_DIVIDEND_ADDRESS, // put DividendManager address here
        dividendAbi.abi,
        signer
      );

      const tx = await contract.withdrawDividend(propertyId);
      await tx.wait();

      setMessage("✅ Dividend claimed successfully!");
    } catch (e) {
      console.error("Dividend claim error:", e);
      setMessage(e.reason || e?.data?.message || e.message || "Claim failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mt-2">
      <button
        onClick={handleClaim}
        disabled={loading}
        className="bg-green-600 text-white text-sm px-4 py-2 rounded"
      >
        {loading ? "Claiming..." : "Claim Dividends"}
      </button>
      {message && <p className="text-sm mt-1 text-gray-700">{message}</p>}
    </div>
  );
};

export default ClaimDividends;
