// src/main.jsx
import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import App from "./App";
import Home from "./pages/Home";
import Dashboard from "./pages/Dashboard";
import AdminPanel from "./pages/AdminPanel";
import PropertyDetail from "./pages/PropertyDetail";
import Properties from "./pages/Properties";   
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<App />}>
          <Route index element={<Home />} />
          <Route path="properties" element={<Properties />} />           
          <Route path="properties/:id" element={<PropertyDetail />} />   
          <Route path="portfolio" element={<Dashboard />} />              
          <Route path="dashboard" element={<Dashboard />} />             
          <Route path="admin" element={<AdminPanel />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
);
