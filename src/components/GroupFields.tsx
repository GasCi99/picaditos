import { Card, TeamBadge, Toggle } from './ui';
import { SERVER } from '@/firebase';
import { COMMON_TIMEZONES, browserTimezone } from '@/lib/schedule';
import { DEFAULT_POINTS, DEFAULT_TEAMS, WEEKDAYS, type Group } from '@/lib/types';
import { cn } from '@/lib/utils';

export type GroupFieldsValue = Pick<Group,
  'name' | 'sport' | 'teams' | 'points' | 'schedule' | 'winRateMinPct' | 'remindersEnabled' | 'votingEnabled' | 'votingHours'>;

export const defaultGroupFields = (): GroupFieldsValue => ({
  name: '',
  sport: 'Fútbol',
  teams: [{ ...DEFAULT_TEAMS[0] }, { ...DEFAULT_TEAMS[1] }],
  points: { ...DEFAULT_POINTS },
  schedule: { days: [2], time: '21:00', timezone: browserTimezone(), durationMin: 60 },
  winRateMinPct: 60,
  remindersEnabled: true,
  votingEnabled: true,
  votingHours: 48,
});

const SPORTS = ['Fútbol', 'Fútbol 5', 'Fútbol 7', 'Fútbol 11', 'Básquet', 'Vóley', 'Pádel', 'Hockey', 'Otro'];

export function GroupFields({ value: v, onChange }: { value: GroupFieldsValue; onChange: (v: GroupFieldsValue) => void }) {
  const set = <K extends keyof GroupFieldsValue>(k: K, val: GroupFieldsValue[K]) => onChange({ ...v, [k]: val });
  const tzs = COMMON_TIMEZONES.includes(v.schedule.timezone) ? COMMON_TIMEZONES : [v.schedule.timezone, ...COMMON_TIMEZONES];

  return (
    <>
      <Card className="p-5 space-y-5">
        <p className="font-bold">¿Cuándo juegan?</p>
        <div>
          <span className="label">Días</span>
          <div className="flex flex-wrap gap-2">
            {WEEKDAYS.map((d, i) => {
              const on = v.schedule.days.includes(i);
              return (
                <button type="button" key={d}
                  onClick={() => set('schedule', { ...v.schedule, days: on ? v.schedule.days.filter((x) => x !== i) : [...v.schedule.days, i].sort() })}
                  className={cn('px-3 py-2 rounded-lg text-sm font-semibold border transition-colors',
                    on ? 'bg-primary/15 border-primary/40 text-primary' : 'border-white/10 text-gray-400 hover:bg-white/5')}>
                  {d.slice(0, 3)}
                </button>
              );
            })}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="time">Hora</label>
            <input id="time" type="time" className="field" value={v.schedule.time}
              onChange={(e) => set('schedule', { ...v.schedule, time: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="dur">Duración</label>
            <select id="dur" className="field" value={v.schedule.durationMin}
              onChange={(e) => set('schedule', { ...v.schedule, durationMin: Number(e.target.value) })}>
              {[[60, '1 hora'], [90, '1 h 30 min'], [120, '2 horas']].map(([m, l]) => <option key={m} value={m}>{l}</option>)}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="tz">Zona horaria</label>
            <select id="tz" className="field" value={v.schedule.timezone}
              onChange={(e) => set('schedule', { ...v.schedule, timezone: e.target.value })}>
              {tzs.map((t) => <option key={t} value={t}>{t.split('/').pop()!.replace(/_/g, ' ')}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="sport">Deporte</label>
            <select id="sport" className="field" value={v.sport} onChange={(e) => set('sport', e.target.value)}>
              {SPORTS.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
        </div>
      </Card>

      <Card className="p-5 space-y-4">
        <p className="font-bold">Equipos</p>
        <div className="grid grid-cols-2 gap-3">
          {v.teams.map((t, i) => (
            <div key={i} className="flex items-center gap-2">
              <label className="relative cursor-pointer" title="Color">
                <TeamBadge color={t.color} />
                <input type="color" className="absolute inset-0 opacity-0 cursor-pointer" value={t.color}
                  onChange={(e) => { const teams = [...v.teams] as Group['teams']; teams[i] = { ...t, color: e.target.value }; set('teams', teams); }} />
              </label>
              <input className="field" value={t.name} maxLength={20} aria-label={`Nombre equipo ${i + 1}`}
                onChange={(e) => { const teams = [...v.teams] as Group['teams']; teams[i] = { ...t, name: e.target.value }; set('teams', teams); }} />
            </div>
          ))}
        </div>
        <div>
          <span className="label">Puntos por partido</span>
          <div className="grid grid-cols-3 gap-3">
            {(['win', 'draw', 'loss'] as const).map((k) => (
              <div key={k}>
                <input type="number" min={0} max={10} className="field text-center font-bold" value={v.points[k]} aria-label={k}
                  onChange={(e) => set('points', { ...v.points, [k]: Math.max(0, Math.min(10, Number(e.target.value) || 0)) })} />
                <p className="text-[11px] text-gray-500 text-center mt-1 uppercase tracking-wider font-bold">{k === 'win' ? 'Ganar' : k === 'draw' ? 'Empatar' : 'Perder (por ir)'}</p>
              </div>
            ))}
          </div>
        </div>
      </Card>

      {!SERVER ? (
        <Card className="p-5">
          <p className="font-bold">Mails (próximamente)</p>
          <p className="text-sm text-gray-400 mt-1">La votación de la figura por mail y el recordatorio para cargar el partido se activan cuando la app esté publicada del todo. Por ahora la figura se elige a mano al cargar el partido.</p>
        </Card>
      ) : (
      <Card className="p-5 divide-y divide-white/5">
        <Toggle checked={v.votingEnabled} onChange={(b) => set('votingEnabled', b)}
          label="Votación de la figura por mail"
          hint="Al cargar un partido, a cada jugador con mail le llega un link para votar al mejor. La votación cierra sola." />
        <Toggle checked={v.remindersEnabled} onChange={(b) => set('remindersEnabled', b)}
          label="Recordatorio para cargar el partido"
          hint="Si una hora después del partido no se cargó nada, les llega un mail a los admins." />
      </Card>
      )}
    </>
  );
}
