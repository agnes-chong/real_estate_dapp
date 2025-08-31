// hardhat.config.js  (ESM)
import "@nomicfoundation/hardhat-ethers";

export default {
  solidity: {
    version: "0.8.24",
    settings: { optimizer: { enabled: true, runs: 200 } },
  },
  networks: {
    hardhat: {
      // optional; v3 defaults to edr-simulated
      type: "edr-simulated",
      chainId: 31337,
    },
    ganache: {
      type: "http",
      url: "http://127.0.0.1:7545",
      chainId: 1337, // or 5777 if your Ganache uses that
    },
  },
};
