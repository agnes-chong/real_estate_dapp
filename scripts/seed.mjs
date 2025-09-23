// scripts/seed.mjs (example snippet)
import { ethers } from "hardhat";
import samples from "../src/data/sampleProperties.js"; // ensure export default

async function main() {
  const token = await ethers.getContractAt("RealEstateToken", "<TOKEN_ADDRESS>");
  for (const s of samples) {
    // store name/location/price/totalShares on chain
    const priceWei = ethers.parseEther(String(s.priceEth));
    const tx = await token.createProperty(s.name, s.location, priceWei, BigInt(s.totalShares));
    await tx.wait();
    console.log(`Created property #${s.id}: ${s.name}`);
  }
}
main().catch(console.error);
