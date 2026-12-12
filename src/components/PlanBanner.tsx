import { Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { useGroup } from '@/hooks/useGroup';
import { trialLabel } from '@/lib/plans';
import { Button, Card } from '@/components/ui';

/** Aviso de prueba gratis para los admins (no se muestra a quien solo mira). */
export function TrialBanner() {
  const { plan, isAdmin, base } = useGroup();
  if (!isAdmin || !plan.inTrial) return null;
  return (
    <div className="flex items-center gap-3 border-l-4 border-primary bg-primary-soft rounded-sm px-4 py-3 text-sm">
      <span className="flex-1 text-ink-2"><b className="text-ink">{trialLabel(plan)}.</b> Después, para seguir cargando partidos, el grupo necesita la suscripción.</span>
      <Link to={`${base}/plan`} className="font-bold text-primary whitespace-nowrap underline underline-offset-2">Ver planes</Link>
    </div>
  );
}

/** Reemplaza la pantalla de carga cuando terminó la prueba y no hay suscripción. */
export function Paywall() {
  const { group, matches, base } = useGroup();
  return (
    <Card className="p-6 max-w-xl mx-auto">
      <div className="w-11 h-11 rounded-md bg-ink text-white grid place-items-center"><Lock size={20} /></div>
      <p className="text-2xl font-black uppercase mt-4">Terminó la prueba gratis</p>
      <p className="text-ink-2 mt-2">
        {group.name} ya cargó {matches.length} {matches.length === 1 ? 'partido' : 'partidos'}. Para seguir cargando, suscribí al grupo.
        La tabla, el historial y las estadísticas siguen abiertas para todos.
      </p>
      <Link to={`${base}/plan`}><Button className="w-full mt-5">Ver planes</Button></Link>
    </Card>
  );
}
