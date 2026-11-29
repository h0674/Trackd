import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiFetch, getStoredToken, setStoredToken } from '../lib/api';
import type { UserSummary } from '../types';

interface AuthContextValue {
  user: UserSummary | null;
  loading: boolean;
  pendingModerationCount: number;
  refreshUser: () => Promise<void>;
  refreshModerationCount: () => Promise<void>;
  login: (identifier: string, password: string) => Promise<UserSummary>;
  register: (payload: {
    username: string;
    email: string;
    password: string;
    displayName: string;
  }) => Promise<UserSummary>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [pendingModerationCount, setPendingModerationCount] = useState(0);

  const refreshModerationCount = useCallback(async () => {
    try {
      const data = await apiFetch<{ pendingCount: number }>('/api/moderation/stats');
      setPendingModerationCount(data.pendingCount ?? 0);
    } catch {
      setPendingModerationCount(0);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setPendingModerationCount(0);
      setLoading(false);
      return;
    }

    try {
      const data = await apiFetch<{ user: UserSummary }>('/api/auth/me');
      setUser(data.user);
      if (data.user.role === 'moderator') {
        await refreshModerationCount();
      } else {
        setPendingModerationCount(0);
      }
    } catch {
      setStoredToken(null);
      setUser(null);
      setPendingModerationCount(0);
    } finally {
      setLoading(false);
    }
  }, [refreshModerationCount]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (identifier: string, password: string) => {
    const data = await apiFetch<{ token: string; user: UserSummary }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
    setStoredToken(data.token);
    await refreshUser();
    return data.user;
  };

  const register = async (payload: {
    username: string;
    email: string;
    password: string;
    displayName: string;
  }) => {
    const data = await apiFetch<{ token: string; user: UserSummary }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setStoredToken(data.token);
    await refreshUser();
    return data.user;
  };

  const logout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setStoredToken(null);
    setUser(null);
    setPendingModerationCount(0);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        pendingModerationCount,
        refreshUser,
        refreshModerationCount,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
