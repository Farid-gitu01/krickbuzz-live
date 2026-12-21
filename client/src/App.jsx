import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { RequireAdmin } from './components/auth/RequireAdmin.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { MainLayout } from './layouts/MainLayout.jsx';
import { AdminDashboardPage } from './pages/AdminDashboardPage.jsx';
import { AskMatchPage } from './pages/AskMatchPage.jsx';
import { FixturesPage } from './pages/FixturesPage.jsx';
import { HomePage } from './pages/HomePage.jsx';
import { LeaderboardPage } from './pages/LeaderboardPage.jsx';
import { LiveMatchesPage } from './pages/LiveMatchesPage.jsx';
import { MatchCentrePage } from './pages/MatchCentrePage.jsx';
import { MyMatchesPage } from './pages/MyMatchesPage.jsx';
import { PredictionsPage } from './pages/PredictionsPage.jsx';
import { ProfilePage } from './pages/ProfilePage.jsx';
import { SettingsPage } from './pages/SettingsPage.jsx';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<MainLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/live-matches" element={<LiveMatchesPage />} />
            <Route path="/matches/:id" element={<MatchCentrePage />} />
            <Route path="/my-matches" element={<MyMatchesPage />} />
            <Route path="/fixtures" element={<FixturesPage />} />
            <Route path="/leaderboard" element={<LeaderboardPage />} />
            <Route path="/predictions" element={<PredictionsPage />} />
            <Route path="/ask-match" element={<AskMatchPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route
              path="/admin"
              element={
                <RequireAdmin>
                  <AdminDashboardPage />
                </RequireAdmin>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
