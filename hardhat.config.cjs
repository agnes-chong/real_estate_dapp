require("@nomicfoundation/hardhat-toolbox");

module.exports = {
  solidity: {
    version: "0.8.24",
    settings: { optimizer: { enabled: true, runs: 200 } },
  },
  networks: {
    // Ganache GUI default (often)
    ganache7545: {
      url: "http://127.0.0.1:7545",
      chainId: 1337, // or 5777 if your Ganache shows that
      // accounts: [ "0x<privateKeyFromGanache>" ] // optional; Ganache accounts are unlocked
    },
    // Ganache CLI default
    ganache8545: {
      url: "http://127.0.0.1:8545",
      chainId: 1337,
    },
  },
};
