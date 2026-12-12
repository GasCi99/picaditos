import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Copy, Image as ImageIcon, Mail, Pencil, Star, Trash2, Vote } from 'lucide-react';
import { toast } from 'sonner';
import { useGroup } from '@/hooks/useGroup';
import MatchCard from '@/components/MatchCard';
import { Button, Card, Empty, Modal } from '@/components/ui';
import { closeVoting, deleteMatch, resendVoteEmails, subscribeLiveTally } from '@/services/db';
import { cn, errorMessage, formatMatchDate } from '@/lib/utils';
import { AdInterstitial } from '@/components/Ads';
import { SERVER } from '@/firebase';
import { canvasToBlob, drawResultCard, resultText, shareImage, type ShareCardData } from '@/lib/shareCard';
import type { Match } from '@/lib/types';

export default function MatchDetail() {
  const { matchId = '' } = useParams();
  const { matches, group, isAdmin, base, nameOf, member, pro } = useGroup();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const justSaved = params.get('nuevo') === '1';
  const [adOpen, setAdOpen] = useState(justSaved && !pro);
  const [preview, setPreview] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const dismissNew = () => setAdOpen(false);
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

  const cardData = (mm: Match): ShareCardData => {
    const scorers = (ids: string[]) => ids.filter((id) => mm.goals[id]).sort((x, y) => mm.goals[y] - mm.goals[x])
      .map((id) => `${nameOf(id)}${mm.goals[id] > 1 ? ` x${mm.goals[id]}` : ''}`);
    const [ta, tb] = group.teams;
    return {
      groupName: group.name,
      date: formatMatchDate(mm.date, { weekday: true, year: true }),
      teamA: { name: ta.name, color: ta.color, score: mm.scoreA, scorers: scorers(mm.teamA) },
      teamB: { name: tb.name, color: tb.color, score: mm.scoreB, scorers: scorers(mm.teamB) },
      motm: mm.motm ? nameOf(mm.motm) : null,
    };
  };
  const link = `${location.origin}${base}/partido/${m.id}`;
  const openPreview = () => setPreview(drawResultCard(cardData(m)).toDataURL('image/png'));
  const doShare = async () => {
    setSharing(true);
    try {
      const blob = await canvasToBlob(drawResultCard(cardData(m)));
      const r = await shareImage(blob, `${group.slug}-${m.date}.png`, resultText(cardData(m), link));
      if (r === 'downloaded') toast.success('Imagen descargada');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSharing(false);
    }
  };
  const copyText = async () => {
    try { await navigator.clipboard.writeText(resultText(cardData(m), link)); toast.success('Copiado. Pegalo en el grupo'); }
    catch { toast.error('No se pudo copiar'); }
  };

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try { await fn(); toast.success(ok); } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <button onClick={() => nav(-1)} className="flex items-center gap-1.5 text-sm text-gray-400 hover:text-white"><ArrowLeft size={16} /> Volver</button>
      {justSaved && !adOpen && (
        <Card glow className="p-5 bg-gradient-to-br from-primary/10 to-transparent">
          <p className="font-black text-lg">¡Partido cargado! 🎉</p>
          <p className="text-sm text-gray-400 mt-1">La tabla ya se actualizó. Mandale el resultado al grupo:</p>
          <div className="grid grid-cols-2 gap-2 mt-4">
            <Button onClick={openPreview}><ImageIcon size={15} /> Imagen</Button>
            <Button variant="outline" onClick={copyText}><Copy size={15} /> Copiar texto</Button>
          </div>
          <button onClick={() => setParams({}, { replace: true })} className="text-xs text-gray-500 mt-3 hover:text-white">Cerrar</button>
        </Card>
      )}
      <MatchCard match={m} />
      {!justSaved && (
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={openPreview}><ImageIcon size={15} /> Imagen</Button>
          <Button variant="outline" onClick={copyText}><Copy size={15} /> Copiar texto</Button>
        </div>
      )}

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
            {SERVER && group.votingEnabled && v?.status !== 'closed' && (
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

      <AdInterstitial open={adOpen} onClose={dismissNew} />

      <Modal open={!!preview} onClose={() => setPreview(null)} title="Imagen del partido">
        {preview && <img src={preview} alt="Resultado para compartir" className="w-full rounded-xl border border-white/10" />}
        <Button className="w-full mt-4" onClick={doShare} loading={sharing}>Compartir / descargar</Button>
      </Modal>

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
