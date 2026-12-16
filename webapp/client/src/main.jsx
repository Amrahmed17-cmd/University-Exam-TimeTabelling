import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import "@fontsource-variable/archivo/wdth.css";
import "./styles.css";
import { StoreProvider } from "./store.jsx";
import Layout from "./components/Layout.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import DataManagement from "./pages/DataManagement.jsx";
import OptimizationSetup from "./pages/OptimizationSetup.jsx";
import Results from "./pages/Results.jsx";
import Timetable from "./pages/Timetable.jsx";
import AlgorithmDetails from "./pages/AlgorithmDetails.jsx";
import Settings from "./pages/Settings.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <StoreProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="data" element={<DataManagement />} />
            <Route path="setup" element={<OptimizationSetup />} />
            <Route path="results" element={<Results />} />
            <Route path="timetable" element={<Timetable />} />
            <Route path="algorithms" element={<AlgorithmDetails />} />
            <Route path="settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </StoreProvider>
    </BrowserRouter>
  </StrictMode>
);
