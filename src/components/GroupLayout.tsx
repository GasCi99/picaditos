import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { BarChart3, History, Home, Plus, Settings, Users } from 'lucide-react';
import { AdInterstitial, useEntryInterstitial } from './Ads';
import { useGroup } from '@/hooks/useGroup';
import { WEEKDAYS } from '@/lib/types';
import { cn } from '@/lib/utils';

export default function GroupLayout() {
  const { group, base, isAdmin, pro, plan } = useGroup();
  const { pathname } = useLocation();
  // Nunca interrumpir al que carga un partido o al que vota
  const ad = useEntryInterstitial(!/\/(cargar|votar|plan|pro)/.test(pathname));
  const items = [
    { to: base, label: 'Inicio', icon: Home, end: true },
    { to: `${base}/tabla`, label: 'Tabla', icon: BarChart3 },
    ...(isAdmin ? [{ to: `${base}/cargar`, label: 'Cargar', icon: Plus, highlight: true }] : []),
    { to: `${base}/historial`, label: 'Partidos', icon: History },
    { to: `${base}/jugadores`, label: 'Jugadores', icon: Users },
    { to: `${base}/ajustes`, label: isAdmin ? 'Ajustes' : 'Grupo', icon: Settings },
  ];
  const days = group.schedule.days.map((d) => WEEKDAYS[d]).join(' y ');

  return (
    <div className="pb-24 md:pb-12">
      <div className="bg-primary text-white">
        <div className="max-w-5xl mx-auto px-4 pt-4 md:pt-5">
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[13px] text-white/70 font-display uppercase tracking-[0.06em]">
                {group.sport} · {days} {group.schedule.time} hs
              </p>
              <NavLink to={base} end className="block font-display font-extrabold uppercase text-[28px] md:text-[34px] leading-[1.05] truncate">
                {group.name}
              </NavLink>
            </div>
            {pro ? (
              <NavLink to={`${base}/plan`} className="mb-1.5 shrink-0 font-display font-bold uppercase text-[12px] tracking-[0.06em] border border-white/40 rounded-sm px-1.5 py-0.5">
                Suscripto
              </NavLink>
            ) : isAdmin && plan.inTrial ? (
              <NavLink to={`${base}/plan`} className="mb-1.5 shrink-0 font-display font-bold uppercase text-[12px] tracking-[0.06em] bg-white/15 rounded-sm px-1.5 py-0.5">
                Prueba gratis
              </NavLink>
            ) : null}
          </div>
          <nav className="hidden md:flex gap-6 mt-3 -mb-px">
            {items.map(({ to, label, end }) => (
              <NavLink key={to} to={to} end={end}
                className={({ isActive }) => cn(
                  'font-display font-bold uppercase tracking-[0.05em] text-[15px] pb-2.5 border-b-[3px] transition-colors',
                  isActive ? 'border-white text-white' : 'border-transparent text-white/65 hover:text-white',
                )}>
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="md:hidden h-3" />
        </div>
      </div>

      <main className="max-w-5xl mx-auto px-4 pt-5 md:pt-7 animate-fade-up">
        <Outlet />
      </main>
      <AdInterstitial open={ad.open} onClose={ad.close} />

      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-card border-t border-line pb-safe">
        <div className="flex h-[58px]">
          {items.map(({ to, label, icon: Icon, end, highlight }) => (
            <NavLink key={to} to={to} end={end}
              className={({ isActive }) => cn(
                'relative flex flex-col items-center justify-center flex-1 gap-0.5 font-display font-semibold uppercase text-[11px] tracking-[0.04em]',
                isActive ? 'text-primary' : 'text-muted',
              )}>
              {({ isActive }) => (
                <>
                  {isActive && <span className="absolute top-0 inset-x-3 h-[3px] bg-primary" />}
                  {highlight ? (
                    <span className="w-7 h-7 rounded-md bg-primary text-white grid place-items-center"><Icon size={18} strokeWidth={2.5} /></span>
                  ) : (
                    <Icon size={20} strokeWidth={isActive ? 2.4 : 1.8} />
                  )}
                  {label}
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
