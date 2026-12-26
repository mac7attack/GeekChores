import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch } from '../api';
import type { ThemePack, ThemeSummaryDTO, UserPublic } from '../../../shared/types';
import { GALACTIC_QUEST_FALLBACK } from '../../../shared/themes';

interface AuthStatusResponse {
  initialized: boolean;
  householdName: string;
  themeId: string;
  timezone: string;
  theme: ThemePack;
  availableThemes: ThemeSummaryDTO[];
  user: UserPublic | null;
  needsFamilyCode: boolean;
}

interface AuthContextValue {
  needsFamilyCode: boolean;
  loading: boolean;
  initialized: boolean;
  householdName: string;
  themeId: string;
  theme: ThemePack;
  availableThemes: ThemeSummaryDTO[];
  user: UserPublic | null;
  pendingCount: number;
  refreshStatus: () => Promise<void>;
  refreshPendingCount: () => Promise<void>;
  setUser: (u: UserPublic | null) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function applyThemeCssVariables(pack: ThemePack) {
  const root = document.documentElement;
  root.style.setProperty('--theme-bg-primary', pack.palette.bgPrimary);
  root.style.setProperty('--theme-bg-card', pack.palette.bgCard);
  root.style.setProperty('--theme-accent-primary', pack.palette.accentPrimary);
  root.style.setProperty('--theme-accent-secondary', pack.palette.accentSecondary);
  root.style.setProperty('--theme-accent-gold', pack.palette.accentGold);
  root.style.setProperty('--theme-glow-1', pack.palette.glow1);
  root.style.setProperty('--theme-glow-2', pack.palette.glow2);
  document.title = `${pack.terminology.appTitle} — ${pack.terminology.subtitle}`;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [initialized, setInitialized] = useState(true);
  const [householdName, setHouseholdName] = useState('Starfarer Base');
  const [themeId, setThemeId] = useState('galactic-quest');
  const [theme, setTheme] = useState<ThemePack>(GALACTIC_QUEST_FALLBACK);
  const [availableThemes, setAvailableThemes] = useState<ThemeSummaryDTO[]>([]);
  const [user, setUser] = useState<UserPublic | null>(null);
  const [needsFamilyCode, setNeedsFamilyCode] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    applyThemeCssVariables(theme);
  }, [theme]);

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
      if (data.theme) setTheme(data.theme);
      if (Array.isArray(data.availableThemes)) setAvailableThemes(data.availableThemes);
      setUser(data.user);
      setNeedsFamilyCode(data.needsFamilyCode);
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
    const onSignedOut = () => void refreshStatus();
    window.addEventListener('geekchores:signed-out', onSignedOut);
    return () => window.removeEventListener('geekchores:signed-out', onSignedOut);
  }, [refreshStatus]);

  const logout = useCallback(async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    setPendingCount(0);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        needsFamilyCode,
        loading,
        initialized,
        householdName,
        themeId,
        theme,
        availableThemes,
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
