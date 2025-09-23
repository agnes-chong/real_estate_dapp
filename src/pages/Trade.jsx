import React, { useCallback, useEffect, useState } from "react";
import { ethers } from "ethers";
import RealEstateABI from "../../artifacts/contracts/RealEstateToken.sol/RealEstateToken.json";
import DividendABI from "../../artifacts/contracts/DividendManager.sol/DividendManager.json";
import { useWeb3 } from "../web3/Web3Context";
import registry from "../deployments/registry.json";
import samples from "../data/sampleProperties";

/* ---------------- helpers ---------------- */
const pickAbi = (x) =>
  Array.isArray(x) ? x : Array.isArray(x?.abi) ? x.abi : (() => { throw new Error("Bad ABI JSON"); })();

const ABI_MAP = {
  RealEstateToken: pickAbi(RealEstateABI),
  DividendManager: pickAbi(DividendABI),
};

function getDeployed(chainId, name) {
  const entry = registry?.[String(chainId)];
  return entry?.[name] ?? null;
}

async function getProvider() {
  if (!window.ethereum) throw new Error("MetaMask not found");
  return new ethers.BrowserProvider(window.ethereum);
}

async function getSigner() {
  const provider = await getProvider();
  const accs = await provider.send("eth_accounts", []);
  if (accs.length === 0) {
    await provider.send("eth_requestAccounts", []);
  }
  return provider.getSigner();
}

function fmtErr(e) {
  const raw =
    e?.reason ||
    e?.shortMessage ||
    e?.error?.message ||
    e?.data?.message ||
    e?.message ||
    String(e);
  return raw.replace(/execution reverted:?/i, "Reverted:").trim();
}

const ethToWei = (x) => {
  try { return ethers.parseEther(String(x || "0")); } catch { return 0n; }
};
const weiToEth = (bn) => {
  try { return ethers.formatEther(bn ?? 0n); } catch { return "0.0"; }
};

/* ---------------- component ---------------- */
export default function Trade() {
  const { account, connect } = useWeb3();

  const [chainId, setChainId] = useState(null);
  const [tokenAddr, setTokenAddr] = useState(null);
  const [token, setToken] = useState(null);

  const [contractName, setContractName] = useState("RealEstateToken");

  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [callResult, setCallResult] = useState("");

  const [fnName, setFnName] = useState("");
  const [argText, setArgText] = useState("");
  const [payEth, setPayEth] = useState("");

  // Property shares & price
  const [selectedProp, setSelectedProp] = useState("");
  const [pricePerShare, setPricePerShare] = useState(null);
  const [totalShares, setTotalShares] = useState(null);
  const [boughtShares, setBoughtShares] = useState(null);
  const [buyShares, setBuyShares] = useState("");

  // Load contract
  useEffect(() => {
    (async () => {
      try {
        const provider = await getProvider();
        const net = await provider.getNetwork();
        const cId = Number(net.chainId.toString());
        setChainId(cId);

        const tAddr = getDeployed(cId, contractName);
        setTokenAddr(tAddr || null);

        if (tAddr) {
          const tokenRO = new ethers.Contract(tAddr, ABI_MAP[contractName], provider);
          setToken(tokenRO);
        } else {
          setError(`${contractName} address not found for this chain in registry.json.`);
        }
      } catch (e) {
        setError(fmtErr(e));
      }
    })();
  }, [contractName]);

  // Fetch shares and price for selected property (only for RealEstateToken)
  useEffect(() => {
    if (!token || !selectedProp) return;
    (async () => {
      try {
        if (contractName === "RealEstateToken") {
          const [name, location, priceWei, total, available] = await token.getPropertyDetails(selectedProp);
          const bought = Number(total) - Number(available);
          setTotalShares(Number(total));
          setBoughtShares(bought);
          setPricePerShare(weiToEth(priceWei));
        } else {
          // DividendManager has no getPropertyDetails
          setTotalShares(null);
          setBoughtShares(null);
          setPricePerShare(null);
        }
      } catch (e) {
        setError(fmtErr(e));
        setTotalShares(null);
        setBoughtShares(null);
        setPricePerShare(null);
      }
    })();
  }, [selectedProp, token, contractName]);

  const runAdvanced = useCallback(
    async (isWrite) => {
      setCallResult("");
      setError("");
      setStatus("");
      try {
        if (!fnName) throw new Error("Enter a function name.");
        if (!token) throw new Error("Contract is not set.");
        const iface = token.interface;

        const parts = argText.trim() ? argText.split(",").map((s) => s.trim()) : [];
        const fn = iface.getFunction(fnName);

        const coerced = parts.map((v) => {
          if (/^\d+$/.test(v)) return BigInt(v);
          if (/^0x[0-9a-fA-F]+$/.test(v)) return v;
          if (/^\{.*\}$|^\[.*\]$/.test(v)) {
            try { return JSON.parse(v); } catch { return v; }
          }
          return v;
        });

        if (fn.stateMutability === "view" || fn.stateMutability === "pure" || !isWrite) {
          const res = await token[fnName](...coerced);
          const json = JSON.stringify(
            res,
            (_k, val) => (typeof val === "bigint" ? val.toString() : val),
            2
          );
          setCallResult(json);
          return;
        }

        if (!account) throw new Error("Connect your wallet to send a transaction.");
        const signer = await getSigner();
        const rw = token.connect(signer);
        const overrides = {};
        if (payEth) overrides.value = ethToWei(payEth);

        const tx = await rw[fnName](...coerced, overrides);
        setStatus(`Tx sent: ${tx.hash}`);
        const rec = await tx.wait();
        setCallResult(`Mined in block ${rec.blockNumber}. Gas used: ${rec.gasUsed?.toString?.()}`);
      } catch (e) {
        setError(fmtErr(e));
      }
    },
    [token, fnName, argText, account, payEth]
  );

  return (
    <div className="min-h-screen bg-white pt-24">
      <div className="max-w-6xl mx-auto px-4 md:px-6 pb-16">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-semibold">Developer Trade Tools</h1>
          {!account ? (
            <button onClick={connect} className="rounded-lg border px-4 py-2 hover:bg-gray-50">
              Connect Wallet
            </button>
          ) : (
            <div className="text-sm text-gray-600">
              <span className="font-medium">Connected:</span> {account?.slice(0, 6)}…{account?.slice(-4)}
              {chainId ? <span className="ml-2">· Chain ID: {chainId}</span> : null}
            </div>
          )}
        </div>

        {(status || error) && (
          <div className="mb-4">
            {status && <div className="rounded-md bg-blue-50 p-3 text-blue-700">{status}</div>}
            {error && <div className="mt-2 rounded-md bg-red-50 p-3 text-red-700">{error}</div>}
          </div>
        )}

        <div className="rounded-xl border p-6 bg-gray-50">
          <h2 className="text-lg font-semibold mb-4">Advanced Call</h2>

          {/* Contract selector */}
          <div className="mb-4">
            <label className="block text-sm mb-1">Select Contract</label>
            <select
              className="w-full rounded border px-3 py-2"
              value={contractName}
              onChange={(e) => setContractName(e.target.value)}
            >
              <option value="RealEstateToken">RealEstateToken</option>
              <option value="DividendManager">DividendManager</option>
            </select>
          </div>

          {/* Property selector */}
          <div className="mb-4">
            <label className="block text-sm mb-1">Select Property</label>
            <select
              className="w-full rounded border px-3 py-2"
              value={selectedProp}
              onChange={(e) => setSelectedProp(e.target.value)}
            >
              <option value="">-- Choose property --</option>
              {samples.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (ID #{p.id})
                </option>
              ))}
            </select>

            {contractName === "RealEstateToken" && selectedProp && totalShares !== null && boughtShares !== null && pricePerShare !== null && (
              <div className="mt-2 text-sm text-gray-700">
                Price/share: <b>{pricePerShare} ETH</b> <br />
                Hold shares: <b>{boughtShares}</b> / {totalShares} <br />
                50% threshold: <b>{((totalShares - boughtShares) * 50) / 100}</b> shares
                <div className="mt-2">
                  <label className="block mb-1">Shares to Buy</label>
                  <input
                    type="number"
                    min="0"
                    max={totalShares - boughtShares}
                    className="w-full rounded border px-3 py-2"
                    placeholder="Enter number of shares"
                    value={buyShares}
                    onChange={(e) => {
                      const val = e.target.value;
                      setBuyShares(val);
                      const totalEth = val && !isNaN(val) ? (Number(val) * Number(pricePerShare)).toFixed(6) : "";
                      setPayEth(totalEth);
                    }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Function inputs */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-3">
            <div>
              <label className="block text-sm mb-1">Function Name</label>
              <input
                className="w-full rounded border px-3 py-2"
                placeholder="e.g. getPropertyDetails"
                value={fnName}
                onChange={(e) => setFnName(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-sm mb-1">Arguments (comma-separated)</label>
              <input
                className="w-full rounded border px-3 py-2"
                placeholder='e.g. 1 or "0xabc..."'
                value={argText}
                onChange={(e) => setArgText(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-sm mb-1">Pay ETH (tx only)</label>
              <input
                className="w-full rounded border px-3 py-2"
                placeholder="optional"
                value={payEth}
                onChange={(e) => setPayEth(e.target.value)}
                inputMode="decimal"
              />
            </div>
          </div>

          <div className="flex gap-2 mb-3">
            <button
              className="rounded-lg border px-4 py-2 hover:bg-gray-50"
              onClick={() => runAdvanced(false)}
            >
              Read
            </button>
            <button
              className="rounded-lg bg-black text-white px-4 py-2 disabled:opacity-50"
              onClick={() => runAdvanced(true)}
              disabled={!account}
            >
              Write
            </button>
          </div>

          {callResult && (
            <pre className="mt-3 rounded-lg bg-gray-900 text-gray-100 p-3 text-xs overflow-auto">
              {callResult}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}
