// scripts/deploy.mjs  — ESM + Hardhat v2 + ethers v6
import hardhat from "hardhat";             // CJS → ESM bridge
const { ethers, artifacts } = hardhat;

import fs from "fs";
import path from "path";

const CFG_PATH = path.join("scripts", "deploy.config.json");
const OUT_DIR  = path.join("src", "deployments");
const OUT_FILE = path.join(OUT_DIR, "registry.json");
const ABI_DIR  = path.join("src", "abi");

function loadPlan() {
  if (!fs.existsSync(CFG_PATH)) {
    throw new Error(`Missing ${CFG_PATH}`);
  }
  const cfg = JSON.parse(fs.readFileSync(CFG_PATH, "utf8"));
  return Object.entries(cfg).map(([name, args]) => ({ name, args: args || [] }));
}

function saveAddress(chainId, name, addr) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const key = String(chainId);
  let data = {};
  if (fs.existsSync(OUT_FILE)) {
    try { data = JSON.parse(fs.readFileSync(OUT_FILE, "utf8")); } catch {}
  }
  data[key] = data[key] || {};
  data[key][name] = addr;
  fs.writeFileSync(OUT_FILE, JSON.stringify(data, null, 2));
  console.log(`✅ Saved ${name}@${addr} (chainId=${key}) -> ${OUT_FILE}`);
}

async function exportAbi(name) {
  const art = await artifacts.readArtifact(name);
  fs.mkdirSync(ABI_DIR, { recursive: true });
  fs.writeFileSync(path.join(ABI_DIR, `${name}.json`), JSON.stringify(art, null, 2));
  console.log(`📦 ABI -> src/abi/${name}.json`);
}

/** Coerce one raw arg to match a solidity type (constructor input) */
function coerceByType(solType, raw, deployed) {
  // "$OtherContract" = replace with its deployed address
  if (typeof raw === "string" && raw.startsWith("$")) {
    const ref = raw.slice(1);
    if (!deployed[ref]) throw new Error(`No address found for $${ref}`);
    raw = deployed[ref];
  }

  // address
  if (solType === "address") {
    if (typeof raw !== "string") throw new Error(`Expected address string for ${solType}, got ${typeof raw}`);
    return raw; // ethers will validate checksum/length
  }

  // uint / int → accept human numeric strings and scale for ERC20-style inputs
  if (solType.startsWith("uint") || solType.startsWith("int")) {
    if (typeof raw === "bigint") return raw.toString();   // send as string
    if (typeof raw === "number") return BigInt(raw).toString();
    if (typeof raw === "string" && /^\d+$/.test(raw)) {
      // Human-friendly: treat as "whole tokens" → scale to 18 decimals
      // If you need raw wei, just pass a very large string and it will be used as-is.
      return ethers.parseUnits(raw, 18).toString();       // ← key fix
    }
    // fallback: pass through (e.g., already a decimal string)
    return String(raw);
  }

  // bool
  if (solType === "bool") {
    if (typeof raw === "boolean") return raw;
    if (typeof raw === "string") return raw.toLowerCase() === "true";
    throw new Error(`Expected boolean for ${solType}, got ${typeof raw}`);
  }

  // string / bytes
  if (solType === "string" || solType.startsWith("bytes")) {
    if (typeof raw !== "string") throw new Error(`Expected string for ${solType}, got ${typeof raw}`);
    return raw;
  }

  // arrays (simple pass-through)
  if (solType.endsWith("[]")) {
    if (!Array.isArray(raw)) throw new Error(`Expected array for ${solType}`);
    return raw;
  }

  return raw;
}

/** Use the ABI to coerce all constructor args correctly */
async function coerceArgsForConstructor(contractName, rawArgs, deployed) {
  const art = await artifacts.readArtifact(contractName);
  const ctor = art.abi.find((x) => x.type === "constructor");
  const inputs = ctor?.inputs ?? [];
  if (rawArgs.length !== inputs.length) {
    throw new Error(
      `${contractName} expects ${inputs.length} arg(s) but got ${rawArgs.length}. ` +
      `Inputs: [${inputs.map(i => `${i.type} ${i.name}`).join(", ")}]`
    );
  }
  return inputs.map((inp, i) => coerceByType(inp.type, rawArgs[i], deployed));
}

async function main() {
  const plan = loadPlan();
  const net  = await ethers.provider.getNetwork();
  console.log(`Network: ${net.name} (chainId=${net.chainId})`);

  const deployed = {}; // ContractName -> address

  for (const step of plan) {
    const F = await ethers.getContractFactory(step.name);
    const args = await coerceArgsForConstructor(step.name, step.args || [], deployed);
    console.log(`⛏ Deploy ${step.name} with args:`, args);

    const c = await F.deploy(...args);
    await c.waitForDeployment();
    const addr = await c.getAddress();

    console.log(`🔗 ${step.name} -> ${addr}`);
    deployed[step.name] = addr;

    await exportAbi(step.name);
    saveAddress(net.chainId, step.name, addr);
  }

  console.log("🎉 Done");
}

main().catch((e) => { console.error(e); process.exit(1); });
