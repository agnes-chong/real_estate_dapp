// src/pages/Transactions.jsx
import React, { useEffect, useState } from "react";
import { ethers } from "ethers";
import TokenArtifact from "../../artifacts/contracts/RealEstateToken.sol/RealEstateToken.json";
import DividendArtifact from "../../artifacts/contracts/DividendManager.sol/DividendManager.json";
import registry from "../deployments/registry.json";
import { Link } from "react-router-dom";

const TOKEN_ABI = Array.isArray(TokenArtifact?.abi) ? TokenArtifact.abi : TokenArtifact;
const DM_ABI = Array.isArray(DividendArtifact?.abi) ? DividendArtifact.abi : DividendArtifact;

function getAddr(chainId, name) {
  const by = registry[String(chainId)];
  return by?.[name] ?? null;
}

export default function Transactions() {
  const [rows, setRows] = useState([]);
  const [acct, setAcct] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        if (!window.ethereum) throw new Error("MetaMask not found");
        const provider = new ethers.BrowserProvider(window.ethereum);

        // ensure wallet connected
        let accs = await provider.send("eth_accounts", []);
        if (accs.length === 0) accs = await provider.send("eth_requestAccounts", []);
        const signer = await provider.getSigner();
        const my = await signer.getAddress();
        setAcct(my);

        // resolve addresses
        const net = await provider.getNetwork();
        const tokenAddr = getAddr(Number(net.chainId), "RealEstateToken");
        const dmAddr = getAddr(Number(net.chainId), "DividendManager");
        if (!tokenAddr || !dmAddr) throw new Error("Registry missing addresses for this chain");

        // interfaces
        const tokenIface = new ethers.Interface(TOKEN_ABI);
        const dmIface = new ethers.Interface(DM_ABI);

        const out = [];

        /* ---------------- SharesPurchased ---------------- */
        const topicPurchase = tokenIface.getEvent("SharesPurchased").topicHash;
        const buyerTopic = ethers.zeroPadValue(my, 32);
        const logsPurchase = await provider.getLogs({
          address: tokenAddr,
          topics: [topicPurchase, buyerTopic],
          fromBlock: 0n,
          toBlock: "latest",
        });
        for (const log of logsPurchase) {
          const parsed = tokenIface.parseLog(log);
          const { propertyId, shares, amountPaid } = parsed.args;
          const block = await provider.getBlock(log.blockNumber);
          out.push({
            type: "Purchase",
            time: new Date(Number(block.timestamp) * 1000),
            pid: Number(propertyId),
            qty: Number(shares),
            eth: Number(ethers.formatEther(amountPaid)),
            tx: log.transactionHash,
            block: Number(log.blockNumber),
          });
        }

        /* ---------------- DividendDeclared ---------------- */
        const topicDeclared = dmIface.getEvent("DividendDeclared").topicHash;
        const logsDeclared = await provider.getLogs({
          address: dmAddr,
          topics: [topicDeclared],
          fromBlock: 0n,
          toBlock: "latest",
        });
        for (const log of logsDeclared) {
          const parsed = dmIface.parseLog(log);
          const { propertyId, amount } = parsed.args;
          const block = await provider.getBlock(log.blockNumber);
          out.push({
            type: "Dividend Declared",
            time: new Date(Number(block.timestamp) * 1000),
            pid: Number(propertyId),
            qty: 0,
            eth: Number(ethers.formatEther(amount)),
            tx: log.transactionHash,
            block: Number(log.blockNumber),
          });
        }

        /* ---------------- DividendClaimed ---------------- */
        const topicClaimed = dmIface.getEvent("DividendClaimed").topicHash;
        const claimerTopic = ethers.zeroPadValue(my, 32);
        const logsClaimed = await provider.getLogs({
          address: dmAddr,
          topics: [topicClaimed, claimerTopic],
          fromBlock: 0n,
          toBlock: "latest",
        });
        for (const log of logsClaimed) {
          const parsed = dmIface.parseLog(log);
          const { propertyId, amount } = parsed.args;
          const block = await provider.getBlock(log.blockNumber);
          out.push({
            type: "Dividend Claimed",
            time: new Date(Number(block.timestamp) * 1000),
            pid: Number(propertyId),
            qty: 0,
            eth: Number(ethers.formatEther(amount)),
            tx: log.transactionHash,
            block: Number(log.blockNumber),
          });
        }

        // sort newest first
        out.sort((a, b) => b.block - a.block);
        setRows(out);
      } catch (err) {
        console.error("Transaction fetch error:", err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <div className="min-h-screen bg-white pt-24">
      <div className="max-w-5xl mx-auto px-4 md:px-6">
        <h1 className="text-2xl md:text-3xl font-semibold mb-4">Transaction History</h1>
        <div className="text-sm text-gray-600 mb-4">
          Account:{" "}
          {acct ? (
            <span className="font-mono bg-gray-50 px-2 py-1 rounded">{acct}</span>
          ) : (
            "—"
          )}
        </div>

        {loading ? (
          "Loading…"
        ) : rows.length === 0 ? (
          <div className="p-4 bg-gray-50 rounded">No transactions yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="py-2 pr-4 text-left">Time</th>
                  <th className="py-2 pr-4 text-left">Property</th>
                  <th className="py-2 pr-4 text-left">Type</th>
                  <th className="py-2 pr-4 text-left">Shares</th>
                  <th className="py-2 pr-4 text-left">Amount (ETH)</th>
                  <th className="py-2 pr-4 text-left">Tx</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.tx + r.type} className="border-b">
                    <td className="py-2 pr-4">{r.time.toLocaleString()}</td>
                    <td className="py-2 pr-4">
                      <Link
                        className="text-blue-600 hover:underline"
                        to={`/properties/${r.pid}`}
                      >
                        Property #{r.pid}
                      </Link>
                    </td>
                    <td className="py-2 pr-4">{r.type}</td>
                    <td className="py-2 pr-4">{r.qty || "-"}</td>
                    <td className="py-2 pr-4">{r.eth}</td>
                    <td className="py-2 pr-4 font-mono">
                      {r.tx.slice(0, 10)}…{r.tx.slice(-8)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
