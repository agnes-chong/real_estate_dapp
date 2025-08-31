function InvestmentSummary({ data }) {
  const percentageOwned = ((data.sharesOwned / data.totalShares) * 100).toFixed(2);

  return (
    <div className="bg-white p-4 rounded shadow border-l-4 border-blue-600">
      <h2 className="text-xl font-semibold mb-2">{data.property}</h2>
      <p className="text-gray-700">
        You own <span className="font-bold">{data.sharesOwned}</span> / {data.totalShares} shares
        (<span className="text-blue-600 font-semibold">{percentageOwned}%</span>)
      </p>
      <p className="text-green-600 mt-1 font-semibold">Dividends Earned: {data.dividend}</p>
    </div>
  );
}

export default InvestmentSummary;
