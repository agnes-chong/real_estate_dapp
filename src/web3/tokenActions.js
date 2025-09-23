// src/web3/tokenActions.js
import { ethers } from "ethers";
import tokenAbiJson from "../abi/RealEstateToken.json";
import registry from "../deployments/registry.json";

const pickAbi = (x) => (Array.isArray(x) ? x : Array.isArray(x?.abi) ? x.abi : (() => { throw new Error("Bad ABI JSON"); })());

async function getProvider() {
  if (!window.ethereum) throw new Error("MetaMask not found");
  return new ethers.BrowserProvider(window.ethereum);
}

async function getChainAndAddr() {
  const provider = await getProvider();
  const net = await provider.getNetwork();
  const chainId = Number(net.chainId);
  const byChain = registry[String(chainId)];
  if (!byChain?.RealEstateToken) {
    throw new Error(`No RealEstateToken address for chain ${chainId}. Did you deploy & update src/deployments/registry.json?`);
  }
  return { provider, chainId, addr: byChain.RealEstateToken };
}

// Read-only contract (no popup)
export async function getRealEstateTokenRO() {
  const { provider, addr } = await getChainAndAddr();
  return new ethers.Contract(addr, pickAbi(tokenAbiJson), provider);
}

// Write-enabled contract (prompts only if needed)
export async function getRealEstateTokenRW() {
  const { provider, addr } = await getChainAndAddr();
  const accs = await provider.send("eth_accounts", []);     // no popup
  if (accs.length === 0) await provider.send("eth_requestAccounts", []); // popup on click
  const signer = await provider.getSigner();
  return new ethers.Contract(addr, pickAbi(tokenAbiJson), signer);
}

/**
 * Buy shares using the on-chain price (wei).
 * @param {number|string|bigint} propertyId
 * @param {number|string|bigint} amount   number of shares to buy
 */
export async function buyShares(propertyId, amount) {
  // sanitize inputs
  const pid = Number(propertyId);
  const qty = BigInt(amount);
  if (!Number.isInteger(pid) || pid <= 0) throw new Error("Invalid propertyId");
  if (qty <= 0n) throw new Error("Amount must be > 0");

  // read on-chain price & availability first (no prompt)
  const tokenRO = await getRealEstateTokenRO();
  const count = Number(await tokenRO.propertyCount());
  if (pid > count) throw new Error(`Property ${pid} does not exist`);

  const details = await tokenRO.getPropertyDetails(pid);
  // details = [name, location, priceWei, totalShares, availableShares]
  const priceWei = BigInt(details[2].toString ? details[2].toString() : details[2]);
  const available = BigInt(details[4].toString ? details[4].toString() : details[4]);
  if (qty > available) throw new Error(`Only ${available} shares available`);

  const cost = priceWei * qty;  // exact wei amount

  // send tx with exact value
  const token = await getRealEstateTokenRW();
  const tx = await token.buyShares(pid, Number(qty), { value: cost });
  return tx.wait();
}
