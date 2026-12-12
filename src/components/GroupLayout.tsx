import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { BarChart3, Crown, History, Home, PlusCircle, Settings, Users } from 'lucide-react';
import { AdInterstitial, useEntryInterstitial } from './Ads';
import { useGroup } from '@/hooks/useGroup';
import { cn } from '@/lib/utils';

export default function GroupLayout() {
  const { group, base, isAdmin, pro } = useGroup();
  const { pathname } = useLocation();
  // Nunca interrumpir al que carga un partido o al que vota
  const ad = useEntryInterstitial(!/\/(cargar|votar)/.test(pathname));
  const items = [
    { to: base, label: 'Inicio', icon: Home, end: true },
    { to: `${base}/tabla`, label: 'Tabla', icon: BarChart3 },
    ...(isAdmin ? [{ to: `${base}/cargar`, label: 'Cargar', icon: PlusCircle, highlight: true }] : []),
    { to: `${base}/historial`, label: 'Historial', icon: History },
    { to: `${base}/jugadores`, label: 'Jugadores', icon: Users },
    { to: `${base}/ajustes`, label: isAdmin ? 'Ajustes' : 'Grupo', icon: Settings },
  ];

  return (
    <div className="pb-24 md:pb-10">
      <div className="border-b border-white/5 bg-surface/40">
        <div className="max-w-5xl mx-auto px-4 flex items-center gap-6 h-12">
          <NavLink to={base} end className="font-black tracking-tight truncate text-gray-100 shrink-0 max-w-[60%] md:max-w-[30%]">
            {group.name}
          </NavLink>
          {pro ? (
            <NavLink to={`${base}/pro`} className="flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-accent bg-accent/10 border border-accent/25 rounded-full px-2 py-0.5 shrink-0">
              <Crown size={11} /> Pro
            </NavLink>
          ) : isAdmin ? (
            <NavLink to={`${base}/pro`} className="md:hidden ml-auto text-[11px] font-bold text-accent shrink-0">Pasar a Pro</NavLink>
          ) : null}
          <nav className="hidden md:flex gap-1 ml-auto">
            {items.map(({ to, label, icon: Icon, end, highlight }) => (
              <NavLink key={to} to={to} end={end}
                className={({ isActive }) => cn(
                  'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors',
                  isActive ? 'bg-primary/10 text-primary' : highlight ? 'text-primary hover:bg-primary/10' : 'text-gray-400 hover:text-white hover:bg-white/5',
                )}>
                <Icon size={16} /> {label}
              </NavLink>
            ))}
          </nav>
        </div>
      </div>

      <main className="max-w-5xl mx-auto px-4 pt-6 md:pt-8 animate-fade-up">
        <Outlet />
      </main>
      <AdInterstitial open={ad.open} onClose={ad.close} />

      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-surface/95 backdrop-blur-xl border-t border-white/5 pb-safe">
        <div className="flex justify-around h-16">
          {items.map(({ to, label, icon: Icon, end, highlight }) => (
            <NavLink key={to} to={to} end={end}
              className={({ isActive }) => cn(
                'flex flex-col items-center justify-center flex-1 gap-1 text-[10px] font-bold uppercase tracking-wide',
                isActive ? 'text-primary' : highlight ? 'text-primary/80' : 'text-gray-500',
              )}>
              <Icon size={highlight ? 24 : 20} />
              {label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
