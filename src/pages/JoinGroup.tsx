import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { toast } from 'sonner';
import { db } from '@/firebase';
import { useAuth } from '@/services/auth';
import { joinGroup } from '@/services/db';
import { Button, Card, Spinner } from '@/components/ui';
import type { Group } from '@/lib/types';
import { errorMessage } from '@/lib/utils';

export default function JoinGroup() {
  const { groupId = '', code = '' } = useParams();
  const { user, loading, signIn } = useAuth();
  const nav = useNavigate();
  const [group, setGroup] = useState<Group | null | undefined>(undefined);
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    getDoc(doc(db, 'groups', groupId))
      .then((s) => setGroup(s.exists() ? ({ id: s.id, ...s.data() } as Group) : null))
      .catch(() => setGroup(null));
  }, [groupId]);

  if (loading || group === undefined) return <Spinner />;
  if (!group) return <div className="max-w-md mx-auto px-4 py-16 text-center text-gray-400">Este link de invitación no es válido.</div>;

  const join = async () => {
    setJoining(true);
    try {
      const u = user ?? (await signIn());
      await joinGroup(u, group.id, code);
      toast.success(`¡Ya sos parte de ${group.name}!`);
      nav(`/g/${group.slug}/ajustes`);
    } catch (e) {
      const msg = errorMessage(e);
      toast.error(msg.includes('permiso') ? 'El link de invitación venció o no es válido. Pedí uno nuevo.' : msg);
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <Card className="p-8 text-center" glow>
        <div className="text-5xl mb-4">⚽</div>
        <p className="eyebrow text-primary">Te invitaron a</p>
        <h1 className="text-3xl font-black tracking-tight mt-2">{group.name}</h1>
        <p className="text-sm text-gray-400 mt-3">Uniéndote podés votar la figura de cada partido y decir cuál jugador sos vos. Para ver la tabla no hace falta.</p>
        <Button className="w-full mt-6 py-4" onClick={join} loading={joining}>
          {user ? 'Unirme al grupo' : 'Entrar con Google y unirme'}
        </Button>
        <button onClick={() => nav(`/g/${group.slug}`)} className="text-sm text-gray-500 mt-4 hover:text-gray-300">Solo ver el grupo</button>
      </Card>
    </div>
  );
}
