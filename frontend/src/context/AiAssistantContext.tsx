import { createContext, useCallback, useContext, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from './AuthContext';
import type { AnalyticsFilterParams } from '../types';
import { AiAssistantDrawer } from '../components/ai/AiAssistantDrawer';

interface OpenAssistantOptions {
  filters?: AnalyticsFilterParams | null;
  filterLabel?: string | null;
  initialPrompt?: string;
}

interface AiAssistantContextValue {
  openAssistant: (options?: OpenAssistantOptions) => void;
  closeAssistant: () => void;
}

const AiAssistantContext = createContext<AiAssistantContextValue | undefined>(
  undefined
);

export function AiAssistantProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [activeFilters, setActiveFilters] =
    useState<AnalyticsFilterParams | null>(null);
  const [activeFilterLabel, setActiveFilterLabel] = useState<string | null>(
    null
  );
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);

  const openAssistant = useCallback(
    (options?: OpenAssistantOptions) => {
      if (!user) {
        toast.info('Sign in to use Trackd AI Assistant');
        navigate('/login');
        return;
      }
      if (options?.filters !== undefined) {
        setActiveFilters(options.filters);
        setActiveFilterLabel(options.filterLabel ?? null);
      }
      if (options?.initialPrompt) {
        setPendingPrompt(options.initialPrompt);
      }
      setOpen(true);
    },
    [user, navigate]
  );

  const closeAssistant = useCallback(() => {
    setOpen(false);
  }, []);

  const clearFilters = useCallback(() => {
    setActiveFilters(null);
    setActiveFilterLabel(null);
  }, []);

  const consumePendingPrompt = useCallback(() => {
    setPendingPrompt(null);
  }, []);

  return (
    <AiAssistantContext.Provider value={{ openAssistant, closeAssistant }}>
      {children}
      <AiAssistantDrawer
        open={open}
        onClose={closeAssistant}
        onOpen={() => openAssistant()}
        activeFilters={activeFilters}
        activeFilterLabel={activeFilterLabel}
        onClearFilters={clearFilters}
        pendingPrompt={pendingPrompt}
        onConsumePendingPrompt={consumePendingPrompt}
      />
    </AiAssistantContext.Provider>
  );
}

export function useAiAssistant() {
  const ctx = useContext(AiAssistantContext);
  if (!ctx) {
    throw new Error('useAiAssistant must be used inside AiAssistantProvider');
  }
  return ctx;
}
