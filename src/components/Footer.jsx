// src/components/Footer.jsx
import { useWeb3 } from "../web3/Web3Context";

function shortAddr(a = "") {
  return a ? `${a.slice(0, 6)}…${a.slice(-4)}` : "";
}

export default function Footer() {
  const { account } = useWeb3();

  return (
    <div className="relative left-1/2 right-1/2 -mx-[50vw] w-screen bg-white">
      <footer className="max-w-[1280px] mx-auto px-4 md:px-6">
        {/* Divider */}
        <div className="w-screen border-t border-gray-300 -mx-[50vw] relative left-1/2 right-1/2" />

        {/* Top row: Brand + Socials */}
        <div className="py-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-gray-900">
            {/* Your logo could go here */}
            {/* <img src="/logo.svg" alt="La Maison" className="h-5 w-auto" /> */}
            <span className="font-semibold tracking-tight">La Maison</span>
          </div>

          <div className="flex items-center gap-5 text-gray-600">
            <a href="#" aria-label="X / Twitter" className="hover:text-gray-900">
              X
            </a>
            <a href="#" aria-label="LinkedIn" className="hover:text-gray-900">
              in
            </a>
            <a href="#" aria-label="Facebook" className="hover:text-gray-900">
              f
            </a>
          </div>
        </div>

        {/* Middle row: Brand + Supported Networks on the same baseline */}
        <div className="py-2">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            {/* Left block: Brand + (vertical divider) + Supported Networks */}
            <div className="flex items-center gap-6 flex-wrap">
 

              {/* Supported Networks (title + icons inline) */}
              <div className="flex items-center gap-4">
                <h4 className="text-sm font-semibold text-gray-900 m-0">
                  Supported Networks
                </h4>

                {/* Icons – normalized heights so they sit nicely on the baseline */}
                <div className="flex items-center gap-4">
                  {/* Ethereum */}
                  <img
                    src="/ethereum.png"
                    alt="Ethereum"
                    className="h-8 w-auto"
                    title="Ethereum"
                  />
                  {/* MetaMask */}
                  <img
                    src="/metamask.png"
                    alt="MetaMask"
                    className="h-8 w-auto"
                    title="MetaMask"
                  />
                  {/* Arbitrum */}
                  <img
                    src="/arbitrum.png"
                    alt="Arbitrum"
                    className="h-12 w-auto"
                    title="Arbitrum"
                  />
                  {/* Solana */}
                  <img
                    src="/solana.png"
                    alt="Solana"
                    className="h-4 w-auto"
                    title="Solana"
                  />

                  <span className="text-gray-500 text-sm whitespace-nowrap">
                    and many more…
                  </span>
                </div>
              </div>
            </div>

          </div>
        </div>


        {/* Copyright */}
        <div className="py-6 text-center text-sm text-gray-500">
          © {new Date().getFullYear()} La Maison. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
