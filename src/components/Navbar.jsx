import React, { useState, useEffect } from "react";
import { NavLink } from "react-router-dom";       
import WalletButton from "./WalletButton";
import { useWeb3 } from "../web3/Web3Context";

export default function Navbar() {
  const { isAdmin } = useWeb3();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const navLinks = [
    { name: "Home", path: "/" },
    { name: "Properties", path: "/properties" },
    { name: "My Portfolio", path: "/portfolio" },
    { name: "Trade", path: "/trade" },
    { name: "Transaction History", path: "/transactions" },
  ];
  if (isAdmin) navLinks.push({ name: "Admin Panel", path: "/admin" });

  const barBg = scrolled
    ? "bg-blue-50/95 backdrop-blur supports-[backdrop-filter]:bg-blue-50/80"
    : "bg-blue-50";

  return (
    <div className={`fixed top-0 left-1/2 right-1/2 -mx-[50vw] w-screen z-50 transition-colors ${barBg}`}>
      <div className="max-w-6xl mx-auto px-4 md:px-6 py-3">
        <div className="flex items-center justify-between">
          {/* Logo */}
          <div className="text-lg md:text-xl font-semibold tracking-tight text-gray-900">
            <NavLink to="/" end className="hover:opacity-80 transition">La Maison</NavLink>
          </div>

          {/* Desktop Nav */}
          <ul className="hidden md:flex items-center gap-6">
            {navLinks.map((link) => (
              <li key={link.path}>
                <NavLink
                  to={link.path}
                  end={link.path === "/"} // root should match exact
                  className={({ isActive }) =>
                    `px-2 py-1 text-sm md:text-[15px] transition-colors ${
                      isActive
                        ? "text-black font-semibold border-b-2 border-black"
                        : "text-gray-600 hover:text-gray-900"
                    }`
                  }
                >
                  {link.name}
                </NavLink>
              </li>
            ))}
            <li><WalletButton /></li>
          </ul>

          {/* Mobile: Wallet + Hamburger */}
          <div className="md:hidden flex items-center gap-2">
            <WalletButton />
            <button
              aria-label="Toggle Menu"
              aria-controls="mobile-menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((o) => !o)}
              className="p-2 rounded hover:bg-white/50 focus:outline-none focus:ring-2 focus:ring-blue-300"
            >
              <svg className="w-6 h-6 text-gray-900" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d={menuOpen ? "M6 18L18 6M6 6l12 12" : "M4 6h16M4 12h16M4 18h16"} />
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile Menu Panel */}
        {menuOpen && (
          <div id="mobile-menu" className={`md:hidden mt-3 rounded-lg border border-blue-100 shadow-sm ${barBg}`}>
            <nav className="flex flex-col divide-y divide-blue-100">
              {navLinks.map((link) => (
                <NavLink
                  key={link.path}
                  to={link.path}
                  end={link.path === "/"}
                  className={({ isActive }) =>
                    `px-4 py-3 text-sm transition-colors ${
                      isActive ? "text-black font-semibold bg-blue-100" : "text-gray-700 hover:text-gray-900"
                    }`
                  }
                >
                  {link.name}
                </NavLink>
              ))}
            </nav>
          </div>
        )}
      </div>
    </div>
  );
}
