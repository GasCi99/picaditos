import { useEffect, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Loader2, X } from 'lucide-react';
import { cn, initials } from '@/lib/utils';

/** Tarjeta: blanca, borde fino, esquinas casi rectas. `glow` queda por compatibilidad y marca una tarjeta destacada. */
export function Card({ className, children, glow }: { className?: string; children: ReactNode; glow?: boolean }) {
  return (
    <div className={cn('bg-card border border-line rounded-lg', glow && 'border-ink/25', className)}>
      {children}
    </div>
  );
}

type Variant = 'primary' | 'ghost' | 'outline' | 'danger' | 'dark';
export function Button({
  variant = 'primary',
  loading,
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; loading?: boolean }) {
  return (
    <button
      {...props}
      disabled={props.disabled || loading}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-md px-4 py-2.5 font-display font-bold text-[15px] uppercase tracking-[0.04em] transition-colors disabled:opacity-50 disabled:pointer-events-none',
        variant === 'primary' && 'bg-primary text-white hover:bg-primary-dark',
        variant === 'dark' && 'bg-ink text-white hover:bg-ink-2',
        variant === 'ghost' && 'text-ink-2 hover:bg-ink/5',
        variant === 'outline' && 'border border-line bg-card text-ink hover:border-ink/40',
        variant === 'danger' && 'border border-loss/30 text-loss bg-card hover:bg-loss/5',
        className,
      )}
    >
      {loading && <Loader2 size={16} className="animate-spin" />}
      {children}
    </button>
  );
}

const AVATAR_TONES = ['#d9e4d3', '#e6dcc8', '#d7dde6', '#e8d6d2', '#dfdbe8', '#d5e2e0'];
export function Avatar({ name, src, size = 40, className }: { name: string; src?: string; size?: number; className?: string }) {
  const n = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 997, 0);
  return src ? (
    <img src={src} alt="" width={size} height={size} referrerPolicy="no-referrer"
      className={cn('rounded-full object-cover shrink-0 bg-line-2', className)} style={{ width: size, height: size }} />
  ) : (
    <div
      className={cn('rounded-full shrink-0 flex items-center justify-center font-display font-bold text-ink-2', className)}
      style={{ width: size, height: size, fontSize: size * 0.4, background: AVATAR_TONES[n % AVATAR_TONES.length] }}
    >
      {initials(name)}
    </div>
  );
}

export function PageTitle({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-4 mb-5 pb-3 border-b-2 border-ink">
      <div className="min-w-0">
        {subtitle && <p className="eyebrow text-muted">{subtitle}</p>}
        <h1 className="text-[34px] md:text-[42px] leading-none font-black uppercase">{title}</h1>
      </div>
      {action}
    </div>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-3 text-muted">
      <Loader2 className="animate-spin text-primary" size={26} />
      {label && <p className="text-sm">{label}</p>}
    </div>
  );
}

export function Empty({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="border border-dashed border-line rounded-lg p-10 text-center bg-card/60">
      {icon && <div className="flex justify-center mb-3 text-faint">{icon}</div>}
      <p className="font-semibold text-ink">{title}</p>
      {children && <div className="text-sm text-muted mt-2">{children}</div>}
    </div>
  );
}

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[100] bg-ink/45 flex items-end sm:items-center justify-center sm:p-4" onClick={onClose}>
      <div
        className="bg-card w-full sm:max-w-lg rounded-t-xl sm:rounded-lg max-h-[92vh] overflow-y-auto animate-fade-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 pt-4 pb-3 sticky top-0 bg-card z-10 border-b border-line-2">
          <h2 className="text-xl font-black uppercase">{title}</h2>
          <button onClick={onClose} className="p-2 -mr-2 text-muted hover:text-ink" aria-label="Cerrar"><X size={20} /></button>
        </div>
        <div className="px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

/** Muestra del color de la camiseta */
export function TeamBadge({ color, size = 40 }: { color: string; size?: number }) {
  return (
    <span className="inline-block rounded-sm border border-ink/20 shrink-0"
      style={{ width: size * 0.7, height: size * 0.7, background: color }} />
  );
}

export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="flex items-start gap-4 cursor-pointer py-2.5">
      <span className="flex-1">
        <span className="block font-semibold text-[15px]">{label}</span>
        {hint && <span className="block text-sm text-muted mt-0.5">{hint}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn('relative w-10 h-[22px] rounded-full transition-colors shrink-0 mt-0.5 border', checked ? 'bg-primary border-primary' : 'bg-line-2 border-line')}
      >
        <span className={cn('absolute top-[2px] left-[2px] w-4 h-4 rounded-full bg-white shadow-sm transition-transform', checked && 'translate-x-[18px]')} />
      </button>
    </label>
  );
}

/** Últimos resultados: G / E / P en cuadraditos, como en las tablas de los diarios */
export function FormDots({ form }: { form: ('W' | 'D' | 'L')[] }) {
  return (
    <div className="flex gap-[3px]">
      {form.map((o, i) => (
        <span key={i} title={o === 'W' ? 'Ganó' : o === 'D' ? 'Empató' : 'Perdió'}
          className={cn('w-[18px] h-[18px] rounded-sm grid place-items-center text-[11px] font-display font-bold text-white',
            o === 'W' ? 'bg-primary' : o === 'D' ? 'bg-faint' : 'bg-loss')}>
          {o === 'W' ? 'G' : o === 'D' ? 'E' : 'P'}
        </span>
      ))}
    </div>
  );
}
