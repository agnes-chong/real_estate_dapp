// src/web3/contracts.js
import { ethers } from "ethers";
import registry from "../deployments/registry.json";
import TokenABI from "../abi/RealEstateToken.json";
import RegistryABI from "../abi/Registry.json";
import DividendABI from "../abi/DividendManager.json";

export const CHAIN_LABELS = {
  31337: "Hardhat (31337)",
  1337: "Ganache (1337)",
};

export async function getProvider() {
  if (!window.ethereum) throw new Error("MetaMask not found");
  return new ethers.BrowserProvider(window.ethereum);
}

export async function getSigner() {
  const provider = await getProvider();
  await provider.send("eth_requestAccounts", []);
  return provider.getSigner();
}

export async function getChainId() {
  const provider = await getProvider();
  const net = await provider.getNetwork();
  return Number(net.chainId);
}

export function getAddress(name, chainId) {
  const byChain = registry[String(chainId)];
  if (!byChain || !byChain[name]) {
    throw new Error(`No address for ${name} on chain ${chainId}. Did you deploy to this network?`);
  }
  return byChain[name];
}

export async function getContract(name) {
  const [signer, chainId] = await Promise.all([getSigner(), getChainId()]);
  const addr = getAddress(name, chainId);
  const abiMap = {
    RealEstateToken: TokenABI,
    Registry: RegistryABI,
    DividendManager: DividendABI,
  };
  const abi = abiMap[name]?.abi;
  if (!abi) throw new Error(`ABI not found for ${name}`);
  return new ethers.Contract(addr, abi, signer);
}

// convenience
export const getToken = () => getContract("RealEstateToken");
export const getRegistry = () => getContract("Registry");
export const getDividendManager = () => getContract("DividendManager");

// optional: helper to ensure chain (e.g., force Hardhat)
export async function ensureChain(targetChainId) {
  const hex = "0x" + targetChainId.toString(16);
  try {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: hex }],
    });
  } catch (e) {
    if (e.code === 4902) {
      // add Hardhat or Ganache
      const params = targetChainId === 31337
        ? { chainId: "0x7a69", chainName: "Hardhat Local", rpcUrls: ["http://127.0.0.1:8545"], nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 } }
        : { chainId: "0x539", chainName: "Ganache Local", rpcUrls: ["http://127.0.0.1:7545"], nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 } };
      await window.ethereum.request({ method: "wallet_addEthereumChain", params: [params] });
    } else {
      throw e;
    }
  }
}
