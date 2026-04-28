import logo from "../public/Logo.png";
import logoG from "../public/Logo-Gerald.png";
import { LayoutDashboard, ClipboardList, Users, BookOpen, History } from "lucide-react";

const MENU_ITEMS = [
  { id: "dashboard", label: "Dashboard", Icon: LayoutDashboard },
  { id: "trabajos", label: "Trabajos", Icon: ClipboardList },
  { id: "odontologos", label: "Odontólogos", Icon: Users },
  { id: "catalogo", label: "Aranceles", Icon: BookOpen },
  { id: "stock", label: "Historial", Icon: History },
];

export default function Sidebar({ currentPage, setCurrentPage }) {
  return (
    <nav 
      aria-label="Navegación Principal"
      className="fixed bottom-0 left-0 z-[1000] w-full h-[70px] flex flex-row px-2 bg-dark-card border-t border-dark-border shadow-[0_-4px_24px_rgba(0,0,0,0.08)] md:top-0 md:h-screen md:w-[220px] md:flex-col md:p-4 md:pt-8 md:bg-gradient-to-b md:from-brand md:to-brand-hover md:border-t-0 md:border-r md:border-white/10 md:rounded-none md:shadow-md-custom"
    >
      <div className="hidden md:block text-center mb-10 px-4 animate-fade-in-up">
        <img
          src={logo}
          alt="Laboratorio Dental"
          className="w-full max-w-[140px] h-auto brightness-0 invert opacity-90 mx-auto"
        />
      </div>

      <ul className="flex flex-row w-full h-full justify-around items-center md:flex-col md:gap-2 md:flex-1 md:items-stretch md:justify-start">
        {MENU_ITEMS.map(({ id, label, Icon }) => {
          const isActive = currentPage === id;
          return (
            <li key={id} className="flex-1 md:flex-none">
              <button
                onClick={() => setCurrentPage(id)}
                aria-current={isActive ? "page" : undefined}
                className={`group relative flex flex-col md:flex-row justify-center md:justify-start items-center gap-1.5 py-2 px-1.5 md:px-3.5 md:py-3 w-full rounded-lg text-[10px] md:text-sm md:font-medium md:tracking-wide transition-custom-ease duration-300 ${
                  isActive
                    ? "text-brand md:text-white bg-brand/10 md:bg-white/15 md:shadow-sm-custom md:border md:border-white/20"
                    : "text-content-muted md:text-white/60 hover:bg-dark-hover hover:text-content-main md:hover:bg-white/10 md:hover:text-white md:hover:translate-x-1"
                }`}
              >
                {isActive && (
                  <span className="hidden md:block absolute left-0 top-1/2 -translate-y-1/2 h-[60%] w-[3px] bg-brand-bright rounded-r-sm shadow-glow" />
                )}
                <span className="flex items-center shrink-0">
                  <Icon size={20} strokeWidth={isActive ? 2.5 : 2} />
                </span>
                <span className="text-center md:text-left truncate">{label}</span>
                {isActive && (
                  <span className="w-1.5 h-1.5 bg-brand rounded-full mt-0.5 block mx-auto md:hidden" />
                )}
              </button>
            </li>
          );
        })}
      </ul>

      <div className="hidden md:flex flex-col items-center gap-1.5 pt-4 border-t border-white/10 mt-4 animate-fade-in-up">
        <span className="text-[10px] text-white/40 uppercase tracking-[0.08em] font-medium">
          Powered by
        </span>
        <img
          src={logoG}
          alt="Gerald Agency"
          className="w-20 h-auto opacity-40 hover:opacity-80 transition-opacity duration-300 cursor-pointer"
        />
      </div>
    </nav>
  );
}