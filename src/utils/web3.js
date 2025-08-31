import { ethers } from "ethers";
import RealEstateToken from "../contracts/RealEstateToken.json";

const contractAddress = import.meta.env.VITE_CONTRACT_ADDRESS; // stored in .env
const contractABI = RealEstateToken.abi;

let provider;
let signer;
let contract;

export const initWeb3 = async () => {
  if (!window.ethereum) throw new Error("MetaMask not found");

  provider = new ethers.BrowserProvider(window.ethereum);
  await provider.send("eth_requestAccounts", []);
  signer = await provider.getSigner();
  contract = new ethers.Contract(contractAddress, contractABI, signer);
};

export const getContract = () => {
  if (!contract) throw new Error("Contract not initialized. Call initWeb3() first.");
  return contract;
};

export const getSignerAddress = async () => {
  if (!signer) throw new Error("Signer not available");
  return signer.getAddress();
};
