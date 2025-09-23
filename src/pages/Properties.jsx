// src/pages/Properties.jsx
import React, { useEffect, useMemo, useState } from "react";
import { ethers } from "ethers";
import RealEstateABI from "../../artifacts/contracts/RealEstateToken.sol/RealEstateToken.json";
import DividendABI from "../../artifacts/contracts/DividendManager.sol/DividendManager.json";
import { useWeb3 } from "../web3/Web3Context";
import registry from "../deployments/registry.json";
import samples from "../data/sampleProperties";
import { Link } from "react-router-dom";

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

// read-only contract
async function getTokenRO() {
  const provider = await getProvider();
  const net = await provider.getNetwork();
  const addr = getDeployed(Number(net.chainId), "RealEstateToken");
  if (!addr) return null;
  return new ethers.Contract(addr, TOKEN_ABI, provider);
}

async function loadOnChainProps() {
  try {
    const token = await getTokenRO();
    if (!token) return [];

    const sampleById = new Map(samples.map((s) => [Number(s.id), s]));

    const n = Number(await token.propertyCount());
    const list = [];
    for (let i = 1; i <= n; i++) {
      const [nameOnChain, locationOnChain, priceWei, total, available] =
        await token.getPropertyDetails(i);

      const sample = sampleById.get(i) || {};

      list.push({
        keyId: `chain-${i}`,
        id: i,
        name: sample.name ?? nameOnChain,
        location: sample.location ?? locationOnChain,
        assetType: sample.assetType ?? "Residential",
        img: sample.img ?? `/property${i}.jpg`,
        priceEth: Number(ethers.formatEther(priceWei)),
        totalShares: Number(total),
        availableShares: Number(available),
        onChain: true,
      });
    }
    return list;
  } catch {
    return [];
  }
}

export default function Properties() {
  const ctx = useWeb3() || {};
  const { getBalance } = ctx;

  const [account, setAccount] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [properties, setProps] = useState([]);

  // filters/sort
  const [q, setQ] = useState("");
  const [typeFilter, setType] = useState("All");
  const [locFilter, setLoc] = useState("All");
  const [budget, setBudget] = useState("All");
  const [sortBy, setSortBy] = useState("name-asc");

  // pagination
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 6;

  const formatEth = (v) => {
    const n = Number(v || 0);
    if (n >= 100) return `${n.toFixed(0)} ETH`;
    if (n >= 10) return `${n.toFixed(1)} ETH`;
    return `${n.toFixed(2)} ETH`;
  };

  // init
  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        setError("");

        const demo = samples.map((s, i) => ({
          ...s,
          keyId: `demo-${i}`,
          onChain: false,
        }));
        setProps(demo);

        try {
          const provider = await getProvider();
          try {
            const signer = await provider.getSigner();
            setAccount(await signer.getAddress());
          } catch {}
        } catch {}

        const chainProps = await loadOnChainProps();
        if (chainProps.length) {
          const merged = [
            ...chainProps,
            ...demo.filter(
              (d) =>
                !chainProps.some((c) => c.id === d.id && c.onChain)
            ),
          ];
          setProps(merged);
        }
      } catch (e) {
        console.error(e);
        setError("Failed to load properties.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const uniqueTypes = useMemo(
    () => [
      "All",
      ...Array.from(
        new Set(
          properties.map((p) => p.category || p.assetType || "Residential")
        )
      ),
    ],
    [properties]
  );
  const uniqueLocs = useMemo(
    () => [
      "All",
      ...Array.from(new Set(properties.map((p) => p.location || "—"))),
    ],
    [properties]
  );

  const filtered = useMemo(() => {
    let list = [...properties];
    if (q.trim()) {
      const needle = q.toLowerCase();
      list = list.filter(
        (p) =>
          (p.name || "").toLowerCase().includes(needle) ||
          (p.location || "").toLowerCase().includes(needle)
      );
    }
    if (typeFilter !== "All")
      list = list.filter(
        (p) => (p.category || p.assetType || "") === typeFilter
      );
    if (locFilter !== "All")
      list = list.filter((p) => (p.location || "") === locFilter);
    if (budget !== "All") {
      const price = (x) => Number(x.priceEth || 0);
      if (budget === "0-100") list = list.filter((x) => price(x) <= 100);
      if (budget === "100-500")
        list = list.filter((x) => price(x) > 100 && price(x) <= 500);
      if (budget === "500+") list = list.filter((x) => price(x) > 500);
    }
    switch (sortBy) {
      case "price-asc":
        list.sort((a, b) => (a.priceEth || 0) - (b.priceEth || 0));
        break;
      case "price-desc":
        list.sort((a, b) => (b.priceEth || 0) - (a.priceEth || 0));
        break;
      case "name-desc":
        list.sort((a, b) => (b.name || "").localeCompare(b.name || ""));
        break;
      default:
        list.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    }
    return list;
  }, [properties, q, typeFilter, locFilter, budget, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageItems = filtered.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE
  );

  useEffect(() => setPage(1), [q, typeFilter, locFilter, budget, sortBy]);

  return (
    <div className="min-h-screen bg-white pt-24">
      <div className="max-w-6xl mx-auto px-4 md:px-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div>
            <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">
              Marketplace
            </h1>
            <p className="text-gray-600 text-sm">
              Browse properties, buy fraction shares, list and trade.
            </p>
          </div>
          <div className="hidden md:flex items-center text-xs text-gray-500">
            {account ? (
              <span className="font-mono bg-gray-50 px-2 py-1 rounded">
                {account.slice(0, 6)}…{account.slice(-4)}
              </span>
            ) : (
              <span>Connect wallet to trade</span>
            )}
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 mb-6">
          <input
            placeholder="Search by name or location…"
            className="md:col-span-2 border rounded-lg px-3 h-11"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <select
            className="border rounded-lg px-3 h-11"
            value={typeFilter}
            onChange={(e) => setType(e.target.value)}
          >
            {uniqueTypes.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <select
            className="border rounded-lg px-3 h-11"
            value={locFilter}
            onChange={(e) => setLoc(e.target.value)}
          >
            {uniqueLocs.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
          <select
            className="border rounded-lg px-3 h-11"
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
          >
            <option value="All">Any Budget</option>
            <option value="0-100">0 — 100 ETH</option>
            <option value="100-500">100 — 500 ETH</option>
            <option value="500+">500+ ETH</option>
          </select>

          <div className="md:col-span-5 flex items-center justify-between">
            <div className="text-xs text-gray-500">
              {filtered.length} result(s)
            </div>
            <select
              className="border rounded-lg px-3 h-10"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="name-asc">Sort: Name ↑</option>
              <option value="name-desc">Sort: Name ↓</option>
              <option value="price-asc">Sort: Price ↑</option>
              <option value="price-desc">Sort: Price ↓</option>
            </select>
          </div>
        </div>

        {/* Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="animate-pulse bg-white shadow rounded-xl h-64"
              />
            ))}
          </div>
        ) : error ? (
          <div className="p-4 border rounded bg-red-50 text-red-700">
            {error}
          </div>
        ) : pageItems.length === 0 ? (
          <div className="p-4 border rounded bg-yellow-50 text-yellow-800">
            No properties found.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {pageItems.map((p) => (
              <div
                key={p.keyId ?? p.id}
                className="bg-white shadow rounded-xl overflow-hidden"
              >
                <img
                  src={p.img || `/property${p.id}.jpg`}
                  alt={p.name}
                  className="w-full h-44 object-cover"
                />
                <div className="p-4">
                  <div className="text-sm text-gray-600">
                    {p.location} • {p.category || p.assetType || "Residential"}
                  </div>
                  <div className="font-semibold text-lg">{p.name}</div>
                  <div className="flex items-center justify-between mt-2">
                    <div className="text-sm text-gray-500">
                      {p.availableShares ?? "—"} /{" "}
                      {p.totalShares ?? "—"} shares
                    </div>
                    <div className="font-semibold">
                      {formatEth(p.priceEth)}{" "}
                      <span className="text-gray-500 text-sm">/share</span>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    {p.onChain ? (
                      <Link
                        to={`/properties/${p.id}`}
                        className="bg-black text-white text-sm px-3 py-2 rounded"
                      >
                        Buy / Trade
                      </Link>
                    ) : (
                      <button
                        disabled
                        className="bg-gray-300 text-white text-sm px-3 py-2 rounded cursor-not-allowed"
                      >
                        Demo Only
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pagination */}
      <div className="max-w-6xl mx-auto px-4 md:px-6 pb-16">
        {totalPages > 1 && (
          <div className="mt-6 flex items-center justify-center gap-2 flex-wrap">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 border rounded disabled:opacity-50"
            >
              Prev
            </button>
            {Array.from({ length: totalPages }).map((_, i) => {
              const n = i + 1;
              const active = n === page;
              return (
                <button
                  key={n}
                  onClick={() => setPage(n)}
                  className={
                    "min-w-9 px-3 py-1.5 border rounded " +
                    (active
                      ? "bg-black text-white border-black"
                      : "bg-white")
                  }
                  aria-current={active ? "page" : undefined}
                >
                  {n}
                </button>
              );
            })}
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1.5 border rounded disabled:opacity-50"
            >
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
