import React from 'react';
import { Calendar, LayoutDashboard, Moon, Scissors, Sun } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

interface Props {
  businessName: string;
  logoUrl?: string;
  mode: 'client' | 'admin';
  onSelectClient: () => void;
  onSelectAdmin: () => void;
}

const DEFAULT_LOGO_URL = `${import.meta.env.BASE_URL}barber-logo.svg`;

export function Navbar({ businessName, logoUrl, mode, onSelectClient, onSelectAdmin }: Props) {
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="sticky top-0 z-40 bg-white/85 dark:bg-zinc-950/85 backdrop-blur-md border-b border-zinc-200 dark:border-zinc-800/90 transition-colors">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-2 sm:gap-3">
        <button
          type="button"
          onClick={onSelectClient}
          className="flex items-center gap-2 sm:gap-2.5 min-w-0 text-left cursor-pointer"
        >
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-zinc-900 dark:bg-zinc-900 border border-amber-500/40 overflow-hidden flex items-center justify-center shrink-0 shadow-xs">
            <img
              src={logoUrl?.trim() || DEFAULT_LOGO_URL}
              alt={businessName}
              className="w-full h-full object-cover"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = DEFAULT_LOGO_URL;
              }}
            />
          </div>
          <div className="leading-tight truncate">
            <div className="text-xs sm:text-sm font-extrabold text-zinc-900 dark:text-zinc-100 truncate">
              {businessName}
            </div>
            <div className="hidden sm:block text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
              Sistema de agendamiento
            </div>
          </div>
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="inline-flex rounded-xl bg-zinc-100 dark:bg-zinc-900 p-0.5 border border-zinc-200 dark:border-zinc-800 text-xs font-bold">
            <button
              type="button"
              onClick={onSelectClient}
              className={`px-2.5 sm:px-3 py-1.5 min-h-[34px] rounded-lg inline-flex items-center gap-1 sm:gap-1.5 transition cursor-pointer ${
                mode === 'client'
                  ? 'bg-zinc-900 dark:bg-amber-500 text-amber-400 dark:text-zinc-950 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              <Calendar className="w-3.5 h-3.5 shrink-0" />
              <span>Reservar</span>
            </button>
            <button
              type="button"
              onClick={onSelectAdmin}
              className={`px-2.5 sm:px-3 py-1.5 min-h-[34px] rounded-lg inline-flex items-center gap-1 sm:gap-1.5 transition cursor-pointer ${
                mode === 'admin'
                  ? 'bg-zinc-900 dark:bg-amber-500 text-amber-400 dark:text-zinc-950 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
              <span>Admin</span>
            </button>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            title={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            className="p-2 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 text-zinc-700 dark:text-amber-400 hover:bg-zinc-200 dark:hover:bg-zinc-800 transition cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </header>
  );
}
