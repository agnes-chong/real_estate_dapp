// ESM helper to upsert addresses into src/deployments/registry.json
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import path from "path";

const REG_DIR = "src/deployments";
const REG_FILE = path.join(REG_DIR, "registry.json");

// { [networkName]: { chainId, contracts: { [ContractName]: "0x..." } } }
export function upsertRegistry(networkName, chainId, entries) {
  if (!existsSync(REG_DIR)) mkdirSync(REG_DIR, { recursive: true });

  let data = {};
  if (existsSync(REG_FILE)) {
    try {
      data = JSON.parse(readFileSync(REG_FILE, "utf8") || "{}");
    } catch {
      data = {};
    }
  }

  if (!data[networkName]) data[networkName] = { chainId, contracts: {} };
  data[networkName].chainId = chainId;
  data[networkName].contracts = { ...(data[networkName].contracts || {}), ...entries };

  writeFileSync(REG_FILE, JSON.stringify(data, null, 2));
  console.log(`📝 Updated ${REG_FILE}`);
}
