import { useState } from 'react';
import { ClipboardPaste, Star, Wand2 } from 'lucide-react';
import { toast } from 'sonner';
import { useGroup } from '@/hooks/useGroup';
import { addPlayersBulk } from '@/services/db';
import { matchName, norm, parsePastedMatch, type PastedMatch } from '@/lib/paste';
import { Button, Modal } from './ui';
import { cn, errorMessage } from '@/lib/utils';

export interface PasteResult {
  date: string | null;
  teamA: string[];
  teamB: string[];
  goals: Record<string, number>;
  scoreA: number | null;
  scoreB: number | null;
  motm: string | null;
}

interface Row { team: 0 | 1; name: string; goals: number; choice: string /* playerId o "new" */; kind: 'exact' | 'fuzzy' | 'new' }

export default function PasteMatch({ open, onClose, onApply }: { open: boolean; onClose: () => void; onApply: (r: PasteResult) => void }) {
  const { group, players, playersById } = useGroup();
  const [text, setText] = useState('');
  const [parsed, setParsed] = useState<PastedMatch | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [saving, setSaving] = useState(false);
  const [ta, tb] = group.teams;

  const example = `${ta.name} 5: Juan 2, Pedro, Nacho (3)
${tb.name} 3: Lucas x2, Tomi ⚽, Beto
Figura: Nacho
Fecha: ${new Date().getDate()}/${new Date().getMonth() + 1}`;

  const read = () => {
    const p = parsePastedMatch(text, [ta.name, tb.name]);
    setParsed(p);
    const used = new Set<string>();
    const toRows = (es: PastedMatch['teamA'], team: 0 | 1): Row[] =>
      es.map((e) => {
        const m = matchName(e.name, players);
        const choice = m.playerId && !used.has(m.playerId) ? m.playerId : 'new';
        if (choice !== 'new') used.add(choice);
        return { team, name: e.name, goals: e.goals, choice, kind: choice === 'new' ? 'new' : m.kind };
      });
    setRows([...toRows(p.teamA, 0), ...toRows(p.teamB, 1)]);
  };

  const apply = async () => {
    if (!parsed) return;
    setSaving(true);
    try {
      // Crea como invitados a los que no están
      const newRows = rows.filter((r) => r.choice === 'new');
      const newIds = newRows.length ? await addPlayersBulk(group.id, newRows.map((r) => r.name), false) : [];
      const idOf = new Map<Row, string>();
      rows.forEach((r) => idOf.set(r, r.choice === 'new' ? newIds[newRows.indexOf(r)] : r.choice));
      const teamA = [...new Set(rows.filter((r) => r.team === 0).map((r) => idOf.get(r)!))];
      const teamB = [...new Set(rows.filter((r) => r.team === 1).map((r) => idOf.get(r)!))].filter((id) => !teamA.includes(id));
      const goals: Record<string, number> = {};
      rows.forEach((r) => { if (r.goals) goals[idOf.get(r)!] = (goals[idOf.get(r)!] || 0) + r.goals; });
      let motm: string | null = null;
      if (parsed.motm) {
        const r = rows.find((x) => norm(x.name) === norm(parsed.motm!)) ?? rows.find((x) => matchName(parsed.motm!, [{ id: 'x', name: x.name }]).playerId);
        motm = r ? idOf.get(r)! : matchName(parsed.motm, players).playerId;
      }
      onApply({ date: parsed.date, teamA, teamB, goals, scoreA: parsed.scoreA, scoreB: parsed.scoreB, motm });
      if (newRows.length) toast.success(`${newRows.length} jugador${newRows.length > 1 ? 'es nuevos agregados' : ' nuevo agregado'} como invitado`);
      setParsed(null); setText(''); onClose();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const setRow = (i: number, patch: Partial<Row>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  return (
    <Modal open={open} onClose={onClose} title="Pegar el partido">
      {!parsed ? (
        <div className="space-y-3">
          <p className="text-sm text-gray-400">Copiá el mensaje del grupo de WhatsApp (o escribilo como te salga) y pegalo acá. Entiende listas numeradas, goles como “2”, “(2)”, “x2” o ⚽⚽, la figura y la fecha.</p>
          <textarea className="field min-h-48 font-mono text-sm" value={text} onChange={(e) => setText(e.target.value)} placeholder={example} autoFocus />
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={async () => {
              try { const t = await navigator.clipboard.readText(); if (t) setText(t); } catch { toast.info('Mantené apretado el cuadro y elegí "Pegar"'); }
            }}><ClipboardPaste size={16} /> Pegar</Button>
            <Button variant="ghost" onClick={() => setText(example)}>Ver ejemplo</Button>
          </div>
          <Button className="w-full" disabled={!text.trim()} onClick={read}><Wand2 size={16} /> Leer partido</Button>
        </div>
      ) : (
        <div className="space-y-4">
          {parsed.warnings.map((w) => <p key={w} className="text-xs text-accent">{w}</p>)}
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-400">
            <span>Resultado: <b className="text-white">{parsed.scoreA ?? '?'} - {parsed.scoreB ?? '?'}</b></span>
            {parsed.date && <span>Fecha: <b className="text-white">{parsed.date.split('-').reverse().join('/')}</b></span>}
            {parsed.motm && <span className="flex items-center gap-1"><Star size={13} className="text-accent" /> <b className="text-white">{parsed.motm}</b></span>}
          </div>
          {[0, 1].map((t) => (
            <div key={t}>
              <p className="eyebrow text-gray-500 mb-2">{group.teams[t].name}</p>
              <ul className="space-y-1.5">
                {rows.map((r, i) => r.team !== t ? null : (
                  <li key={i} className="flex items-center gap-2 text-sm">
                    <span className={cn('w-5 text-center font-black', r.choice === 'new' ? 'text-primary' : r.kind === 'fuzzy' ? 'text-accent' : 'text-gray-500')}
                      title={r.choice === 'new' ? 'Nuevo' : r.kind === 'fuzzy' ? 'Parecido: revisalo' : 'Encontrado'}>
                      {r.choice === 'new' ? '+' : r.kind === 'fuzzy' ? '≈' : '✓'}
                    </span>
                    <span className="w-16 sm:w-24 shrink-0 truncate text-gray-400 text-xs sm:text-sm">{r.name}</span>
                    <select className="field py-1.5 px-2 text-sm flex-1 min-w-0" value={r.choice} onChange={(e) => setRow(i, { choice: e.target.value, kind: 'exact' })}>
                      <option value="new">+ Nuevo invitado: {r.name}</option>
                      {players.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                    <input type="number" min={0} max={30} className="field w-14 shrink-0 py-1.5 px-2 text-center" value={r.goals} aria-label="Goles"
                      onChange={(e) => setRow(i, { goals: Math.max(0, Number(e.target.value) || 0) })} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <p className="text-[11px] text-gray-500">
            ✓ encontrado · <span className="text-accent">≈ parecido (revisalo)</span> · <span className="text-primary">+ se agrega como invitado</span>
            {rows.some((r) => r.choice !== 'new' && r.kind === 'fuzzy') && ` · Ej: "${rows.find((r) => r.kind === 'fuzzy')?.name}" → ${playersById.get(rows.find((r) => r.kind === 'fuzzy')!.choice)?.name}`}
          </p>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => setParsed(null)}>Volver</Button>
            <Button className="flex-1" onClick={apply} loading={saving} disabled={!rows.length}>Usar estos datos</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
