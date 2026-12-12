import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronRight, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/services/auth';
import { myGroups } from '@/services/db';
import type { Group, Member } from '@/lib/types';
import { Button, Card, Spinner } from '@/components/ui';
import { errorMessage } from '@/lib/utils';
import { WEEKDAYS } from '@/lib/types';

const ROLE_LABEL = { owner: 'Dueño', admin: 'Admin', member: 'Miembro' } as const;

function MyGroups() {
  const { user } = useAuth();
  const [list, setList] = useState<{ member: Member; group: Group }[] | null>(null);

  useEffect(() => {
    if (!user) return;
    myGroups(user.uid)
      .then((l) => setList(l.sort((a, b) => a.group.name.localeCompare(b.group.name))))
      .catch((e) => { toast.error(errorMessage(e)); setList([]); });
  }, [user]);

  if (!list) return <Spinner />;
  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      <div className="flex items-end justify-between mb-6">
        <div>
          <p className="eyebrow text-primary">Hola, {user?.displayName?.split(' ')[0]}</p>
          <h1 className="text-4xl font-black uppercase mt-1">Mis grupos</h1>
        </div>
        <Link to="/crear"><Button><Plus size={16} /> Nuevo grupo</Button></Link>
      </div>
      {list.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="font-bold">Todavía no estás en ningún grupo</p>
          <p className="text-sm text-muted mt-2">Creá el de tu partido fijo, o pedile el link de invitación al que lo organiza.</p>
          <Link to="/crear"><Button className="mt-5"><Plus size={16} /> Crear mi grupo</Button></Link>
        </Card>
      ) : (
        <div className="space-y-3">
          {list.map(({ group, member }) => (
            <Link key={group.id} to={`/g/${group.slug}`}>
              <Card className="p-4 flex items-center gap-4 hover:border-ink/40 mb-3">
                <div className="w-11 h-11 rounded-md bg-primary text-white grid place-items-center font-display font-extrabold text-lg">{group.name.slice(0, 2).toUpperCase()}</div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold truncate">{group.name}</p>
                  <p className="text-xs text-muted mt-0.5">
                    {group.schedule.days.map((d) => WEEKDAYS[d]).join(' y ') || 'Sin día fijo'} · {group.schedule.time} hs · {ROLE_LABEL[member.role]}
                  </p>
                </div>
                <ChevronRight className="text-faint" size={20} />
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

const FEATURES = [
  { title: 'Tabla por temporada', text: 'Jugados, ganados, goles, figuras y puntos. Se arma sola con cada partido.' },
  { title: 'Cargar en 30 segundos', text: 'Pegás el mensaje del grupo de WhatsApp y la app entiende equipos y goles.' },
  { title: 'Estadísticas cruzadas', text: 'Duplas que más ganan, cara a cara, rachas, socio ideal y verdugo de cada uno.' },
  { title: 'Figura del partido', text: 'La eligen los admins o la votan los jugadores.' },
  { title: 'Armar equipos parejos', text: 'Pegás quiénes vienen y te los reparte según cómo viene cada uno.' },
  { title: 'Cierre de año', text: 'Campeón, goleador y figura de la temporada, con imagen para compartir.' },
];

/** Tabla de muestra para la portada (datos inventados). */
const SAMPLE = [
  ['Nacho', 18, 12, 41], ['Fede', 18, 11, 38], ['Tincho', 17, 10, 35], ['Gonza', 16, 9, 31], ['Lucho', 18, 8, 29],
] as const;

export default function Landing() {
  const { user, loading, signIn } = useAuth();
  const nav = useNavigate();
  if (loading) return <Spinner />;
  if (user) return <MyGroups />;

  const start = () => signIn().then(() => nav('/crear')).catch((e) => toast.error(errorMessage(e)));

  return (
    <div>
      <section className="bg-primary text-white relative overflow-hidden">
        <PitchLines />
        <div className="relative max-w-5xl mx-auto px-4 py-12 md:py-20 grid md:grid-cols-[1.1fr_1fr] gap-10 items-center">
          <div>
            <p className="font-display font-semibold uppercase tracking-[0.12em] text-white/75 text-sm">Para el partido de todas las semanas</p>
            <h1 className="font-display font-extrabold uppercase text-[3.2rem] md:text-7xl leading-[0.9] mt-3">
              La tabla<br />de tu picadito
            </h1>
            <p className="text-white/85 text-lg max-w-md mt-5">
              Creá el grupo de tu partido fijo, cargá el resultado en un minuto y a fin de año saben quién fue el mejor.
            </p>
            <div className="flex flex-wrap items-center gap-4 mt-7">
              <button onClick={start} className="bg-white text-primary-dark font-display font-bold uppercase tracking-wide text-lg rounded-md px-6 py-3 hover:bg-paper">
                Crear mi grupo
              </button>
              <span className="text-sm text-white/75">Gratis el primer mes</span>
            </div>
          </div>
          <div className="bg-white text-ink rounded-lg overflow-hidden border border-black/10">
            <div className="flex justify-between items-center px-4 py-2.5 bg-ink text-white">
              <span className="font-display font-bold uppercase tracking-wide">Tabla 2026</span>
              <span className="text-xs text-white/60">Ejemplo</span>
            </div>
            <table className="w-full text-[15px]">
              <thead>
                <tr className="text-xs uppercase text-muted border-b border-line">
                  <th className="text-left font-semibold py-2 pl-4 w-8">#</th>
                  <th className="text-left font-semibold">Jugador</th>
                  <th className="font-semibold">PJ</th><th className="font-semibold">PG</th>
                  <th className="font-semibold pr-4 text-right">Pts</th>
                </tr>
              </thead>
              <tbody>
                {SAMPLE.map(([n, pj, pg, pts], i) => (
                  <tr key={n} className="border-b border-line-2 last:border-0">
                    <td className="py-2 pl-4 font-display font-bold text-muted">{i + 1}</td>
                    <td className="font-semibold">{n}</td>
                    <td className="text-center tabular-nums">{pj}</td>
                    <td className="text-center tabular-nums">{pg}</td>
                    <td className="text-right pr-4 font-display font-bold text-lg tabular-nums">{pts}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-4 py-14">
        <p className="section-rule">Qué tiene</p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-7 mt-6">
          {FEATURES.map(({ title, text }, i) => (
            <div key={title} className="flex gap-4">
              <span className="font-display font-extrabold text-3xl text-primary leading-none tabular-nums w-8 shrink-0">{String(i + 1).padStart(2, '0')}</span>
              <div>
                <h3 className="font-display font-bold uppercase text-lg leading-tight">{title}</h3>
                <p className="text-ink-2 mt-1 leading-relaxed">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="border-t border-line bg-white">
        <div className="max-w-5xl mx-auto px-4 py-12 grid md:grid-cols-3 gap-8">
          <div>
            <p className="section-rule">Cuánto sale</p>
            <p className="font-display font-extrabold uppercase text-3xl mt-4 leading-tight">Mirar es gratis.<br />Siempre.</p>
          </div>
          <div className="md:col-span-2 grid sm:grid-cols-2 gap-4">
            <div className="border border-line rounded-lg p-5">
              <p className="font-display font-bold uppercase text-lg">Primer mes</p>
              <p className="font-display font-extrabold text-4xl mt-1">$0</p>
              <p className="text-ink-2 mt-2">Cargan todos los partidos que quieran durante 30 días (y al menos 4 partidos).</p>
            </div>
            <div className="border-2 border-ink rounded-lg p-5">
              <p className="font-display font-bold uppercase text-lg">Después</p>
              <p className="font-display font-extrabold text-4xl mt-1">$2.990<span className="text-base text-muted font-semibold"> /mes</span></p>
              <p className="text-ink-2 mt-2">Por grupo, no por persona. O $24.990 por año. Sin publicidad.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-4 py-12 text-center">
        <p className="font-display font-extrabold uppercase text-3xl md:text-4xl">¿Ya tienen grupo?</p>
        <p className="text-ink-2 mt-2">Pedile el link al que lo organiza. Para ver la tabla no hace falta registrarse.</p>
        <Button onClick={start} className="mt-6 text-base px-7 py-3.5">Crear mi grupo</Button>
      </section>
    </div>
  );
}

function PitchLines() {
  return (
    <svg className="absolute inset-0 w-full h-full text-white/[0.09]" viewBox="0 0 1200 600" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <g fill="none" stroke="currentColor" strokeWidth="3">
        <rect x="40" y="40" width="1120" height="520" />
        <line x1="600" y1="40" x2="600" y2="560" />
        <circle cx="600" cy="300" r="90" />
        <rect x="40" y="170" width="150" height="260" />
        <rect x="1010" y="170" width="150" height="260" />
        <rect x="40" y="235" width="55" height="130" />
        <rect x="1105" y="235" width="55" height="130" />
      </g>
    </svg>
  );
}
