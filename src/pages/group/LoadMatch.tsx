import { useMemo, useState } from 'react';
import { SERVER } from '@/firebase';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ClipboardPaste, Minus, Plus, Search, Shuffle, Star, UserPlus, Vote } from 'lucide-react';
import PasteMatch, { type PasteResult } from '@/components/PasteMatch';
import { toast } from 'sonner';
import { useGroup } from '@/hooks/useGroup';
import { useAuth } from '@/services/auth';
import { addPlayer, createMatch, updateMatch, type MatchInput } from '@/services/db';
import { Avatar, Button, Card, Empty, PageTitle, TeamBadge, Toggle } from '@/components/ui';
import { Paywall, TrialBanner } from '@/components/PlanBanner';
import { lastFinishedOccurrence, localDateStr, nextOccurrence } from '@/lib/schedule';
import { cn, errorMessage } from '@/lib/utils';

type Side = 'A' | 'B';

function Stepper({ value, onChange, big }: { value: number; onChange: (n: number) => void; big?: boolean }) {
  return (
    <div className="flex items-center gap-1">
      <button type="button" onClick={() => onChange(Math.max(0, value - 1))} aria-label="Restar"
        className={cn('rounded-lg bg-paper hover:bg-paper grid place-items-center text-ink-2', big ? 'w-10 h-10' : 'w-7 h-7')}>
        <Minus size={big ? 18 : 14} />
      </button>
      <span className={cn('text-center font-black tabular-nums', big ? 'w-12 text-4xl' : 'w-6 text-base', value === 0 && !big && 'text-faint')}>{value}</span>
      <button type="button" onClick={() => onChange(Math.min(99, value + 1))} aria-label="Sumar"
        className={cn('rounded-lg bg-paper hover:bg-paper grid place-items-center text-ink-2', big ? 'w-10 h-10' : 'w-7 h-7')}>
        <Plus size={big ? 18 : 14} />
      </button>
    </div>
  );
}

function defaultDate(schedule: Parameters<typeof nextOccurrence>[0]) {
  const now = new Date();
  const today = localDateStr(now, schedule.timezone);
  // Si el partido de hoy ya empezó o terminó, por defecto es hoy; si no, el último jugado.
  const current = nextOccurrence(schedule, now);
  if (current && current <= now) return localDateStr(current, schedule.timezone);
  const last = lastFinishedOccurrence(schedule, now);
  return last ? localDateStr(last, schedule.timezone) : today;
}

export default function LoadMatch() {
  const { matchId } = useParams();
  const { group, players, matches, isAdmin, base, nameOf, playersById, plan } = useGroup();
  const { user } = useAuth();
  const nav = useNavigate();
  const editing = matchId ? matches.find((m) => m.id === matchId) : undefined;
  // Equipos que vienen armados desde "Armar equipos"
  const prefill = (useLocation().state as { teamA?: string[]; teamB?: string[] } | null) ?? null;
  const [pasteOpen, setPasteOpen] = useState(false);

  const [date, setDate] = useState(editing?.date ?? defaultDate(group.schedule));
  const [side, setSide] = useState<Record<string, Side>>(() => {
    const s: Record<string, Side> = {};
    (editing?.teamA ?? prefill?.teamA ?? []).forEach((id) => (s[id] = 'A'));
    (editing?.teamB ?? prefill?.teamB ?? []).forEach((id) => (s[id] = 'B'));
    return s;
  });
  const [goals, setGoals] = useState<Record<string, number>>(editing?.goals ?? {});
  const [manualScore, setManualScore] = useState<{ A: number; B: number } | null>(
    editing ? { A: editing.scoreA, B: editing.scoreB } : null,
  );
  const [motm, setMotm] = useState<string | null>(editing?.motm ?? null);
  const [voteByMail, setVoteByMail] = useState(SERVER && (editing ? editing.voteRequested : group.votingEnabled));
  const [notes, setNotes] = useState(editing?.notes ?? '');
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [adding, setAdding] = useState(false);

  const teamA = useMemo(() => Object.keys(side).filter((id) => side[id] === 'A'), [side]);
  const teamB = useMemo(() => Object.keys(side).filter((id) => side[id] === 'B'), [side]);
  const goalSum = (ids: string[]) => ids.reduce((a, id) => a + (goals[id] || 0), 0);
  const score = manualScore ?? { A: goalSum(teamA), B: goalSum(teamB) };
  const duplicate = !editing && matches.some((m) => m.date === date);

  // Habituales primero; en cada grupo, alfabético
  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return players
      .filter((p) => !q || p.name.toLowerCase().includes(q))
      .sort((a, b) => Number(b.regular) - Number(a.regular) || a.name.localeCompare(b.name, 'es'));
  }, [players, search]);

  if (!isAdmin) return <Empty title="Solo los admins pueden cargar partidos"><Link to={base} className="text-primary">Volver</Link></Empty>;
  if (matchId && !editing) return <Empty title="No encontramos ese partido" />;
  if (!matchId && !plan.canLoad) return <div className="max-w-3xl mx-auto"><PageTitle title="Cargar partido" subtitle={group.name} /><Paywall /></div>;

  const toggle = (id: string, s: Side) =>
    setSide((prev) => {
      const next = { ...prev };
      if (next[id] === s) {
        delete next[id];
        setGoals((g) => { const n = { ...g }; delete n[id]; return n; });
        if (motm === id) setMotm(null);
      } else next[id] = s;
      return next;
    });

  const quickAdd = async () => {
    const name = search.trim();
    if (!name) return;
    setAdding(true);
    try {
      const id = await addPlayer(group.id, { name, regular: false, position: '', photoUrl: '' });
      setSearch('');
      toast.success(`${name} agregado como invitado`);
      setSide((s) => ({ ...s, [id]: teamA.length <= teamB.length ? 'A' : 'B' }));
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setAdding(false);
    }
  };

  const applyPaste = (r: PasteResult) => {
    const s: Record<string, Side> = {};
    r.teamA.forEach((id) => (s[id] = 'A'));
    r.teamB.forEach((id) => (s[id] = 'B'));
    setSide(s);
    setGoals(r.goals);
    const sum = (ids: string[]) => ids.reduce((a, id) => a + (r.goals[id] || 0), 0);
    const sa = r.scoreA ?? sum(r.teamA), sb = r.scoreB ?? sum(r.teamB);
    setManualScore(sa !== sum(r.teamA) || sb !== sum(r.teamB) ? { A: sa, B: sb } : null);
    if (r.date) setDate(r.date);
    if (r.motm) { setMotm(r.motm); setVoteByMail(false); }
    toast.success('Listo: revisá y guardá');
  };

  const save = async () => {
    if (!user) return;
    if (teamA.length === 0 || teamB.length === 0) return toast.error('Poné al menos un jugador en cada equipo');
    setSaving(true);
    const cleanGoals = Object.fromEntries(Object.entries(goals).filter(([id, g]) => g > 0 && side[id]));
    const data: MatchInput = {
      date,
      teamA,
      teamB,
      scoreA: score.A,
      scoreB: score.B,
      goals: cleanGoals,
      motm: voteByMail && !editing ? null : motm,
      voteRequested: voteByMail,
      notes: notes.trim(),
    };
    try {
      if (editing) {
        const { voteRequested: _ignore, ...rest } = data;
        // Si la votación sigue abierta, la figura la define la votación
        if (editing.voting?.status === 'open') delete (rest as Partial<MatchInput>).motm;
        await updateMatch(group.id, editing.id, rest);
        toast.success('Partido actualizado');
        nav(`${base}/partido/${editing.id}`);
      } else {
        const id = await createMatch(group.id, user.uid, data);
        toast.success(voteByMail ? 'Partido cargado. Se mandan los mails para votar la figura.' : 'Partido cargado');
        nav(`${base}/partido/${id}?nuevo=1`);
      }
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const [ta, tb] = group.teams;
  const TeamBox = ({ s, ids }: { s: Side; ids: string[] }) => {
    const t = s === 'A' ? ta : tb;
    return (
      <Card className="p-4">
        <div className="flex items-center gap-3 mb-3">
          <TeamBadge color={t.color} size={36} />
          <p className="font-black uppercase tracking-tight flex-1">{t.name}</p>
          <span className="text-xs text-muted font-bold">{ids.length} jug.</span>
        </div>
        {ids.length === 0 ? (
          <p className="text-sm text-faint py-3 text-center">Tocá {s === 'A' ? 'la primera' : 'la segunda'} columna en la lista de jugadores</p>
        ) : (
          <ul className="divide-y divide-line-2">
            {ids.map((id) => (
              <li key={id} className="flex items-center gap-2 py-2">
                <span className="flex-1 font-semibold text-sm truncate">{nameOf(id)}</span>
                <span className="text-[10px] text-muted uppercase font-bold mr-1">Goles</span>
                <Stepper value={goals[id] || 0} onChange={(n) => setGoals((g) => ({ ...g, [id]: n }))} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    );
  };

  return (
    <div className="max-w-3xl mx-auto pb-28 md:pb-0">
      <PageTitle title={editing ? 'Editar partido' : 'Cargar partido'} subtitle={group.name} />

      <div className="space-y-5">
        {!editing && <TrialBanner />}
        {!editing && (
          <div className="grid grid-cols-2 gap-3">
            <button onClick={() => setPasteOpen(true)}
              className="flex flex-col items-start gap-1 p-4 rounded-lg border border-primary/30 bg-primary/5 hover:bg-primary/10 text-left">
              <ClipboardPaste className="text-primary" size={20} />
              <span className="font-bold text-sm">Pegar el partido</span>
              <span className="text-[11px] text-muted leading-tight">Copiá el mensaje de WhatsApp y listo</span>
            </button>
            <Link to={`${base}/equipos`}
              className="flex flex-col items-start gap-1 p-4 rounded-lg border border-line hover:bg-paper">
              <Shuffle className="text-ink-2" size={20} />
              <span className="font-bold text-sm">Armar equipos</span>
              <span className="text-[11px] text-muted leading-tight">Pegá quiénes vienen y te los arma parejos</span>
            </Link>
          </div>
        )}
        <PasteMatch open={pasteOpen} onClose={() => setPasteOpen(false)} onApply={applyPaste} />
        <Card className="p-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <label className="label mb-0" htmlFor="date">Fecha</label>
          <input id="date" type="date" className="field max-w-48" value={date} onChange={(e) => setDate(e.target.value)} required />
          {duplicate && <span className="text-xs text-accent basis-full">Ya hay un partido ese día (si jugaron dos, está bien).</span>}
        </Card>

        {/* Lista de jugadores */}
        <Card className="p-4">
          <div className="flex items-center gap-2 mb-3">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input className="field pl-9 py-2.5" placeholder="Buscar o agregar invitado…" value={search} onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && list.length === 0 && (e.preventDefault(), quickAdd())} />
            </div>
            {search.trim() && !players.some((p) => p.name.toLowerCase() === search.trim().toLowerCase()) && (
              <Button variant="outline" className="py-2.5 px-3" onClick={quickAdd} loading={adding}><UserPlus size={16} /> Agregar</Button>
            )}
          </div>
          <div className="grid grid-cols-[1fr_auto_auto] gap-x-2 text-[10px] uppercase tracking-widest font-black text-muted px-1 pb-2">
            <span>Jugador</span><span className="w-20 text-center truncate">{ta.name}</span><span className="w-20 text-center truncate">{tb.name}</span>
          </div>
          <div className="max-h-[360px] overflow-y-auto -mx-1 px-1 divide-y divide-line-2">
            {list.map((p) => (
              <div key={p.id} className="grid grid-cols-[1fr_auto_auto] gap-x-2 items-center py-1.5">
                <span className="flex items-center gap-2 min-w-0">
                  <Avatar name={p.name} src={p.photoUrl} size={26} />
                  <span className="truncate text-sm font-semibold">{p.name}</span>
                  {!p.regular && <span className="text-[9px] uppercase font-bold text-faint">inv.</span>}
                </span>
                {(['A', 'B'] as const).map((s) => (
                  <button key={s} type="button" onClick={() => toggle(p.id, s)}
                    className={cn('w-20 h-9 rounded-lg border text-xs font-black uppercase transition-colors',
                      side[p.id] === s ? 'bg-primary border-primary text-white' : 'border-line text-faint hover:bg-paper')}>
                    {side[p.id] === s ? '✓' : '+'}
                  </button>
                ))}
              </div>
            ))}
            {list.length === 0 && <p className="text-sm text-muted text-center py-4">No hay jugadores con ese nombre. Tocá “Agregar” para sumarlo como invitado.</p>}
          </div>
        </Card>

        <div className="grid md:grid-cols-2 gap-4">
          <TeamBox s="A" ids={teamA} />
          <TeamBox s="B" ids={teamB} />
        </div>

        {/* Resultado */}
        <Card glow className="p-5">
          <p className="eyebrow text-muted text-center">Resultado</p>
          <div className="flex items-center justify-center gap-4 sm:gap-8 mt-4">
            <div className="flex flex-col items-center gap-2">
              <span className="text-xs font-black uppercase text-muted">{ta.name}</span>
              <Stepper big value={score.A} onChange={(n) => setManualScore({ ...score, A: n })} />
            </div>
            <span className="text-3xl font-black text-faint pt-5">-</span>
            <div className="flex flex-col items-center gap-2">
              <span className="text-xs font-black uppercase text-muted">{tb.name}</span>
              <Stepper big value={score.B} onChange={(n) => setManualScore({ ...score, B: n })} />
            </div>
          </div>
          <p className="text-[11px] text-muted text-center mt-3">
            {manualScore
              ? <>Resultado puesto a mano. <button type="button" className="text-primary" onClick={() => setManualScore(null)}>Usar la suma de goles</button></>
              : 'Se calcula solo con los goles de cada jugador. Si no anotaron todos, ajustalo acá.'}
          </p>
        </Card>

        {/* Figura */}
        <Card className="p-5 space-y-3">
          <p className="eyebrow text-accent flex items-center gap-2"><Star size={14} /> Figura del partido</p>
          {editing ? (
            editing.voting ? (
              <p className="text-sm text-muted">La figura se define por votación. Podés cerrarla o elegirla a mano desde el detalle del partido.</p>
            ) : null
          ) : !SERVER ? (
            <p className="text-xs text-muted">Elegí la figura tocando su nombre. (La votación por mail se activa cuando la app esté publicada del todo.)</p>
          ) : (
            <Toggle checked={voteByMail} onChange={setVoteByMail}
              label="Que la voten los jugadores por mail"
              hint={`A cada jugador con mail le llega un link. La votación cierra en ${group.votingHours} h y gana el más votado.`} />
          )}
          {(!voteByMail || (editing && !editing.voting)) && (
            <div className="flex flex-wrap gap-2 pt-1">
              {[...teamA, ...teamB].map((id) => (
                <button key={id} type="button" onClick={() => setMotm(motm === id ? null : id)}
                  className={cn('px-3 py-2 rounded-sm border text-sm font-semibold',
                    motm === id ? 'border-ink bg-ink text-white' : 'border-line text-muted hover:bg-paper')}>
                  {playersById.get(id)?.name ?? nameOf(id)}
                </button>
              ))}
              {teamA.length + teamB.length === 0 && <p className="text-sm text-faint">Primero armá los equipos.</p>}
            </div>
          )}
          {voteByMail && !editing && <p className="text-xs text-muted flex items-center gap-1.5"><Vote size={13} /> Los mails de cada jugador se cargan en Jugadores.</p>}
        </Card>

        <Card className="p-4">
          <label className="label" htmlFor="notes">Notas (opcional)</label>
          <textarea id="notes" className="field min-h-20" maxLength={500} placeholder="Ej: se jugó en la cancha 3, golazo de chilena de Nacho…" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Card>

        <div className="fixed md:static bottom-16 inset-x-0 p-4 md:p-0 bg-paper border-t border-line md:border-0 md:bg-transparent z-30">
          <Button className="w-full py-4 text-base max-w-3xl mx-auto flex" onClick={save} loading={saving}>
            {editing ? 'Guardar cambios' : `Guardar partido · ${score.A} - ${score.B}`}
          </Button>
        </div>
      </div>
    </div>
  );
}
