import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Star } from 'lucide-react';
import { toast } from 'sonner';
import { useGroup } from '@/hooks/useGroup';
import { useAuth } from '@/services/auth';
import { castVote, getVoteContext, type VoteContext } from '@/services/db';
import { Avatar, Button, Card, Spinner } from '@/components/ui';
import { cn, errorMessage, formatMatchDate } from '@/lib/utils';

export default function Vote() {
  const { matchId = '' } = useParams();
  const [params] = useSearchParams();
  const token = params.get('t') || undefined;
  const { group, base, playersById, matches } = useGroup();
  const { user, loading: authLoading, signIn } = useAuth();
  const [ctx, setCtx] = useState<VoteContext | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [choice, setChoice] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const match = matches.find((m) => m.id === matchId);

  useEffect(() => {
    if (authLoading) return;
    if (!token && !user) { setError('login'); return; }
    setError(null);
    getVoteContext({ groupId: group.id, matchId, token })
      .then((c) => { setCtx(c); setChoice(c.myVote); })
      .catch((e) => setError(errorMessage(e)));
  }, [group.id, matchId, token, user, authLoading]);

  if (error === 'login')
    return (
      <Card className="max-w-md mx-auto p-8 text-center">
        <p className="font-bold">Para votar, entrá con tu cuenta</p>
        <p className="text-sm text-gray-400 mt-2">O usá el link que te llegó por mail.</p>
        <Button className="mt-5" onClick={() => signIn().catch((e) => toast.error(errorMessage(e)))}>Entrar con Google</Button>
      </Card>
    );
  if (error)
    return (
      <Card className="max-w-md mx-auto p-8 text-center">
        <p className="font-bold">No podés votar en este partido</p>
        <p className="text-sm text-gray-400 mt-2">{error}</p>
        <Link to={base} className="text-primary text-sm font-bold mt-4 inline-block">Ir al grupo</Link>
      </Card>
    );
  if (!ctx) return <Spinner label="Cargando votación…" />;

  if (ctx.status === 'closed')
    return (
      <Card className="max-w-md mx-auto p-8 text-center">
        <p className="font-bold">La votación ya cerró</p>
        {match?.motm && <p className="text-gray-400 mt-2">La figura fue <b className="text-accent">{playersById.get(match.motm)?.name}</b></p>}
        <Link to={`${base}/partido/${matchId}`} className="text-primary text-sm font-bold mt-4 inline-block">Ver el partido</Link>
      </Card>
    );

  const submit = async () => {
    if (!choice) return;
    setSending(true);
    try {
      await castVote({ groupId: group.id, matchId, token, votedFor: choice });
      setDone(true);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSending(false);
    }
  };

  if (done)
    return (
      <Card glow className="max-w-md mx-auto p-8 text-center animate-fade-up">
        <CheckCircle2 size={48} className="text-primary mx-auto" />
        <p className="text-2xl font-black mt-4">¡Voto registrado!</p>
        <p className="text-gray-400 mt-2">Votaste a <b className="text-white">{ctx.candidates.find((c) => c.id === choice)?.name}</b>. Podés cambiarlo hasta que cierre la votación.</p>
        <p className="text-xs text-gray-500 mt-1">Cierra el {new Date(ctx.closesAt).toLocaleString('es-AR', { weekday: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
        <Link to={base}><Button variant="outline" className="mt-6">Ver el grupo</Button></Link>
      </Card>
    );

  const col = (team: 'A' | 'B') => {
    const t = group.teams[team === 'A' ? 0 : 1];
    return (
      <div>
        <p className="eyebrow text-gray-500 mb-2">{t.name}</p>
        <div className="space-y-2">
          {ctx.candidates.filter((c) => c.team === team).map((c) => (
            <button key={c.id} onClick={() => setChoice(c.id)}
              className={cn('w-full flex items-center gap-3 p-3 rounded-xl border text-left transition-colors',
                choice === c.id ? 'border-accent bg-accent/10' : 'border-white/10 hover:bg-white/5')}>
              <Avatar name={c.name} src={playersById.get(c.id)?.photoUrl} size={34} />
              <span className="flex-1 font-semibold">{c.name}</span>
              {choice === c.id && <Star size={18} className="text-accent fill-accent" />}
            </button>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-2xl mx-auto pb-24">
      <div className="text-center mb-6">
        <p className="eyebrow text-accent flex items-center justify-center gap-2"><Star size={14} /> Votá la figura</p>
        <h1 className="text-3xl font-black tracking-tight mt-2">Hola, {ctx.voterName}</h1>
        <p className="text-gray-400 mt-1">¿Quién fue el mejor del partido del {formatMatchDate(ctx.date, { weekday: true })}?</p>
        <p className="text-xs text-gray-500 mt-1">No podés votarte a vos mismo. El voto es secreto.</p>
      </div>
      <div className="grid sm:grid-cols-2 gap-5">{col('A')}{col('B')}</div>
      <div className="fixed bottom-16 md:bottom-4 inset-x-0 px-4 z-30">
        <Button className="w-full max-w-2xl mx-auto flex py-4 text-base" disabled={!choice} loading={sending} onClick={submit}>
          {choice ? `Votar a ${ctx.candidates.find((c) => c.id === choice)?.name}` : 'Elegí un jugador'}
        </Button>
      </div>
    </div>
  );
}
