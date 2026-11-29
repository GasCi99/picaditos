import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, UserCheck } from 'lucide-react';
import { toast } from 'sonner';
import { useGroup } from '@/hooks/useGroup';
import { useAuth } from '@/services/auth';
import { linkMeToPlayer } from '@/services/db';
import { Avatar, Button, Card, Empty, FormDots } from '@/components/ui';
import { computeTable, outcomeFor, pct, seasonsOf } from '@/lib/stats';
import { cn, errorMessage, formatMatchDate } from '@/lib/utils';

export default function PlayerProfile() {
  const { playerId = '' } = useParams();
  const { group, players, matches, playersById, base, member } = useGroup();
  const { user } = useAuth();
  const p = playersById.get(playerId);

  const all = useMemo(() => computeTable(matches, players, group.points).find((r) => r.playerId === playerId), [matches, players, group.points, playerId]);
  const bySeason = useMemo(
    () => seasonsOf(matches).map((y) => ({
      y, r: computeTable(matches.filter((m) => m.date.startsWith(String(y))), players, group.points),
    })).map(({ y, r }) => ({ y, row: r.find((x) => x.playerId === playerId), pos: r.findIndex((x) => x.playerId === playerId) + 1 }))
      .filter((x) => x.row),
    [matches, players, group.points, playerId],
  );
  const played = matches.filter((m) => m.teamA.includes(playerId) || m.teamB.includes(playerId));

  if (!p) return <Empty title="No encontramos ese jugador"><Link to={`${base}/jugadores`} className="text-primary">Ver jugadores</Link></Empty>;
  const isMe = member?.playerId === playerId;

  const claim = async () => {
    if (!member || !user) return;
    try {
      await linkMeToPlayer(group.id, user.uid, isMe ? null : playerId);
      toast.success(isMe ? 'Listo, ya no estás vinculado' : `Listo: vos sos ${p.name}`);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <Link to={`${base}/jugadores`} className="flex items-center gap-1.5 text-sm text-gray-400 hover:text-white"><ArrowLeft size={16} /> Jugadores</Link>

      <Card glow className="p-6 flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left">
        <Avatar name={p.name} src={p.photoUrl} size={96} />
        <div className="flex-1">
          <h1 className="text-4xl font-black tracking-tight">{p.name}</h1>
          <p className="eyebrow text-gray-500 mt-1">{[p.position, p.regular ? 'Plantel' : 'Invitado'].filter(Boolean).join(' · ')}</p>
          {all && <div className="mt-3 flex justify-center sm:justify-start"><FormDots form={all.form} /></div>}
        </div>
        {member && (
          <Button variant={isMe ? 'outline' : 'ghost'} onClick={claim} className="text-xs">
            <UserCheck size={15} /> {isMe ? 'Este sos vos' : 'Soy yo'}
          </Button>
        )}
      </Card>

      {all ? (
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {[['PJ', all.pj], ['PG', all.pg], ['PE', all.pe], ['Goles', all.goals], ['Figura', all.motm], ['% Vic.', pct(all.winRate)]].map(([l, v]) => (
            <Card key={l} className="p-3 text-center">
              <p className="text-2xl font-black tabular-nums">{v}</p>
              <p className="text-[10px] uppercase tracking-widest text-gray-500 font-bold">{l}</p>
            </Card>
          ))}
        </div>
      ) : (
        <Empty title="Todavía no jugó ningún partido" />
      )}

      {bySeason.length > 0 && (
        <Card className="p-5">
          <p className="eyebrow text-gray-500 mb-3">Por temporada</p>
          <table className="w-full text-sm">
            <thead><tr className="text-[10px] uppercase tracking-widest text-gray-500">
              <th className="text-left py-1">Año</th><th>Pos.</th><th>PJ</th><th>Goles</th><th>⭐</th><th className="text-primary">PTS</th>
            </tr></thead>
            <tbody>
              {bySeason.map(({ y, row, pos }) => (
                <tr key={y} className="border-t border-white/5 text-center tabular-nums">
                  <td className="text-left py-2 font-bold">{y}</td><td className={cn(pos === 1 && 'text-accent font-black')}>{pos}°</td>
                  <td>{row!.pj}</td><td>{row!.goals}</td><td>{row!.motm}</td><td className="font-black text-primary">{row!.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {played.length > 0 && (
        <Card className="p-5">
          <p className="eyebrow text-gray-500 mb-3">Partidos</p>
          <ul className="divide-y divide-white/5">
            {played.slice(0, 30).map((m) => {
              const o = outcomeFor(m, playerId)!;
              const inA = m.teamA.includes(playerId);
              return (
                <li key={m.id}>
                  <Link to={`${base}/partido/${m.id}`} className="flex items-center gap-3 py-2.5 text-sm hover:text-white">
                    <span className={cn('w-6 h-6 rounded-md grid place-items-center text-[11px] font-black',
                      o === 'W' ? 'bg-primary/15 text-primary' : o === 'D' ? 'bg-white/10 text-gray-300' : 'bg-red-500/15 text-red-400')}>
                      {o === 'W' ? 'G' : o === 'D' ? 'E' : 'P'}
                    </span>
                    <span className="flex-1 text-gray-300">{formatMatchDate(m.date, { year: true })}</span>
                    <span className="text-gray-500 text-xs">{group.teams[inA ? 0 : 1].name}</span>
                    <span className="font-bold tabular-nums w-14 text-right">{inA ? `${m.scoreA}-${m.scoreB}` : `${m.scoreB}-${m.scoreA}`}</span>
                    <span className="w-14 text-right text-xs">{m.goals[playerId] ? `⚽ ${m.goals[playerId]}` : ''}{m.motm === playerId ? ' ⭐' : ''}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
