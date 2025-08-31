import InvestmentSummary from "../components/InvestmentSummary";

function Dashboard() {
  // Example mock data, will be replaced with real contract calls
  const mockHoldings = [
    {
      property: "KL City Condo",
      sharesOwned: 120,
      totalShares: 1000,
      dividend: "0.15 ETH",
    },
    {
      property: "Penang Villa",
      sharesOwned: 80,
      totalShares: 1500,
      dividend: "0.05 ETH",
    },
  ];

  return (
    <div>
      <h1 className="text-3xl font-bold mb-6">My Dashboard</h1>
      <div className="grid gap-4">
        {mockHoldings.map((item, index) => (
          <InvestmentSummary key={index} data={item} />
        ))}
      </div>
    </div>
  );
}

export default Dashboard;
