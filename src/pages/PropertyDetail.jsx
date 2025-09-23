// src/pages/PropertyDetail.jsx
import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ethers } from "ethers";
import RealEstateABI from "../../artifacts/contracts/RealEstateToken.sol/RealEstateToken.json";
import DividendABI from "../../artifacts/contracts/DividendManager.sol/DividendManager.json";
import registry from "../deployments/registry.json";
import samples from "../data/sampleProperties";

// --- helpers ---
const pickAbi = (x) =>
  Array.isArray(x) ? x : Array.isArray(x?.abi) ? x.abi : (() => { throw new Error("Bad ABI JSON"); })();
const TOKEN_ABI = pickAbi(RealEstateABI);
const DM_ABI = pickAbi(DividendABI);

function getDeployed(chainId, name) {
  const entry = registry?.[String(chainId)];
  return entry?.[name] ?? null;
}

async function getProvider() {
  if (!window.ethereum) throw new Error("MetaMask not found");
  return new ethers.BrowserProvider(window.ethereum);
}

async function getTokenRO() {
  const provider = await getProvider();
  const net = await provider.getNetwork();
  const addr = getDeployed(Number(net.chainId), "RealEstateToken");
  if (!addr) return null;
  return new ethers.Contract(addr, TOKEN_ABI, provider);
}
async function getTokenRW(ro) {
  const provider = ro?.runner?.provider ?? (await getProvider());
  const accs = await provider.send("eth_accounts", []);
  if (accs.length === 0) await provider.send("eth_requestAccounts", []);
  const signer = await provider.getSigner();
  const addr = ro?.target ?? getDeployed(Number((await provider.getNetwork()).chainId), "RealEstateToken");
  return new ethers.Contract(addr, TOKEN_ABI, signer);
}
async function getDMRW() {
  const provider = await getProvider();
  const accs = await provider.send("eth_accounts", []);
  if (accs.length === 0) await provider.send("eth_requestAccounts", []);
  const signer = await provider.getSigner();
  const net = await provider.getNetwork();
  const addr = getDeployed(Number(net.chainId), "DividendManager");
  return new ethers.Contract(addr, DM_ABI, signer);
}

export default function PropertyDetail() {
  const { id } = useParams();
  const [property, setProperty] = useState(null);
  const [contractRO, setCRO] = useState(null);
  const [orders, setOrders] = useState([]);
  const [buyQty, setBuyQty] = useState(1);
  const [listQty, setListQty] = useState(1);
  const [listPriceEth, setListPriceEth] = useState("0.01");
  const [busyAction, setBusyAction] = useState(null); // "buy" | "list" | "claim" | "order" | null

  const formatEth = (v) => `${Number(v || 0).toFixed(4)} ETH`;

  // load property details
  useEffect(() => {
    (async () => {
      try {
        const ro = await getTokenRO();
        if (!ro) return;
        setCRO(ro);

        const [name, loc, priceWei, total, avail] = await ro.getPropertyDetails(id);
        const sample = samples.find((s) => Number(s.id) === Number(id)) || {};

        setProperty({
          id,
          name: sample.name ?? name,
          location: sample.location ?? loc,
          img: sample.img ?? `/property${id}.jpg`,
          priceWei: BigInt(priceWei),
          priceEth: Number(ethers.formatEther(priceWei)),
          totalShares: Number(total),
          availableShares: Number(avail),
        });
      } catch (e) {
        console.error(e);
      }
    })();
  }, [id]);

  // refresh orderbook
  const refreshOrderbook = async () => {
    if (!contractRO || !id) return;
    try {
      const raw = await contractRO.getOrderBook?.(id);
      if (!raw) return setOrders([]);
      setOrders(
        raw.map((o) => {
          const lid = (o.id ?? o[0])?.toString?.();
          const seller = (o.seller ?? o[1]) || "";
          const amount = BigInt(o.amount ?? o[2] ?? 0n);
          const priceWei = BigInt(o.pricePerShare ?? o[3] ?? 0n);
          return {
            id: lid,
            seller,
            amount,
            priceWei,
            priceEth: Number(ethers.formatEther(priceWei)),
          };
        })
      );
    } catch (e) {
      console.warn("No orderbook:", e);
    }
  };

  // actions
  const buyShares = async () => {
    try {
      setBusyAction("buy");
      const rw = await getTokenRW(contractRO);
      const value = property.priceWei * BigInt(buyQty);
      const tx = await rw.buyShares(property.id, Number(buyQty), { value });
      await tx.wait();
      alert("✅ Purchase successful");
    } catch (e) {
      alert("❌ " + (e.reason || e.message));
      console.error(e);
    } finally {
      setBusyAction(null);
    }
  };

  const listShares = async () => {
    try {
      setBusyAction("list");
      const rw = await getTokenRW(contractRO);
      const priceWei = ethers.parseEther(listPriceEth);
      const tx = await rw.listShares(property.id, Number(listQty), priceWei);
      await tx.wait();
      await refreshOrderbook();
      alert("✅ Listing created");
    } catch (e) {
      alert("❌ " + (e.reason || e.message));
      console.error(e);
    } finally {
      setBusyAction(null);
    }
  };

  const buyFromListing = async (lid, amount, priceWei) => {
  try {
    setBusyAction("order");
    const rw = await getTokenRW(contractRO);

    // convert BigInt -> Number for shares
    const shares = Number(amount.toString());

    // calculate msg.value in wei (BigInt)
    const value = BigInt(priceWei) * BigInt(shares);

    console.log("Debug buyFromListing:", {
      propertyId: property.id,
      lid,
      shares,
      priceWei: priceWei.toString(),
      value: value.toString(),
    });

    const tx = await rw.buyFromListing(
      Number(property.id),
      Number(lid),
      shares,
      { value }
    );
    await tx.wait();
    await refreshOrderbook();
    alert("✅ Bought from orderbook");
  } catch (e) {
    alert("❌ " + (e.reason || e.message));
    console.error(e);
  } finally {
    setBusyAction(null);
  }
};


  const claimDividends = async () => {
    try {
      setBusyAction("claim");
      const dm = await getDMRW();
      const tx = await dm.claimDividend(property.id);
      await tx.wait();
      alert("✅ Dividends claimed");
    } catch (e) {
      alert("❌ " + (e.reason || e.message));
      console.error(e);
    } finally {
      setBusyAction(null);
    }
  };

  if (!property) return <div className="pt-24 text-center">Loading…</div>;

  return (
    <div className="min-h-screen bg-white pt-24 pb-20 font-sans">
      <div className="max-w-4xl mx-auto px-4">
        <Link to="/properties" className="text-blue-600">&larr; Back</Link>

        <img src={property.img} alt={property.name} className="w-full h-64 object-cover rounded mt-4" />
        <h1 className="text-3xl font-bold mt-4">{property.name}</h1>
        <p className="text-gray-600">{property.location}</p>

        <div className="mt-3 text-sm text-gray-600">
          {property.availableShares} / {property.totalShares} shares · {formatEth(property.priceEth)} /share
        </div>

        {/* Buy */}
        <section className="border rounded-lg p-4 mt-6">
          <h2 className="font-medium mb-2">Buy Shares</h2>
          <div className="flex gap-2">
            <input
              type="number"
              min="1"
              value={buyQty}
              onChange={(e) => setBuyQty(e.target.value)}
              className="border rounded px-2 py-1 w-28"
            />
            <button
              onClick={buyShares}
              disabled={busyAction === "buy"}
              className="bg-black text-white px-3 py-1 rounded"
            >
              {busyAction === "buy" ? "Processing Buy…" : "Buy"}
            </button>
          </div>
        </section>

        {/* List */}
        <section className="border rounded-lg p-4 mt-6">
          <h2 className="font-medium mb-2">List Shares</h2>
          <div className="flex gap-2">
            <input
              type="number"
              min="1"
              value={listQty}
              onChange={(e) => setListQty(e.target.value)}
              className="border rounded px-2 py-1 w-20"
            />
            <input
              type="number"
              step="0.0001"
              value={listPriceEth}
              onChange={(e) => setListPriceEth(e.target.value)}
              className="border rounded px-2 py-1 w-28"
            />
            <button
              onClick={listShares}
              disabled={busyAction === "list"}
              className="bg-black text-white px-3 py-1 rounded"
            >
              {busyAction === "list" ? "Listing…" : "List"}
            </button>
          </div>
        </section>

        {/* Orderbook */}
        <section className="border rounded-lg p-4 mt-6">
          <div className="flex justify-between">
            <h2 className="font-medium">Orderbook</h2>
            <button onClick={refreshOrderbook} className="text-blue-600 text-sm">Refresh</button>
          </div>
          {orders.length === 0 ? (
            <div className="text-gray-500 text-sm">No listings yet.</div>
          ) : (
            <ul className="mt-2 space-y-2">
              {orders.map((o) => (
                <li key={o.id} className="border rounded p-2 flex justify-between items-center">
                  <span>Qty {o.amount.toString()} @ {formatEth(o.priceEth)}</span>
                  <div className="flex gap-2 items-center">
                    <span className="font-mono">{o.seller.slice(0, 6)}…{o.seller.slice(-4)}</span>
                    <button
                      onClick={() => buyFromListing(o.id, o.amount, o.priceWei)}
                      disabled={busyAction === "order"}
                      className="bg-black text-white px-3 py-1 rounded"
                    >
                      {busyAction === "order" ? "Buying…" : "Buy"}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
