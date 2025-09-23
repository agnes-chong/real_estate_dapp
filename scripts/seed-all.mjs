// scripts/seed-all.mjs
// Run: npx hardhat run scripts/seed-all.mjs --network ganache7545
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
  throw new Error("RealEstateToken not found. Set TOKEN_ADDR or update src/deployments/registry.json.");
}

async function main() {
  const tokenAddr = await resolveTokenAddress();
  console.log("Using RealEstateToken:", tokenAddr);

  const token = await hre.ethers.getContractAt("RealEstateToken", tokenAddr);

  const desired = [
    { name: "Abuja Garki Homes",          loc: "NG-ABJ", price: "0.07",  total:  8000 },
    { name: "Ajah Mall",                  loc: "NG-LAG", price: "0.18",  total: 13000 },
    { name: "Asaba Logistics Park",       loc: "NG-DTA", price: "0.09",  total:  7500 },
    { name: "Banana Island, Lagos",       loc: "NG-LAG", price: "0.12",  total: 10000 },
    { name: "Eko Atlantic, Lagos",        loc: "NG-LAG", price: "0.50",  total: 20000 },
    { name: "Epe Coastal Land",           loc: "NG-LAG", price: "0.045", total:  6000 },
    { name: "Ikoyi Plot A",               loc: "NG-LAG", price: "0.08",  total:  7000 },
    { name: "Lekki Phase 1 Duplex",       loc: "NG-LAG", price: "0.095", total:  9000 },
    { name: "Oniru Apartments",           loc: "NG-LAG", price: "0.14",  total: 12000 },
    { name: "Parkview Estate, Lagos",     loc: "NG-LAG", price: "0.20",  total:  8000 },
    { name: "Victoria Island Retail",     loc: "NG-LAG", price: "0.26",  total: 11000 },
    { name: "Yaba Tech Hub",              loc: "NG-LAG", price: "0.15",  total: 10000 },
  ];

  const before = Number(await token.propertyCount());
  console.log("Current propertyCount:", before);

  if (before >= desired.length) {
    console.log("✅ Already have", before, "properties; nothing to seed.");
    return;
  }

  for (let i = before; i < desired.length; i++) {
    const d = desired[i];
    console.log(`⛏ Creating #${i + 1}: ${d.name} @ ${d.price} ETH (total ${d.total})`);
    const tx = await token.createProperty(
      d.name,
      d.loc,
      hre.ethers.parseEther(d.price),
      d.total
    );
    await tx.wait();
  }

  const after = Number(await token.propertyCount());
  console.log("🎉 New propertyCount:", after);
}

main().catch((e) => { console.error(e); process.exit(1); });
