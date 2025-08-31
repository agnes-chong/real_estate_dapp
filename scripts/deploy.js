// scripts/deploy.js (ESM)
import hre from "hardhat";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import path from "path";

const log = (...args) => console.log("»", ...args);

function upsertRegistry(networkName, chainId, entries) {
  const REG_DIR = "src/deployments";
  const REG_FILE = path.join(REG_DIR, "registry.json");
  if (!existsSync(REG_DIR)) mkdirSync(REG_DIR, { recursive: true });

  let data = {};
  if (existsSync(REG_FILE)) {
    try { data = JSON.parse(readFileSync(REG_FILE, "utf8") || "{}"); } catch {}
  }
  if (!data[networkName]) data[networkName] = { chainId, contracts: {} };
  data[networkName].chainId = Number(chainId);
  data[networkName].contracts = { ...(data[networkName].contracts || {}), ...entries };

  writeFileSync(REG_FILE, JSON.stringify(data, null, 2));
  log(`📝 Updated ${REG_FILE}`);
}

async function main() {
  // ⬇️ Get ethers only after plugins are loaded
  const { ethers, network } = hre;

  // Helpful guard
  if (!ethers?.getSigners) {
    throw new Error(
      "hre.ethers is undefined. Install & import @nomicfoundation/hardhat-ethers and ethers v6."
    );
  }

  const [deployer] = await ethers.getSigners();
  const net = await ethers.provider.getNetwork();
  const chainId = Number(net.chainId);
  const name = network.name;

  log(`Network: ${name} (chainId=${chainId})`);
  log(`Deployer: ${deployer.address}`);

  // 1) Deploy RealEstateToken
  const Token = await ethers.getContractFactory("RealEstateToken");
  const token = await Token.deploy(/* constructor args if any */);
  await token.waitForDeployment();
  const tokenAddress = await token.getAddress();
  log("RealEstateToken:", tokenAddress);

  // 2) Deploy DividendManager
  const Manager = await ethers.getContractFactory("DividendManager");
  // If ctor needs token address, use: const manager = await Manager.deploy(tokenAddress);
  const manager = await Manager.deploy(/* tokenAddress */);
  await manager.waitForDeployment();
  const managerAddress = await manager.getAddress();
  log("DividendManager:", managerAddress);

  // 3) Save per-network file
  const outDir = path.resolve("deployments");
  if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });
  const perNetFile = path.join(outDir, `${name}.json`);
  writeFileSync(
    perNetFile,
    JSON.stringify(
      { network: name, chainId, RealEstateToken: tokenAddress, DividendManager: managerAddress, timestamp: new Date().toISOString() },
      null,
      2
    ),
    "utf-8"
  );
  log(`💾 Saved ${perNetFile}`);

  // 4) Update frontend registry
  upsertRegistry(name, chainId, {
    RealEstateToken: tokenAddress,
    DividendManager: managerAddress,
  });

  log("✅ Deploy complete.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
