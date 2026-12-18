import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ConfigMissingView } from './components/ConfigMissingView';
import { AdminRoute } from './features/auth/AdminRoute';
import { AuthProvider } from './features/auth/AuthContext';
import { isSupabaseConfigured } from './lib/supabase';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AdminGamePage } from './pages/AdminGamePage';
import { AdminLeaderboardPage } from './pages/AdminLeaderboardPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AdminQrPage } from './pages/AdminQrPage';
import { CreateGamePage } from './pages/CreateGamePage';
import { GameShellPage } from './pages/GameShellPage';
import { HomePage } from './pages/HomePage';
import { JoinGamePage } from './pages/JoinGamePage';
import { NotFoundPage } from './pages/NotFoundPage';

export function App() {
  if (!isSupabaseConfigured) {
    return <ConfigMissingView />;
  }

  return (
    <BrowserRouter>
      <AuthProvider>
        <a href="#main-content" className="visually-hidden">
          Skip to main content
        </a>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/join/:gameId" element={<JoinGamePage />} />
          <Route path="/game/:gameId" element={<GameShellPage />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route
            path="/admin"
            element={
              <AdminRoute>
                <AdminDashboardPage />
              </AdminRoute>
            }
          />
          <Route
            path="/admin/games/new"
            element={
              <AdminRoute>
                <CreateGamePage />
              </AdminRoute>
            }
          />
          <Route
            path="/admin/games/:gameId"
            element={
              <AdminRoute>
                <AdminGamePage />
              </AdminRoute>
            }
          />
          <Route
            path="/admin/games/:gameId/qr"
            element={
              <AdminRoute>
                <AdminQrPage />
              </AdminRoute>
            }
          />
          <Route
            path="/admin/games/:gameId/leaderboard"
            element={
              <AdminRoute>
                <AdminLeaderboardPage />
              </AdminRoute>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
