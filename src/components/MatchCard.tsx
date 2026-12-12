import { Link } from 'react-router-dom';
import { Star } from 'lucide-react';
import { useGroup } from '@/hooks/useGroup';
import { resultOf, type Match } from '@/lib/types';
import { cn, formatMatchDate } from '@/lib/utils';
import { Card } from './ui';

function Lineup({ ids, goals, motm, align }: { ids: string[]; goals: Record<string, number>; motm: string | null; align: 'left' | 'right' }) {
  const { nameOf, base } = useGroup();
  return (
    <ul className={cn('text-[15px] leading-7', align === 'right' && 'text-right')}>
      {ids.map((id) => (
        <li key={id} className="truncate">
          <Link to={`${base}/jugador/${id}`} className={cn('hover:underline underline-offset-2', id === motm ? 'font-bold text-ink' : 'text-ink-2')}>
            {nameOf(id)}
          </Link>
          {goals[id] > 0 && <span className="ml-1.5 font-display font-bold text-primary tabular-nums">{goals[id] > 1 ? `${goals[id]} goles` : 'gol'}</span>}
          {id === motm && <Star size={12} className="inline -mt-0.5 ml-1 text-accent fill-accent" />}
        </li>
      ))}
    </ul>
  );
}

/** Resultado al estilo de un marcador de TV: franja oscura con los equipos y el tanteador. */
export default function MatchCard({ match, label, detailLink }: { match: Match; label?: string; detailLink?: boolean }) {
  const { group, nameOf, base } = useGroup();
  const r = resultOf(match);
  const [ta, tb] = group.teams;

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2 border-b border-line text-[13px]">
        <span className="font-display font-bold uppercase tracking-wide text-ink">{label ?? 'Partido'}</span>
        <span className="text-muted">{formatMatchDate(match.date, { weekday: true })}</span>
      </div>

      <div className="bg-ink text-white grid grid-cols-[1fr_auto_1fr] items-stretch">
        <div className="flex items-center gap-2.5 px-3 sm:px-5 py-4 min-w-0">
          <span className="w-1.5 self-stretch rounded-sm shrink-0 ring-1 ring-white/35" style={{ background: ta.color }} />
          <span className={cn('font-display font-bold uppercase text-xl sm:text-2xl truncate', r === 'B' && 'text-white/55')}>{ta.name}</span>
        </div>
        <div className="flex items-center bg-primary px-4 sm:px-6 font-display font-extrabold text-4xl sm:text-5xl tabular-nums">
          {match.scoreA}<span className="mx-2 text-white/60 text-3xl">–</span>{match.scoreB}
        </div>
        <div className="flex items-center justify-end gap-2.5 px-3 sm:px-5 py-4 min-w-0">
          <span className={cn('font-display font-bold uppercase text-xl sm:text-2xl truncate text-right', r === 'A' && 'text-white/55')}>{tb.name}</span>
          <span className="w-1.5 self-stretch rounded-sm shrink-0 ring-1 ring-white/35" style={{ background: tb.color }} />
        </div>
      </div>
      <p className="text-center text-xs font-semibold uppercase tracking-wider text-muted py-1.5 border-b border-line-2 bg-paper">
        {r === 'draw' ? 'Empate' : `Ganó ${r === 'A' ? ta.name : tb.name}`}
      </p>

      <div className="grid grid-cols-2 gap-4 px-4 sm:px-6 py-4">
        <Lineup ids={match.teamA} goals={match.goals} motm={match.motm} align="left" />
        <Lineup ids={match.teamB} goals={match.goals} motm={match.motm} align="right" />
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line-2 px-4 sm:px-6 py-3">
        <span className="eyebrow text-muted">Figura</span>
        {match.motm ? (
          <span className="font-display font-bold uppercase text-lg flex items-center gap-1.5">
            <Star size={14} className="text-accent fill-accent" />{nameOf(match.motm)}
          </span>
        ) : match.voting?.status === 'open' ? (
          <span className="text-sm text-ink-2">
            {match.voting.invited === 0 && match.voting.voters === 0
              ? 'Votación abierta: pueden votar desde la app'
              : `Votación abierta · votaron ${match.voting.voters} de ${match.voting.invited}`}
          </span>
        ) : (
          <span className="text-sm text-muted">{match.voting?.tied?.length ? 'Empate en la votación: define un admin' : 'Sin figura'}</span>
        )}
        {detailLink && (
          <Link to={`${base}/partido/${match.id}`} className="ml-auto text-sm font-semibold text-primary hover:underline underline-offset-2">Ver partido</Link>
        )}
      </div>
    </Card>
  );
}
