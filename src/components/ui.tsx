import { useEffect, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Loader2, X } from 'lucide-react';
import { cn, initials } from '@/lib/utils';

export function Card({ className, children, glow }: { className?: string; children: ReactNode; glow?: boolean }) {
  return (
    <div
      className={cn(
        'bg-surface border border-white/[0.07] rounded-2xl',
        glow && 'shadow-[0_0_40px_-12px_rgba(16,185,129,0.25)] border-primary/15',
        className,
      )}
    >
      {children}
    </div>
  );
}

type Variant = 'primary' | 'ghost' | 'outline' | 'danger';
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
        'inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 font-bold text-sm transition-all active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none',
        variant === 'primary' && 'bg-primary text-black hover:bg-emerald-400 shadow-[0_0_24px_-6px_rgba(16,185,129,0.5)]',
        variant === 'ghost' && 'text-gray-300 hover:bg-white/5',
        variant === 'outline' && 'border border-white/10 text-gray-200 hover:bg-white/5',
        variant === 'danger' && 'border border-red-500/30 text-red-400 hover:bg-red-500/10',
        className,
      )}
    >
      {loading && <Loader2 size={16} className="animate-spin" />}
      {children}
    </button>
  );
}

export function Avatar({ name, src, size = 40, className }: { name: string; src?: string; size?: number; className?: string }) {
  const hue = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 0);
  return src ? (
    <img src={src} alt="" width={size} height={size} referrerPolicy="no-referrer"
      className={cn('rounded-full object-cover shrink-0 bg-surface-2', className)} style={{ width: size, height: size }} />
  ) : (
    <div
      className={cn('rounded-full shrink-0 flex items-center justify-center font-black text-white/90', className)}
      style={{ width: size, height: size, fontSize: size * 0.38, background: `hsl(${hue} 35% 26%)` }}
    >
      {initials(name)}
    </div>
  );
}

export function PageTitle({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-4 mb-6">
      <div className="min-w-0">
        <h1 className="text-3xl md:text-4xl font-black tracking-tight">{title}</h1>
        {subtitle && <p className="eyebrow text-gray-500 mt-1.5">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-3 text-gray-500">
      <Loader2 className="animate-spin text-primary" size={28} />
      {label && <p className="text-sm">{label}</p>}
    </div>
  );
}

export function Empty({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) {
  return (
    <Card className="p-10 text-center">
      {icon && <div className="flex justify-center mb-3 text-gray-600">{icon}</div>}
      <p className="font-bold text-gray-200">{title}</p>
      {children && <div className="text-sm text-gray-500 mt-2">{children}</div>}
    </Card>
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
    <div className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4" onClick={onClose}>
      <div
        className="bg-surface border border-white/10 w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl max-h-[92vh] overflow-y-auto animate-fade-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 pt-5 pb-3 sticky top-0 bg-surface z-10">
          <h2 className="text-lg font-black">{title}</h2>
          <button onClick={onClose} className="p-2 -mr-2 text-gray-500 hover:text-white" aria-label="Cerrar"><X size={20} /></button>
        </div>
        <div className="px-6 pb-6">{children}</div>
      </div>
    </div>
  );
}

export function TeamBadge({ color, size = 44 }: { color: string; size?: number }) {
  return (
    <div className="rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center" style={{ width: size, height: size }}>
      <div className="rounded-full shadow-inner border border-white/20" style={{ width: size * 0.55, height: size * 0.55, background: color }} />
    </div>
  );
}

export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="flex items-start gap-4 cursor-pointer py-2">
      <span className="flex-1">
        <span className="block font-semibold text-sm">{label}</span>
        {hint && <span className="block text-xs text-gray-500 mt-0.5">{hint}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn('relative w-11 h-6 rounded-full transition-colors shrink-0 mt-0.5', checked ? 'bg-primary' : 'bg-white/15')}
      >
        <span className={cn('absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition-transform', checked && 'translate-x-5')} />
      </button>
    </label>
  );
}

export function FormDots({ form }: { form: ('W' | 'D' | 'L')[] }) {
  return (
    <div className="flex gap-1">
      {form.map((o, i) => (
        <span key={i} title={o === 'W' ? 'Ganó' : o === 'D' ? 'Empató' : 'Perdió'}
          className={cn('w-2 h-2 rounded-full', o === 'W' ? 'bg-primary' : o === 'D' ? 'bg-gray-500' : 'bg-red-500/80')} />
      ))}
    </div>
  );
}
