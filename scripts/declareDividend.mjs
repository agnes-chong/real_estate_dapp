import hre from "hardhat";
const { ethers } = hre;

async function main() {
  const [owner] = await ethers.getSigners();

  // 🔑 Replace with your deployed DividendManager address
  const dividendManagerAddr = "0xYOUR_DIVIDEND_MANAGER_ADDRESS";

  const DividendManager = await ethers.getContractFactory("DividendManager");
  const dm = await DividendManager.attach(dividendManagerAddr);

  console.log(`Declaring dividend from: ${owner.address}`);

  // Example: declare 1 ETH dividend for property ID 1
  const tx = await dm.declareDividend(1, { value: ethers.parseEther("1.0") });
  await tx.wait();

  console.log("✅ Dividend declared successfully for property 1 (1 ETH)");
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
