import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AddToListProvider } from './context/AddToListContext';
import { AiAssistantProvider } from './context/AiAssistantContext';
import { Navbar } from './components/layout/Navbar';

import { LandingPage } from './pages/LandingPage';
import { HomePage } from './pages/HomePage';
import { AlbumsPage } from './pages/AlbumsPage';
import { AlbumDetailPage } from './pages/AlbumDetailPage';
import { ChartsPage } from './pages/ChartsPage';
import { ExplorePage } from './pages/ExplorePage';
import { ProfilePage } from './pages/ProfilePage';
import { ListsPage } from './pages/ListsPage';
import { ListDetailPage } from './pages/ListDetailPage';
import { ListEditorPage } from './pages/ListEditorPage';
import { CommunityPage } from './pages/CommunityPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';

function RootRoute() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="h-80 animate-pulse rounded-2xl border border-[#242433] bg-[#14141C]" />
      </div>
    );
  }

  return user ? <HomePage /> : <LandingPage />;
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="h-80 animate-pulse rounded-2xl border border-[#242433] bg-[#14141C]" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}

function AppShell() {
  return (
    <div className="flex min-h-screen flex-col bg-[#0A0A0E] text-[#F5F3EE]">
      <Navbar />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<RootRoute />} />
          <Route
            path="/albums"
            element={
              <RequireAuth>
                <AlbumsPage />
              </RequireAuth>
            }
          />
          <Route
            path="/albums/:slug"
            element={
              <RequireAuth>
                <AlbumDetailPage />
              </RequireAuth>
            }
          />
          <Route
            path="/charts"
            element={
              <RequireAuth>
                <ChartsPage />
              </RequireAuth>
            }
          />
          <Route
            path="/explore"
            element={
              <RequireAuth>
                <ExplorePage />
              </RequireAuth>
            }
          />
          <Route
            path="/u/:username"
            element={
              <RequireAuth>
                <ProfilePage />
              </RequireAuth>
            }
          />
          <Route
            path="/lists"
            element={
              <RequireAuth>
                <ListsPage />
              </RequireAuth>
            }
          />
          <Route
            path="/lists/new"
            element={
              <RequireAuth>
                <ListEditorPage />
              </RequireAuth>
            }
          />
          <Route
            path="/lists/:slug"
            element={
              <RequireAuth>
                <ListDetailPage />
              </RequireAuth>
            }
          />
          <Route
            path="/community"
            element={
              <RequireAuth>
                <CommunityPage />
              </RequireAuth>
            }
          />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Routes>
      </main>

      <footer className="mt-16 border-t border-[#242433] bg-[#121219] py-6 text-center text-xs text-[#8D8A9B]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <span className="font-display font-bold text-[#FF3D5A]">TRACKD</span> · Song &amp; Album Ratings, Curated Lists &amp; Charts
        </div>
      </footer>

      <Toaster theme="dark" position="bottom-right" richColors />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AddToListProvider>
          <AiAssistantProvider>
            <AppShell />
          </AiAssistantProvider>
        </AddToListProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
