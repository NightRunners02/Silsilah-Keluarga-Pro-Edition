import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { fetchAllFamilyData, type FullFamilyDataset } from '../services/familyService';
import { buildKinshipGraph, type KinshipGraph } from '../utils/kinship';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

const EMPTY_DATASET: FullFamilyDataset = {
  members: [],
  relationships: [],
  marriages: [],
  events: [],
  gallery: [],
  documents: [],
  settings: null,
  activityLogs: [],
};

const REALTIME_TABLES = [
  'family_members',
  'family_relationships',
  'family_marriages',
  'family_events',
  'family_event_members',
  'family_gallery',
  'family_gallery_members',
  'family_documents',
  'family_settings',
  'family_activity_logs',
] as const;

export function useFamilyData() {
  const [data, setData] = useState<FullFamilyDataset>(EMPTY_DATASET);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const realtimeSubscribedRef = useRef<boolean>(false);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  const refreshData = useCallback(async (silent = false) => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      setError('Konfigurasi VITE_SUPABASE_ANON_KEY belum ditemukan di environment.');
      return;
    }

    if (!silent) setLoading(true);
    try {
      const fresh = await fetchAllFamilyData();
      setData(fresh);
      setError(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memuat data keluarga dari Supabase.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  const scheduleSilentRefresh = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null;
      refreshData(true);
    }, 250);
  }, [refreshData]);

  useEffect(() => {
    refreshData(false);
  }, [refreshData]);

  // Real-time synchronization via Supabase Realtime across all Vercel clients & tabs
  useEffect(() => {
    if (!supabase || !isSupabaseConfigured) return;

    const channel = supabase.channel('family-tree-realtime');

    for (const table of REALTIME_TABLES) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table }, () => {
        scheduleSilentRefresh();
      });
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

    // Fallback sync when tab is visible if WebSocket connection is temporarily interrupted
    const fallbackTimer = setInterval(() => {
      if (document.visibilityState === 'visible' && !realtimeSubscribedRef.current) {
        refreshData(true);
      }
    }, 20000);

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
      supabase?.removeChannel(channel);
    };
  }, [refreshData, scheduleSilentRefresh]);

  const kinshipGraph: KinshipGraph = useMemo(
    () => buildKinshipGraph(data.members, data.relationships, data.marriages),
    [data.members, data.relationships, data.marriages]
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
  };
}
