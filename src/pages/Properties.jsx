// src/pages/Properties.jsx
import React, { useEffect, useMemo, useState } from "react";
import { ethers } from "ethers";
import RealEstateABI from "../../artifacts/contracts/RealEstateToken.sol/RealEstateToken.json";
import { useWeb3 } from "../web3/Web3Context";
import samples from "../data/sampleProperties";

// Optional: set your deployed address if you want to also read on-chain
const CONTRACT_ADDRESS = "YOUR_CONTRACT_ADDRESS";

export default function Properties() {
  const ctx = useWeb3() || {};
  const { getBalance } = ctx;

  const [account, setAccount]       = useState("");
  const [signer, setSigner]         = useState(null);
  const [contract, setContract]     = useState(null);

  // UI/data
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState("");
  const [properties, setProperties] = useState([]);

  // filters/sort
  const [q, setQ] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");
  const [locFilter, setLocFilter]   = useState("All");
  const [budget, setBudget]         = useState("All");
  const [sortBy, setSortBy]         = useState("name-asc");

  // pagination (6 per page)
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 6;

  // trade drawer
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeProp, setActiveProp] = useState(null);
  const [orders, setOrders] = useState([]);
  const [busy, setBusy] = useState(false);
  const [buyQty, setBuyQty] = useState(1);
  const [listQty, setListQty] = useState(1);
  const [listPriceEth, setListPriceEth] = useState("0.01");

  // ---------- helpers ----------
  const formatEth = (v) => {
    const n = Number(v || 0);
    if (n >= 100) return `${n.toFixed(0)} ETH`;
    if (n >= 10)  return `${n.toFixed(1)} ETH`;
    return `${n.toFixed(2)} ETH`;
  };

  // ---------- init: always load ALL samples; optionally attach contract ----------
  useEffect(() => {
    const init = async () => {
      try {
        setLoading(true);
        setError("");

        // Always show all samples first
        setProperties(samples);

        // Prefer context if available
        if (ctx.signer && (ctx.account || ctx.address)) {
          setSigner(ctx.signer);
          setAccount((ctx.account || ctx.address) ?? "");
          if (ctx.contract) setContract(ctx.contract);
        } else if (window.ethereum && CONTRACT_ADDRESS?.startsWith("0x")) {
          // Optional local contract if you later set address
          const provider = new ethers.BrowserProvider(window.ethereum);
          try {
            const s = await provider.getSigner();
            setSigner(s);
            setAccount(await s.getAddress());
            setContract(new ethers.Contract(CONTRACT_ADDRESS, RealEstateABI, s));
          } catch {
            /* not connected yet – samples still render */
          }
        }

        // If you want to merge on-chain properties too, fetch here and merge:
        // const chainProps = await readOnchainProps(contractOrCtx);
        // setProperties(prev => mergeUnique(prev, chainProps));

      } catch (e) {
        console.error(e);
        setError("Failed to initialize web3/contract.");
      } finally {
        setLoading(false);
      }
    };
    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctx.account, ctx.address, ctx.signer, ctx.contract]);

  // refresh on account/chain change
  useEffect(() => {
    if (!window.ethereum) return;
    const onAcc = () => window.location.reload();
    const onChain = () => window.location.reload();
    window.ethereum.on("accountsChanged", onAcc);
    window.ethereum.on("chainChanged", onChain);
    return () => {
      window.ethereum.removeListener("accountsChanged", onAcc);
      window.ethereum.removeListener("chainChanged", onChain);
    };
  }, []);

  // ---------- filters/sort ----------
  const uniqueTypes = useMemo(
    () => ["All", ...Array.from(new Set(properties.map(p => p.category || p.assetType || "Residential")))],
    [properties]
  );
  const uniqueLocs = useMemo(
    () => ["All", ...Array.from(new Set(properties.map(p => p.location || "—")))],
    [properties]
  );

  const filtered = useMemo(() => {
    let list = [...properties];
    if (q.trim()) {
      const needle = q.toLowerCase();
      list = list.filter(p =>
        (p.name || "").toLowerCase().includes(needle) ||
        (p.location || "").toLowerCase().includes(needle)
      );
    }
    if (typeFilter !== "All") list = list.filter(p => (p.category || p.assetType || "") === typeFilter);
    if (locFilter !== "All")  list = list.filter(p => (p.location || "") === locFilter);
    if (budget !== "All") {
      const price = (x) => Number(x.priceEth || 0);
      if (budget === "0-100")   list = list.filter(x => price(x) <= 100);
      if (budget === "100-500") list = list.filter(x => price(x) > 100 && price(x) <= 500);
      if (budget === "500+")    list = list.filter(x => price(x) > 500);
    }
    switch (sortBy) {
      case "price-asc":  list.sort((a, b) => (a.priceEth||0) - (b.priceEth||0)); break;
      case "price-desc": list.sort((a, b) => (b.priceEth||0) - (a.priceEth||0)); break;
      case "name-desc":  list.sort((a, b) => (b.name || "").localeCompare(a.name || "")); break;
      default:           list.sort((a, b) => (a.name || "").localeCompare(b.name || "")); // name-asc
    }
    return list;
  }, [properties, q, typeFilter, locFilter, budget, sortBy]);

  // ---------- pagination (6 per page) ----------
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageItems  = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  useEffect(() => setPage(1), [q, typeFilter, locFilter, budget, sortBy]);

  // ---------- orderbook helpers (optional ABI) ----------
  const refreshOrderbook = async (propertyId) => {
    if (!contract || !propertyId) return setOrders([]);
    try {
      const raw = await contract.getOrderBook?.(propertyId);
      if (!raw) return setOrders([]);
      const map = raw.map((o) => ({
        id: (o.id ?? o[0])?.toString?.() ?? "",
        seller: (o.seller ?? o[1]) || "",
        amount: (o.amount ?? o[2])?.toString?.() ?? "0",
        priceEth: Number(ethers.formatEther(o.pricePerShare ?? o[3] ?? 0n)),
      }));
      setOrders(map);
    } catch (e) {
      console.warn("Orderbook not available?", e);
      setOrders([]);
    }
  };

  const requireConn = () => {
    if (!contract || !signer || !account) {
      alert("Please connect your wallet first.");
      return false;
    }
    return true;
  };

  // 🔹 balance gate — checks if the account has enough ETH for a tx value (in wei)
  const ensureEnoughBalance = async (neededWei) => {
    if (!getBalance || !account) return true; // skip check if context not ready
    try {
      const bal = await getBalance(account); // BigInt
      if (bal < neededWei) {
        alert(`Insufficient balance. You need ~${ethers.formatEther(neededWei - bal)} more ETH.`);
        return false;
      }
      return true;
    } catch (e) {
      console.warn("balance check failed:", e);
      return true; // fail open (don’t block)
    }
  };

  const openTrade = async (prop) => {
    setActiveProp(prop);
    setBuyQty(1);
    setListQty(1);
    setListPriceEth(String(prop?.priceEth ?? "0.01"));
    setDrawerOpen(true);
    await refreshOrderbook(prop?.id);
  };

  const buyShares = async () => {
    if (!requireConn() || !activeProp) return;
    try {
      setBusy(true);
      const qty = BigInt(buyQty || 0);
      if (qty <= 0n) throw new Error("Quantity must be > 0");
      const pricePer = ethers.parseEther(String(activeProp.priceEth || 0));
      const value = pricePer * qty;

      // 🔹 balance gate
      const ok = await ensureEnoughBalance(value);
      if (!ok) return;

      const tx = await contract.buyShares(activeProp.id, qty, { value });
      await tx.wait();
      alert("✅ Purchase successful");
    } catch (e) {
      console.error(e);
      alert(e?.reason || e?.message || "Transaction failed");
    } finally {
      setBusy(false);
    }
  };

  const listShares = async () => {
    if (!requireConn() || !activeProp) return;
    try {
      setBusy(true);
      const qty = BigInt(listQty || 0);
      if (qty <= 0n) throw new Error("Quantity must be > 0");
      const priceWei = ethers.parseEther(String(listPriceEth || 0));
      const tx = await contract.listShares?.(activeProp.id, qty, priceWei);
      if (!tx) throw new Error("Listing not supported by this contract.");
      await tx.wait();
      await refreshOrderbook(activeProp.id);
      alert("✅ Listing created");
    } catch (e) {
      console.error(e);
      alert(e?.reason || e?.message || "Transaction failed");
    } finally {
      setBusy(false);
    }
  };

  const fillOrder = async (listingId, amount) => {
    if (!requireConn() || !activeProp) return;
    try {
      setBusy(true);
      const order = orders.find((o) => o.id === listingId);
      if (!order) throw new Error("Order not found");
      const qty = BigInt(amount || 0);
      if (qty <= 0n) throw new Error("Quantity must be > 0");
      const value = ethers.parseEther(String(order.priceEth)) * qty;

      // 🔹 balance gate
      const ok = await ensureEnoughBalance(value);
      if (!ok) return;

      const tx = await contract.fillOrder?.(listingId, qty, { value });
      if (!tx) throw new Error("fillOrder not supported by this contract.");
      await tx.wait();
      await refreshOrderbook(activeProp.id);
      alert("✅ Order filled");
    } catch (e) {
      console.error(e);
      alert(e?.reason || e?.message || "Transaction failed");
    } finally {
      setBusy(false);
    }
  };

  const cancelListing = async (listingId) => {
    if (!requireConn() || !activeProp) return;
    try {
      setBusy(true);
      const tx = await contract.cancelListing?.(listingId);
      if (!tx) throw new Error("cancelListing not supported by this contract.");
      await tx.wait();
      await refreshOrderbook(activeProp.id);
      alert("✅ Listing canceled");
    } catch (e) {
      console.error(e);
      alert(e?.reason || e?.message || "Cancel failed");
    } finally {
      setBusy(false);
    }
  };

  const claimDividends = async () => {
    if (!requireConn() || !activeProp) return;
    try {
      setBusy(true);
      const tx = await contract.claimDividends?.(activeProp.id);
      if (!tx) throw new Error("Dividends claim not supported by this contract.");
      await tx.wait();
      alert("✅ Dividends claimed");
    } catch (e) {
      console.error(e);
      alert(e?.reason || e?.message || "Claim failed");
    } finally {
      setBusy(false);
    }
  };

  // ---------- render ----------
  return (
    <div className="min-h-screen bg-white pt-24">
      <div className="max-w-6xl mx-auto px-4 md:px-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div>
            <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">Marketplace</h1>
            <p className="text-gray-600 text-sm">Browse properties, buy fraction shares, list and trade.</p>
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
          <select className="border rounded-lg px-3 h-11" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            {uniqueTypes.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
          <select className="border rounded-lg px-3 h-11" value={locFilter} onChange={(e) => setLocFilter(e.target.value)}>
            {uniqueLocs.map(l => <option key={l} value={l}>{l}</option>)}
          </select>
          <select className="border rounded-lg px-3 h-11" value={budget} onChange={(e) => setBudget(e.target.value)}>
            <option value="All">Any Budget</option>
            <option value="0-100">0 — 100 ETH</option>
            <option value="100-500">100 — 500 ETH</option>
            <option value="500+">500+ ETH</option>
          </select>

          <div className="md:col-span-5 flex items-center justify-between">
            <div className="text-xs text-gray-500">{filtered.length} result(s)</div>
            <select className="border rounded-lg px-3 h-10" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
              <option value="name-asc">Sort: Name ↑</option>
              <option value="name-desc">Sort: Name ↓</option>
              <option value="price-asc">Sort: Price ↑</option>
              <option value="price-desc">Sort: Price ↓</option>
            </select>
          </div>
        </div>

        {/* Grid — SAME style as Home: bg-white shadow rounded-xl overflow-hidden */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="animate-pulse bg-white shadow rounded-xl h-64" />
            ))}
          </div>
        ) : error ? (
          <div className="p-4 border rounded bg-red-50 text-red-700">{error}</div>
        ) : pageItems.length === 0 ? (
          <div className="p-4 border rounded bg-yellow-50 text-yellow-800">No properties found.</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {pageItems.map((p) => (
              <div key={p.id} className="bg-white shadow rounded-xl overflow-hidden">
                <img src={p.img || `/property${p.id}.jpg`} alt={p.name} className="w-full h-44 object-cover" />
                <div className="p-4">
                  <div className="text-sm text-gray-600">
                    {p.location} • {(p.category || p.assetType || "Residential")}
                  </div>
                  <div className="font-semibold text-lg">{p.name}</div>
                  <div className="flex items-center justify-between mt-2">
                    <div className="text-sm text-gray-500">
                      {(p.availableShares ?? "—")} / {(p.totalShares ?? "—")} shares
                    </div>
                    <div className="font-semibold">
                      {formatEth(p.priceEth)} <span className="text-gray-500 text-sm">/share</span>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <button onClick={() => openTrade(p)} className="bg-black text-white text-sm px-3 py-2 rounded">
                      Buy / Trade
                    </button>
                    <button onClick={() => setActiveProp(p) || setDrawerOpen(true)} className="text-sm px-3 py-2 border rounded">
                      Details
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
        </div>

        <div className="max-w-6xl mx-auto px-4 md:px-6 pb-16">
        {/* Pagination: 6 per page with number buttons */}
        {totalPages > 1 && (
          <div className="mt-6 flex items-center justify-center gap-2 flex-wrap">
            <button
              disabled={page <= 1}
              onClick={() => setPage(p => Math.max(1, p - 1))}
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
                    (active ? "bg-black text-white border-black" : "bg-white")
                  }
                  aria-current={active ? "page" : undefined}
                >
                  {n}
                </button>
              );
            })}

            <button
              disabled={page >= totalPages}
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              className="px-3 py-1.5 border rounded disabled:opacity-50"
            >
              Next
            </button>
          </div>
        )}
      </div>

      {/* Trade Drawer */}
      {drawerOpen && activeProp && (
        <div className="fixed inset-0 z-40">
          <div className="absolute inset-0 bg-black/30" onClick={() => setDrawerOpen(false)} />
          <div className="absolute right-0 top-0 h-full w-full sm:w-[520px] bg-white shadow-2xl p-5 overflow-auto">
            <div className="flex items-center justify-between mb-3">
              <div className="font-semibold text-lg">Trade — {activeProp.name}</div>
              <button onClick={() => setDrawerOpen(false)} className="text-gray-500">✕</button>
            </div>

            <div className="space-y-6">
              {/* BUY */}
              <section className="border rounded-lg p-4">
                <div className="font-medium mb-2">Buy Shares</div>
                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    min="1"
                    value={buyQty}
                    onChange={(e) => setBuyQty(e.target.value)}
                    className="border rounded px-3 py-2 w-28"
                  />
                  <div className="text-sm text-gray-600">
                    Est. Cost:{" "}
                    <span className="font-semibold">
                      {formatEth((activeProp.priceEth || 0) * (Number(buyQty) || 0))}
                    </span>
                  </div>
                  <button
                    disabled={busy}
                    onClick={buyShares}
                    className="ml-auto bg-black text-white px-4 py-2 rounded disabled:opacity-50"
                  >
                    {busy ? "Processing…" : "Buy"}
                  </button>
                </div>
              </section>

              {/* LIST */}
              <section className="border rounded-lg p-4">
                <div className="font-medium mb-2">List Shares for Sale</div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">Quantity</label>
                    <input
                      type="number"
                      min="1"
                      value={listQty}
                      onChange={(e) => setListQty(e.target.value)}
                      className="border rounded px-3 py-2 w-full"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">Price / Share (ETH)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.0001"
                      value={listPriceEth}
                      onChange={(e) => setListPriceEth(e.target.value)}
                      className="border rounded px-3 py-2 w-full"
                    />
                  </div>
                </div>
                <div className="flex items-center mt-3">
                  <div className="text-sm text-gray-600">
                    Est. Proceeds:{" "}
                    <span className="font-semibold">
                      {formatEth((Number(listPriceEth) || 0) * (Number(listQty) || 0))}
                    </span>
                  </div>
                  <button
                    disabled={busy}
                    onClick={listShares}
                    className="ml-auto bg-black text-white px-4 py-2 rounded disabled:opacity-50"
                  >
                    {busy ? "Listing…" : "List"}
                  </button>
                </div>
              </section>

              {/* ORDERBOOK */}
              <section className="border rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="font-medium">Orderbook (Sellers)</div>
                  <button
                    onClick={() => refreshOrderbook(activeProp.id)}
                    className="text-sm text-blue-600 hover:underline"
                  >
                    Refresh
                  </button>
                </div>
                <div className="space-y-2">
                  {orders.length === 0 ? (
                    <div className="text-sm text-gray-500">No active listings</div>
                  ) : (
                    orders.map((o) => (
                      <div key={o.id} className="flex items-center gap-3 border rounded p-2">
                        <div className="text-xs font-mono bg-gray-50 px-2 py-1 rounded">
                          {o.seller.slice(0, 6)}…{o.seller.slice(-4)}
                        </div>
                        <div className="text-sm">Qty: <span className="font-medium">{o.amount}</span></div>
                        <div className="text-sm">Price: <span className="font-medium">{formatEth(o.priceEth)}</span></div>
                        <button
                          disabled={busy}
                          onClick={() => {
                            const qty = prompt(`Buy how many shares? Max ${o.amount}`);
                            if (!qty) return;
                            fillOrder(o.id, qty);
                          }}
                          className="ml-auto text-sm px-3 py-1 bg-black text-white rounded disabled:opacity-50"
                        >
                          {busy ? "Filling…" : "Buy"}
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </section>

              {/* DIVIDENDS */}
              <section className="border rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <div className="font-medium">Dividends</div>
                  <button
                    disabled={busy}
                    onClick={claimDividends}
                    className="text-sm px-3 py-1 bg-black text-white rounded disabled:opacity-50"
                  >
                    {busy ? "Claiming…" : "Claim"}
                  </button>
                </div>
                <div className="text-xs text-gray-500 mt-1">
                  Dividends are distributed pro-rata to shareholders. Claim triggers on-chain transfer to you.
                </div>
              </section>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
