import { useWeb3 } from "../web3/Web3Context";

export default function WalletButton() {
  const { account, connect, disconnect } = useWeb3();
  const short = (a) => (a ? `${a.slice(0, 6)}...${a.slice(-4)}` : "");
  const statusDot = (
    <span
      className={`inline-block w-2.5 h-2.5 rounded-full ${
        account ? "bg-green-500" : "bg-red-500"
      }`}
      aria-hidden="true"
    />
  );

  return account ? (
    <button
      onClick={disconnect}
      className="flex items-center gap-2 border border-gray-300 px-3 py-2 rounded-md text-sm hover:bg-gray-100"
      title="Disconnect (clears app state)"
    >
      {statusDot}
      <span className="tabular-nums">{short(account)}</span>
      <span className="text-gray-600">· Disconnect</span>
    </button>
  ) : (
    <button
      onClick={connect}
      className="flex items-center gap-2 border border-gray-900 px-3 py-2 rounded-md text-sm hover:bg-gray-900 hover:text-white transition"
      title="Connect your wallet"
    >
      {statusDot}
      <span>Connect Wallet</span>
    </button>
  );
}
