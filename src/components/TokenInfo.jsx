// src/components/TokenInfo.jsx
import React, { useState } from "react";
import { ethers } from "ethers";
import { getToken, getChainId, CHAIN_LABELS } from "../web3/contracts";

export default function TokenInfo() {
  const [data, setData] = useState(null);
  const [chain, setChain] = useState(null);

  async function load() {
    const token = await getToken();
    const [name, symbol, supply] = await Promise.all([
      token.name(), token.symbol(), token.totalSupply?.() ?? 0n
    ]);
    const cid = await getChainId();
    setChain(cid);
    setData({
      name, symbol,
      supply: supply ? ethers.formatUnits(supply, 18) : "—"
    });
  }

  return (
    <div className="p-4 rounded-xl shadow">
      <button onClick={load} className="bg-blue-600 text-white px-3 py-2 rounded">Load Token</button>
      {data && (
        <div className="mt-3 text-sm">
          <div>Network: <b>{CHAIN_LABELS[chain] || chain}</b></div>
          <div>Name: <b>{data.name}</b></div>
          <div>Symbol: <b>{data.symbol}</b></div>
          <div>Supply: <b>{data.supply}</b></div>
        </div>
      )}
    </div>
  );
}
