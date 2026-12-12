import { Link } from 'react-router-dom';
import { History as HistoryIcon, Star } from 'lucide-react';
import { useGroup } from '@/hooks/useGroup';
import { Card, Empty, PageTitle } from '@/components/ui';
import { AdBanner } from '@/components/Ads';
import { resultOf } from '@/lib/types';
import { cn, dateFromStr, shortMonth, weekdayName } from '@/lib/utils';

export default function History() {
  const { matches, group, nameOf, base } = useGroup();
  const [ta, tb] = group.teams;
  let lastYear: string | null = null;

  return (
    <div className="max-w-3xl mx-auto">
      <PageTitle title="Historial" subtitle={`${matches.length} partidos jugados`} />
      {matches.length === 0 ? (
        <Empty icon={<HistoryIcon size={32} />} title="Todavía no hay partidos" />
      ) : (
        <div className="space-y-2.5">
          {matches.map((m, i) => {
            const year = m.date.slice(0, 4);
            const header = year !== lastYear ? year : null;
            lastYear = year;
            const r = resultOf(m);
            return (
              <div key={m.id}>
                {header && <p className="eyebrow text-gray-600 pt-4 pb-2">{header}</p>}
                <Link to={`${base}/partido/${m.id}`}>
                  <Card className="flex items-center gap-4 p-3.5 hover:border-white/15 transition-colors">
                    <div className="w-12 text-center shrink-0">
                      <p className="text-[10px] font-black text-primary tracking-widest">{shortMonth(m.date)}</p>
                      <p className="text-2xl font-black leading-none tabular-nums">{dateFromStr(m.date).getUTCDate()}</p>
                      <p className="text-[9px] text-gray-500 uppercase font-bold mt-0.5">{weekdayName(m.date).slice(0, 3)}</p>
                    </div>
                    <div className="flex-1 flex items-center justify-center gap-3 text-sm font-bold uppercase">
                      <span className={cn('flex-1 text-right truncate', r === 'A' ? 'text-white' : 'text-gray-500')}>{ta.name}</span>
                      <span className="text-xl font-black tabular-nums px-2 whitespace-nowrap">{m.scoreA} - {m.scoreB}</span>
                      <span className={cn('flex-1 truncate', r === 'B' ? 'text-white' : 'text-gray-500')}>{tb.name}</span>
                    </div>
                    <div className="w-24 text-right shrink-0 hidden sm:block">
                      {m.motm ? (
                        <span className="text-xs font-bold text-accent inline-flex items-center gap-1"><Star size={11} className="fill-accent" />{nameOf(m.motm)}</span>
                      ) : m.voting?.status === 'open' ? (
                        <span className="text-[10px] font-bold text-gray-400 uppercase">Votando…</span>
                      ) : null}
                    </div>
                  </Card>
                </Link>
                {i === 7 && <AdBanner slot="historial" className="mt-2.5" />}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
