import { ethers } from "ethers";
import tokenAbiJson from "../abi/RealEstateToken.json";
import registry from "../deployments/registry.json";

const pickAbi = (x) => (Array.isArray(x) ? x : Array.isArray(x?.abi) ? x.abi : (()=>{throw new Error("Bad ABI JSON")})());

async function getProvider() {
  if (!window.ethereum) throw new Error("MetaMask not found");
  return new ethers.BrowserProvider(window.ethereum);
}

async function getTokenRO() {
  const provider = await getProvider();
  const net = await provider.getNetwork();
  const chainId = Number(net.chainId);
  const addr = registry[String(chainId)]?.RealEstateToken;
  if (!addr) throw new Error(`No RealEstateToken for chain ${chainId} (update src/deployments/registry.json)`);
  return new ethers.Contract(addr, pickAbi(tokenAbiJson), provider);
}

export async function fetchOnChainProperties() {
  const token = await getTokenRO();
  const n = Number(await token.propertyCount());
  const rows = [];
  for (let i = 1; i <= n; i++) {
    const [name, location, priceWei, total, available] = await token.getPropertyDetails(i);
    rows.push({
      id: i,
      name,
      location,
      priceWei: BigInt(priceWei.toString ? priceWei.toString() : priceWei),
      priceEth: ethers.formatEther(priceWei),
      total: Number(total),
      available: Number(available),
    });
  }
  return rows;
}