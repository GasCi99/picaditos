import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BarChart3, ChevronRight, Mail, Plus, Star, Trophy, Users } from 'lucide-react';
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
          <h1 className="text-3xl font-black tracking-tight mt-1">Mis grupos</h1>
        </div>
        <Link to="/crear"><Button><Plus size={16} /> Nuevo grupo</Button></Link>
      </div>
      {list.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="font-bold">Todavía no estás en ningún grupo</p>
          <p className="text-sm text-gray-500 mt-2">Creá el de tu partido fijo, o pedile el link de invitación al que lo organiza.</p>
          <Link to="/crear"><Button className="mt-5"><Plus size={16} /> Crear mi grupo</Button></Link>
        </Card>
      ) : (
        <div className="space-y-3">
          {list.map(({ group, member }) => (
            <Link key={group.id} to={`/g/${group.slug}`}>
              <Card className="p-4 flex items-center gap-4 hover:border-primary/30 transition-colors mb-3">
                <div className="w-12 h-12 rounded-xl bg-primary/10 grid place-items-center text-2xl">⚽</div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold truncate">{group.name}</p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {group.schedule.days.map((d) => WEEKDAYS[d]).join(' y ') || 'Sin día fijo'} · {group.schedule.time} hs · {ROLE_LABEL[member.role]}
                  </p>
                </div>
                <ChevronRight className="text-gray-600" size={20} />
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

const FEATURES = [
  { icon: BarChart3, title: 'Tabla y estadísticas', text: 'Partidos jugados, ganados, goles, % de victorias y puntos. Por temporada.' },
  { icon: Star, title: 'Figura por votación', text: 'Después de cada partido, a cada jugador le llega un mail para votar la figura.' },
  { icon: Mail, title: 'Recordatorio semanal', text: '¿Se olvidaron de cargar el partido? A los admins les llega un mail para que lo carguen.' },
  { icon: Users, title: 'Admins y miembros', text: 'El que crea el grupo nombra admins. Solo ellos cargan partidos. Todos lo ven con el link.' },
  { icon: Trophy, title: 'Cierre de año', text: 'Campeón, goleador y figura de la temporada, y el historial completo de cada uno.' },
];

export default function Landing() {
  const { user, loading, signIn } = useAuth();
  const nav = useNavigate();
  if (loading) return <Spinner />;
  if (user) return <MyGroups />;

  const start = () => signIn().then(() => nav('/crear')).catch((e) => toast.error(errorMessage(e)));

  return (
    <div className="max-w-5xl mx-auto px-4">
      <section className="pt-16 pb-14 md:pt-24 text-center">
        <p className="eyebrow text-primary">Para el partido de todas las semanas</p>
        <h1 className="text-5xl md:text-7xl font-black tracking-tighter mt-4 leading-[0.95]">
          Las estadísticas<br />de tu <span className="text-primary">picadito</span>.
        </h1>
        <p className="text-gray-400 text-lg max-w-xl mx-auto mt-6">
          Creá el grupo de tu partido fijo, cargá el resultado en 30 segundos y al final del año sabés quién fue el mejor. Gratis.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center mt-8">
          <Button onClick={start} className="text-base px-7 py-4">Crear mi grupo con Google</Button>
        </div>
        <p className="text-xs text-gray-600 mt-4">¿Te pasaron un link? Abrilo directamente: no hace falta registrarse para ver la tabla.</p>
      </section>

      <section className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 pb-20">
        {FEATURES.map(({ icon: Icon, title, text }) => (
          <Card key={title} className="p-6">
            <Icon className="text-primary mb-4" size={22} />
            <h3 className="font-bold">{title}</h3>
            <p className="text-sm text-gray-400 mt-1.5 leading-relaxed">{text}</p>
          </Card>
        ))}
        <Card className="p-6 bg-primary/5 border-primary/20 flex flex-col justify-between">
          <div>
            <h3 className="font-bold">Cómo funciona</h3>
            <ol className="text-sm text-gray-400 mt-2 space-y-1.5 list-decimal list-inside">
              <li>Creás el grupo y cargás los jugadores.</li>
              <li>Compartís el link por WhatsApp.</li>
              <li>Después de cada partido, cargás el resultado.</li>
            </ol>
          </div>
          <button onClick={start} className="text-primary font-bold text-sm mt-4 text-left">Empezar →</button>
        </Card>
      </section>
    </div>
  );
}
