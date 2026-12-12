import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/services/auth';
import { Avatar } from './ui';
import { errorMessage } from '@/lib/utils';

/** Marca: una cancha vista desde arriba, dibujada con líneas de cal. */
export function PitchMark({ size = 26, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="4" fill="currentColor" />
      <rect x="5" y="5" width="22" height="22" fill="none" stroke="#fff" strokeWidth="1.6" />
      <line x1="16" y1="5" x2="16" y2="27" stroke="#fff" strokeWidth="1.6" />
      <circle cx="16" cy="16" r="4.2" fill="none" stroke="#fff" strokeWidth="1.6" />
    </svg>
  );
}

export function Logo({ light }: { small?: boolean; light?: boolean }) {
  return (
    <Link to="/" className={`flex items-center gap-2 ${light ? 'text-white' : 'text-ink'}`}>
      <PitchMark className={light ? 'text-primary' : 'text-primary'} />
      <span className="font-display font-extrabold text-[22px] uppercase tracking-[0.02em] leading-none">Picaditos</span>
    </Link>
  );
}

export default function AppShell({ children }: { children: ReactNode }) {
  const { user, signIn, logout } = useAuth();
  const [menu, setMenu] = useState(false);

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 bg-primary-dark text-white">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <Logo light />
          {user ? (
            <div className="relative">
              <button onClick={() => setMenu((m) => !m)} className="flex items-center gap-2 rounded-full" aria-label="Mi cuenta">
                <span className="hidden sm:block text-sm text-white/80 max-w-40 truncate">{user.displayName}</span>
                <Avatar name={user.displayName || 'Yo'} src={user.photoURL || undefined} size={32} className="ring-2 ring-white/20" />
              </button>
              {menu && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setMenu(false)} />
                  <div className="absolute right-0 mt-2 w-64 bg-card text-ink border border-line rounded-lg shadow-lg z-50 py-1.5 animate-fade-up">
                    <div className="px-4 py-2.5 border-b border-line-2">
                      <p className="font-semibold truncate">{user.displayName}</p>
                      <p className="text-sm text-muted truncate">{user.email || (user.isAnonymous ? 'Cuenta de prueba' : '')}</p>
                    </div>
                    <Link to="/" onClick={() => setMenu(false)} className="block px-4 py-2.5 text-[15px] hover:bg-paper">Mis grupos</Link>
                    <button onClick={() => { setMenu(false); logout(); }} className="w-full text-left flex items-center gap-2 px-4 py-2.5 text-[15px] text-loss hover:bg-paper">
                      <LogOut size={15} /> Cerrar sesión
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <button
              onClick={() => signIn().catch((e) => toast.error(errorMessage(e)))}
              className="font-display font-bold uppercase tracking-[0.05em] text-[15px] px-3.5 py-1.5 rounded-md bg-white text-primary-dark hover:bg-primary-soft"
            >
              Entrar
            </button>
          )}
        </div>
      </header>
      {children}
    </div>
  );
}
