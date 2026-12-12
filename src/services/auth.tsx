import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { GoogleAuthProvider, onAuthStateChanged, signInAnonymously, signInWithPopup, signOut, updateProfile, type User } from 'firebase/auth';
import { ChevronRight, FlaskConical, UserPlus, X } from 'lucide-react';
import { auth } from '@/firebase';
import { Avatar } from '@/components/ui';

/**
 * Login simulado (VITE_FAKE_LOGIN=on): al tocar "Entrar con Google" aparece un selector de cuentas
 * de prueba. Elegís una (o escribís otro nombre) y se crea una cuenta real de Firebase, anónima,
 * con ese nombre. Sirve para probar cómo es registrarse sin usar cuentas de Google de verdad.
 */
const FAKE_LOGIN = import.meta.env.VITE_FAKE_LOGIN === 'on';

const FIRST = ['Martín', 'Lucía', 'Santiago', 'Valentina', 'Facundo', 'Camila', 'Joaquín', 'Florencia', 'Tomás', 'Agustina', 'Nicolás', 'Julieta', 'Matías', 'Sofía', 'Franco', 'Milagros', 'Lautaro', 'Carolina'];
const LAST = ['González', 'Rodríguez', 'Fernández', 'López', 'Martínez', 'Pérez', 'Gómez', 'Sánchez', 'Romero', 'Díaz', 'Álvarez', 'Torres', 'Ruiz', 'Benítez', 'Acosta', 'Medina'];
const pickName = () => `${FIRST[Math.floor(Math.random() * FIRST.length)]} ${LAST[Math.floor(Math.random() * LAST.length)]}`;
const fakeEmail = (name: string) =>
  `${name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z ]/g, '').trim().replace(/\s+/g, '.')}@gmail.com`;

interface AuthCtx {
  user: User | null;
  loading: boolean;
  signIn: () => Promise<User>;
  logout: () => Promise<void>;
  fakeLogin: boolean;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [, setVersion] = useState(0);
  const [chooser, setChooser] = useState(false);
  const pending = useRef<{ resolve: (u: User) => void; reject: (e: Error) => void } | null>(null);

  useEffect(() => onAuthStateChanged(auth, (u) => { setUser(u); setLoading(false); }), []);

  const realGoogle = async () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    return (await signInWithPopup(auth, provider)).user;
  };

  const signIn = () => {
    if (!FAKE_LOGIN) return realGoogle();
    setChooser(true);
    return new Promise<User>((resolve, reject) => { pending.current = { resolve, reject }; });
  };

  const finish = (p: Promise<User>) => {
    setChooser(false);
    const cb = pending.current;
    pending.current = null;
    p.then((u) => cb?.resolve(u)).catch((e) => cb?.reject(e));
  };

  const fakeAs = (name: string) => finish((async () => {
    const cred = await signInAnonymously(auth);
    await updateProfile(cred.user, { displayName: name.trim().slice(0, 40) });
    setVersion((v) => v + 1); // el objeto User es el mismo: forzar que se vea el nombre nuevo
    return cred.user;
  })());

  const cancel = () => {
    setChooser(false);
    pending.current?.reject(new Error('Cancelaste el inicio de sesión.'));
    pending.current = null;
  };

  return (
    <Ctx.Provider value={{ user, loading, signIn, logout: () => signOut(auth), fakeLogin: FAKE_LOGIN }}>
      {children}
      {chooser && <AccountChooser onPick={fakeAs} onReal={() => finish(realGoogle())} onCancel={cancel} />}
    </Ctx.Provider>
  );
}

function AccountChooser({ onPick, onReal, onCancel }: { onPick: (name: string) => void; onReal: () => void; onCancel: () => void }) {
  const [accounts] = useState(() => {
    const set = new Set<string>();
    while (set.size < 3) set.add(pickName());
    return [...set];
  });
  const [other, setOther] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const pick = (n: string) => { if (busy) return; setBusy(true); onPick(n); };

  return (
    <div className="fixed inset-0 z-[300] bg-ink/45 flex items-center justify-center p-4" onClick={onCancel}>
      <div className="bg-white w-full max-w-sm rounded-lg overflow-hidden animate-fade-up font-sans" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 bg-accent-soft text-[13px] text-ink-2 px-4 py-2 border-b border-line">
          <FlaskConical size={14} className="shrink-0" />
          <span className="flex-1">Simulación: no se usa tu cuenta de Google real.</span>
          <button onClick={onCancel} aria-label="Cerrar" className="text-muted hover:text-ink"><X size={16} /></button>
        </div>
        <div className="px-6 pt-6 pb-2 text-center">
          <p className="text-[15px] text-ink-2">Iniciar sesión con <b>Google</b></p>
          <h2 className="text-2xl mt-2 font-sans font-normal text-ink" style={{ fontFamily: 'Barlow, sans-serif' }}>Elegí una cuenta</h2>
          <p className="text-sm text-muted mt-1">para continuar a <b className="text-primary">Picaditos</b></p>
        </div>
        {!other ? (
          <ul className="mt-3 border-t border-line-2">
            {accounts.map((n) => (
              <li key={n}>
                <button onClick={() => pick(n)} disabled={busy}
                  className="w-full flex items-center gap-3 px-6 py-3 border-b border-line-2 text-left hover:bg-paper disabled:opacity-60">
                  <Avatar name={n} size={34} />
                  <span className="flex-1 min-w-0">
                    <span className="block text-[15px] text-ink truncate">{n}</span>
                    <span className="block text-[13px] text-muted truncate">{fakeEmail(n)}</span>
                  </span>
                  <ChevronRight size={16} className="text-faint" />
                </button>
              </li>
            ))}
            <li>
              <button onClick={() => setOther(true)} className="w-full flex items-center gap-3 px-6 py-3 border-b border-line-2 text-left hover:bg-paper">
                <span className="w-[34px] h-[34px] rounded-full border border-line grid place-items-center text-muted"><UserPlus size={16} /></span>
                <span className="text-[15px] text-ink">Usar otra cuenta</span>
              </button>
            </li>
          </ul>
        ) : (
          <form className="px-6 pt-3 pb-2" onSubmit={(e) => { e.preventDefault(); if (name.trim().length >= 2) pick(name); }}>
            <label className="label" htmlFor="fake-name">Tu nombre</label>
            <input id="fake-name" className="field" autoFocus maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej: Gastón Pérez" />
            <div className="flex justify-between items-center mt-4">
              <button type="button" onClick={() => setOther(false)} className="text-sm text-primary font-semibold">Volver</button>
              <button type="submit" disabled={busy || name.trim().length < 2}
                className="bg-primary text-white rounded-md px-5 py-2 text-sm font-semibold disabled:opacity-50">Siguiente</button>
            </div>
          </form>
        )}
        <div className="px-6 py-4 text-center">
          <button onClick={onReal} className="text-[13px] text-muted underline underline-offset-2 hover:text-ink">Entrar con mi cuenta de Google real</button>
        </div>
      </div>
    </div>
  );
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth fuera de AuthProvider');
  return c;
}
