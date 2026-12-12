import { useEffect, useState } from 'react';
import { Check, CreditCard, FlaskConical, Lock } from 'lucide-react';
import { toast } from 'sonner';
import { useGroup } from '@/hooks/useGroup';
import { useAuth } from '@/services/auth';
import { simulateCancel, simulateCheckout, subscribePayments } from '@/services/db';
import { Button, Card, Modal, PageTitle } from '@/components/ui';
import { ALWAYS_FREE, INCLUDED, METHOD, PRICES, TRIAL_DAYS, TRIAL_MATCHES, type Currency, type Period } from '@/lib/plans';
import type { Payment } from '@/lib/types';
import { cn, errorMessage } from '@/lib/utils';

const TEST_CARDS = [
  { number: '4242 4242 4242 4242', label: 'Aprueba' },
  { number: '4000 0000 0000 0002', label: 'Rechaza' },
];
const PERIOD_LABEL: Record<Period, string> = { month: 'Mensual', year: 'Anual' };
const PER: Record<Period, string> = { month: '/mes', year: '/año' };
const fmtDate = (t: number) => new Date(t).toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' });

function Checkout({ period, currency, onClose }: { period: Period; currency: Currency; onClose: () => void }) {
  const { group } = useGroup();
  const { user } = useAuth();
  const [card, setCard] = useState(TEST_CARDS[0].number);
  const [step, setStep] = useState<'form' | 'paying' | 'done'>('form');
  const price = PRICES[period][currency];

  const pay = async () => {
    if (!user) return;
    setStep('paying');
    try {
      await new Promise((r) => setTimeout(r, 1200)); // como si fuera la pasarela
      await simulateCheckout({ groupId: group.id, currency, period, card, uid: user.uid, current: group.plan });
      setStep('done');
    } catch (e) {
      setStep('form');
      toast.error(errorMessage(e));
    }
  };

  return (
    <Modal open onClose={step === 'paying' ? () => {} : onClose} title={step === 'done' ? 'Suscripción activa' : `Plan ${PERIOD_LABEL[period].toLowerCase()}`}>
      {step === 'done' ? (
        <div className="py-2">
          <div className="w-12 h-12 rounded-md bg-primary text-white grid place-items-center"><Check size={26} /></div>
          <p className="text-2xl font-black uppercase mt-4">{group.name} ya está suscripto</p>
          <p className="text-sm text-muted mt-2">Pueden seguir cargando partidos sin límite y nadie del grupo ve publicidad.</p>
          <Button className="w-full mt-6" onClick={onClose}>Volver al grupo</Button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-start gap-2 text-sm bg-accent-soft text-ink-2 rounded-md p-3">
            <FlaskConical size={16} className="shrink-0 mt-0.5" />
            <span><b>Modo prueba.</b> No se cobra nada ni se conecta con ningún banco.</span>
          </div>
          <div className="flex justify-between items-baseline border-b border-line pb-3">
            <span className="text-muted text-sm">{METHOD[currency]}{period === 'month' ? ' · se renueva cada mes' : ' · un pago por año'}</span>
            <span className="font-black text-2xl">{price.label}<span className="text-sm text-muted font-semibold">{PER[period]}</span></span>
          </div>
          <div>
            <label className="label" htmlFor="card">{currency === 'ARS' ? 'Tarjeta (simulando Mercado Pago)' : 'Tarjeta'}</label>
            <div className="relative">
              <CreditCard size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
              <input id="card" className="field pl-9 font-mono tracking-wider" value={card} onChange={(e) => setCard(e.target.value)} inputMode="numeric" />
            </div>
            <div className="flex gap-2 mt-2">
              {TEST_CARDS.map((t) => (
                <button key={t.number} onClick={() => setCard(t.number)} className="text-xs text-ink-2 border border-line rounded-sm px-2 py-1 hover:bg-paper">
                  …{t.number.slice(-4)} {t.label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input className="field" defaultValue="12/30" aria-label="Vencimiento" />
            <input className="field" defaultValue="123" aria-label="Código" />
          </div>
          <Button className="w-full py-3.5" onClick={pay} loading={step === 'paying'}>
            {step === 'paying' ? 'Procesando…' : `Pagar ${price.label} (de prueba)`}
          </Button>
          <p className="text-xs text-muted text-center">
            Es por grupo, no por persona: entre 12 jugadores sale {currency === 'ARS' ? `$${Math.round(price.amount / 12).toLocaleString('es-AR')}` : `USD ${(price.amount / 12).toFixed(2)}`} cada uno{PER[period]}.
          </p>
        </div>
      )}
    </Modal>
  );
}

export default function Plan() {
  const { group, plan, isAdmin, isOwner, matches } = useGroup();
  const [currency, setCurrency] = useState<Currency>('ARS');
  const [checkout, setCheckout] = useState<Period | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  useEffect(() => (isAdmin ? subscribePayments(group.id, setPayments) : undefined), [isAdmin, group.id]);

  const yearlySaving = Math.round((1 - PRICES.year[currency].amount / (PRICES.month[currency].amount * 12)) * 100);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <PageTitle title="Suscripción" subtitle={group.name} />

      {/* Estado actual */}
      <Card className="p-5">
        {plan.subscribed ? (
          <>
            <p className="eyebrow text-primary">Suscripción activa{group.plan?.period ? ` · ${PERIOD_LABEL[group.plan.period].toLowerCase()}` : ''}</p>
            <p className="text-2xl font-black uppercase mt-1">Hasta el {fmtDate(plan.until!)}</p>
            {group.plan?.simulated && <p className="text-sm text-muted mt-1">Activada con un pago de prueba.</p>}
            {isOwner && (
              <button className="text-sm text-loss font-semibold mt-3 underline underline-offset-2" onClick={() => confirm('¿Cancelar la suscripción? (es de prueba)') &&
                simulateCancel({ groupId: group.id, current: group.plan }).then(() => toast.success('Suscripción cancelada')).catch((e) => toast.error(errorMessage(e)))}>
                Cancelar suscripción (prueba)
              </button>
            )}
          </>
        ) : plan.inTrial ? (
          <>
            <p className="eyebrow text-primary">Prueba gratis</p>
            <p className="text-2xl font-black uppercase mt-1">
              {plan.daysLeft > 0 ? `${plan.daysLeft} ${plan.daysLeft === 1 ? 'día' : 'días'} para cargar gratis` : `${plan.matchesLeft} ${plan.matchesLeft === 1 ? 'partido' : 'partidos'} más gratis`}
            </p>
            <TrialMeter days={plan.daysLeft} matches={matches.length} />
          </>
        ) : (
          <>
            <p className="eyebrow text-loss">Terminó la prueba gratis</p>
            <p className="text-2xl font-black uppercase mt-1">Suscribite para seguir cargando</p>
            <p className="text-sm text-muted mt-1">Todo lo que ya cargaron sigue a la vista de todos. Solo se frena la carga de partidos nuevos.</p>
          </>
        )}
      </Card>

      {/* Planes */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <p className="section-rule flex-1 mr-4">Planes</p>
          <div className="flex border border-line rounded-md overflow-hidden text-sm">
            {(['ARS', 'USD'] as const).map((c) => (
              <button key={c} onClick={() => setCurrency(c)} className={cn('px-3 py-1.5 font-semibold', currency === c ? 'bg-ink text-white' : 'bg-white text-ink-2')}>{c}</button>
            ))}
          </div>
        </div>
        <div className="grid md:grid-cols-2 gap-3">
          {(['month', 'year'] as const).map((p) => (
            <Card key={p} className={cn('p-5 flex flex-col', p === 'year' && 'border-ink border-2')}>
              <div className="flex items-start justify-between">
                <p className="font-black uppercase text-lg">{PERIOD_LABEL[p]}</p>
                {p === 'year' && <span className="text-xs font-bold uppercase bg-accent-soft text-ink px-2 py-0.5 rounded-sm">Ahorrás {yearlySaving}%</span>}
              </div>
              <p className="font-black text-4xl mt-2">{PRICES[p][currency].label}<span className="text-base text-muted font-semibold">{PER[p]}</span></p>
              <p className="text-sm text-muted">Por grupo · {METHOD[currency]}</p>
              <ul className="mt-4 space-y-1.5 text-sm flex-1">
                {INCLUDED.map((f) => <li key={f} className="flex gap-2"><Check size={16} className="text-primary shrink-0 mt-0.5" />{f}</li>)}
              </ul>
              {isAdmin ? (
                <Button className="w-full mt-5" variant={p === 'year' ? 'primary' : 'outline'} onClick={() => setCheckout(p)}>
                  {plan.subscribed ? 'Extender' : 'Suscribirme'}
                </Button>
              ) : (
                <p className="text-sm text-muted mt-5 flex items-center gap-1.5"><Lock size={14} /> Lo contrata un admin del grupo.</p>
              )}
            </Card>
          ))}
        </div>
      </div>

      <Card className="p-5">
        <p className="eyebrow text-muted mb-2">Siempre gratis, para todos</p>
        <ul className="space-y-1.5 text-sm">
          {ALWAYS_FREE.map((f) => <li key={f} className="flex gap-2"><Check size={16} className="text-muted shrink-0 mt-0.5" />{f}</li>)}
        </ul>
        <p className="text-sm text-muted mt-3">
          Cada grupo nuevo tiene {TRIAL_DAYS} días para cargar partidos gratis (y al menos {TRIAL_MATCHES} partidos, aunque juegue poco).
        </p>
      </Card>

      {isAdmin && payments.length > 0 && (
        <Card className="p-5">
          <p className="eyebrow text-muted mb-2">Pagos</p>
          <ul className="divide-y divide-line-2 text-sm">
            {payments.map((p) => (
              <li key={p.id} className="flex justify-between py-2">
                <span className="text-ink-2">{new Date(p.at).toLocaleDateString('es-AR')} · {p.period ? PERIOD_LABEL[p.period] : ''} · {p.method}</span>
                <span className="font-bold">{p.currency === 'ARS' ? `$${p.amount.toLocaleString('es-AR')}` : `USD ${p.amount}`}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {checkout && <Checkout period={checkout} currency={currency} onClose={() => setCheckout(null)} />}
    </div>
  );
}

function TrialMeter({ days, matches }: { days: number; matches: number }) {
  const pct = Math.min(100, Math.round(((TRIAL_DAYS - days) / TRIAL_DAYS) * 100));
  return (
    <div className="mt-3">
      <div className="h-2 bg-line-2 rounded-sm overflow-hidden"><div className="h-full bg-primary" style={{ width: `${pct}%` }} /></div>
      <p className="text-sm text-muted mt-2">Llevan {matches} {matches === 1 ? 'partido cargado' : 'partidos cargados'}. Cuando termine la prueba, mirar sigue siendo gratis; para cargar partidos nuevos hace falta la suscripción.</p>
    </div>
  );
}
