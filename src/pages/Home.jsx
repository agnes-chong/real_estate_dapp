// Home.jsx
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ethers } from "ethers";
import RealEstateABI from "../../artifacts/contracts/RealEstateToken.sol/RealEstateToken.json";
import { useWeb3 } from "../web3/Web3Context";
import { buyShares } from "../web3/tokenActions";
import "../index.css";

const CONTRACT_ADDRESS = "YOUR_CONTRACT_ADDRESS"; // TODO: replace with deployed address

export default function Home() {
  // Header context — support either `account` or `address`, and optional `signer` / `contract`
  const {
    account: ctxAccount,
    address: ctxAddress,
    signer: ctxSigner,
    contract: ctxContract,
  } = useWeb3() || {};

  const account = ctxAccount || ctxAddress || ""; // truthy when connected

  const [contract, setContract] = useState(null);

  // Data
  const [allProperties, setAllProperties] = useState([]);
  const [properties, setProperties] = useState([]);

  // Search state
  const [loc, setLoc] = useState("");
  const [atype, setAtype] = useState("");
  const [budget, setBudget] = useState("");

  // UX / a11y
  const [statusMsg, setStatusMsg] = useState(""); 
  const [buyingId, setBuyingId] = useState(null);

  // Fallback sample data
  const samples = [
    { id: 1, img: "/property1.jpg", name: "Banana Island, Lagos", location: "Banana Island", assetType: "Residential", priceEth: 120 },
    { id: 2, img: "/property2.jpg", name: "Parkview Estate, Lagos", location: "Parkview", assetType: "Residential", priceEth: 200 },
    { id: 3, img: "/property3.jpg", name: "Eko Atlantic, Lagos", location: "Eko Atlantic", assetType: "Commercial", priceEth: 500 },
  ];

  const Pin = () => (
    <svg className="w-4 h-4 inline-block mr-1 -mt-0.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2a6 6 0 0 0-6 6c0 4.7 6 12 6 12s6-7.3 6-12a6 6 0 0 0-6-6Zm0 8.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5Z" />
    </svg>
  );

  const formatEth = (v) => { 
    const n = Number(v);
    if (Number.isNaN(n)) return "— ETH";
    if (n >= 100) return `${n.toFixed(0)} ETH`;
    if (n >= 10) return `${n.toFixed(1)} ETH`;
    return `${n.toFixed(2)} ETH`;
  };

  const getSigner = async () => {
    if (ctxSigner) return ctxSigner;
    if (window.ethereum) {
      const prov = new ethers.providers.Web3Provider(window.ethereum);
      return prov.getSigner();
    }
    return null;
  };

  async function ensureConnected(connectFn) {
  // if your Web3Context exposes connect(), prefer it
  if (typeof connectFn === "function") {
    await connectFn();
    return;
  }
  // fallback: raw MetaMask request
  if (window.ethereum) {
    await window.ethereum.request({ method: "eth_requestAccounts" });
  } else {
    alert("MetaMask not found");
  }
}

  // Init / reload whenever header connection changes
  useEffect(() => {
    const setup = async () => {
      // Not connected: show samples and stop
      if (!account) {
        setAllProperties(samples);
        setProperties(samples);
        setContract(null);
        setStatusMsg(""); // no sticky “connect” message here; we render hint in JSX
        return;
      }

      // Connected: try to use provided contract, else build one
      try {
        const signer = await getSigner();
        const c = ctxContract || (signer ? new ethers.Contract(CONTRACT_ADDRESS, RealEstateABI, signer) : null);
        setContract(c);

        // Try loading from chain; if fails/empty, keep samples
        if (c && c.propertyCount) {
          try {
            const countBN = await c.propertyCount();
            const count = Number(countBN?.toString?.() ?? 0);
            const loaded = [];
            for (let i = 1; i <= count; i++) {
              const p = await c.properties(i);
              loaded.push({
                id: i,
                onchain: true,
                name: p.name ?? `Property #${i}`,
                location: p.location ?? "Unknown",
                priceEth: parseFloat(ethers.utils.formatEther(p.price ?? 0)),
                shares: p.totalShares?.toString?.() ?? "",
                availableShares: p.availableShares?.toString?.() ?? "",
                assetType: p.assetType ?? "Residential",
                img: `/img/house${i}.jpg`,
              });
            }
            const data = loaded.length ? loaded : samples;
            setAllProperties(data);
            setProperties(data);
            setStatusMsg(`Loaded ${data.length} properties.`);
          } catch (err) {
            console.error("Property load failed:", err);
            setAllProperties(samples);
            setProperties(samples);
            setStatusMsg("Using sample properties.");
          }
        } else {
          setAllProperties(samples);
          setProperties(samples);
          setStatusMsg(""); // no need to alarm if contract isn’t injected here
        }
      } catch (e) {
        console.error(e);
        setAllProperties(samples);
        setProperties(samples);
        setStatusMsg("Ready.");
      }
    };
    setup();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account, ctxSigner, ctxContract]);

  // Search
  const applySearch = () => {
    const filtered = allProperties.filter((p) => {
      const locOk = !loc || (p.location || p.name || "").toLowerCase().includes(loc.toLowerCase());
      const typeOk = !atype || (p.assetType || "Residential") === atype;
      const price = Number(p.priceEth || 0);
      const budgetOk =
        !budget ||
        (budget === "0-100" && price >= 0 && price <= 100) ||
        (budget === "100-500" && price > 100 && price <= 500) ||
        (budget === "500+" && price > 500);
      return locOk && typeOk && budgetOk;
    });
    setProperties(filtered);
    setStatusMsg(`Showing ${filtered.length} result${filtered.length === 1 ? "" : "s"}.`);
  };

  // Buy 1 share example; adjust to your contract ABI if different
// replace your current buyOneShare with:
const buyOneShare = async (prop) => {
  try {
    // if not connected, ask the header/Web3Context to connect
    if (!account) {
      if (window.ethereum) {
        await window.ethereum.request({ method: "eth_requestAccounts" });
      } else {
        alert("MetaMask not found");
        return;
      }
    }
    setBuyingId(prop.id);
    setStatusMsg(`Submitting buy tx for ${prop.name}…`);
    await buyShares(prop.id, 1, prop.priceEth); // ← real on-chain call
    setStatusMsg("Purchase confirmed. 🎉");
  } catch (e) {
    console.error(e);
    setStatusMsg("Buy failed: " + (e?.reason || e?.data?.message || e.message || "Unknown error"));
  } finally {
    setBuyingId(null);
  }
};


  // IDs for labels
  const idLocation = "search-location";
  const idType = "search-asset-type";
  const idBudget = "search-budget";

  return (
    <div className="font-sans">
      {/* screen reader live region */}
      <div aria-live="polite" className="sr-only">
        {statusMsg || (!account ? "Please connect from the header first." : "")}
      </div>

      {/* ===== HERO ===== */}
      <div className="relative left-1/2 right-1/2 -mx-[50vw] w-screen bg-blue-50 -mt-16 pt-44">
        <section className="w-full" aria-labelledby="hero-title">
          <div className="max-w-[1180px] mx-auto px-4 md:px-6">
            <div className="flex flex-col md:flex-row items-center justify-between">
              <div className="text-center md:text-left md:w-1/2">
                <h1 id="hero-title" className="text-[42px] md:text-[50px] leading-tight font-semibold tracking-tight mb-3">
                  Fractional Real Estate on Ethereum
                </h1>
                <p className="text-gray-700 mb-6 text-base md:text-lg max-w-[520px] mx-auto md:mx-0">
                  Buy tokenised shares of real properties, earn on-chain rental dividends, and trade your
                  fractions for liquidity. All secured by smart contracts.
                </p>
                <Link
                  to="/about"
                  className="inline-block bg-black text-white px-6 py-2.5 rounded-md font-semibold text-sm md:text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-black"
                  aria-label="Learn more about how this dApp works"
                >
                  Know More
                </Link>

                <div className="mt-8 md:mt-10 flex items-start gap-10 justify-center md:justify-start" aria-label="Platform statistics">
                  <div aria-label="Properties tokenised">
                    <div className="text-[28px] md:text-[30px] font-semibold tracking-tight">
                      1200<span className="text-blue-600">+</span>
                    </div>
                    <div className="text-gray-600 text-[12px] md:text-[13px]">Properties Tokenised</div>
                  </div>
                  <div aria-label="Active investors">
                    <div className="text-[28px] md:text-[30px] font-semibold tracking-tight">
                      4500<span className="text-blue-600">+</span>
                    </div>
                    <div className="text-gray-600 text-[12px] md:text-[13px]">Active Investors</div>
                  </div>
                  <div aria-label="Dividend payouts">
                    <div className="text-[28px] md:text-[30px] font-semibold tracking-tight">
                      100<span className="text-blue-600">+</span>
                    </div>
                    <div className="text-gray-600 text-[12px] md:text-[13px]">Dividend Payouts</div>
                  </div>
                </div>
              </div>

              <img
                src="/main.png"
                alt="Illustration of tokenised property investment"
                className="w-full md:w-[60%] mt-8 md:mt-0 object-cover max-h-[640px]"
              />
            </div>
          </div>
        </section>
      </div>

      {/* ===== SEARCH ===== */}
      <div className="relative left-1/2 right-1/2 -mx-[50vw] w-screen">
        <div className="relative py-6">
          <div className="absolute inset-0 -z-10">
            <div className="h-1/2 bg-blue-50" />
            <div className="h-1/2 bg-white" />
          </div>

          <div className="max-w-[1180px] mx-auto px-4 md:px-6">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                applySearch();
              }}
              className="mx-auto w-full md:w-[88%] lg:w-[78%] bg-white border border-gray-100 rounded-xl p-4 md:p-5 shadow-[0_10px_24px_rgba(0,0,0,0.05)]"
              role="search"
              aria-label="Property search"
            >
              <div className="text-[15px] font-semibold text-gray-900 mb-3">
                Search for available properties
              </div>

              <div className="flex flex-col md:flex-row items-stretch gap-3">
                <div className="flex-1">
                  <label htmlFor={idLocation} className="sr-only">Location</label>
                  <div className="flex items-center bg-gray-50 border border-gray-200 rounded-lg h-11 px-3">
                    <svg className="w-4 h-4 mr-2 text-gray-500" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M12 2a6 6 0 0 0-6 6c0 4.7 6 12 6 12s6-7.3 6-12a6 6 0 0 0-6-6Zm0 8.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5Z" />
                    </svg>
                    <select
                      id={idLocation}
                      className="bg-transparent w-full outline-none text-sm"
                      aria-label="Choose location"
                      value={loc}
                      onChange={(e) => setLoc(e.target.value)}
                    >
                      <option value="">Location</option>
                      <option value="Banana Island">Banana Island</option>
                      <option value="Parkview">Parkview</option>
                      <option value="Eko Atlantic">Eko Atlantic</option>
                    </select>
                  </div>
                </div>

                <div className="flex-1">
                  <label htmlFor={idType} className="sr-only">Asset Type</label>
                  <div className="flex items-center bg-gray-50 border border-gray-200 rounded-lg h-11 px-3">
                    <svg className="w-4 h-4 mr-2 text-gray-500" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9Z" />
                    </svg>
                    <select
                      id={idType}
                      className="bg-transparent w-full outline-none text-sm"
                      aria-label="Choose asset type"
                      value={atype}
                      onChange={(e) => setAtype(e.target.value)}
                    >
                      <option value="">Asset Type</option>
                      <option value="Residential">Residential</option>
                      <option value="Commercial">Commercial</option>
                      <option value="Land">Land</option>
                    </select>
                  </div>
                </div>

                <div className="flex-1">
                  <label htmlFor={idBudget} className="sr-only">Budget (ETH)</label>
                  <div className="flex items-center bg-gray-50 border border-gray-200 rounded-lg h-11 px-3">
                    <svg className="w-4 h-4 mr-2 text-gray-500" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M12 3c4.97 0 9 1.79 9 4s-4.03 4-9 4-9-1.79-9-4 4.03-4 9-4Zm0 8c4.97 0 9 1.79 9 4s-4.03 4-9 4-9-1.79-9-4 4.03-4 9-4Z" />
                    </svg>
                    <select
                      id={idBudget}
                      className="bg-transparent w-full outline-none text-sm"
                      aria-label="Choose budget in ETH"
                      value={budget}
                      onChange={(e) => setBudget(e.target.value)}
                    >
                      <option value="">Budget (ETH)</option>
                      <option value="0-100">0 – 100 ETH</option>
                      <option value="100-500">100 – 500 ETH</option>
                      <option value="500+">500+ ETH</option>
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  className="shrink-0 bg-black hover:bg-gray-900 text-white h-11 px-5 rounded-lg text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-black"
                  aria-label="Search properties now"
                >
                  Search Now
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* ===== POPULAR HEADER ===== */}
      <div className="relative left-1/2 right-1/2 -mx-[50vw] w-screen bg-white">
        <section className="w-full" aria-labelledby="featured-title">
          <div className="max-w-[1180px] mx-auto px-4 md:px-6 pt-8">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-3">
                <span className="inline-block w-8 h-[2px] bg-gray-900" aria-hidden="true" />
                <span id="featured-title" className="uppercase tracking-[0.22em] text-gray-600 text-xs">Featured</span>
              </div>
              <Link
                to="/properties"
                className="text-blue-600 font-medium text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-blue-600 rounded"
                aria-label="Explore the marketplace for more properties"
              >
                Explore Marketplace →
              </Link>
            </div>
            <h2 className="text-[26px] md:text-[30px] font-semibold tracking-tight text-gray-900">
              Fractional Property Listings
            </h2>
          </div>
        </section>
      </div>

      {/* ===== PROPERTIES ===== */}
      <main id="main" className="relative left-1/2 right-1/2 -mx-[50vw] w-screen bg-white">
        <section className="relative w-full" aria-label="Property cards">
          <div className="absolute left-0 right-0 top-[110px] h-[180px] bg-black -z-10" aria-hidden="true" />
          <div className="max-w-[1180px] mx-auto px-4 md:px-6 py-8 md:py-10">
            {/* Visible status: connect hint only when NOT connected */}
            {(!account || statusMsg) && (
              <p className="text-sm text-gray-600 mb-4" role="status">
                {!account ? "Please connect from the header first." : statusMsg}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {(properties.length ? properties : samples).map((prop) => {
                const canBuy = Boolean(account);
                const isBuying = buyingId === prop.id;

                return (
                  <div key={prop.id} className="bg-white shadow rounded-xl overflow-hidden">
                    <img
                      src={prop.img ?? `/img/house${prop.id}.jpg`}
                      alt={`Property: ${prop.name ?? "Unnamed property"}`}
                      className="w-full h-48 object-cover"
                    />
                    <div className="p-4">
                      <div className="flex items-center text-gray-800 font-medium mb-1 text-[13px]">
                        <Pin /> <span>{prop.name}</span>
                      </div>
                      <div className="text-[11px] text-gray-500 flex items-center gap-4 mb-3" aria-label="Property features">
                        <span>{prop.assetType ?? "Residential"}</span>
                        <span>Tradable</span>
                        <span>Dividends</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => buyOneShare(prop)}               // ← still calls same handler
                          disabled={isBuying}                             // ← only disable while tx pending
                          aria-disabled={isBuying}
                          className="bg-black text-white py-1.5 px-3 rounded-md text-[12px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-black disabled:opacity-60"
                        >
                          {isBuying ? "Processing…" : (account ? "Buy Shares" : "Connect Wallet to Buy")}
                        </button>


                        <p className="text-[13px] md:text-[14px] font-semibold text-gray-900" aria-label={`Price per share ${formatEth(prop.priceEth ?? 0)}`}>
                          {formatEth(prop.priceEth ?? 0)} <span className="text-gray-500">/ share</span>
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* ===== TESTIMONIAL ===== */}
      <div className="relative left-1/2 right-1/2 -mx-[50vw] w-screen bg-black">
        <section className="w-full" aria-labelledby="testimonial-title">
          <div className="max-w-[1180px] mx-auto px-4 md:px-6 py-12 text-left text-white">
            <div className="grid md:grid-cols-2 gap-8 items-center">
              <div>
                <div className="font-medium" id="testimonial-title">Agnes Chong</div>
                <div className="text-sm text-gray-300">Product Lead, La Maison dApp</div>
              </div>
              <div className="text-gray-200 italic">
                “We built La Maison so anyone can access real estate with small tickets,
                receive rental yields on-chain, and exit anytime via share trading.”
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* ===== FAQS ===== */}
      <div className="relative left-1/2 right-1/2 -mx-[50vw] w-screen bg-white">
        <section className="w-full" aria-labelledby="faqs-title">
          <div className="max-w-[1180px] mx-auto px-4 md:px-6 pt-12 md:pt-16 pb-20 md:pb-28 grid md:grid-cols-2 gap-30">
            <div>
              <div className="flex items-center gap-3 mb-3">
                <span className="inline-block w-8 h-[2px] bg-gray-900" aria-hidden="true" />
                <span className="uppercase tracking-[0.22em] text-gray-600 text-xs">Faqs</span>
              </div>
              <h3 id="faqs-title" className="text-[26px] md:text-[30px] font-semibold tracking-tight text-gray-900 mb-3">
                Frequently Asked Questions
              </h3>
              <p className="text-gray-600 mb-6">
                Have questions you want answers to?
              </p>
              <Link
                to="/faq"
                className="inline-block bg-black text-white px-5 py-2 rounded-md font-medium text-sm md:text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-black"
                aria-label="See more frequently asked questions"
              >
                See More
              </Link>
            </div>

            <div className="space-y-4">
              <details className="border-b pb-4 group" open>
                <summary className="flex items-center justify-between cursor-pointer list-none text-base md:text-lg font-medium" role="button" aria-expanded="true">
                  <span className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-blue-600 inline-block" aria-hidden="true" />
                    How do dividend payouts work?
                  </span>
                  <span className="text-gray-400 group-open:rotate-180 transition" aria-hidden="true">⌄</span>
                </summary>
                <p className="mt-3 text-gray-600 text-sm md:text-base">
                  Rent or simulated yield is deposited to the property contract and distributed pro-rata to
                  shareholders. Holders can claim in ETH via the dApp.
                </p>
              </details>

              <details className="border-b pb-4 group">
                <summary className="flex items-center justify-between cursor-pointer list-none text-base md:text-lg font-medium" role="button" aria-expanded="false">
                  <span className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-blue-600 inline-block" aria-hidden="true" />
                    What token standard is used?
                  </span>
                  <span className="text-gray-400 group-open:rotate-180 transition" aria-hidden="true">⌄</span>
                </summary>
                <p className="mt-3 text-gray-600 text-sm md:text-base">
                  Each property is represented on-chain and fractionised into ERC-20 shares (alternatively ERC-1155).
                  Buying shares gives you a % ownership equal to shares/totalSupply.
                </p>
              </details>

              <details className="border-b pb-4 group">
                <summary className="flex items-center justify-between cursor-pointer list-none text-base md:text-lg font-medium" role="button" aria-expanded="false">
                  <span className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-blue-600 inline-block" aria-hidden="true" />
                    How do I trade my shares?
                  </span>
                  <span className="text-gray-400 group-open:rotate-180 transition" aria-hidden="true">⌄</span>
                </summary>
                <p className="mt-3 text-gray-600 text-sm md:text-base">
                  Use the Trade page to list or buy shares at a chosen price. Orders are settled on-chain; ownership
                  updates instantly after confirmation.
                </p>
              </details>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
