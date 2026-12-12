import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeftRight, ClipboardPaste, Copy, PlusCircle, Shuffle } from 'lucide-react';
import { toast } from 'sonner';
import { useGroup } from '@/hooks/useGroup';
import { addPlayersBulk } from '@/services/db';
import { Avatar, Button, Card, PageTitle, TeamBadge } from '@/components/ui';
import { AdBanner } from '@/components/Ads';
import { computeTable } from '@/lib/stats';
import { matchName, parseNameList } from '@/lib/paste';
import { balanceTeams, isKeeperPlayer, ratingOf, type Split } from '@/lib/teams';
import { cn, errorMessage } from '@/lib/utils';

const NEW = 'new:';

export default function TeamBuilder() {
  const { group, players, playersById, matches, isAdmin, base } = useGroup();
  const nav = useNavigate();
  const [selected, setSelected] = useState<string[]>([]);
  const [text, setText] = useState('');
  const [seed, setSeed] = useState(1);
  const [split, setSplit] = useState<Split | null>(null);
  const [busy, setBusy] = useState(false);

  // Nivel con los partidos del último año (si hay pocos, con todo el historial)
  const rows = useMemo(() => {
    const since = new Date(Date.now() - 365 * 86400000).toISOString().slice(0, 10);
    const recent = matches.filter((m) => m.date >= since);
    const ms = recent.length >= 8 ? recent : matches;
    return new Map(computeTable(ms, players, group.points).map((r) => [r.playerId, r]));
  }, [matches, players, group.points]);
  const rating = (id: string) => ratingOf(rows.get(id), group.points);
  const nameOf = (id: string) => (id.startsWith(NEW) ? id.slice(NEW.length) : playersById.get(id)?.name ?? '?');

  const readList = () => {
    const names = parseNameList(text);
    const ids = names.map((n) => matchName(n, players).playerId ?? NEW + n);
    setSelected((s) => [...new Set([...s, ...ids])]);
    setText('');
    const news = ids.filter((id) => id.startsWith(NEW)).length;
    toast.success(`${ids.length} jugadores${news ? ` (${news} nuevo${news > 1 ? 's' : ''})` : ''}`);
  };

  const toggle = (id: string) => { setSplit(null); setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id])); };

  const build = (nextSeed = seed) => {
    if (selected.length < 2) return toast.error('Elegí al menos 2 jugadores');
    setSplit(balanceTeams(selected, rating, (id) => isKeeperPlayer(playersById.get(id)), nextSeed));
  };

  const swap = (id: string) => {
    if (!split) return;
    const inA = split.teamA.includes(id);
    const teamA = inA ? split.teamA.filter((x) => x !== id) : [...split.teamA, id];
    const teamB = inA ? [...split.teamB, id] : split.teamB.filter((x) => x !== id);
    const ra = teamA.reduce((s, x) => s + rating(x), 0), rb = teamB.reduce((s, x) => s + rating(x), 0);
    const aa = ra / (teamA.length || 1), ab = rb / (teamB.length || 1);
    setSplit({ teamA, teamB, ratingA: ra, ratingB: rb, balance: Math.max(0, Math.round(100 - (Math.abs(aa - ab) / Math.max(aa, ab, 0.01)) * 100)) });
  };

  const shareText = split
    ? `${group.teams[0].name}: ${split.teamA.map(nameOf).join(', ')}\n${group.teams[1].name}: ${split.teamB.map(nameOf).join(', ')}`
    : '';

  const loadMatch = async () => {
    if (!split) return;
    setBusy(true);
    try {
      const news = [...split.teamA, ...split.teamB].filter((id) => id.startsWith(NEW));
      const created = news.length ? await addPlayersBulk(group.id, news.map((id) => id.slice(NEW.length)), false) : [];
      const map = (id: string) => (id.startsWith(NEW) ? created[news.indexOf(id)] : id);
      nav(`${base}/cargar`, { state: { teamA: split.teamA.map(map), teamB: split.teamB.map(map) } });
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const sorted = [...players].sort((a, b) => Number(b.regular) - Number(a.regular) || (rows.get(b.id)?.pj ?? 0) - (rows.get(a.id)?.pj ?? 0));

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <PageTitle title="Armar equipos" subtitle="Parejos según el historial" />

      {!split ? (
        <>
          <Card className="p-4 space-y-3">
            <p className="font-bold text-sm">¿Quiénes vienen?</p>
            <textarea className="field min-h-24 text-sm" value={text} onChange={(e) => setText(e.target.value)}
              placeholder={'Pegá la lista del grupo de WhatsApp:\n1. Juan\n2. Pedro\n3. Nacho…'} />
            <Button variant="outline" className="w-full" disabled={!text.trim()} onClick={readList}><ClipboardPaste size={16} /> Agregar de la lista</Button>
            <p className="text-xs text-gray-500">O tocá los nombres:</p>
            <div className="flex flex-wrap gap-2">
              {sorted.map((p) => (
                <button key={p.id} onClick={() => toggle(p.id)}
                  className={cn('px-3 py-1.5 rounded-full border text-sm font-semibold transition-colors',
                    selected.includes(p.id) ? 'border-primary bg-primary/15 text-primary' : 'border-white/10 text-gray-400 hover:bg-white/5')}>
                  {p.name}
                </button>
              ))}
              {selected.filter((id) => id.startsWith(NEW)).map((id) => (
                <button key={id} onClick={() => toggle(id)} className="px-3 py-1.5 rounded-full border border-primary bg-primary/15 text-primary text-sm font-semibold">
                  + {nameOf(id)}
                </button>
              ))}
            </div>
          </Card>
          <div className="sticky bottom-20 md:bottom-4 z-20">
            <Button className="w-full py-4 text-base" disabled={selected.length < 2} onClick={() => build()}>
              <Shuffle size={18} /> Armar equipos ({selected.length})
            </Button>
          </div>
        </>
      ) : (
        <>
          <Card glow className="p-4 flex items-center justify-between">
            <div>
              <p className="eyebrow text-gray-500">Qué tan parejo</p>
              <p className={cn('text-3xl font-black', split.balance >= 90 ? 'text-primary' : split.balance >= 75 ? 'text-accent' : 'text-red-400')}>{split.balance}%</p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => { const n = seed + 1; setSeed(n); build(n); }}><Shuffle size={16} /> Otra opción</Button>
              <Button variant="ghost" onClick={() => setSplit(null)}>Editar</Button>
            </div>
          </Card>
          <div className="grid md:grid-cols-2 gap-4">
            {([split.teamA, split.teamB] as const).map((ids, t) => (
              <Card key={t} className="p-4">
                <div className="flex items-center gap-3 mb-3">
                  <TeamBadge color={group.teams[t].color} size={36} />
                  <p className="font-black uppercase flex-1">{group.teams[t].name}</p>
                  <span className="text-xs text-gray-500">{ids.length} jug.</span>
                </div>
                <ul className="space-y-1.5">
                  {[...ids].sort((a, b) => rating(b) - rating(a)).map((id) => (
                    <li key={id} className="flex items-center gap-2.5">
                      <Avatar name={nameOf(id)} src={playersById.get(id)?.photoUrl} size={28} />
                      <span className="flex-1 text-sm font-semibold truncate">{nameOf(id)}{isKeeperPlayer(playersById.get(id)) && <span className="text-[10px] text-gray-500 ml-1">ARQ</span>}</span>
                      <div className="w-16 h-1.5 rounded-full bg-white/5 overflow-hidden" title="Nivel según historial">
                        <div className="h-full bg-primary/70" style={{ width: `${Math.min(100, (rating(id) / group.points.win) * 100)}%` }} />
                      </div>
                      <button onClick={() => swap(id)} className="p-1.5 text-gray-500 hover:text-white" aria-label={`Pasar a ${nameOf(id)} al otro equipo`}><ArrowLeftRight size={14} /></button>
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>
          <div className="grid sm:grid-cols-2 gap-2">
            <a href={`https://wa.me/?text=${encodeURIComponent(`⚽ Equipos para hoy\n\n${shareText}`)}`} target="_blank" rel="noreferrer">
              <Button className="w-full">Mandar por WhatsApp</Button>
            </a>
            <Button variant="outline" onClick={() => navigator.clipboard.writeText(shareText).then(() => toast.success('Copiado'))}><Copy size={16} /> Copiar</Button>
            {isAdmin && (
              <Button variant="outline" className="sm:col-span-2" loading={busy} onClick={loadMatch}><PlusCircle size={16} /> Cargar el partido con estos equipos</Button>
            )}
          </div>
          <p className="text-xs text-gray-500 text-center">El nivel sale de los puntos por partido del último año (los que jugaron poco cuentan como promedio). Los arqueros van separados.</p>
        </>
      )}
      <AdBanner slot="equipos" />
    </div>
  );
}
