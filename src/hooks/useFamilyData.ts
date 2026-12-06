import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { fetchAllFamilyData, type FullFamilyDataset } from '../services/familyService';
import type { FamilyMember, FamilySettings } from '../types/family';
import { buildKinshipGraph, type KinshipGraph } from '../utils/kinship';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

const EMPTY_DATASET: FullFamilyDataset = {
  family: null,
  members: [],
  generations: [],
  relationships: [],
  guardians: [],
  marriages: [],
  events: [],
  gallery: [],
  documents: [],
  settings: null,
  activityLogs: [],
};

const REALTIME_TABLES = [
  'families',
  'family_members',
  'family_generations',
  'family_relationships',
  'family_guardians',
  'family_marriages',
  'family_events',
  'family_event_members',
  'family_gallery',
  'family_gallery_members',
  'family_documents',
  'family_settings',
  'family_activity_logs',
] as const;

export function useFamilyData(activeFamilyId: string | null) {
  const [data, setData] = useState<FullFamilyDataset>(EMPTY_DATASET);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const realtimeSubscribedRef = useRef<boolean>(false);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const broadcastChannelRef = useRef<ReturnType<NonNullable<typeof supabase>['channel']> | null>(null);

  const notify = useCallback((type: ToastMessage['type'], message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshData = useCallback(
    async (silent = false, broadcastPing = false) => {
      if (!isSupabaseConfigured) {
        setLoading(false);
        setError('Konfigurasi VITE_SUPABASE_ANON_KEY belum ditemukan di environment.');
        return;
      }

      if (!activeFamilyId) {
        setData(EMPTY_DATASET);
        setLoading(false);
        setError(null);
        return;
      }

      if (!silent) setLoading(true);
      try {
        const fresh = await fetchAllFamilyData(activeFamilyId);
        setData(fresh);
        setError(null);

        if (broadcastPing && broadcastChannelRef.current) {
          broadcastChannelRef.current.send({
            type: 'broadcast',
            event: 'family_updated',
            payload: { familyId: activeFamilyId, ts: Date.now() },
          });
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal memuat data keluarga dari Supabase.';
        setError(msg);
      } finally {
        setLoading(false);
      }
    },
    [activeFamilyId]
  );

  const scheduleSilentRefresh = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null;
      refreshData(true, false);
    }, 250);
  }, [refreshData]);

  useEffect(() => {
    refreshData(false, false);
  }, [refreshData]);

  // Real-time synchronization scoped strictly by activeFamilyId
  useEffect(() => {
    if (!supabase || !isSupabaseConfigured || !activeFamilyId) return;

    const channel = supabase.channel(`family-tree-sync-${activeFamilyId}`);
    broadcastChannelRef.current = channel;

    channel.on('broadcast', { event: 'family_updated' }, () => {
      scheduleSilentRefresh();
    });

    for (const table of REALTIME_TABLES) {
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table },
        () => {
          scheduleSilentRefresh();
        }
      );
    }

    channel.subscribe((status) => {
      realtimeSubscribedRef.current = status === 'SUBSCRIBED';
      if (status === 'SUBSCRIBED') {
        scheduleSilentRefresh();
      }
    });

    const handleVisibilityOrOnline = () => {
      if (document.visibilityState === 'visible') {
        scheduleSilentRefresh();
      }
    };

    window.addEventListener('focus', handleVisibilityOrOnline);
    window.addEventListener('online', handleVisibilityOrOnline);
    document.addEventListener('visibilitychange', handleVisibilityOrOnline);

    // Periodic sync fallback so RLS-protected private updates stay fresh across browsers
    const fallbackTimer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        refreshData(true, false);
      }
    }, 15000);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      clearInterval(fallbackTimer);
      window.removeEventListener('focus', handleVisibilityOrOnline);
      window.removeEventListener('online', handleVisibilityOrOnline);
      document.removeEventListener('visibilitychange', handleVisibilityOrOnline);
      realtimeSubscribedRef.current = false;
      broadcastChannelRef.current = null;
      supabase?.removeChannel(channel);
    };
  }, [activeFamilyId, refreshData, scheduleSilentRefresh]);

  const upsertMemberInState = useCallback((savedMember: FamilyMember) => {
    setData((prev) => {
      const exists = prev.members.some((m) => m.id === savedMember.id);
      const nextMembers = exists
        ? prev.members.map((m) => (m.id === savedMember.id ? savedMember : m))
        : [...prev.members, savedMember];
      nextMembers.sort((a, b) => {
        if (!a.birth_date && !b.birth_date) return a.full_name.localeCompare(b.full_name);
        if (!a.birth_date) return 1;
        if (!b.birth_date) return -1;
        return a.birth_date.localeCompare(b.birth_date);
      });
      return {
        ...prev,
        members: nextMembers,
      };
    });
  }, []);

  const updateSettingsInState = useCallback((savedSettings: FamilySettings) => {
    setData((prev) => ({
      ...prev,
      settings: savedSettings,
    }));
  }, []);

  const kinshipGraph: KinshipGraph = useMemo(
    () => buildKinshipGraph(data.members, data.relationships, data.marriages, data.guardians),
    [data.members, data.relationships, data.marriages, data.guardians]
  );

  return {
    ...data,
    kinshipGraph,
    loading,
    error,
    toasts,
    notify,
    dismissToast,
    refreshData,
    upsertMemberInState,
    updateSettingsInState,
  };
}
