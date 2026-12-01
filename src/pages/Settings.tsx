import { Loader2, Save, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { SUPABASE_URL } from '../lib/supabase';
import { updateFamilySettings } from '../services/familyService';
import { uploadFileToSupabase } from '../services/storageService';
import type { FamilySettings } from '../types/family';
import { isSafeHttpUrl } from '../utils/formatters';
import { DEFAULT_GENERATION_LABELS } from '../utils/kinship';

interface SettingsProps {
  settings: FamilySettings | null;
  onDataChanged: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export function Settings({ settings, onDataChanged, onNotify }: SettingsProps) {
  const [familyName, setFamilyName] = useState('Silsilah Keluarga Besar');
  const [description, setDescription] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [logoLoadError, setLogoLoadError] = useState(false);
  const [accessMode, setAccessMode] = useState<'public' | 'private'>('public');
  const [generationLabels, setGenerationLabels] = useState<Record<string, string>>(
    DEFAULT_GENERATION_LABELS
  );
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!settings) return;
    setFamilyName(settings.family_name || 'Silsilah Keluarga Besar');
    setDescription(settings.description || '');
    setLogoUrl(settings.logo_url || '');
    setLogoLoadError(false);
    setAccessMode(settings.access_mode || 'public');
    setGenerationLabels({
      ...DEFAULT_GENERATION_LABELS,
      ...(settings.generation_labels || {}),
    });
  }, [settings]);

  const handleUploadLogo = async (e: ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.target;
    const file = inputEl.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const { url } = await uploadFileToSupabase('family-photos', file, 'logo');
      await updateFamilySettings(settings?.id || null, {
        family_name: familyName.trim() || settings?.family_name || 'Silsilah Keluarga Besar',
        logo_url: url,
      });
      setLogoUrl(url);
      setLogoLoadError(false);
      onDataChanged();
      onNotify('success', 'Logo / lambang keluarga berhasil diunggah dan disimpan ke database.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal mengunggah logo.');
    } finally {
      inputEl.value = '';
      setUploadingLogo(false);
    }
  };

  const handleRemoveLogo = async () => {
    if (!logoUrl) return;
    setUploadingLogo(true);
    try {
      await updateFamilySettings(settings?.id || null, {
        family_name: familyName.trim() || settings?.family_name || 'Silsilah Keluarga Besar',
        logo_url: null,
      });
      setLogoUrl('');
      setLogoLoadError(false);
      onDataChanged();
      onNotify('info', 'Logo keluarga berhasil dihapus.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menghapus logo.');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!familyName.trim()) {
      onNotify('error', 'Nama keluarga tidak boleh kosong.');
      return;
    }
    setSaving(true);
    try {
      await updateFamilySettings(settings?.id || null, {
        family_name: familyName.trim(),
        description: description.trim() || null,
        logo_url: logoUrl.trim() || null,
        access_mode: accessMode,
        generation_labels: generationLabels,
      });
      onNotify('success', 'Pengaturan silsilah keluarga berhasil disimpan.');
      onDataChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h2 className="font-serif text-xl font-semibold text-[#1B3B2B]">
          Pengaturan Silsilah & Keamanan Database
        </h2>
        <p className="text-xs text-[#526058]">
          Atur identitas keluarga besar, label generasi, serta panduan mode akses RLS Supabase.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="space-y-5 rounded-xl border border-[#E4DFD5] bg-white p-6"
      >
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <div className="flex flex-col items-center gap-2 sm:w-36 shrink-0">
            <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-xl border border-[#DCD5C9] bg-[#FAF7F0]">
              {isSafeHttpUrl(logoUrl) && !logoLoadError ? (
                <img
                  src={logoUrl}
                  alt="Logo Keluarga"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoLoadError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="font-serif text-xs text-[#6D7B72]">Lambang</span>
              )}
            </div>
            <label
              className={`inline-flex items-center gap-1.5 rounded-lg border border-[#DCD5C9] px-3 py-1.5 text-xs font-medium text-[#1B3B2B] transition-colors ${
                uploadingLogo
                  ? 'cursor-not-allowed opacity-60 bg-[#F3EFE6]'
                  : 'cursor-pointer hover:bg-[#F3EFE6]'
              }`}
            >
              {uploadingLogo ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              <span>{uploadingLogo ? 'Mengunggah...' : 'Unggah Logo'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                disabled={uploadingLogo}
                onChange={handleUploadLogo}
                className="hidden"
              />
            </label>
            {logoUrl && (
              <button
                type="button"
                disabled={uploadingLogo || saving}
                onClick={handleRemoveLogo}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#9A342B] hover:underline disabled:opacity-50"
              >
                <Trash2 className="h-3 w-3" />
                <span>Hapus Logo</span>
              </button>
            )}
          </div>

          <div className="flex-1 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#34423A]">
                Nama Keluarga / Bani *
              </label>
              <input
                type="text"
                required
                value={familyName}
                onChange={(e) => setFamilyName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3.5 py-2 text-sm focus:border-[#1B3B2B] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#34423A]">
                Deskripsi / Sejarah Singkat Keluarga
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3.5 py-2 text-sm focus:border-[#1B3B2B] focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="border-t border-[#EFEBE3] pt-5">
          <h3 className="text-xs font-semibold tracking-wide text-[#7A5C43]">
            Label Generasi Kustom
          </h3>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {['1', '2', '3', '4', '5', '6'].map((num) => (
              <div key={num}>
                <label className="block text-xs font-medium text-[#526058]">
                  Generasi {num}
                </label>
                <input
                  type="text"
                  value={generationLabels[num] || ''}
                  onChange={(e) =>
                    setGenerationLabels((prev) => ({ ...prev, [num]: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3 py-1.5 text-xs focus:border-[#1B3B2B] focus:outline-none"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end border-t border-[#EFEBE3] pt-4">
          <button
            type="submit"
            disabled={saving || uploadingLogo}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1B3B2B] px-5 py-2 text-xs font-medium text-white hover:bg-[#132B1F] disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            <span>Simpan Pengaturan</span>
          </button>
        </div>
      </form>

      {/* Supabase RLS & Security Information */}
      <section className="rounded-xl border border-[#E4DFD5] bg-white p-6 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-[#1B3B2B]" />
          <h3 className="font-serif text-base font-semibold text-[#1B3B2B]">
            Kebijakan Akses Row Level Security (RLS) Supabase
          </h3>
        </div>
        <p className="text-xs leading-relaxed text-[#526058]">
          Aplikasi terhubung secara realtime ke <span className="font-mono text-[#1A241E]">{SUPABASE_URL}</span> (siap untuk produksi Vercel pada{' '}
          <span className="font-mono text-[#1A241E]">https://silsilah-keluarga-pro-edition.vercel.app</span>). Pastikan Environment Variables{' '}
          <span className="font-mono text-[#1A241E]">VITE_SUPABASE_URL</span> dan{' '}
          <span className="font-mono text-[#1A241E]">VITE_SUPABASE_ANON_KEY</span> terpasang di Vercel serta skrip{' '}
          <span className="font-mono text-[#1A241E]">supabase/migrations/001_family_tree_schema.sql</span> telah dijalankan di Supabase SQL Editor.
        </p>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
          <div className="rounded-lg border border-[#EAE5DC] bg-[#FAF7F0] p-4">
            <p className="font-semibold text-[#1B3B2B]">1. Mode Publik (Akses Langsung Keluarga)</p>
            <p className="mt-1 text-[#526058] leading-relaxed">
              Memberikan izin SELECT, INSERT, UPDATE, dan DELETE kepada role anon tanpa layar login. Cocok untuk lingkup privat keluarga yang tidak dipublikasikan terbuka ke internet.
            </p>
          </div>
          <div className="rounded-lg border border-[#EAE5DC] bg-[#FAF7F0] p-4">
            <p className="font-semibold text-[#7A5C43]">2. Mode Privat (Direkomendasikan untuk Online)</p>
            <p className="mt-1 text-[#526058] leading-relaxed">
              Membatasi akses langsung anon pada tabel & Storage dan memindahkan operasi mutasi ke Supabase Edge Functions / backend privat tanpa mengekspos Service Role Key ke frontend.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
