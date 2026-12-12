import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Copy, Crown, Download, Lock, LogOut, RefreshCw, Shield, Trash2, UserMinus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { downloadText, matchesToCsv } from '@/lib/csv';
import { toast } from 'sonner';
import { useGroup } from '@/hooks/useGroup';
import { useAuth } from '@/services/auth';
import {
  deleteGroup, getInviteCode, leaveGroup, linkMeToPlayer, regenerateInviteCode, removeMember, setAdmin, subscribeMembers, updateGroup,
} from '@/services/db';
import { Avatar, Button, Card, PageTitle } from '@/components/ui';
import { GroupFields, type GroupFieldsValue } from '@/components/GroupFields';
import type { Member } from '@/lib/types';
import { cn, errorMessage } from '@/lib/utils';

const ROLE = { owner: 'Dueño', admin: 'Admin', member: 'Miembro' } as const;

function InviteCard() {
  const { group } = useGroup();
  const [code, setCode] = useState<string | null>(null);
  useEffect(() => { getInviteCode(group.id).then(setCode).catch(() => setCode(null)); }, [group.id]);
  const link = code ? `${location.origin}/unirse/${group.id}/${code}` : '';
  const wa = `https://wa.me/?text=${encodeURIComponent(`Sumate a ${group.name} en Picaditos: ${link}`)}`;

  return (
    <Card className="p-5">
      <p className="font-bold">Invitar al grupo</p>
      <p className="text-sm text-gray-400 mt-1">Con este link se unen como miembros: pueden votar y decir qué jugador son. Para ver la tabla alcanza con el link del grupo.</p>
      <div className="flex gap-2 mt-4">
        <input readOnly className="field text-sm text-gray-400" value={link || 'Cargando…'} onFocus={(e) => e.target.select()} />
        <Button variant="outline" className="px-3" disabled={!link} aria-label="Copiar"
          onClick={() => navigator.clipboard.writeText(link).then(() => toast.success('Link copiado'))}><Copy size={16} /></Button>
      </div>
      <div className="flex flex-wrap gap-2 mt-3">
        <a href={wa} target="_blank" rel="noreferrer"><Button disabled={!link}>Mandar por WhatsApp</Button></a>
        <Button variant="ghost" className="text-xs" onClick={() => confirm('El link anterior deja de funcionar. ¿Generar uno nuevo?') &&
          regenerateInviteCode(group.id).then((c) => { setCode(c); toast.success('Link nuevo generado'); }).catch((e) => toast.error(errorMessage(e)))}>
          <RefreshCw size={14} /> Generar link nuevo
        </Button>
      </div>
    </Card>
  );
}

function MembersCard() {
  const { group, isOwner } = useGroup();
  const { user } = useAuth();
  const [members, setMembers] = useState<Member[]>([]);
  useEffect(() => subscribeMembers(group.id, setMembers), [group.id]);
  const order = { owner: 0, admin: 1, member: 2 };

  const act = (fn: () => Promise<void>, ok: string) => fn().then(() => toast.success(ok)).catch((e) => toast.error(errorMessage(e)));

  return (
    <Card className="p-5">
      <p className="font-bold">Miembros · {members.length}</p>
      <p className="text-sm text-gray-400 mt-1">
        {isOwner ? 'Como dueño, podés nombrar admins: ellos también cargan y editan partidos y jugadores.' : 'Solo el dueño del grupo puede nombrar admins.'}
      </p>
      <ul className="mt-4 divide-y divide-white/5">
        {[...members].sort((a, b) => order[a.role] - order[b.role]).map((m) => (
          <li key={m.uid} className="flex items-center gap-3 py-3">
            <Avatar name={m.displayName} src={m.photoURL} size={36} />
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-sm truncate">{m.displayName}{m.uid === user?.uid && <span className="text-gray-500"> (vos)</span>}</p>
              <p className="text-xs text-gray-500 truncate">{m.email}</p>
            </div>
            <span className={cn('text-[10px] font-black uppercase tracking-widest flex items-center gap-1',
              m.role === 'owner' ? 'text-accent' : m.role === 'admin' ? 'text-primary' : 'text-gray-500')}>
              {m.role === 'owner' ? <Crown size={11} /> : m.role === 'admin' ? <Shield size={11} /> : null}{ROLE[m.role]}
            </span>
            {isOwner && m.role !== 'owner' && (
              <div className="flex gap-1">
                <Button variant="outline" className="px-2.5 py-1.5 text-xs"
                  onClick={() => act(() => setAdmin(group.id, m.uid, m.role !== 'admin'), m.role === 'admin' ? 'Ya no es admin' : `${m.displayName} ahora es admin`)}>
                  {m.role === 'admin' ? 'Quitar admin' : 'Hacer admin'}
                </Button>
                <Button variant="ghost" className="px-2 py-1.5 text-red-400" aria-label="Sacar del grupo"
                  onClick={() => confirm(`¿Sacar a ${m.displayName} del grupo?`) && act(() => removeMember(group.id, m.uid), 'Miembro eliminado')}>
                  <UserMinus size={15} />
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function ConfigCard() {
  const { group } = useGroup();
  const pick = (): GroupFieldsValue => ({
    name: group.name, sport: group.sport, teams: group.teams, points: group.points, schedule: group.schedule,
    winRateMinPct: group.winRateMinPct, remindersEnabled: group.remindersEnabled, votingEnabled: group.votingEnabled, votingHours: group.votingHours,
  });
  const [v, setV] = useState(pick);
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(v) !== JSON.stringify(pick());

  const save = async () => {
    setSaving(true);
    try {
      await updateGroup(group.id, { ...v, name: v.name.trim() || group.name });
      toast.success('Configuración guardada');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <p className="eyebrow text-gray-500 pt-4">Configuración del grupo</p>
      <Card className="p-5 grid sm:grid-cols-[1fr_auto] gap-4">
        <div>
          <label className="label" htmlFor="gname">Nombre</label>
          <input id="gname" className="field" maxLength={60} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="gvh">Votación abierta</label>
          <select id="gvh" className="field" value={v.votingHours} onChange={(e) => setV({ ...v, votingHours: Number(e.target.value) })}>
            {[12, 24, 48, 72].map((h) => <option key={h} value={h}>{h} horas</option>)}
          </select>
        </div>
      </Card>
      <GroupFields value={v} onChange={setV} />
      <Card className="p-5">
        <label className="label" htmlFor="wr">Mínimo para "mejor % de victorias"</label>
        <select id="wr" className="field" value={v.winRateMinPct} onChange={(e) => setV({ ...v, winRateMinPct: Number(e.target.value) })}>
          {[0, 25, 40, 50, 60, 75].map((x) => <option key={x} value={x}>{x === 0 ? 'Sin mínimo' : `Haber jugado el ${x}% de los partidos`}</option>)}
        </select>
      </Card>
      <div className={cn(dirty && 'sticky bottom-20 md:bottom-4 z-20')}>
        <Button className="w-full py-4" onClick={save} loading={saving} disabled={!dirty}>{dirty ? 'Guardar cambios' : 'Sin cambios'}</Button>
      </div>
    </div>
  );
}

export default function Settings() {
  const { group, member, isAdmin, isOwner, players, base, matches, pro } = useGroup();
  const { user, signIn } = useAuth();
  const exportCsv = () => {
    downloadText(matchesToCsv(matches, players, [group.teams[0].name, group.teams[1].name]), `${group.slug}-historial.csv`);
    toast.success('Historial descargado');
  };
  const nav = useNavigate();

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <PageTitle title={isAdmin ? 'Ajustes' : 'Grupo'} subtitle={group.name} />

      {!user && (
        <Card className="p-5">
          <p className="font-bold">¿Sos parte de este grupo?</p>
          <p className="text-sm text-gray-400 mt-1">Pedile el link de invitación a un admin. Si ya te uniste, entrá con tu cuenta.</p>
          <Button className="mt-4" onClick={() => signIn().catch((e) => toast.error(errorMessage(e)))}>Entrar con Google</Button>
        </Card>
      )}
      {user && !member && (
        <Card className="p-5">
          <p className="font-bold">Todavía no sos miembro</p>
          <p className="text-sm text-gray-400 mt-1">Para unirte necesitás el link de invitación que comparten los admins.</p>
        </Card>
      )}

      {member && (
        <Card className="p-5">
          <p className="font-bold">¿Cuál de los jugadores sos vos?</p>
          <p className="text-sm text-gray-400 mt-1">Así te llegan los mails para votar la figura y podés votar desde la app.</p>
          <select className="field mt-3" value={member.playerId ?? ''}
            onChange={(e) => user && linkMeToPlayer(group.id, user.uid, e.target.value || null)
              .then(() => toast.success('Guardado')).catch((err) => toast.error(errorMessage(err)))}>
            <option value="">No estoy en la lista / no juego</option>
            {players.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          {!isOwner && (
            <Button variant="ghost" className="mt-3 text-red-400 text-xs" onClick={() => user && confirm('¿Salir del grupo?') &&
              leaveGroup(user.uid, group.id).then(() => { toast.success('Saliste del grupo'); nav('/'); }).catch((e) => toast.error(errorMessage(e)))}>
              <LogOut size={14} /> Salir del grupo
            </Button>
          )}
        </Card>
      )}

      {isAdmin && <InviteCard />}
      {member && <MembersCard />}
      {isAdmin && <ConfigCard />}

      {isAdmin && (
        <Card className="p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-bold flex items-center gap-2">Exportar historial {!pro && <span className="text-[10px] font-black uppercase tracking-widest text-accent bg-accent/10 rounded px-1.5 py-0.5">Pro</span>}</p>
              <p className="text-sm text-gray-400 mt-1">Todos los partidos en un archivo para Excel o Google Sheets ({matches.length} partidos).</p>
            </div>
            {pro ? (
              <Button variant="outline" onClick={exportCsv} disabled={!matches.length}><Download size={15} /> CSV</Button>
            ) : (
              <Link to={`${base}/pro`}><Button variant="ghost"><Lock size={15} /> Ver Pro</Button></Link>
            )}
          </div>
        </Card>
      )}

      {isOwner && (
        <Card className="p-5 border-red-500/20">
          <p className="font-bold text-red-400">Borrar grupo</p>
          <p className="text-sm text-gray-400 mt-1">Se borra el grupo y deja de funcionar el link. No se puede deshacer.</p>
          <Button variant="danger" className="mt-4" onClick={async () => {
            if (prompt(`Escribí "${group.slug}" para confirmar`) !== group.slug) return;
            try { await deleteGroup(group); toast.success('Grupo borrado'); nav('/'); } catch (e) { toast.error(errorMessage(e)); }
          }}><Trash2 size={15} /> Borrar grupo</Button>
        </Card>
      )}
      <p className="text-center text-xs text-gray-600 pb-4">Link público: {location.host}{base}</p>
    </div>
  );
}
