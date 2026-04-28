import { useState } from "react";
import Sidebar from "./components/Sidebar";
import Dashboard from "./pages/Dashboard";
import Trabajos from "./pages/Trabajos";
import Odontologos from "./pages/Odontologos";
import Catalogo from "./pages/Catalogo";
import Historial from "./pages/Historial";

import "./styles/global.css";

const PAGE_COMPONENTS = {
  dashboard: Dashboard,
  trabajos: Trabajos,
  odontologos: Odontologos,
  catalogo: Catalogo,
  stock: Historial,
};

export default function App() {
  const [currentPage, setCurrentPage] = useState("dashboard");

  const CurrentPage = PAGE_COMPONENTS[currentPage] || PAGE_COMPONENTS.dashboard;

  return (
    <div className="relative flex min-h-screen bg-dark-main text-content-main font-sans overflow-x-hidden selection:bg-brand-bright/30">
      <Sidebar currentPage={currentPage} setCurrentPage={setCurrentPage} />
      
      <main className="flex-1 w-full min-h-screen pb-[90px] md:pb-0 relative flex flex-col">
        <CurrentPage />
      </main>
    </div>
  );
}