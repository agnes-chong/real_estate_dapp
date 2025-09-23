# 🏠 Real Estate Tokenization DApp

A blockchain-based decentralized application (DApp) that enables **fractional property ownership** and **automatic dividend distribution** using Ethereum smart contracts. Built with **Solidity, Hardhat, React, and Ethers.js**, and tested locally on **Ganache**.

---

## ✨ Features
- **Property Tokenization** – Real estate properties are divided into fractional shares (tokens).
- **Investor Dashboard** – View owned properties, shares, and total portfolio value.
- **Dividend Management** – Claim dividends directly from properties you own.
- **Developer Trade Tools** – Call any smart contract function (read/write) from the frontend.
- **MetaMask Integration** – Wallet connection and transaction signing.
- **Ganache Testing** – Local blockchain for deployment and testing.

---


## ⚡ Prerequisites
- [Node.js](https://nodejs.org/) (>= 18.x recommended)
- [Hardhat](https://hardhat.org/)
- [Ganache](https://trufflesuite.com/ganache/)
- [MetaMask](https://metamask.io/)

---

## 🔧 Setup & Installation

1. **Clone the repo**
```bash
git clone https://github.com/<your-username>/real_estate_dapp.git
cd real_estate_dapp
```

2. **Install dependencies**
```bash
npm install
```

3. **Start Ganache**
- Launch Ganache GUI or CLI.
- Note the RPC URL (default http://127.0.0.1:7545) and Chain ID (1337 or 7545).

## 🚀 Deployment & Seeding

1. **Compile contracts**
```bash
npx hardhat compile
```

2. **Deploy contracts**
```bash
npx hardhat run scripts/deploy.mjs --network ganache7545
```

3. **Seed sample properties**
```bash
npx hardhat run scripts/seed-all.mjs --network ganache7545
```

4. **Running the Frontend**
```bash
npm run dev
```
- Open browser at ```http://localhost:5173/``` (if using Vite).

- Connect MetaMask to Ganache.

- Use Trade Page to call contract functions.

- Use My Portfolio Page to view holdings and claim dividends.

## 📸 Screenshots of DApp UIs

**Home Page**


**My Portfolio (owned shares + claim dividends)**

**Developer Trade Tools**

**All Properties**


## 📜 Smart Contracts
- **RealEstateToken.sol** – Manages properties, shares, and ownership.

- **DividendManager.sol** – Handles dividend calculation and claims.

- **Registry.sol** – Saves deployed addresses for frontend lookup.
