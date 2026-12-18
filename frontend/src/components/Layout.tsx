import React, { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { Activity, Box, Camera, Gauge, Home, Menu, X } from 'lucide-react';
import { api } from '../api/client';

const NAV_ITEMS = [
  { to: '/', label: 'Accueil', icon: Home, end: true },
  { to: '/generation', label: 'Génération 3D', icon: Box, end: false },
  { to: '/reconstruction', label: 'Reconstruction 3D', icon: Camera, end: false },
  { to: '/compression', label: 'Compression & Évaluation', icon: Gauge, end: false },
];

export const Layout: React.FC = () => {
  const [online, setOnline] = useState<boolean | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const check = async () => {
      try {
        await api.getHealth();
        if (active) setOnline(true);
      } catch {
        if (active) setOnline(false);
      }
    };
    check();
    const timer = window.setInterval(check, 15000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between bg-obsidian-900 border-r border-slate-800/80">
      <div>
        <div className="flex items-center gap-3 px-5 py-5 border-b border-slate-800/80">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-500/15 border border-sky-500/30 text-sky-400">
            <Box className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight text-slate-100">3D Studio AI</div>
            <div className="text-[11px] text-slate-400">Projet 6 · Vision 3D</div>
          </div>
        </div>

        <nav className="mt-4 space-y-1 px-3">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-sky-500/12 text-sky-300 border border-sky-500/25'
                    : 'text-slate-400 border border-transparent hover:bg-obsidian-800/80 hover:text-slate-100'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="p-4 border-t border-slate-800/80">
        <div className="flex items-center justify-between rounded-lg bg-obsidian-950/90 border border-slate-800/90 px-3 py-2.5 text-xs">
          <span className="flex items-center gap-1.5 text-slate-400">
            <Activity className="h-3.5 w-3.5" />
            Serveur API
          </span>
          <span
            className={`inline-flex items-center gap-1.5 font-mono text-[11px] ${
              online === false ? 'text-rose-400' : online ? 'text-emerald-400' : 'text-slate-400'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                online === false ? 'bg-rose-400' : online ? 'bg-emerald-400' : 'bg-slate-500'
              }`}
            />
            {online === false ? 'Hors ligne' : online ? 'En ligne' : '...'}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-obsidian-950 text-slate-100 flex">
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/70" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 w-64 max-w-[80vw] h-full">{SidebarContent}</div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-800/80 bg-obsidian-950/90 backdrop-blur px-4 py-3 lg:hidden">
          <div className="flex items-center gap-2.5">
            <Box className="h-5 w-5 text-sky-400" />
            <span className="text-sm font-semibold">3D Studio AI</span>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="rounded-lg border border-slate-800 p-1.5 text-slate-300"
            aria-label="Menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
