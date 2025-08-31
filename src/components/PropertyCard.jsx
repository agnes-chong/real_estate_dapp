// src/components/PropertyCard.jsx
import React, { useState } from "react";
import { ethers } from "ethers";
import contractAbi from "../contracts/RealEstateToken.json";

const PropertyCard = ({ property }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (!property) return null;

  async function handleBuy() {
    try {
      setLoading(true);
      setError("");

      if (!window.ethereum) {
        throw new Error("MetaMask not found");
      }

      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();

      const contract = new ethers.Contract(
        import.meta.env.VITE_CONTRACT_ADDRESS,
        contractAbi.abi,
        signer
      );

      // Ensure property.price is in WEI (your contract stores price as uint256)
      const totalWei = ethers.toBigInt(property.price);

      const tx = await contract.buyShares(property.id, 1, { value: totalWei });
      await tx.wait();

      alert("✅ Purchase successful!");
    } catch (e) {
      console.error("Buy failed:", e);
      setError(e.reason || e?.data?.message || e.message || "Transaction failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-white rounded-xl shadow-md overflow-hidden">
      <img
        src={property.imageUrl}
        alt={property.name}
        className="w-full h-48 object-cover"
      />
      <div className="p-4">
        <h3 className="font-semibold text-lg mb-1">{property.name}</h3>
        <p className="text-sm text-gray-500 mb-2">{property.location}</p>

        <div className="flex justify-between items-center">
          <button
            onClick={handleBuy}
            disabled={loading}
            className="bg-black text-white text-sm px-4 py-2 rounded"
          >
            {loading ? "Processing..." : "Buy Shares"}
          </button>
          <span className="text-right font-semibold text-gray-800">
            {ethers.formatEther(property.price)} ETH
          </span>
        </div>

        {error && <p className="text-red-600 text-xs mt-2">{error}</p>}
      </div>
    </div>
  );
};

export default PropertyCard;
