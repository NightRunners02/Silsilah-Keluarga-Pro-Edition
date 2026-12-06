import { createClient, type SupabaseClient } from '@supabase/supabase-js';

declare const __SUPABASE_FALLBACK_URL__: string | undefined;
declare const __SUPABASE_FALLBACK_ANON_KEY__: string | undefined;

export const VERCEL_APP_URL = 'https://silsilah-keluarga-pro-edition.vercel.app';

// Token sesi hanya disimpan di memori JS (tidak pernah di localStorage/sessionStorage)
let activeSessionToken: string | null = null;

export function setSupabaseSessionToken(token: string | null): void {
  activeSessionToken = token && token.trim() ? token.trim() : null;
}

export function getSupabaseSessionToken(): string | null {
  return activeSessionToken;
}

function normalizeSupabaseUrl(url: string): string {
  return url.trim().replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
}

export const SUPABASE_URL = normalizeSupabaseUrl(
  (import.meta.env.VITE_SUPABASE_URL as string | undefined) ||
    (import.meta.env.NEXT_PUBLIC_SUPABASE_URL as string | undefined) ||
    (typeof __SUPABASE_FALLBACK_URL__ !== 'undefined' ? __SUPABASE_FALLBACK_URL__ : '') ||
    'https://nmlnpxjsdfbeidwgnrnv.supabase.co'
);

const supabaseAnonKey =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ||
  (import.meta.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string | undefined)?.trim() ||
  (typeof __SUPABASE_FALLBACK_ANON_KEY__ !== 'undefined'
    ? __SUPABASE_FALLBACK_ANON_KEY__.trim()
    : '') ||
  '';

export const isSupabaseConfigured =
  Boolean(SUPABASE_URL) &&
  Boolean(supabaseAnonKey) &&
  !supabaseAnonKey.includes('YOUR_SUPABASE_ANON_KEY');

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(SUPABASE_URL, supabaseAnonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
      db: {
        schema: 'public',
      },
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
      global: {
        headers: {
          'x-client-info': 'silsilah-keluarga-vercel',
        },
        fetch: (input: RequestInfo | URL, init?: RequestInit) => {
          const baseHeaders =
            init?.headers || (typeof Request !== 'undefined' && input instanceof Request ? input.headers : undefined);
          const headers = new Headers(baseHeaders);
          if (activeSessionToken) {
            headers.set('x-silsilah-token', activeSessionToken);
          }
          return fetch(input, { ...init, headers });
        },
      },
    })
  : null;

export function getReadableSupabaseError(err: unknown): string {
  if (!isSupabaseConfigured) {
    return 'Konfigurasi VITE_SUPABASE_ANON_KEY belum diatur pada environment aplikasi (atau Vercel Environment Variables).';
  }

  if (!err) return 'Terjadi kesalahan yang tidak diketahui.';

  const anyErr = err as { code?: string; message?: string; details?: string; hint?: string };
  const code = anyErr.code || '';
  const msg = (anyErr.message || String(err)).trim();

  if (code === '42P01' || msg.includes('Could not find the table') || msg.includes('Could not find the function')) {
    return 'Skema database multi-keluarga & RBAC belum diperbarui di Supabase. Jalankan skrip supabase/migrations/001_family_tree_schema.sql terlebih dahulu.';
  }
  if (code === '42501' || msg.toLowerCase().includes('row-level security') || msg.toLowerCase().includes('permission denied')) {
    return 'Akses ditolak: Anda tidak memiliki izin untuk mengubah data ini. Masuk sebagai Admin atau Kepala Keluarga terkait.';
  }
  if (code === '23505' || msg.toLowerCase().includes('duplicate key')) {
    return 'Data, email, username, atau relasi yang sama sudah tercatat (duplikat).';
  }
  if (code === '23503' || msg.toLowerCase().includes('foreign key')) {
    return 'Referensi keluarga atau anggota tidak valid atau sudah dihapus.';
  }
  if (msg.includes('siklus') || msg.toLowerCase().includes('cycle')) {
    return 'Relasi tidak valid: hubungan orang tua dan anak tidak boleh membentuk siklus melingkar.';
  }
  if (msg.toLowerCase().includes('failed to fetch') || msg.toLowerCase().includes('network')) {
    return 'Koneksi ke server Supabase terputus. Periksa jaringan internet Anda.';
  }

  return msg;
}
