import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, Plus, Users } from 'lucide-react';
import { toast } from 'sonner';
import { useGroup } from '@/hooks/useGroup';
import { addPlayer, deletePlayer, subscribeContacts, updatePlayer } from '@/services/db';
import { Avatar, Button, Card, Empty, Modal, PageTitle, Toggle } from '@/components/ui';
import { computeTable } from '@/lib/stats';
import { POSITIONS, type Player } from '@/lib/types';
import { errorMessage } from '@/lib/utils';

interface Draft { name: string; position: Player['position']; photoUrl: string; regular: boolean; email: string }
const emptyDraft: Draft = { name: '', position: '', photoUrl: '', regular: true, email: '' };

export default function Players() {
  const { group, players, matches, isAdmin, base } = useGroup();
  const [contacts, setContacts] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<Player | 'new' | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [saving, setSaving] = useState(false);

  useEffect(() => (isAdmin ? subscribeContacts(group.id, setContacts) : undefined), [isAdmin, group.id]);

  const season = new Date().getFullYear();
  const stats = useMemo(() => {
    const rows = computeTable(matches.filter((m) => m.date.startsWith(String(season))), players, group.points);
    return new Map(rows.map((r) => [r.playerId, r]));
  }, [matches, players, group.points, season]);

  const open = (p: Player | 'new') => {
    setEditing(p);
    setDraft(p === 'new' ? emptyDraft : {
      name: p.name, position: p.position ?? '', photoUrl: p.photoUrl ?? '', regular: p.regular, email: contacts[p.id] ?? '',
    });
  };

  const save = async () => {
    if (!draft.name.trim()) return;
    const dup = players.find((p) => p.name.toLowerCase() === draft.name.trim().toLowerCase() && (editing === 'new' || p.id !== editing?.id));
    if (dup) return toast.error('Ya hay un jugador con ese nombre');
    if (draft.email && !/^\S+@\S+\.\S+$/.test(draft.email.trim())) return toast.error('El mail no parece válido');
    setSaving(true);
    try {
      const data = { name: draft.name.trim(), position: draft.position, photoUrl: draft.photoUrl.trim(), regular: draft.regular };
      if (editing === 'new') await addPlayer(group.id, data, draft.email);
      else if (editing) await updatePlayer(group.id, editing.id, data, draft.email);
      toast.success('Guardado');
      setEditing(null);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!editing || editing === 'new') return;
    const played = matches.some((m) => m.teamA.includes(editing.id) || m.teamB.includes(editing.id));
    if (!confirm(played
      ? `${editing.name} jugó partidos. Si lo borrás, desaparece de la tabla y en los partidos aparece como "Jugador borrado". ¿Seguro?`
      : `¿Borrar a ${editing.name}?`)) return;
    try {
      await deletePlayer(group.id, editing.id);
      setEditing(null);
      toast.success('Jugador borrado');
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const section = (title: string, list: Player[]) =>
    list.length > 0 && (
      <section>
        <p className="eyebrow text-gray-500 mb-3">{title} · {list.length}</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {list.map((p) => {
            const s = stats.get(p.id);
            return (
              <Card key={p.id} className="p-4 flex flex-col items-center text-center relative group">
                <Link to={`${base}/jugador/${p.id}`} className="flex flex-col items-center w-full">
                  <Avatar name={p.name} src={p.photoUrl} size={64} />
                  <p className="font-black mt-3 truncate w-full">{p.name}</p>
                  <p className="text-[10px] uppercase tracking-widest text-gray-500 font-bold mt-0.5 h-4">{p.position}</p>
                  <div className="flex gap-4 mt-3 text-xs">
                    <span><b className="text-white tabular-nums">{s?.pj ?? 0}</b> <span className="text-gray-500">PJ</span></span>
                    <span><b className="text-primary tabular-nums">{s?.points ?? 0}</b> <span className="text-gray-500">PTS</span></span>
                  </div>
                </Link>
                {isAdmin && (
                  <button onClick={() => open(p)} className="mt-3 text-xs text-gray-400 hover:text-white flex items-center gap-1">
                    {contacts[p.id] ? <Mail size={11} className="text-primary" /> : null} Editar
                  </button>
                )}
              </Card>
            );
          })}
        </div>
      </section>
    );

  return (
    <div>
      <PageTitle title="Jugadores" subtitle={`Estadísticas ${season}`}
        action={isAdmin && <Button onClick={() => open('new')}><Plus size={16} /> <span className="hidden sm:inline">Nuevo</span></Button>} />
      {isAdmin && players.length > 0 && (
        <p className="text-xs text-gray-500 -mt-3 mb-6">
          {Object.keys(contacts).length} de {players.length} con mail para votar la figura. Los mails solo los ven los admins.
        </p>
      )}
      {players.length === 0 ? (
        <Empty icon={<Users size={32} />} title="Todavía no hay jugadores">{isAdmin && 'Agregalos con el botón “Nuevo”.'}</Empty>
      ) : (
        <div className="space-y-8">
          {section('Plantel', players.filter((p) => p.regular))}
          {section('Invitados', players.filter((p) => !p.regular))}
        </div>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? 'Nuevo jugador' : 'Editar jugador'}>
        <div className="space-y-4">
          <div className="flex justify-center"><Avatar name={draft.name || '?'} src={draft.photoUrl || undefined} size={72} /></div>
          <div>
            <label className="label" htmlFor="pname">Nombre o apodo</label>
            <input id="pname" className="field" maxLength={40} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} autoFocus />
          </div>
          <div>
            <label className="label" htmlFor="pemail">Mail (para votar la figura)</label>
            <input id="pemail" type="email" className="field" placeholder="opcional" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} />
            <p className="text-[11px] text-gray-500 mt-1">Si el jugador se une al grupo y dice quién es, se usa el mail de su cuenta.</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="ppos">Posición</label>
              <select id="ppos" className="field" value={draft.position} onChange={(e) => setDraft({ ...draft, position: e.target.value as Player['position'] })}>
                <option value="">—</option>
                {POSITIONS.map((p) => <option key={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="pphoto">Foto (link)</label>
              <input id="pphoto" className="field" placeholder="https://…" value={draft.photoUrl} onChange={(e) => setDraft({ ...draft, photoUrl: e.target.value })} />
            </div>
          </div>
          <Toggle checked={draft.regular} onChange={(b) => setDraft({ ...draft, regular: b })} label="Del plantel" hint="Desactivalo para invitados que vienen cada tanto." />
          <Button className="w-full" onClick={save} loading={saving} disabled={!draft.name.trim()}>Guardar</Button>
          {editing !== 'new' && <Button variant="danger" className="w-full" onClick={remove}>Borrar jugador</Button>}
        </div>
      </Modal>
    </div>
  );
}
