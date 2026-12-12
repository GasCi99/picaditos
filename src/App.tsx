import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthProvider } from '@/services/auth';
import { GroupProvider } from '@/hooks/useGroup';
import AppShell from '@/components/AppShell';
import GroupLayout from '@/components/GroupLayout';
import { Empty, Spinner } from '@/components/ui';
import Landing from '@/pages/Landing';
import CreateGroup from '@/pages/CreateGroup';
import JoinGroup from '@/pages/JoinGroup';
import GroupHome from '@/pages/group/Home';
import Table from '@/pages/group/Table';
import History from '@/pages/group/History';
import MatchDetail from '@/pages/group/MatchDetail';
import Players from '@/pages/group/Players';
import PlayerProfile from '@/pages/group/PlayerProfile';
import LoadMatch from '@/pages/group/LoadMatch';
import Settings from '@/pages/group/Settings';
import Vote from '@/pages/group/Vote';
import TeamBuilder from '@/pages/group/TeamBuilder';
import Pro from '@/pages/group/Pro';
import YearReview from '@/pages/group/YearReview';
import { Link } from 'react-router-dom';

function GroupRoutes() {
  const { slug = '' } = useParams();
  return (
    <GroupProvider
      slug={slug}
      fallback={(s) =>
        s.status === 'loading' ? (
          <Spinner />
        ) : (
          <div className="max-w-md mx-auto pt-16">
            <Empty title={s.status === 'notfound' ? 'No existe ese grupo' : 'No pudimos cargar el grupo'}>
              {s.status === 'error' ? s.message : 'Revisá el link o pedile uno nuevo a quien te lo pasó.'}
              <div className="mt-4"><Link className="text-primary font-bold" to="/">Ir al inicio</Link></div>
            </Empty>
          </div>
        )
      }
    >
      <Routes>
        <Route element={<GroupLayout />}>
          <Route index element={<GroupHome />} />
          <Route path="tabla" element={<Table />} />
          <Route path="historial" element={<History />} />
          <Route path="partido/:matchId" element={<MatchDetail />} />
          <Route path="jugadores" element={<Players />} />
          <Route path="jugador/:playerId" element={<PlayerProfile />} />
          <Route path="cargar" element={<LoadMatch />} />
          <Route path="cargar/:matchId" element={<LoadMatch />} />
          <Route path="ajustes" element={<Settings />} />
          <Route path="votar/:matchId" element={<Vote />} />
          <Route path="equipos" element={<TeamBuilder />} />
          <Route path="plan" element={<Pro />} />
          <Route path="pro" element={<Pro />} />
          <Route path="resumen/:year" element={<YearReview />} />
          <Route path="*" element={<Navigate to="." replace />} />
        </Route>
      </Routes>
    </GroupProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Toaster position="top-center" theme="dark" richColors />
      <BrowserRouter>
        <AppShell>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/crear" element={<CreateGroup />} />
            <Route path="/unirse/:groupId/:code" element={<JoinGroup />} />
            <Route path="/g/:slug/*" element={<GroupRoutes />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppShell>
      </BrowserRouter>
    </AuthProvider>
  );
}
