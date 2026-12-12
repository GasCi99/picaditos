import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Share2, Shuffle, Sparkles, Star, Trophy, Vote } from 'lucide-react';
import { AdBanner } from '@/components/Ads';
import { toast } from 'sonner';
import { useGroup } from '@/hooks/useGroup';
import MatchCard from '@/components/MatchCard';
import { Avatar, Button, Card } from '@/components/ui';
import { TrialBanner } from '@/components/PlanBanner';
import { localDateStr, nextOccurrence, zonedParts } from '@/lib/schedule';
import { monthAwards, previousMonthKey, type PlayerRow } from '@/lib/stats';
import { WEEKDAYS } from '@/lib/types';
import { monthName } from '@/lib/utils';

function Countdown({ target }: { target: Date }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const diff = target.getTime() - now;
  if (diff <= 0) return <p className="font-display font-bold uppercase text-2xl text-primary">Se está jugando</p>;
  const s = Math.floor(diff / 1000);
  const parts = [
    [Math.floor(s / 86400), 'días'],
    [Math.floor((s % 86400) / 3600), 'horas'],
    [Math.floor((s % 3600) / 60), 'min'],
    [s % 60, 'seg'],
  ] as const;
  return (
    <div className="flex divide-x divide-line">
      {parts.map(([n, l]) => (
        <div key={l} className="flex-1 text-center px-2">
          <p className="font-display font-bold text-3xl tabular-nums text-ink">{String(n).padStart(2, '0')}</p>
          <p className="text-[11px] uppercase tracking-wider text-muted">{l}</p>
        </div>
      ))}
    </div>
  );
}

function AwardCard({ title, icon, row, detail, color }: { title: string; icon: React.ReactNode; row?: PlayerRow; detail: string; color: string }) {
  const { nameOf, playersById, base } = useGroup();
  return (
    <Card className="p-5">
      <p className="eyebrow flex items-center gap-2" style={{ color }}>{icon}{title}</p>
      {row ? (
        <Link to={`${base}/jugador/${row.playerId}`} className="flex items-center gap-4 mt-4">
          <Avatar name={nameOf(row.playerId)} src={playersById.get(row.playerId)?.photoUrl} size={56} />
          <div>
            <p className="text-2xl font-black uppercase">{nameOf(row.playerId)}</p>
            <p className="text-xs text-muted font-bold uppercase tracking-wider mt-0.5">{detail}</p>
          </div>
        </Link>
      ) : (
        <p className="text-sm text-muted italic mt-4">Sin datos del mes anterior</p>
      )}
    </Card>
  );
}

export default function GroupHome() {
  const { group, matches, players, isAdmin, base, member } = useGroup();
  const next = useMemo(() => nextOccurrence(group.schedule), [group.schedule]);
  const last = matches[0];
  const today = localDateStr(new Date(), group.schedule.timezone);
  const prevKey = previousMonthKey(today);
  const awards = useMemo(() => monthAwards(matches, players, group.points, prevKey), [matches, players, group.points, prevKey]);
  const openVote = matches.find((m) => m.voting?.status === 'open');
  const canVote =
    openVote && member?.playerId && (openVote.teamA.includes(member.playerId) || openVote.teamB.includes(member.playerId));

  const share = async () => {
    const url = `${location.origin}${base}`;
    const text = `Mirá las estadísticas de ${group.name}`;
    if (navigator.share) await navigator.share({ title: group.name, text, url }).catch(() => {});
    else { await navigator.clipboard.writeText(url); toast.success('Link copiado'); }
  };

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <TrialBanner />
      {canVote && (
        <Link to={`${base}/votar/${openVote.id}`}>
          <Card className="p-4 flex items-center gap-3 border-accent bg-accent-soft">
            <Vote className="text-accent shrink-0" />
            <p className="flex-1 text-sm"><b>Votá la figura</b> del último partido</p>
            <span className="text-accent font-bold text-sm">Votar →</span>
          </Card>
        </Link>
      )}

      {last ? (
        <MatchCard match={last} label="Último resultado" detailLink />
      ) : (
        <Card className="p-8 text-center">
          <h2 className="text-2xl font-black uppercase">Todavía no hay partidos</h2>
          <p className="text-muted text-sm mt-2">
            {isAdmin ? 'Cargá el primero y la tabla se arma sola.' : 'Cuando un admin cargue el primer partido, acá vas a ver el resultado.'}
          </p>
          {isAdmin && (
            <Link to={`${base}/cargar`}><Button className="mt-5"><Plus size={16} /> Cargar partido</Button></Link>
          )}
        </Card>
      )}

      {next && (
        <Card className="p-4 sm:flex items-center gap-6">
          <div className="mb-3 sm:mb-0 sm:w-40 shrink-0">
            <p className="eyebrow text-muted">Próximo partido</p>
            <p className="font-display font-bold uppercase text-xl">{WEEKDAYS[zonedParts(next, group.schedule.timezone).weekday]} {group.schedule.time} hs</p>
          </div>
          <div className="flex-1"><Countdown target={next} /></div>
        </Card>
      )}

      <div className="grid md:grid-cols-2 gap-4">
        <AwardCard title={`Figura de ${monthName(prevKey)}`} icon={<Star size={14} />} color="#8a6406" row={awards.mvp}
          detail={awards.mvp ? `${awards.mvp.motm} ${awards.mvp.motm === 1 ? 'vez figura' : 'veces figura'}` : ''} />
        <AwardCard title={`Goleador de ${monthName(prevKey)}`} icon={<Trophy size={14} />} color="#17613b" row={awards.topScorer}
          detail={awards.topScorer ? `${awards.topScorer.goals} goles` : ''} />
      </div>

      {matches.length > 0 && (() => {
        const y = Number(today.slice(0, 4));
        const month = Number(today.slice(5, 7));
        // En diciembre y enero se destaca el resumen (del año que termina / terminó)
        const reviewYear = month === 1 ? y - 1 : y;
        const highlight = month === 12 || month === 1;
        return (
          <div className="grid sm:grid-cols-2 gap-3">
            <Link to={`${base}/resumen/${reviewYear}`}>
              <Card className={'p-4 flex items-center gap-3 h-full hover:bg-paper transition-colors' + (highlight ? ' border-accent' : '')}>
                <Sparkles className="text-accent shrink-0" />
                <div className="flex-1"><p className="font-bold">Resumen {reviewYear}</p><p className="text-xs text-muted">Premios del año, duplas y más</p></div>
              </Card>
            </Link>
            <Link to={`${base}/equipos`}>
              <Card className="p-4 flex items-center gap-3 h-full hover:bg-paper transition-colors">
                <Shuffle className="text-primary shrink-0" />
                <div className="flex-1"><p className="font-bold">Armar equipos</p><p className="text-xs text-muted">Parejos según cómo viene cada uno</p></div>
              </Card>
            </Link>
          </div>
        );
      })()}

      <AdBanner slot="inicio" />

      <div className="flex justify-center">
        <Button variant="outline" onClick={share}><Share2 size={16} /> Compartir el grupo</Button>
      </div>
    </div>
  );
}
