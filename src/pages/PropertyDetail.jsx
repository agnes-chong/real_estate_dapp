import { useParams } from "react-router-dom";
import { useState } from "react";

function PropertyDetail() {
  const { id } = useParams(); // get property ID from URL
  const [sharesToBuy, setSharesToBuy] = useState("");

  // You’ll replace this with real blockchain data later
  const mockProperty = {
    id,
    title: "KL City Condo",
    image: "https://via.placeholder.com/600x400?text=KL+Condo",
    description: "A luxury condo located in KLCC area.",
    pricePerShare: "0.01 ETH",
    totalShares: 1000,
    sharesAvailable: 400,
  };

  const handleBuy = () => {
    alert(`You are buying ${sharesToBuy} shares of ${mockProperty.title}`);
    // TODO: Connect to smart contract to execute buy
  };

  return (
    <div className="max-w-4xl mx-auto bg-white p-6 rounded shadow-md">
      <img
        src={mockProperty.image}
        alt={mockProperty.title}
        className="w-full h-64 object-cover rounded"
      />
      <h1 className="text-3xl font-bold mt-4">{mockProperty.title}</h1>
      <p className="text-gray-700 mt-2">{mockProperty.description}</p>

      <div className="mt-4 space-y-1 text-sm text-gray-600">
        <p>Total Shares: {mockProperty.totalShares}</p>
        <p>Shares Available: {mockProperty.sharesAvailable}</p>
        <p>Price per Share: {mockProperty.pricePerShare}</p>
      </div>

      <div className="mt-6 flex items-center gap-2">
        <input
          type="number"
          min="1"
          value={sharesToBuy}
          onChange={(e) => setSharesToBuy(e.target.value)}
          placeholder="Enter shares"
          className="border p-2 rounded w-40"
        />
        <button
          onClick={handleBuy}
          className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700"
        >
          Buy Shares
        </button>
      </div>
    </div>
  );
}

export default PropertyDetail;
