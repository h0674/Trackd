import { useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthProvider } from './context/AuthContext';
import { Navbar } from './components/layout/Navbar';
import { LogListenModal } from './components/diary/LogListenModal';
import type { AlbumSummary } from './types';

import { HomePage } from './pages/HomePage';
import { AlbumsPage } from './pages/AlbumsPage';
import { AlbumDetailPage } from './pages/AlbumDetailPage';
import { ChartsPage } from './pages/ChartsPage';
import { ProfilePage } from './pages/ProfilePage';
import { DiaryPage } from './pages/DiaryPage';
import { ListsPage } from './pages/ListsPage';
import { ListDetailPage } from './pages/ListDetailPage';
import { ListEditorPage } from './pages/ListEditorPage';
import { CommunityPage } from './pages/CommunityPage';
import { SubmitAlbumPage } from './pages/SubmitAlbumPage';
import { ModerationPage } from './pages/ModerationPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';

function AppShell() {
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [logInitialAlbum, setLogInitialAlbum] = useState<AlbumSummary | null>(
    null
  );
  const [diaryRefreshKey, setDiaryRefreshKey] = useState(0);

  const openLogForAlbum = (album?: AlbumSummary) => {
    setLogInitialAlbum(album ?? null);
    setLogModalOpen(true);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#0E0E11] text-[#F3EFE6]">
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
          <Route path="/u/:username" element={<ProfilePage />} />
          <Route
            path="/diary"
            element={
              <DiaryPage
                onOpenLogModal={() => openLogForAlbum()}
                refreshKey={diaryRefreshKey}
              />
            }
          />
          <Route path="/lists" element={<ListsPage />} />
          <Route path="/lists/new" element={<ListEditorPage />} />
          <Route path="/lists/:slug" element={<ListDetailPage />} />
          <Route path="/community" element={<CommunityPage />} />
          <Route path="/submit" element={<SubmitAlbumPage />} />
          <Route path="/moderation" element={<ModerationPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Routes>
      </main>

      <footer className="mt-16 border-t border-[#2A2A34] bg-[#16161B]/60 py-6 text-center text-xs text-[#767169]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          TRACKD · Human-Curated Music Ratings, Listening Diary &amp; Live Metadata
        </div>
      </footer>

      <LogListenModal
        open={logModalOpen}
        initialAlbum={logInitialAlbum}
        onClose={() => setLogModalOpen(false)}
        onSaved={() => setDiaryRefreshKey((k) => k + 1)}
      />
      <Toaster theme="dark" position="bottom-right" richColors />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </BrowserRouter>
  );
}
