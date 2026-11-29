import { useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthProvider } from './context/AuthContext';
import { AddToListProvider } from './context/AddToListContext';
import { Navbar } from './components/layout/Navbar';
import { LogListenModal } from './components/diary/LogListenModal';
import type { AlbumSummary } from './types';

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
import { ModerationPage } from './pages/ModerationPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';

function AppShell() {
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [logInitialAlbum, setLogInitialAlbum] = useState<AlbumSummary | null>(
    null
  );

  const openLogForAlbum = (album?: AlbumSummary) => {
    setLogInitialAlbum(album ?? null);
    setLogModalOpen(true);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#0A0A0E] text-[#F5F3EE]">
      <Navbar onOpenLogModal={() => openLogForAlbum()} />
      <main className="flex-1">
        <Routes>
          <Route
            path="/"
            element={<HomePage onLogAlbum={(a) => openLogForAlbum(a)} />}
          />
          <Route path="/albums" element={<AlbumsPage />} />
          <Route
            path="/albums/:slug"
            element={<AlbumDetailPage onLogAlbum={(a) => openLogForAlbum(a)} />}
          />
          <Route path="/charts" element={<ChartsPage />} />
          <Route path="/explore" element={<ExplorePage />} />
          <Route path="/u/:username" element={<ProfilePage />} />
          <Route path="/lists" element={<ListsPage />} />
          <Route path="/lists/new" element={<ListEditorPage />} />
          <Route path="/lists/:slug" element={<ListDetailPage />} />
          <Route path="/community" element={<CommunityPage />} />
          <Route path="/moderation" element={<ModerationPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Routes>
      </main>

      <footer className="mt-16 border-t border-[#242433] bg-[#121219] py-6 text-center text-xs text-[#8D8A9B]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <span className="font-display font-bold text-[#FF3D5A]">TRACKD</span> · Song &amp; Album Ratings, Curated Lists &amp; Charts
        </div>
      </footer>

      <LogListenModal
        open={logModalOpen}
        initialAlbum={logInitialAlbum}
        onClose={() => setLogModalOpen(false)}
        onSaved={() => {}}
      />
      <Toaster theme="dark" position="bottom-right" richColors />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AddToListProvider>
          <AppShell />
        </AddToListProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
