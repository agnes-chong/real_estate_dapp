// src/web3/Web3Context.jsx
import { createContext, useContext, useEffect, useState } from "react";
import { ethers } from "ethers";

const Web3Ctx = createContext(null);
export const useWeb3 = () => useContext(Web3Ctx);

const REQUIRED_CHAIN_ID = 1337; // change to 5777 if your Ganache uses that
const REQUIRED_CHAIN_HEX = "0x" + REQUIRED_CHAIN_ID.toString(16);
const RPC_URL = "http://127.0.0.1:7545";

export default function Web3Provider({ children }) {
  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);
  const [account, setAccount] = useState("");
  const [chainId, setChainId] = useState("");

  // helper: wrap provider
  const makeProvider = () => new ethers.BrowserProvider(window.ethereum);

  // helper: read chain id
  const readChainId = async () => {
    try {
      const id = await window.ethereum.request({ method: "eth_chainId" });
      setChainId(id);
    } catch {}
  };

  // ensure Ganache network
  const ensureNetwork = async () => {
    try {
      await window.ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: REQUIRED_CHAIN_HEX }],
      });
    } catch (err) {
      if (err.code === 4902) {
        await window.ethereum.request({
          method: "wallet_addEthereumChain",
          params: [{
            chainId: REQUIRED_CHAIN_HEX,
            chainName: "Ganache Local",
            rpcUrls: [RPC_URL],
            nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 },
          }],
        });
      } else {
        console.error("network error:", err);
      }
    }
  };

  // connect wallet
  const connect = async () => {
    if (!window.ethereum) return alert("MetaMask not found.");
    try {
      await ensureNetwork();
      const p = makeProvider();
      const accs = await window.ethereum.request({ method: "eth_requestAccounts" });
      const s = await p.getSigner();
      setProvider(p);
      setSigner(s);
      setAccount(accs[0]);
      readChainId();
    } catch (e) {
      console.error("connect error:", e);
      alert(e?.message || "Failed to connect wallet.");
    }
  };

// inside Web3Context
const disconnect = async () => {
  try {
    if (window.ethereum?.request) {
      await window.ethereum.request({
        method: "wallet_revokePermissions",
        params: [{ eth_accounts: {} }],
      });
    }
  } catch (err) {
    // Not fatal—some wallets don’t support revoke.
    console.debug("Revoke failed or unsupported:", err);
  } finally {
    setSigner(null);
    setAccount(null);
    setProvider(null);
    // Optional: keep chainId so UI can still display the network pill
    // or setChainId(null) if you want to fully reset.
  }
};

  // get balance helper
  const getBalance = async (addr) => {
    if (!provider || !addr) return 0n;
    return provider.getBalance(addr); // BigInt
  };

  // auto-update on change
    useEffect(() => {
      (async () => {
        if (!window.ethereum) return;
        const accs = await window.ethereum.request({ method: "eth_accounts" });
        if (accs.length === 0) { setAccount(null); setSigner(null); return; }
        const p = new ethers.BrowserProvider(window.ethereum);
        const s = await p.getSigner();
        const net = await p.getNetwork();
        setProvider(p); setSigner(s);
        setAccount(accs[0]); setChainId(Number(net.chainId));
      })();
    }, []);


  return (
    <Web3Ctx.Provider value={{ provider, signer, account, chainId, connect, disconnect, getBalance }}>
      {children}
    </Web3Ctx.Provider>
  );
}
