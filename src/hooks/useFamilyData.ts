import { useCallback, useEffect, useMemo, useState } from 'react';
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

export function useFamilyData() {
  const [data, setData] = useState<FullFamilyDataset>(EMPTY_DATASET);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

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

  useEffect(() => {
    refreshData(false);
  }, [refreshData]);

  // Real-time synchronization via Supabase Realtime
  useEffect(() => {
    if (!supabase || !isSupabaseConfigured) return;

    const channel = supabase
      .channel('family-tree-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'family_members' }, () => {
        refreshData(true);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'family_relationships' }, () => {
        refreshData(true);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'family_marriages' }, () => {
        refreshData(true);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'family_events' }, () => {
        refreshData(true);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'family_gallery' }, () => {
        refreshData(true);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'family_documents' }, () => {
        refreshData(true);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'family_settings' }, () => {
        refreshData(true);
      })
      .subscribe();

    return () => {
      supabase?.removeChannel(channel);
    };
  }, [refreshData]);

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
