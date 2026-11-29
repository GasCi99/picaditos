import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Mail, Pencil, Star, Trash2, Vote } from 'lucide-react';
import { toast } from 'sonner';
import { useGroup } from '@/hooks/useGroup';
import MatchCard from '@/components/MatchCard';
import { Button, Card, Empty, Modal } from '@/components/ui';
import { closeVoting, deleteMatch, resendVoteEmails, subscribeLiveTally } from '@/services/db';
import { cn, errorMessage } from '@/lib/utils';

export default function MatchDetail() {
  const { matchId = '' } = useParams();
  const { matches, group, isAdmin, base, nameOf, member } = useGroup();
  const nav = useNavigate();
  const m = matches.find((x) => x.id === matchId);
  const [pickOpen, setPickOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [live, setLive] = useState<Record<string, number>>({});
  const votingOpen = m?.voting?.status === 'open';

  useEffect(() => {
    if (!isAdmin || !votingOpen) return;
    return subscribeLiveTally(group.id, matchId, setLive);
  }, [isAdmin, votingOpen, group.id, matchId]);

  if (!m) return <Empty title="No encontramos ese partido"><Link to={`${base}/historial`} className="text-primary">Ver historial</Link></Empty>;

  const v = m.voting;
  const tallyMap = v?.status === 'open' ? live : (v?.tally ?? {});
  const tally = Object.entries(tallyMap).sort((a, b) => b[1] - a[1]);
  const amIn = member?.playerId && (m.teamA.includes(member.playerId) || m.teamB.includes(member.playerId));

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try { await fn(); toast.success(ok); } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <button onClick={() => nav(-1)} className="flex items-center gap-1.5 text-sm text-gray-400 hover:text-white"><ArrowLeft size={16} /> Volver</button>
      <MatchCard match={m} />

      {m.notes && <Card className="p-4 text-sm text-gray-300 whitespace-pre-wrap">{m.notes}</Card>}

      {v && (
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <p className="eyebrow text-accent flex items-center gap-2"><Vote size={14} /> Votación de la figura</p>
            <span className={cn('text-[10px] font-black uppercase tracking-widest rounded-full px-2.5 py-1',
              v.status === 'open' ? 'bg-primary/10 text-primary' : 'bg-white/5 text-gray-400')}>
              {v.status === 'open' ? 'Abierta' : 'Cerrada'}
            </span>
          </div>
          {v.status === 'open' && v.invited === 0 && isAdmin && (
            <p className="text-xs text-accent mt-2">Ningún jugador de este partido tiene mail cargado, así que no salieron mails. Cargalos en Jugadores y tocá “Reenviar”, o elegí la figura a mano.</p>
          )}
          <p className="text-sm text-gray-400 mt-2">
            {v.voters} de {v.invited} votaron
            {v.status === 'open' && ` · cierra el ${new Date(v.closesAt).toLocaleString('es-AR', { weekday: 'long', hour: '2-digit', minute: '2-digit' })}`}
          </p>
          {(v.status === 'closed' || isAdmin) && tally.length > 0 && (
            <div className="mt-4 space-y-2">
              {tally.map(([id, n]) => (
                <div key={id} className="flex items-center gap-3 text-sm">
                  <span className="w-28 truncate font-semibold">{nameOf(id)}</span>
                  <div className="flex-1 h-2 rounded-full bg-white/5 overflow-hidden">
                    <div className="h-full bg-accent" style={{ width: `${(n / tally[0][1]) * 100}%` }} />
                  </div>
                  <span className="w-6 text-right tabular-nums text-gray-400">{n}</span>
                </div>
              ))}
              {v.status === 'open' && <p className="text-[11px] text-gray-600">Solo los admins ven los votos mientras la votación está abierta.</p>}
            </div>
          )}
          {v.status === 'open' && amIn && (
            <Link to={`${base}/votar/${m.id}`}><Button className="mt-4 w-full"><Vote size={16} /> Votar</Button></Link>
          )}
        </Card>
      )}

      {isAdmin && (
        <Card className="p-5 space-y-3">
          <p className="eyebrow text-gray-500">Admin</p>
          <div className="grid sm:grid-cols-2 gap-2">
            <Link to={`${base}/cargar/${m.id}`}><Button variant="outline" className="w-full"><Pencil size={15} /> Editar partido</Button></Link>
            <Button variant="outline" onClick={() => setPickOpen(true)}><Star size={15} /> {v?.status === 'open' ? 'Cerrar votación' : 'Elegir figura'}</Button>
            {group.votingEnabled && v?.status !== 'closed' && (
              <Button variant="outline" loading={busy}
                onClick={() => run(async () => { const r = await resendVoteEmails({ groupId: group.id, matchId: m.id }); return r; }, v ? 'Mails reenviados a quienes no votaron' : 'Votación iniciada')}>
                <Mail size={15} /> {v ? 'Reenviar mails de votación' : 'Abrir votación por mail'}
              </Button>
            )}
            <Button variant="danger" loading={busy}
              onClick={() => confirm('¿Borrar este partido? La tabla se recalcula sola.') &&
                run(() => deleteMatch(group.id, m.id).then(() => nav(`${base}/historial`)), 'Partido borrado')}>
              <Trash2 size={15} /> Borrar
            </Button>
          </div>
        </Card>
      )}

      <Modal open={pickOpen} onClose={() => setPickOpen(false)} title="Figura del partido">
        <p className="text-sm text-gray-400 mb-4">{v?.status === 'open' ? 'Se cierra la votación y queda como figura el que elijas.' : 'Elegí la figura.'}</p>
        <div className="grid grid-cols-2 gap-2">
          {[...m.teamA, ...m.teamB].map((id) => {
            const votes = tallyMap[id] ?? 0;
            return (
              <button key={id} disabled={busy}
                onClick={() => run(() => closeVoting(group.id, m.id, id, v?.status === 'open' ? live : undefined), `Figura: ${nameOf(id)}`).then(() => setPickOpen(false))}
                className={cn('text-left px-3 py-2.5 rounded-xl border text-sm font-semibold transition-colors',
                  m.motm === id ? 'border-accent bg-accent/10 text-accent' : 'border-white/10 hover:bg-white/5')}>
                {nameOf(id)} {votes > 0 && <span className="text-xs text-gray-500">· {votes} votos</span>}
              </button>
            );
          })}
        </div>
        <Button variant="ghost" className="w-full mt-3" onClick={() => run(() => closeVoting(group.id, m.id, null, v?.status === 'open' ? live : undefined), 'Sin figura').then(() => setPickOpen(false))}>Sin figura</Button>
      </Modal>
    </div>
  );
}
