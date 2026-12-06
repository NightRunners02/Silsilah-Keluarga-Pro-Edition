import { AlertTriangle, Check, Copy, Database, ExternalLink, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { SUPABASE_URL, isSupabaseConfigured } from '../../lib/supabase';

interface SetupNoticeProps {
  error: string;
  onRetry: () => void;
}

const PROJECT_REF = SUPABASE_URL.replace('https://', '').split('.')[0];
const SQL_EDITOR_URL = `https://supabase.com/dashboard/project/${PROJECT_REF}/sql/new`;

const MIGRATION_GUIDE_TEXT = `-- Jalankan seluruh isi file migrasi resmi berikut di Supabase SQL Editor:
-- File: supabase/migrations/001_family_tree_schema.sql
--
-- Skrip tersebut aman & idempoten (tanpa DROP/TRUNCATE):
-- 1. Menambahkan isolasi multi-keluarga (families, family_id, family_generations)
-- 2. Menambahkan autentikasi peran Admin, Kepala Keluarga, & Anggota (bcrypt pgcrypto)
-- 3. Mengaktifkan RLS ketat per peran & per family_id di seluruh tabel + Storage`;

export function SetupNotice({ error, onRetry }: SetupNoticeProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const text = isSupabaseConfigured
      ? 'supabase/migrations/001_family_tree_schema.sql'
      : `VITE_SUPABASE_URL="${SUPABASE_URL}"\nVITE_SUPABASE_ANON_KEY="ISI_ANON_KEY_PROYEK_ANDA"`;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="mb-6 rounded-xl border border-[#D8C9B4] bg-[#FCF9F2] p-5 text-[#1A241E] dark:border-[#3A3528] dark:bg-[#1C1B16] dark:text-[#ECF1EE]">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div className="mt-0.5 rounded-lg bg-[#7A5C43]/10 p-2 text-[#7A5C43] dark:bg-[#7A5C43]/25 dark:text-[#D1AA89] shrink-0">
            {isSupabaseConfigured ? (
              <Database className="h-5 w-5" />
            ) : (
              <AlertTriangle className="h-5 w-5" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="font-serif text-base font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
              {isSupabaseConfigured
                ? 'Database Supabase Memerlukan Pembaruan Skema SQL & RLS Terbaru'
                : 'Environment Supabase Belum Terhubung'}
            </h3>
            <p className="mt-1 text-sm text-[#49574F] dark:text-[#B5C6BC]">{error}</p>
            <div className="mt-3 max-h-48 overflow-y-auto rounded-lg border border-[#E4DFD5] bg-white p-3 font-mono text-[11px] text-[#34423A] dark:border-[#2B3D33] dark:bg-[#101914] dark:text-[#D5E1DA]">
              {isSupabaseConfigured ? (
                <pre className="whitespace-pre-wrap">{MIGRATION_GUIDE_TEXT}</pre>
              ) : (
                <pre className="whitespace-pre-wrap">
                  {`1. Tambahkan environment variable di Vercel (Project Settings -> Environment Variables) atau file .env:\n   VITE_SUPABASE_URL="${SUPABASE_URL}"\n   VITE_SUPABASE_ANON_KEY="ISI_ANON_KEY_PROYEK_ANDA"\n2. Jika deploy di Vercel, lakukan Redeploy setelah menambahkan Environment Variables.\n3. Jalankan skrip SQL terpadu di supabase/migrations/001_family_tree_schema.sql pada Supabase SQL Editor.`}
                </pre>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-2 rounded-lg border border-[#D5CEC2] bg-white px-3.5 py-2 text-xs font-medium text-[#1A241E] transition-colors hover:bg-[#F3EFE6] dark:border-[#2F4237] dark:bg-[#18261F] dark:text-[#D5E1DA] dark:hover:bg-[#22342B] whitespace-nowrap shrink-0"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-[#1B3B2B] dark:text-[#7AC49A]" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copied
              ? 'Tersalin'
              : isSupabaseConfigured
              ? 'Salin Path Migrasi SQL'
              : 'Salin Format .env'}
          </button>

          {isSupabaseConfigured && (
            <a
              href={SQL_EDITOR_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D5CEC2] bg-white px-3.5 py-2 text-xs font-medium text-[#7A5C43] transition-colors hover:bg-[#F3EFE6] dark:border-[#2F4237] dark:bg-[#18261F] dark:text-[#D1AA89] dark:hover:bg-[#22342B] whitespace-nowrap shrink-0"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Buka SQL Editor</span>
            </a>
          )}

          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1B3B2B] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#142D20] dark:bg-[#2E5D46] whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Muat Ulang Koneksi
          </button>
        </div>
      </div>
    </div>
  );
}
