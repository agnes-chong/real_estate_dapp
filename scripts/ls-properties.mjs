// scripts/ls-properties.mjs
// Run: npx hardhat run scripts/ls-properties.mjs --network ganache7545
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import hre from "hardhat";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function readRegistry() {
  const p = path.join(__dirname, "..", "src", "deployments", "registry.json");
  if (!fs.existsSync(p)) return null;
  try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch { return null; }
}

async function resolveTokenAddress() {
  if (process.env.TOKEN_ADDR) return process.env.TOKEN_ADDR;
  const reg = readRegistry();
  if (reg) {
    const net = await hre.ethers.provider.getNetwork();
    const byChain = reg[String(Number(net.chainId))];
    if (byChain?.RealEstateToken) return byChain.RealEstateToken;
  }
  throw new Error("RealEstateToken not found. Set TOKEN_ADDR or update registry.json.");
}

async function main() {
  const tokenAddr = await resolveTokenAddress();
  const token = await hre.ethers.getContractAt("RealEstateToken", tokenAddr);

  const n = Number(await token.propertyCount());
  console.log("propertyCount =", n);
  for (let i = 1; i <= n; i++) {
    const [name, location, priceWei, total, available] = await token.getPropertyDetails(i);
    console.log(`#${i}`, {
      name,
      location,
      priceEth: hre.ethers.formatEther(priceWei),
      total: Number(total),
      available: Number(available),
    });
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
