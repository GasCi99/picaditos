// Publicidad SIMULADA: muestra dónde irían los anuncios y cómo se ven, sin red de anuncios real.
// Cuando se conecte Google AdSense (web) o AdMob (app), se reemplaza el contenido de <AdBanner>
// y <AdInterstitial> por el código del proveedor. Los grupos Pro no ven ninguno.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { useGroup } from '@/hooks/useGroup';
import { cn } from '@/lib/utils';

const SPONSORS = [
  { emoji: '🏟️', title: 'Cancha El Potrero', text: 'Fútbol 5 y 7 con césped nuevo. Reservá tu turno fijo.', cta: 'Reservar', color: '#16a34a' },
  { emoji: '👟', title: 'Botines Pro Touch', text: '20% off en botines para sintético con el código PICADO.', cta: 'Ver ofertas', color: '#2563eb' },
  { emoji: '🧃', title: 'Hidra+', text: 'La bebida isotónica para el tercer tiempo.', cta: 'Conocer', color: '#ea580c' },
  { emoji: '🍕', title: 'Pizzería La Redonda', text: 'Pedí para después del partido: 2x1 los martes.', cta: 'Pedir', color: '#dc2626' },
  { emoji: '🩹', title: 'KinesioYa', text: '¿Te tiraron? Turnos de kinesiología en 24 h.', cta: 'Sacar turno', color: '#7c3aed' },
];

function useSponsor(slot: string) {
  const [i] = useState(() => {
    const seed = [...slot].reduce((a, c) => a + c.charCodeAt(0), 0) + new Date().getHours();
    return seed % SPONSORS.length;
  });
  return SPONSORS[i];
}

/** Track de impresiones simuladas (solo en este navegador, para ver cuánto "rendiría"). */
export function countImpression(kind: 'banner' | 'interstitial') {
  try {
    const k = `pic_ads_${kind}`;
    localStorage.setItem(k, String(Number(localStorage.getItem(k) || 0) + 1));
  } catch { /* sin almacenamiento */ }
}

export function AdBanner({ slot, className }: { slot: string; className?: string }) {
  const { pro, base } = useGroup();
  const s = useSponsor(slot);
  useEffect(() => { if (!pro) countImpression('banner'); }, [pro]);
  if (pro) return null;
  return (
    <div className={cn('rounded-2xl border border-white/[0.07] bg-surface overflow-hidden', className)} data-ad-slot={slot}>
      <div className="flex items-center gap-3 p-3">
        <div className="w-11 h-11 rounded-xl grid place-items-center text-2xl shrink-0" style={{ background: `${s.color}22` }}>{s.emoji}</div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold truncate">{s.title}</p>
          <p className="text-xs text-gray-400 truncate">{s.text}</p>
        </div>
        <span className="text-xs font-bold px-3 py-1.5 rounded-lg text-white shrink-0" style={{ background: s.color }}>{s.cta}</span>
      </div>
      <div className="flex justify-between px-3 py-1 bg-white/[0.02] border-t border-white/5 text-[10px] text-gray-600">
        <span>Anuncio de prueba</span>
        <Link to={`${base}/pro`} className="hover:text-primary">Sacar anuncios</Link>
      </div>
    </div>
  );
}

/** Anuncio de pantalla completa, de pocos segundos, que se puede saltear. */
export function AdInterstitial({ open, onClose, seconds = 5 }: { open: boolean; onClose: () => void; seconds?: number }) {
  const { base } = useGroup();
  const s = useSponsor('interstitial');
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    if (!open) return;
    countImpression('interstitial');
    setLeft(seconds);
    const t = setInterval(() => setLeft((x) => x - 1), 1000);
    return () => clearInterval(t);
  }, [open, seconds]);
  useEffect(() => { if (open && left <= 0) onClose(); }, [left, open, onClose]);
  if (!open) return null;
  const canSkip = left <= seconds - 3;
  return (
    <div className="fixed inset-0 z-[200] bg-black/90 backdrop-blur flex items-center justify-center p-6 animate-fade-up" role="dialog" aria-label="Anuncio">
      <div className="absolute top-4 right-4 flex items-center gap-2">
        {canSkip ? (
          <button onClick={onClose} className="flex items-center gap-1.5 bg-white/10 hover:bg-white/20 rounded-full px-4 py-2 text-sm font-bold">
            Saltar <X size={16} />
          </button>
        ) : (
          <span className="bg-white/10 rounded-full px-4 py-2 text-sm text-gray-300 tabular-nums">Podés saltar en {left - (seconds - 3)}…</span>
        )}
      </div>
      <div className="max-w-sm w-full text-center">
        <p className="eyebrow text-gray-500 mb-4">Anuncio de prueba · {Math.max(left, 0)} s</p>
        <div className="rounded-3xl p-8 border border-white/10" style={{ background: `linear-gradient(160deg, ${s.color}55, #111 70%)` }}>
          <div className="text-7xl">{s.emoji}</div>
          <p className="text-2xl font-black mt-4">{s.title}</p>
          <p className="text-gray-300 mt-2">{s.text}</p>
          <span className="inline-block mt-6 font-bold px-6 py-3 rounded-xl text-white" style={{ background: s.color }}>{s.cta}</span>
        </div>
        <div className="h-1 bg-white/10 rounded-full mt-6 overflow-hidden">
          <div className="h-full bg-primary transition-all duration-1000 ease-linear" style={{ width: `${((seconds - left) / seconds) * 100}%` }} />
        </div>
        <Link to={`${base}/pro`} onClick={onClose} className="inline-block mt-5 text-sm text-gray-400 hover:text-primary">Sin anuncios con Picaditos Pro →</Link>
      </div>
    </div>
  );
}

/** Muestra el anuncio al entrar al grupo, como mucho una vez cada 30 minutos. */
export function useEntryInterstitial(enabled = true) {
  const { pro, group } = useGroup();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (pro || !enabled) return;
    const key = `pic_ad_entry_${group.id}`;
    let last = 0;
    try { last = Number(sessionStorage.getItem(key) || 0); } catch { /* */ }
    if (Date.now() - last < 30 * 60_000) return;
    try { sessionStorage.setItem(key, String(Date.now())); } catch { /* */ }
    const t = setTimeout(() => setOpen(true), 600);
    return () => clearTimeout(t);
  }, [pro, group.id, enabled]);
  return { open, close: () => setOpen(false) };
}
