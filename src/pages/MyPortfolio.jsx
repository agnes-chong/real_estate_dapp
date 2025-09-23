// src/pages/MyPortfolio.jsx
import React, { useEffect, useState } from "react";
import { ethers } from "ethers";
import TokenArtifact from "../../artifacts/contracts/RealEstateToken.sol/RealEstateToken.json";
import DivArtifact from "../../artifacts/contracts/DividendManager.sol/DividendManager.json";
import registry from "../deployments/registry.json";
import { Link } from "react-router-dom";
import samples from "../data/sampleProperties";

const TOKEN_ABI = Array.isArray(TokenArtifact?.abi) ? TokenArtifact.abi : TokenArtifact;
const DIV_ABI = Array.isArray(DivArtifact?.abi) ? DivArtifact.abi : DivArtifact;

function getAddr(chainId, name) {
  const by = registry[String(chainId)];
  return by?.[name] ?? null;
}

export default function MyPortfolio() {
  const [rows, setRows] = useState([]);
  const [acct, setAcct] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [busyIds, setBusyIds] = useState([]); // Track property IDs being claimed

  const formatEth = (val) => {
    const n = Number(val || 0);
    if (n >= 100) return `${n.toFixed(0)} ETH`;
    if (n >= 10) return `${n.toFixed(2)} ETH`;
    return `${n.toFixed(4)} ETH`;
  };

  useEffect(() => {
    (async () => {
      try {
        if (!window.ethereum) throw new Error("MetaMask not found");
        const provider = new ethers.BrowserProvider(window.ethereum);

        let accs = await provider.send("eth_accounts", []);
        if (accs.length === 0) accs = await provider.send("eth_requestAccounts", []);
        const signer = await provider.getSigner();
        const me = await signer.getAddress();
        setAcct(me);

        const net = await provider.getNetwork();
        const tokenAddr = getAddr(Number(net.chainId), "RealEstateToken");
        const divAddr = getAddr(Number(net.chainId), "DividendManager");
        if (!tokenAddr || !divAddr) {
          console.warn("Missing addresses in registry.json");
          setRows([]);
          setLoading(false);
          return;
        }

        const token = new ethers.Contract(tokenAddr, TOKEN_ABI, provider);
        const div = new ethers.Contract(divAddr, DIV_ABI, provider);

        const n = Number(await token.propertyCount());
        const list = [];
        for (let id = 1; id <= n; id++) {
          const pos = await div.positions(id, me);
          const shares = Number(pos.shares ?? pos[0]);
          if (shares > 0) {
            const [name, location, priceWei, total, available] =
              await token.getPropertyDetails(id);
            const sample = samples.find((s) => Number(s.id) === id) || {};

            list.push({
              id,
              name: sample.name ?? name,
              location: sample.location ?? location,
              shares,
              priceEth: Number(ethers.formatEther(priceWei)),
              total: Number(total),
              available: Number(available),
            });
          }
        }
        setRows(list);
      } catch (e) {
        console.error(e);
        setRows([]);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const totalValue = rows.reduce((s, r) => s + r.shares * r.priceEth, 0);
  const shortAcct = acct ? `${acct.slice(0, 6)}…${acct.slice(-4)}` : "";

  // ---- Claim All Dividends ----
  const claimAll = async () => {
    try {
      if (!window.ethereum) return alert("MetaMask not found");
      setBusy(true);

      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const me = await signer.getAddress();

      const net = await provider.getNetwork();
      const divAddr = getAddr(Number(net.chainId), "DividendManager");
      if (!divAddr) throw new Error("DividendManager address not found");
      const div = new ethers.Contract(divAddr, DIV_ABI, signer);

      let claimed = 0n;
      for (const r of rows) {
        let amt = 0n;
        try {
          amt = await div.pendingDividend(r.id, me);
        } catch { }
        if (amt > 0n) {
          const tx = await div.claimDividend(r.id);
          await tx.wait();
          claimed += amt;
        }
      }

      if (claimed === 0n) {
        alert("No dividends to claim.");
      } else {
        alert(`Claimed ${ethers.formatEther(claimed)} ETH in dividends.`);
      }
    } catch (e) {
      console.error(e);
      alert("❌ " + (e.reason || e.message));
    } finally {
      setBusy(false);
    }
  };

  // ---- Claim Dividend for single property ----
  const claimDividend = async (propertyId) => {
    try {
      if (!window.ethereum) return alert("MetaMask not found");
      setBusyIds((ids) => [...ids, propertyId]);

      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const me = await signer.getAddress();

      const net = await provider.getNetwork();
      const divAddr = getAddr(Number(net.chainId), "DividendManager");
      if (!divAddr) throw new Error("DividendManager address not found");

      const div = new ethers.Contract(divAddr, DIV_ABI, signer);
      const amt = await div.pendingDividend(propertyId, me);

      if (amt === 0n) {
        alert("No dividends to claim for this property.");
      } else {
        const tx = await div.claimDividend(propertyId);
        await tx.wait();
        alert(`Claimed ${ethers.formatEther(amt)} ETH from property #${propertyId}`);
      }
    } catch (e) {
      console.error(e);
      alert("❌ " + (e.reason || e.message));
    } finally {
      setBusyIds((ids) => ids.filter((id) => id !== propertyId));
    }
  };

  return (
    <div className="min-h-screen bg-white pt-24 pb-20 font-sans">
      <div className="max-w-5xl mx-auto px-4 md:px-6">
        <h1 className="text-2xl md:text-3xl font-semibold mb-4">My Portfolio</h1>

        <div className="text-sm text-gray-600 mb-6">
          Account:{" "}
          {acct ? (
            <span className="font-mono bg-gray-50 px-2 py-1 rounded">{shortAcct}</span>
          ) : (
            "—"
          )}
        </div>

        {/* Keep Claim All Dividends */}
        {rows.length > 0 && (
          <div className="mb-6">
            <button
              onClick={claimAll}
              disabled={busy}
              className="bg-black text-white px-4 py-2 rounded disabled:opacity-50"
            >
              {busy ? "Claiming…" : "Claim All Dividends"}
            </button>
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="animate-pulse h-32 bg-gray-100 rounded" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="p-4 bg-gray-50 border rounded text-gray-600">
            You don’t hold any shares yet.
          </div>
        ) : (
          <>
            <div className="mb-4 text-sm text-gray-700">
              Estimated portfolio value:{" "}
              <span className="font-semibold">{formatEth(totalValue)}</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {rows.map((r) => (
                <div key={r.id} className="border rounded-lg p-4 shadow-sm bg-white">
                  <div className="text-xs text-gray-500">{r.location}</div>
                  <div className="font-semibold text-lg">{r.name}</div>
                  <div className="text-sm mt-1">
                    You hold: <b>{r.shares}</b> shares
                  </div>
                  <div className="text-sm">
                    Price / share: <b>{formatEth(r.priceEth)}</b>
                  </div>
                  <div className="text-xs text-gray-500 mt-1">
                    {r.available} / {r.total} available
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <Link
                      className="text-blue-600 hover:underline text-sm"
                      to={`/properties/${encodeURIComponent(r.id)}`}
                    >
                      View Details →
                    </Link>
                    <button
                      className="bg-black text-white px-4 py-2 rounded text-sm disabled:opacity-50"
                      onClick={() => claimDividend(r.id)}
                      disabled={busyIds.includes(r.id)}
                    >
                      {busyIds.includes(r.id) ? "Claiming…" : "Claim Dividend"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
