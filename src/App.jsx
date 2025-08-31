import { Outlet } from "react-router-dom";
import Web3Provider from "./web3/Web3Context";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import Properties from "./pages/Properties";

export default function App() {
  return (
    <Web3Provider>
      <div className="font-sans">
        <Navbar />
        <Outlet />
        <Footer />
      </div>
    </Web3Provider>
  );
}
