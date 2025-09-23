// src/main.jsx
import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import App from "./App";
import Home from "./pages/Home";
import PropertyDetail from "./pages/PropertyDetail";
import Properties from "./pages/Properties";
import Trade from "./pages/Trade";
import Transactions from "./pages/Transactions";     // new history page
import MyPortfolio from "./pages/MyPortfolio";       // optional: portfolio by holdings

import "./index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<App />}>
          <Route index element={<Home />} />
          <Route path="properties" element={<Properties />} />
          <Route path="properties/:id" element={<PropertyDetail />} />
          <Route path="/portfolio" element={<MyPortfolio />} />

          {/*Transaction history page */}
          <Route path="transactions" element={<Transactions />} />

          <Route path="trade" element={<Trade />} />

        </Route>
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
);
