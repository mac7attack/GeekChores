import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch } from '../api';
import type { UserPublic } from '../../../shared/types';
import { getTheme, type ThemeDefinition } from '../../../shared/themes';

interface AuthStatusResponse {
  initialized: boolean;
  householdName: string;
  themeId: string;
  timezone: string;
  user: UserPublic | null;
}

interface AuthContextValue {
  loading: boolean;
  initialized: boolean;
  householdName: string;
  themeId: string;
  theme: ThemeDefinition;
  user: UserPublic | null;
  pendingCount: number;
  refreshStatus: () => Promise<void>;
  refreshPendingCount: () => Promise<void>;
  setUser: (u: UserPublic | null) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [initialized, setInitialized] = useState(true);
  const [householdName, setHouseholdName] = useState('Starfarer Base');
  const [themeId, setThemeId] = useState('galactic-quest');
  const [user, setUser] = useState<UserPublic | null>(null);
  const [pendingCount, setPendingCount] = useState(0);

  const refreshPendingCount = useCallback(async () => {
    try {
      const [compRes, shopRes] = await Promise.all([
        apiFetch<{ completions: { id: number }[] }>('/api/chores/completions?status=pending'),
        apiFetch<{ redemptions: { status: string }[] }>('/api/shop'),
      ]);
      const pendingRedemptions = shopRes.redemptions.filter((r) => r.status === 'pending').length;
      setPendingCount(compRes.completions.length + pendingRedemptions);
    } catch {
      setPendingCount(0);
    }
  }, []);

  const refreshStatus = useCallback(async () => {
    try {
      const data = await apiFetch<AuthStatusResponse>('/api/auth/status');
      setInitialized(data.initialized);
      setHouseholdName(data.householdName);
      setThemeId(data.themeId);
      setUser(data.user);
      if (data.user && (data.user.role === 'admin' || data.user.role === 'adult')) {
        void refreshPendingCount();
      } else {
        setPendingCount(0);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [refreshPendingCount]);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  const logout = useCallback(async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    setPendingCount(0);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        loading,
        initialized,
        householdName,
        themeId,
        theme: getTheme(themeId),
        user,
        pendingCount,
        refreshStatus,
        refreshPendingCount,
        setUser,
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
