import { useCallback, useEffect, useMemo, useState } from 'react';
import { isSupabaseConfigured, setSupabaseSessionToken } from '../lib/supabase';
import {
  claimInitialAdmin,
  getAuthBootstrapStatus,
  loginAppUser,
  logoutAppSession,
  openPublicFamilySession,
  switchAdminFamily,
} from '../services/authService';
import type { AuthUserSession, Family } from '../types/family';

export function useAuth() {
  const [session, setSession] = useState<AuthUserSession | null>(null);
  const [hasAdmin, setHasAdmin] = useState<boolean>(true);
  const [families, setFamilies] = useState<Family[]>([]);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const bootstrapAuth = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setAuthLoading(false);
      return;
    }

    setAuthLoading(true);
    try {
      const status = await getAuthBootstrapStatus();
      setHasAdmin(status.has_admin);
      setFamilies(status.families || []);
      setAuthError(null);

      // Jika belum ada sesi aktif, coba buka sesi baca publik keluarga bawaan (hanya jika diizinkan)
      setSession((prev) => prev);
      const defaultPublic =
        status.families.find((f) => f.is_default && f.allow_public_read) ||
        status.families.find((f) => f.allow_public_read) ||
        null;

      if (defaultPublic) {
        try {
          const guestRes = await openPublicFamilySession(defaultPublic.id);
          setSession(guestRes.user);
        } catch {
          // Biarkan user login jika keluarga tidak mengizinkan baca publik
        }
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal memuat status autentikasi.');
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    bootstrapAuth();
  }, [bootstrapAuth]);

  const reloadFamilies = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    try {
      const status = await getAuthBootstrapStatus();
      setHasAdmin(status.has_admin);
      setFamilies(status.families || []);
      setAuthError(null);
    } catch {
      // Non-blocking refresh
    }
  }, []);

  const handleClaimAdmin = useCallback(
    async (input: { password: string; email?: string; fullName?: string }) => {
      const res = await claimInitialAdmin(input);
      setHasAdmin(true);
      setSession(res.user);
      await reloadFamilies();
      return res.user;
    },
    [reloadFamilies]
  );

  const handleLogin = useCallback(
    async (input: {
      loginMode: 'admin' | 'family';
      password: string;
      identifier?: string;
      familyId?: string | null;
    }) => {
      const res = await loginAppUser(input);
      setSession(res.user);
      await reloadFamilies();
      return res.user;
    },
    [reloadFamilies]
  );

  const handleSwitchFamily = useCallback(
    async (familyId: string) => {
      if (session?.role === 'admin') {
        const updated = await switchAdminFamily(familyId);
        setSession(updated);
        return updated;
      }
      const res = await openPublicFamilySession(familyId);
      setSession(res.user);
      return res.user;
    },
    [session?.role]
  );

  const handleLogout = useCallback(async () => {
    await logoutAppSession();
    setSupabaseSessionToken(null);
    setSession(null);
    const defaultPublic =
      families.find((f) => f.is_default && f.allow_public_read) ||
      families.find((f) => f.allow_public_read) ||
      null;
    if (defaultPublic) {
      try {
        const guestRes = await openPublicFamilySession(defaultPublic.id);
        setSession(guestRes.user);
      } catch {
        setSession(null);
      }
    }
  }, [families]);

  const activeFamilyId = session?.family_id || null;
  const activeFamily = useMemo(
    () => families.find((f) => f.id === activeFamilyId) || null,
    [families, activeFamilyId]
  );

  const role = session?.role || 'guest_viewer';
  const isAdmin = role === 'admin';
  const isFamilyHead = role === 'kepala_keluarga';
  const isAuthenticatedUser = role === 'admin' || role === 'kepala_keluarga' || role === 'anggota';
  const canEditFamily =
    isAdmin || (isFamilyHead && Boolean(activeFamilyId) && session?.family_id === activeFamilyId);
  const canManageSettings = isAdmin;

  return {
    session,
    hasAdmin,
    families,
    activeFamilyId,
    activeFamily,
    role,
    isAdmin,
    isFamilyHead,
    isAuthenticatedUser,
    canEditFamily,
    canManageSettings,
    authLoading,
    authError,
    bootstrapAuth,
    reloadFamilies,
    claimAdmin: handleClaimAdmin,
    login: handleLogin,
    switchFamily: handleSwitchFamily,
    logout: handleLogout,
  };
}
