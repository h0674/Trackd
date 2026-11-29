import { createContext, useCallback, useContext, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from './AuthContext';
import type {
  AlbumSummary,
  ExternalAlbumSearchItem,
  GlobalChartSong,
} from '../types';
import { AddToListModal } from '../components/lists/AddToListModal';

export type AddToListTarget =
  | { type: 'album'; album: AlbumSummary; defaultNote?: string }
  | { type: 'external'; item: ExternalAlbumSearchItem; defaultNote?: string }
  | { type: 'chartSong'; song: GlobalChartSong; defaultNote?: string };

interface AddToListContextValue {
  openAddToList: (target: AddToListTarget) => void;
}

const AddToListContext = createContext<AddToListContextValue | undefined>(undefined);

export function AddToListProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [target, setTarget] = useState<AddToListTarget | null>(null);

  const openAddToList = useCallback(
    (nextTarget: AddToListTarget) => {
      if (!user) {
        toast.info('Sign in to add tracks and albums to a list');
        navigate('/login');
        return;
      }
      setTarget(nextTarget);
    },
    [user, navigate]
  );

  return (
    <AddToListContext.Provider value={{ openAddToList }}>
      {children}
      <AddToListModal target={target} onClose={() => setTarget(null)} />
    </AddToListContext.Provider>
  );
}

export function useAddToList() {
  const ctx = useContext(AddToListContext);
  if (!ctx) {
    throw new Error('useAddToList must be used inside AddToListProvider');
  }
  return ctx;
}
