// test-ganache.js
import { JsonRpcProvider } from "ethers";

async function main() {
  try {
    // Change the port if you are using Ganache CLI (default: 8545)
    const provider = new JsonRpcProvider("http://127.0.0.1:7545");

    const block = await provider.getBlockNumber();
    console.log("✅ Connected to Ganache!");
    console.log("Current block number:", block);

    const accounts = await provider.listAccounts();
    console.log("Available accounts:", accounts);
  } catch (err) {
    console.error("❌ Could not connect to Ganache:", err.message);
  }
}

main();