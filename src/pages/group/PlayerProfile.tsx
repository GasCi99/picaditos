import { useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Camera, Flame, Heart, Skull, Swords, UserCheck } from 'lucide-react';
import { toast } from 'sonner';
import { useGroup } from '@/hooks/useGroup';
import { useAuth } from '@/services/auth';
import { linkMeToPlayer, updateMyPhoto } from '@/services/db';
import { playerInsights, winPct, type Record3 } from '@/lib/crossStats';
import { fileToAvatar } from '@/lib/image';
import { AdBanner } from '@/components/Ads';
import { Avatar, Button, Card, Empty, FormDots } from '@/components/ui';
import { computeTable, outcomeFor, pct, seasonsOf } from '@/lib/stats';
import { cn, errorMessage, formatMatchDate } from '@/lib/utils';

export default function PlayerProfile() {
  const { playerId = '' } = useParams();
  const { group, players, matches, playersById, base, member, nameOf, isAdmin } = useGroup();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const ins = useMemo(() => playerInsights(matches, playerId), [matches, playerId]);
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

  const canPhoto = isMe || isAdmin;
  const onPhoto = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    try {
      await updateMyPhoto(group.id, playerId, await fileToAvatar(file));
      toast.success('Foto actualizada');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };
  const rec = (r: Record3) => `${r.w}G ${r.d}E ${r.l}P`;
  const st = ins.streaks;
  const streakLabel = st.currentType && st.current > 0
    ? `${st.current} ${st.currentType === 'W' ? (st.current === 1 ? 'victoria' : 'victorias') : st.currentType === 'D' ? (st.current === 1 ? 'empate' : 'empates') : (st.current === 1 ? 'derrota' : 'derrotas')} seguid${st.current === 1 ? 'a' : 'as'}`
    : '—';

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <Link to={`${base}/jugadores`} className="flex items-center gap-1.5 text-sm text-gray-400 hover:text-white"><ArrowLeft size={16} /> Jugadores</Link>

      <Card glow className="p-6 flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left">
        <div className="relative">
          <Avatar name={p.name} src={p.photoUrl} size={96} />
          {canPhoto && (
            <>
              <button onClick={() => fileRef.current?.click()} disabled={uploading} aria-label="Cambiar foto"
                className="absolute -bottom-1 -right-1 w-9 h-9 rounded-full bg-primary text-black grid place-items-center border-4 border-background hover:scale-105 transition disabled:opacity-60">
                <Camera size={15} />
              </button>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => onPhoto(e.target.files?.[0])} />
            </>
          )}
        </div>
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

      {all && all.pj >= 3 && (
        <>
          <div className="grid sm:grid-cols-2 gap-3">
            <Card className="p-4">
              <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 flex items-center gap-1.5"><Heart size={12} className="text-primary" /> Socio ideal</p>
              {ins.bestPartner ? (
                <Link to={`${base}/jugador/${ins.bestPartner.partner}`} className="flex items-center gap-3 mt-3 hover:text-primary">
                  <Avatar name={nameOf(ins.bestPartner.partner)} src={playersById.get(ins.bestPartner.partner)?.photoUrl} size={36} />
                  <div className="flex-1 min-w-0"><p className="font-bold truncate">{nameOf(ins.bestPartner.partner)}</p><p className="text-xs text-gray-500">juntos: {rec(ins.bestPartner.rec)}</p></div>
                  <p className="text-xl font-black text-primary">{Math.round(winPct(ins.bestPartner.rec) * 100)}%</p>
                </Link>
              ) : <p className="text-sm text-gray-600 mt-3">Falta jugar más con los mismos.</p>}
            </Card>
            <Card className="p-4">
              <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 flex items-center gap-1.5"><Skull size={12} className="text-red-400" /> Su verdugo</p>
              {ins.nemesis ? (
                <Link to={`${base}/jugador/${ins.nemesis.rival}`} className="flex items-center gap-3 mt-3 hover:text-primary">
                  <Avatar name={nameOf(ins.nemesis.rival)} src={playersById.get(ins.nemesis.rival)?.photoUrl} size={36} />
                  <div className="flex-1 min-w-0"><p className="font-bold truncate">{nameOf(ins.nemesis.rival)}</p><p className="text-xs text-gray-500">en contra: {rec(ins.nemesis.rec)}</p></div>
                  <p className="text-xl font-black text-red-400">{ins.nemesis.rec.l}-{ins.nemesis.rec.w}</p>
                </Link>
              ) : <p className="text-sm text-gray-600 mt-3">Nadie le tiene la mano cambiada.</p>}
            </Card>
            <Card className="p-4">
              <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 flex items-center gap-1.5"><Swords size={12} className="text-accent" /> Su cliente</p>
              {ins.favoriteVictim ? (
                <Link to={`${base}/jugador/${ins.favoriteVictim.rival}`} className="flex items-center gap-3 mt-3 hover:text-primary">
                  <Avatar name={nameOf(ins.favoriteVictim.rival)} src={playersById.get(ins.favoriteVictim.rival)?.photoUrl} size={36} />
                  <div className="flex-1 min-w-0"><p className="font-bold truncate">{nameOf(ins.favoriteVictim.rival)}</p><p className="text-xs text-gray-500">en contra: {rec(ins.favoriteVictim.rec)}</p></div>
                  <p className="text-xl font-black text-accent">{ins.favoriteVictim.rec.w}-{ins.favoriteVictim.rec.l}</p>
                </Link>
              ) : <p className="text-sm text-gray-600 mt-3">Todavía no tiene un cliente fijo.</p>}
            </Card>
            <Card className="p-4">
              <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 flex items-center gap-1.5"><Flame size={12} className="text-orange-400" /> Racha actual</p>
              <p className="text-xl font-black mt-3">{streakLabel}</p>
              <p className="text-xs text-gray-500 mt-1">Mejor: {st.bestWin} ganados seguidos · {st.bestUnbeaten} sin perder</p>
            </Card>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              ['Presentismo', `${Math.round(ins.attendancePct * 100)}%`, `${st.currentAttendance} seguidos ahora`],
              ['Goles x partido', ins.goalsPerMatch.toFixed(2).replace('.', ','), `máx. ${ins.bestMatchGoals} en uno`],
              ['Hat-tricks', String(ins.hatTricks), '3 goles o más'],
              ['Peor racha', String(st.worstLosing), 'derrotas seguidas'],
            ].map(([l, v, sub]) => (
              <Card key={l} className="p-3 text-center">
                <p className="text-2xl font-black tabular-nums">{v}</p>
                <p className="text-[10px] uppercase tracking-widest text-gray-500 font-bold">{l}</p>
                <p className="text-[10px] text-gray-600 mt-0.5">{sub}</p>
              </Card>
            ))}
          </div>

          <Card className="p-5">
            <p className="eyebrow text-gray-500 mb-3">Con qué camiseta le va mejor</p>
            <div className="grid grid-cols-2 gap-4">
              {group.teams.map((t, i) => (
                <div key={t.name} className="flex items-center gap-3">
                  <span className="w-3 h-10 rounded-full" style={{ background: t.color }} />
                  <div>
                    <p className="font-bold">{t.name}</p>
                    <p className="text-sm text-gray-400">{ins.byTeam[i].pj ? `${Math.round(winPct(ins.byTeam[i]) * 100)}% · ${rec(ins.byTeam[i])}` : 'sin partidos'}</p>
                  </div>
                </div>
              ))}
            </div>
          </Card>
          <AdBanner slot="perfil" />
        </>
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
                    <span className="flex-1 text-gray-300 whitespace-nowrap truncate">{formatMatchDate(m.date)}{m.date.slice(0, 4) !== String(new Date().getFullYear()) ? ` ${m.date.slice(0, 4)}` : ''}</span>
                    <span className="text-gray-500 text-xs hidden sm:inline">{group.teams[inA ? 0 : 1].name}</span>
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
