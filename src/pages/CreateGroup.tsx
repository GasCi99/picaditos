import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '@/services/auth';
import { createGroup, isSlugTaken } from '@/services/db';
import { Button, Card, Spinner } from '@/components/ui';
import { GroupFields, defaultGroupFields, type GroupFieldsValue } from '@/components/GroupFields';
import { errorMessage, slugify } from '@/lib/utils';

export default function CreateGroup() {
  const { user, loading, signIn } = useAuth();
  const nav = useNavigate();
  const [v, setV] = useState<GroupFieldsValue>(defaultGroupFields);
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [slugTaken, setSlugTaken] = useState(false);
  const [playersText, setPlayersText] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (!slugEdited) setSlug(slugify(v.name)); }, [v.name, slugEdited]);
  useEffect(() => {
    if (slug.length < 3) return setSlugTaken(false);
    const t = setTimeout(() => isSlugTaken(slug).then(setSlugTaken).catch(() => {}), 350);
    return () => clearTimeout(t);
  }, [slug]);

  if (loading) return <Spinner />;
  if (!user)
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-black">Creá tu grupo</h1>
        <p className="text-gray-400 mt-2">Entrá con tu cuenta de Google para crear el grupo y ser su administrador.</p>
        <Button className="mt-6" onClick={() => signIn().catch((e) => toast.error(errorMessage(e)))}>Entrar con Google</Button>
      </div>
    );

  const slugValid = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(slug);
  const canSave = v.name.trim().length > 1 && slugValid && !slugTaken && v.schedule.days.length > 0;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    setSaving(true);
    try {
      if (await isSlugTaken(slug)) { setSlugTaken(true); throw new Error('Ese link ya está en uso, elegí otro.'); }
      await createGroup(user, { ...v, name: v.name.trim(), slug }, playersText.split(/[\n,]+/));
      toast.success('¡Grupo creado!');
      nav(`/g/${slug}`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="max-w-2xl mx-auto px-4 py-10 space-y-5">
      <div>
        <p className="eyebrow text-primary">Nuevo grupo</p>
        <h1 className="text-3xl font-black tracking-tight mt-1">Armá tu picadito</h1>
      </div>

      <Card className="p-5 space-y-5">
        <div>
          <label className="label" htmlFor="name">Nombre del grupo</label>
          <input id="name" className="field" placeholder="Ej: Fútbol de los martes" value={v.name} maxLength={60}
            onChange={(e) => setV({ ...v, name: e.target.value })} autoFocus />
        </div>
        <div>
          <label className="label" htmlFor="slug">Link del grupo</label>
          <div className="flex items-center field p-0 overflow-hidden">
            <span className="pl-4 text-gray-500 text-sm whitespace-nowrap">{location.host}/g/</span>
            <input id="slug" className="bg-transparent flex-1 py-3 pr-4 outline-none min-w-0" value={slug}
              onChange={(e) => { setSlugEdited(true); setSlug(slugify(e.target.value)); }} />
          </div>
          {slugTaken && <p className="text-xs text-red-400 mt-1.5">Ese link ya está en uso.</p>}
          {!slugValid && slug.length > 0 && <p className="text-xs text-gray-500 mt-1.5">Mínimo 3 caracteres: letras, números y guiones.</p>}
        </div>
      </Card>

      <GroupFields value={v} onChange={setV} />

      <Card className="p-5">
        <label className="label" htmlFor="players">Jugadores (opcional)</label>
        <textarea id="players" className="field min-h-32" placeholder={'Uno por línea o separados por coma\nJuan\nPedro\nNacho'}
          value={playersText} onChange={(e) => setPlayersText(e.target.value)} />
        <p className="text-xs text-gray-500 mt-2">Después podés agregar más, ponerles foto, mail y posición.</p>
      </Card>

      <Button type="submit" className="w-full py-4 text-base" loading={saving} disabled={!canSave}>Crear grupo</Button>
    </form>
  );
}
