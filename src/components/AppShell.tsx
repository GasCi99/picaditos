import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { LogIn, LogOut } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/services/auth';
import { Avatar } from './ui';
import { errorMessage } from '@/lib/utils';

export function Logo({ small }: { small?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2.5 font-black tracking-tight hover:opacity-90">
      <span className={`${small ? 'w-8 h-8 text-base' : 'w-9 h-9 text-lg'} grid place-items-center bg-primary rounded-lg rotate-3 shadow-[0_0_20px_rgba(16,185,129,0.35)]`}>⚽</span>
      <span className="text-lg">Picaditos</span>
    </Link>
  );
}

export default function AppShell({ children }: { children: ReactNode }) {
  const { user, signIn, logout } = useAuth();
  const [menu, setMenu] = useState(false);

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 bg-background/85 backdrop-blur-md border-b border-white/5">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <Logo small />
          {user ? (
            <div className="relative">
              <button onClick={() => setMenu((m) => !m)} className="flex items-center gap-2 rounded-full p-0.5 hover:ring-2 ring-white/10" aria-label="Mi cuenta">
                <Avatar name={user.displayName || 'Yo'} src={user.photoURL || undefined} size={32} />
              </button>
              {menu && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setMenu(false)} />
                  <div className="absolute right-0 mt-2 w-60 bg-surface-2 border border-white/10 rounded-xl shadow-2xl z-50 p-2 animate-fade-up">
                    <div className="px-3 py-2 border-b border-white/5 mb-1">
                      <p className="font-bold text-sm truncate">{user.displayName}</p>
                      <p className="text-xs text-gray-500 truncate">{user.email}</p>
                    </div>
                    <Link to="/" onClick={() => setMenu(false)} className="block px-3 py-2 rounded-lg text-sm hover:bg-white/5">Mis grupos</Link>
                    <button onClick={() => { setMenu(false); logout(); }} className="w-full text-left flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-red-400 hover:bg-red-500/10">
                      <LogOut size={15} /> Cerrar sesión
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <button
              onClick={() => signIn().catch((e) => toast.error(errorMessage(e)))}
              className="flex items-center gap-2 text-sm font-bold text-primary px-3 py-1.5 rounded-lg border border-primary/25 hover:bg-primary/10"
            >
              <LogIn size={15} /> Entrar
            </button>
          )}
        </div>
      </header>
      {children}
    </div>
  );
}
