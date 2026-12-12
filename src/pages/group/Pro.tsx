import { useEffect, useState } from 'react';
import { Check, CreditCard, Crown, FlaskConical, Lock } from 'lucide-react';
import { toast } from 'sonner';
import { useGroup } from '@/hooks/useGroup';
import { simulateCancel, simulateCheckout, subscribePayments } from '@/services/db';
import { Button, Card, Modal, PageTitle } from '@/components/ui';
import { FREE_FEATURES, PRO_FEATURES, PRO_PRICES } from '@/lib/plans';
import type { Payment } from '@/lib/types';
import { cn, errorMessage } from '@/lib/utils';

const TEST_CARDS = [
  { number: '4242 4242 4242 4242', label: 'Aprueba' },
  { number: '4000 0000 0000 0002', label: 'Rechaza' },
];

function Checkout({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { group } = useGroup();
  const [currency, setCurrency] = useState<'ARS' | 'USD'>('ARS');
  const [card, setCard] = useState(TEST_CARDS[0].number);
  const [step, setStep] = useState<'form' | 'paying' | 'done'>('form');
  const price = PRO_PRICES[currency];

  useEffect(() => { if (open) setStep('form'); }, [open]);

  const pay = async () => {
    setStep('paying');
    try {
      await new Promise((r) => setTimeout(r, 1200)); // como si fuera la pasarela
      await simulateCheckout({ groupId: group.id, currency, card });
      setStep('done');
    } catch (e) {
      setStep('form');
      toast.error(errorMessage(e));
    }
  };

  return (
    <Modal open={open} onClose={step === 'paying' ? () => {} : onClose} title={step === 'done' ? '¡Listo!' : 'Activar Picaditos Pro'}>
      {step === 'done' ? (
        <div className="text-center py-4">
          <div className="text-6xl">🏆</div>
          <p className="text-xl font-black mt-3">{group.name} ya es Pro</p>
          <p className="text-sm text-gray-400 mt-2">Nadie del grupo va a ver anuncios durante un año, y ya tienen el resumen del año y la exportación.</p>
          <Button className="w-full mt-6" onClick={onClose}>Genial</Button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-start gap-2 text-xs bg-accent/10 border border-accent/25 text-accent rounded-xl p-3">
            <FlaskConical size={16} className="shrink-0 mt-0.5" />
            <span><b>Modo prueba.</b> No se cobra nada ni se conecta con ningún banco. Sirve para probar cómo funciona.</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(['ARS', 'USD'] as const).map((c) => (
              <button key={c} onClick={() => setCurrency(c)}
                className={cn('rounded-xl border p-3 text-left', currency === c ? 'border-primary bg-primary/10' : 'border-white/10 hover:bg-white/5')}>
                <p className="text-xs text-gray-400">{PRO_PRICES[c].method}</p>
                <p className="font-black">{PRO_PRICES[c].label}<span className="text-xs text-gray-500 font-semibold"> /año</span></p>
              </button>
            ))}
          </div>
          <div>
            <label className="label" htmlFor="card">{currency === 'ARS' ? 'Tarjeta (simulando Mercado Pago)' : 'Tarjeta'}</label>
            <div className="relative">
              <CreditCard size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
              <input id="card" className="field pl-9 font-mono tracking-wider" value={card} onChange={(e) => setCard(e.target.value)} inputMode="numeric" />
            </div>
            <div className="flex gap-2 mt-2">
              {TEST_CARDS.map((t) => (
                <button key={t.number} onClick={() => setCard(t.number)} className="text-[11px] text-gray-400 border border-white/10 rounded-full px-2.5 py-1 hover:bg-white/5">
                  …{t.number.slice(-4)} {t.label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input className="field" defaultValue="12/30" aria-label="Vencimiento" />
            <input className="field" defaultValue="123" aria-label="Código" />
          </div>
          <Button className="w-full py-4" onClick={pay} loading={step === 'paying'}>
            {step === 'paying' ? 'Procesando…' : `Pagar ${price.label} (de prueba)`}
          </Button>
          <p className="text-[11px] text-gray-500 text-center">Es un pago por grupo y por año: entre 15 jugadores sale {currency === 'ARS' ? `$${Math.round(price.amount / 15)}` : `USD ${(price.amount / 15).toFixed(2)}`} cada uno.</p>
        </div>
      )}
    </Modal>
  );
}

export default function Pro() {
  const { group, pro, isAdmin, isOwner } = useGroup();
  const [open, setOpen] = useState(false);
  const [payments, setPayments] = useState<Payment[]>([]);
  useEffect(() => (isAdmin ? subscribePayments(group.id, setPayments) : undefined), [isAdmin, group.id]);

  let ads = { banner: 0, interstitial: 0 };
  try { ads = { banner: Number(localStorage.getItem('pic_ads_banner') || 0), interstitial: Number(localStorage.getItem('pic_ads_interstitial') || 0) }; } catch { /* */ }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <PageTitle title="Picaditos Pro" subtitle={group.name} />

      {pro && group.plan && (
        <Card glow className="p-6 border-accent/30 bg-gradient-to-br from-accent/10 to-transparent">
          <p className="eyebrow text-accent flex items-center gap-2"><Crown size={14} /> Grupo Pro</p>
          <p className="text-2xl font-black mt-2">Activo hasta el {new Date(group.plan.until).toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
          {group.plan.simulated && <p className="text-xs text-gray-400 mt-1">Activado con un pago de prueba.</p>}
          <div className="flex flex-wrap gap-2 mt-4">
            {isAdmin && <Button variant="outline" onClick={() => setOpen(true)}>Extender un año más</Button>}
            {isOwner && (
              <Button variant="ghost" className="text-red-400" onClick={() => confirm('¿Cancelar Pro? (simulado)') &&
                simulateCancel({ groupId: group.id }).then(() => toast.success('Plan cancelado')).catch((e) => toast.error(errorMessage(e)))}>
                Cancelar (prueba)
              </Button>
            )}
          </div>
        </Card>
      )}

      <div className="grid md:grid-cols-2 gap-4">
        <Card className="p-6">
          <p className="font-black text-lg">Gratis</p>
          <p className="text-3xl font-black mt-2">$0</p>
          <p className="text-xs text-gray-500">Para siempre, con anuncios cortos</p>
          <ul className="mt-5 space-y-2 text-sm">
            {FREE_FEATURES.map((f) => <li key={f} className="flex gap-2"><Check size={16} className="text-primary shrink-0 mt-0.5" />{f}</li>)}
          </ul>
        </Card>
        <Card glow className="p-6 border-accent/30 relative">
          <span className="absolute -top-2.5 right-4 text-[10px] font-black uppercase tracking-widest bg-accent text-black rounded-full px-2.5 py-1">Por grupo</span>
          <p className="font-black text-lg flex items-center gap-2"><Crown size={18} className="text-accent" /> Pro</p>
          <p className="text-3xl font-black mt-2">{PRO_PRICES.ARS.label}<span className="text-sm text-gray-500 font-semibold"> /año</span></p>
          <p className="text-xs text-gray-500">o {PRO_PRICES.USD.label} · todo lo gratis, más:</p>
          <ul className="mt-5 space-y-3 text-sm">
            {PRO_FEATURES.map((f) => (
              <li key={f.title} className="flex gap-2">
                <Check size={16} className="text-accent shrink-0 mt-0.5" />
                <span><b>{f.title}.</b> <span className="text-gray-400">{f.text}</span></span>
              </li>
            ))}
          </ul>
          {!pro && (isAdmin ? (
            <Button className="w-full mt-6 bg-accent hover:bg-amber-400" onClick={() => setOpen(true)}><Crown size={16} /> Activar Pro</Button>
          ) : (
            <p className="text-xs text-gray-500 mt-6 flex items-center gap-1.5"><Lock size={13} /> Lo activa un admin del grupo.</p>
          ))}
        </Card>
      </div>

      {isAdmin && payments.length > 0 && (
        <Card className="p-5">
          <p className="eyebrow text-gray-500 mb-3">Pagos</p>
          <ul className="divide-y divide-white/5 text-sm">
            {payments.map((p) => (
              <li key={p.id} className="flex justify-between py-2">
                <span className="text-gray-400">{new Date(p.at).toLocaleDateString('es-AR')} · {p.method}</span>
                <span className="font-bold">{p.currency === 'ARS' ? `$${p.amount.toLocaleString('es-AR')}` : `USD ${p.amount}`}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {!pro && (ads.banner + ads.interstitial > 0) && (
        <p className="text-xs text-gray-600 text-center">
          Anuncios de prueba vistos en este dispositivo: {ads.banner} banners y {ads.interstitial} de pantalla completa.
        </p>
      )}
      <Checkout open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
