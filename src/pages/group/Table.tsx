import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Records, Duos, Versus } from './Insights';
import { AdBanner } from '@/components/Ads';
import { Award, BarChart3, Crown, Star, Target, Trophy } from 'lucide-react';
import { useGroup } from '@/hooks/useGroup';
import { Avatar, Card, Empty, FormDots, PageTitle, TeamBadge } from '@/components/ui';
import { computeTable, filterSeason, headToHead, leaders, pct, seasonsOf, type PlayerRow } from '@/lib/stats';
import { cn } from '@/lib/utils';

function Leader({ label, row, value, icon }: { label: string; row?: PlayerRow; value: string; icon: React.ReactNode }) {
  const { nameOf, base } = useGroup();
  return (
    <Card className="p-4">
      <p className="text-[10px] font-black uppercase tracking-widest text-muted flex items-center gap-1.5">{icon}{label}</p>
      {row ? (
        <Link to={`${base}/jugador/${row.playerId}`} className="block mt-2">
          <p className="font-black text-lg truncate">{nameOf(row.playerId)}</p>
          <p className="text-2xl font-black text-primary tabular-nums">{value}</p>
        </Link>
      ) : (
        <p className="text-faint mt-2">—</p>
      )}
    </Card>
  );
}

export default function Table() {
  const { group, matches, players, nameOf, playersById, base } = useGroup();
  const seasons = seasonsOf(matches);
  const currentYear = new Date().getFullYear();
  const [season, setSeason] = useState<number | 'all'>(seasons[0] ?? currentYear);

  const ms = useMemo(() => filterSeason(matches, season), [matches, season]);
  const rows = useMemo(() => computeTable(ms, players, group.points), [ms, players, group.points]);
  const lead = leaders(rows, ms.length, group.winRateMinPct);
  const h2h = headToHead(ms);
  const [ta, tb] = group.teams;
  const finished = season !== 'all' && season < currentYear;
  const [params, setParams] = useSearchParams();
  const view = (params.get('ver') ?? 'tabla') as 'tabla' | 'records' | 'duplas' | 'versus';
  const VIEWS = [['tabla', 'Tabla'], ['records', 'Récords'], ['duplas', 'Duplas'], ['versus', 'Cara a cara']] as const;

  return (
    <div>
      <PageTitle title="Estadísticas" subtitle={season === 'all' ? 'Toda la historia' : `Temporada ${season}`} />

      <div className="flex border-b border-line mb-4 overflow-x-auto no-scrollbar">
        {VIEWS.map(([k, label]) => (
          <button key={k} onClick={() => setParams(k === 'tabla' ? {} : { ver: k }, { replace: true })}
            className={cn('flex-1 px-3 py-2 font-display font-bold uppercase tracking-wide text-[15px] whitespace-nowrap border-b-2 -mb-px',
              view === k ? 'border-primary text-ink' : 'border-transparent text-muted hover:text-ink')}>
            {label}
          </button>
        ))}
      </div>

      {seasons.length > 0 && (
        <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 mb-6">
          {[...seasons, 'all' as const].map((s) => (
            <button key={s} onClick={() => setSeason(s)}
              className={cn('px-3.5 py-1.5 rounded-sm text-sm font-semibold border whitespace-nowrap',
                season === s ? 'bg-ink text-white border-ink' : 'border-line bg-white text-ink-2 hover:border-ink/40')}>
              {s === 'all' ? 'Histórico' : s}
            </button>
          ))}
        </div>
      )}

      {view === 'records' ? <Records matches={ms} /> : view === 'duplas' ? <Duos matches={ms} /> : view === 'versus' ? <Versus matches={ms} /> :
      rows.length === 0 ? (
        <Empty icon={<BarChart3 size={32} />} title="Sin partidos en esta temporada">La tabla se arma sola cuando se cargan partidos.</Empty>
      ) : (
        <div className="space-y-6">
          {finished && rows[0] && (
            <Card className="p-6 border-l-4 border-l-accent">
              <p className="eyebrow text-accent flex items-center gap-2"><Crown size={14} /> Campeón {season}</p>
              <div className="flex items-center gap-4 mt-4">
                <Avatar name={nameOf(rows[0].playerId)} src={playersById.get(rows[0].playerId)?.photoUrl} size={64} />
                <div>
                  <p className="text-3xl font-black uppercase">{nameOf(rows[0].playerId)}</p>
                  <p className="text-sm text-muted">{rows[0].points} puntos en {rows[0].pj} partidos</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 mt-5 text-sm">
                <p className="text-muted">Goleador: <b className="text-ink">{lead.topScorer ? `${nameOf(lead.topScorer.playerId)} (${lead.topScorer.goals})` : '—'}</b></p>
                <p className="text-muted">Más veces figura: <b className="text-ink">{lead.mostMotm ? `${nameOf(lead.mostMotm.playerId)} (${lead.mostMotm.motm})` : '—'}</b></p>
              </div>
            </Card>
          )}

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Leader label="Más puntos" icon={<Trophy size={12} />} row={lead.mostPoints} value={`${lead.mostPoints?.points ?? ''}`} />
            <Leader label="Más goles" icon={<Target size={12} />} row={lead.topScorer} value={`${lead.topScorer?.goals ?? ''}`} />
            <Leader label="Más veces figura" icon={<Star size={12} />} row={lead.mostMotm} value={`${lead.mostMotm?.motm ?? ''}`} />
            <Leader label="Mejor % victorias" icon={<Award size={12} />} row={lead.bestWinRate} value={lead.bestWinRate ? pct(lead.bestWinRate.winRate) : ''} />
          </div>
          <p className="text-[11px] text-faint -mt-3">* % de victorias: con al menos {lead.winRateMinMatches} partidos jugados ({group.winRateMinPct}% del total). Puntos: {group.points.win} por ganar, {group.points.draw} por empatar, {group.points.loss} por perder.</p>

          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs uppercase tracking-wide bg-ink text-white/75">
                    <th className="text-left font-black py-3 pl-4 pr-2 w-8">#</th>
                    <th className="text-left font-black py-3 px-2">Jugador</th>
                    <th className="font-black py-3 px-2" title="Partidos jugados">PJ</th>
                    <th className="font-black py-3 px-2" title="Ganados">PG</th>
                    <th className="font-black py-3 px-2" title="Empatados">PE</th>
                    <th className="font-black py-3 px-2" title="Perdidos">PP</th>
                    <th className="font-black py-3 px-2" title="Goles">GOL</th>
                    <th className="font-black py-3 px-2 hidden sm:table-cell" title="Veces figura del partido">FIG</th>
                    <th className="font-black py-3 px-2 hidden sm:table-cell">%</th>
                    <th className="font-black py-3 px-2 hidden md:table-cell">Racha</th>
                    <th className="font-black py-3 pl-2 pr-4 text-white">PTS</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={r.playerId} className={cn('border-b border-line-2 last:border-0 hover:bg-paper', i === 0 && 'bg-primary-soft hover:bg-primary-soft')}>
                      <td className={cn('py-2.5 pl-4 pr-2 font-display font-bold text-base tabular-nums', i < 3 ? 'text-ink' : 'text-muted')}>{i + 1}</td>
                      <td className="py-3 px-2">
                        <Link to={`${base}/jugador/${r.playerId}`} className="flex items-center gap-2.5 font-semibold hover:text-primary">
                          <Avatar name={nameOf(r.playerId)} src={playersById.get(r.playerId)?.photoUrl} size={28} />
                          <span className="truncate max-w-[110px] sm:max-w-none">{nameOf(r.playerId)}</span>
                        </Link>
                      </td>
                      <td className="text-center tabular-nums text-ink-2">{r.pj}</td>
                      <td className="text-center tabular-nums text-muted">{r.pg}</td>
                      <td className="text-center tabular-nums text-muted">{r.pe}</td>
                      <td className="text-center tabular-nums text-muted">{r.pp}</td>
                      <td className="text-center tabular-nums text-ink-2">{r.goals}</td>
                      <td className="text-center tabular-nums text-muted hidden sm:table-cell">{r.motm || ''}</td>
                      <td className="text-center tabular-nums text-muted hidden sm:table-cell">{pct(r.winRate)}</td>
                      <td className="hidden md:table-cell"><div className="flex justify-center"><FormDots form={r.form} /></div></td>
                      <td className="text-center pl-2 pr-4 font-display font-extrabold text-lg text-ink tabular-nums">{r.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <AdBanner slot="tabla" />

          <Card className="p-6">
            <p className="eyebrow text-muted">{ta.name} vs {tb.name}</p>
            <div className="flex items-center justify-between mt-4">
              <div className="flex items-center gap-3"><TeamBadge color={ta.color} /><p className="text-3xl font-black tabular-nums">{h2h.a}</p></div>
              <div className="text-center"><p className="text-xl font-black text-muted tabular-nums">{h2h.draws}</p><p className="text-[10px] uppercase tracking-widest text-faint font-bold">Empates</p></div>
              <div className="flex items-center gap-3"><p className="text-3xl font-black tabular-nums">{h2h.b}</p><TeamBadge color={tb.color} /></div>
            </div>
            <div className="flex h-2 rounded-sm overflow-hidden mt-4 bg-paper">
              <div style={{ width: `${(h2h.a / h2h.total) * 100}%`, background: ta.color }} />
              <div className="bg-faint" style={{ width: `${(h2h.draws / h2h.total) * 100}%` }} />
              <div style={{ width: `${(h2h.b / h2h.total) * 100}%`, background: tb.color }} />
            </div>
            <p className="text-xs text-muted mt-2 text-center">{h2h.total} partidos</p>
          </Card>
        </div>
      )}
    </div>
  );
}
