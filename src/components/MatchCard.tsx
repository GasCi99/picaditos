import { Link } from 'react-router-dom';
import { Calendar, Star } from 'lucide-react';
import { useGroup } from '@/hooks/useGroup';
import { resultOf, type Match } from '@/lib/types';
import { cn, formatMatchDate } from '@/lib/utils';
import { Card, TeamBadge } from './ui';

function TeamColumn({ ids, goals, align, motm }: { ids: string[]; goals: Record<string, number>; align: 'left' | 'right'; motm: string | null }) {
  const { nameOf, base } = useGroup();
  return (
    <ul className={cn('space-y-1 text-[13px] font-semibold uppercase tracking-wide', align === 'right' ? 'text-right' : 'text-left', 'md:text-center')}>
      {ids.map((id) => (
        <li key={id} className="text-gray-300">
          <Link to={`${base}/jugador/${id}`} className="hover:text-white">
            {id === motm && <Star size={11} className="inline -mt-0.5 mr-1 text-accent fill-accent" />}
            {nameOf(id)}
          </Link>
          {goals[id] > 0 && <span className="text-primary ml-1">({goals[id]})</span>}
        </li>
      ))}
    </ul>
  );
}

export default function MatchCard({ match, label, detailLink }: { match: Match; label?: string; detailLink?: boolean }) {
  const { group, nameOf, base } = useGroup();
  const r = resultOf(match);
  const [ta, tb] = group.teams;
  const resultText = r === 'draw' ? 'Empate' : `Ganó ${r === 'A' ? ta.name : tb.name}`;

  return (
    <Card glow className="p-5 md:p-8 relative overflow-hidden">
      {label && (
        <div className="flex justify-center md:block mb-3 md:mb-0">
          <span className="md:absolute md:top-4 md:right-4 eyebrow text-[9px] text-primary bg-primary/10 border border-primary/25 rounded-full px-2.5 py-1">{label}</span>
        </div>
      )}
      <div className="flex items-center justify-center gap-2 text-gray-400 eyebrow">
        <Calendar size={13} /> {formatMatchDate(match.date, { weekday: true })}
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-3 md:gap-8 mt-6">
        <div className="flex flex-col items-start md:items-center gap-2">
          <TeamBadge color={ta.color} size={52} />
          <p className={cn('text-xl md:text-2xl font-black uppercase tracking-tight', r === 'A' ? 'text-white' : 'text-gray-500')}>{ta.name}</p>
        </div>
        <div className="text-center pt-1">
          <p className="text-5xl md:text-7xl font-black tracking-tighter tabular-nums bg-gradient-to-b from-white to-gray-500 bg-clip-text text-transparent">
            {match.scoreA}<span className="mx-1 md:mx-3">-</span>{match.scoreB}
          </p>
          <span className="inline-block mt-2 text-[10px] font-bold uppercase tracking-widest text-gray-400 border border-white/10 rounded-full px-3 py-1">{resultText}</span>
        </div>
        <div className="flex flex-col items-end md:items-center gap-2">
          <TeamBadge color={tb.color} size={52} />
          <p className={cn('text-xl md:text-2xl font-black uppercase tracking-tight', r === 'B' ? 'text-white' : 'text-gray-500')}>{tb.name}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-6 mt-5 md:px-10">
        <TeamColumn ids={match.teamA} goals={match.goals} align="left" motm={match.motm} />
        <TeamColumn ids={match.teamB} goals={match.goals} align="right" motm={match.motm} />
      </div>

      <div className="border-t border-white/5 mt-6 pt-5 text-center">
        <p className="eyebrow text-accent flex items-center justify-center gap-1.5"><Star size={13} className="fill-accent" /> Figura del partido</p>
        {match.motm ? (
          <p className="text-xl font-black mt-1.5">{nameOf(match.motm)}</p>
        ) : match.voting?.status === 'open' ? (
          <p className="text-sm text-gray-400 mt-1.5">
            {match.voting.invited === 0 && match.voting.voters === 0
              ? 'Votación abierta · ningún jugador tiene mail: pueden votar desde la app'
              : `Votación abierta · ${match.voting.voters} de ${match.voting.invited} votaron`}
          </p>
        ) : (
          <p className="text-sm text-gray-500 mt-1.5">{match.voting?.tied?.length ? 'Empate en la votación: define un admin' : 'Sin figura'}</p>
        )}
        {detailLink && (
          <Link to={`${base}/partido/${match.id}`} className="inline-block mt-4 text-xs font-bold text-gray-400 hover:text-primary">Ver detalle del partido →</Link>
        )}
      </div>
    </Card>
  );
}
