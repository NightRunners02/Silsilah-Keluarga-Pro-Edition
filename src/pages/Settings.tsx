import { Loader2, Lock, Save, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { SUPABASE_URL } from '../lib/supabase';
import { updateFamilySettings } from '../services/familyService';
import { uploadFileToSupabase } from '../services/storageService';
import type { FamilySettings } from '../types/family';
import { isSafeHttpUrl } from '../utils/formatters';
import { DEFAULT_GENERATION_LABELS } from '../utils/kinship';

interface SettingsProps {
  familyId: string | null;
  canManageSettings: boolean;
  settings: FamilySettings | null;
  onSettingsUpdated?: (saved: FamilySettings) => void;
  onDataChanged: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export function Settings({
  familyId,
  canManageSettings,
  settings,
  onSettingsUpdated,
  onDataChanged,
  onNotify,
}: SettingsProps) {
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
    if (!file || !canManageSettings || !familyId) return;
    setUploadingLogo(true);
    try {
      const { url } = await uploadFileToSupabase('family-photos', file, 'logo', familyId);
      const saved = await updateFamilySettings(familyId, settings?.id || null, {
        family_name: familyName.trim() || settings?.family_name || 'Silsilah Keluarga Besar',
        logo_url: url,
      });
      setLogoUrl(url);
      setLogoLoadError(false);
      onSettingsUpdated?.(saved);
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
    if (!logoUrl || !canManageSettings || !familyId) return;
    setUploadingLogo(true);
    try {
      const saved = await updateFamilySettings(familyId, settings?.id || null, {
        family_name: familyName.trim() || settings?.family_name || 'Silsilah Keluarga Besar',
        logo_url: null,
      });
      setLogoUrl('');
      setLogoLoadError(false);
      onSettingsUpdated?.(saved);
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
    if (!canManageSettings || !familyId) return;
    if (!familyName.trim()) {
      onNotify('error', 'Nama keluarga tidak boleh kosong.');
      return;
    }

    setSaving(true);
    try {
      const saved = await updateFamilySettings(familyId, settings?.id || null, {
        family_name: familyName.trim(),
        description: description.trim() || null,
        logo_url: logoUrl.trim() || null,
        access_mode: accessMode,
        generation_labels: generationLabels,
      });
      onSettingsUpdated?.(saved);
      onNotify('success', 'Pengaturan silsilah berhasil disimpan.');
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
        <h2 className="font-serif text-xl font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
          Pengaturan Silsilah & Keamanan Database
        </h2>
        <p className="text-xs text-[#526058] dark:text-[#9CB0A4]">
          Identitas keluarga besar, label generasi, mode privasi pohon keluarga, dan kebijakan akses Row Level Security (RLS) Supabase.
        </p>
      </div>

      {!canManageSettings && (
        <div className="flex items-center gap-2.5 rounded-xl border border-[#DCD5C9] bg-[#FAF7F0] px-4 py-3 text-xs text-[#49574F] dark:border-[#2B3D33] dark:bg-[#19261F] dark:text-[#B9CBC0]">
          <Lock className="h-4 w-4 shrink-0 text-[#7A5C43] dark:text-[#D1AA89]" />
          <span>
            Hanya <strong>Admin</strong> yang dapat mengubah Pengaturan Silsilah & Keamanan Database. Anda dapat melihat konfigurasi aktif keluarga ini dalam mode baca.
          </span>
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="space-y-6 rounded-xl border border-[#E4DFD5] bg-white p-6 dark:border-[#24362C] dark:bg-[#15201A]"
      >
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <div className="flex flex-col items-center gap-2 sm:w-36 shrink-0">
            <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-xl border border-[#DCD5C9] bg-[#FAF7F0] dark:border-[#2F4237] dark:bg-[#101914]">
              {isSafeHttpUrl(logoUrl) && !logoLoadError ? (
                <img
                  src={logoUrl}
                  alt="Logo Keluarga"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoLoadError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="font-serif text-xs text-[#6D7B72] dark:text-[#92A69B]">
                  Lambang
                </span>
              )}
            </div>
            {canManageSettings && (
              <>
                <label
                  className={`inline-flex items-center gap-1.5 rounded-lg border border-[#DCD5C9] px-3 py-1.5 text-xs font-medium text-[#1B3B2B] transition-colors dark:border-[#2F4237] dark:text-[#9EDBBA] ${
                    uploadingLogo
                      ? 'cursor-not-allowed opacity-60 bg-[#F3EFE6] dark:bg-[#1E2E25]'
                      : 'cursor-pointer hover:bg-[#F3EFE6] dark:hover:bg-[#1E2E25]'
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
                    disabled={uploadingLogo || !canManageSettings}
                    onChange={handleUploadLogo}
                    className="hidden"
                  />
                </label>
                {logoUrl && (
                  <button
                    type="button"
                    disabled={uploadingLogo || saving}
                    onClick={handleRemoveLogo}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#9A342B] hover:underline disabled:opacity-50 dark:text-red-400"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Hapus Logo</span>
                  </button>
                )}
              </>
            )}
          </div>

          <div className="flex-1 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#34423A] dark:text-[#D5E1DA]">
                Nama Keluarga / Bani *
              </label>
              <input
                type="text"
                required
                disabled={!canManageSettings}
                value={familyName}
                onChange={(e) => setFamilyName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3.5 py-2 text-sm text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none disabled:bg-[#FAF7F0] disabled:text-[#526058] dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF] dark:disabled:bg-[#17221C] dark:disabled:text-[#8CA195]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#34423A] dark:text-[#D5E1DA]">
                Deskripsi / Sejarah Singkat Keluarga
              </label>
              <textarea
                rows={3}
                disabled={!canManageSettings}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3.5 py-2 text-sm text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none disabled:bg-[#FAF7F0] disabled:text-[#526058] dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF] dark:disabled:bg-[#17221C] dark:disabled:text-[#8CA195]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#34423A] dark:text-[#D5E1DA]">
                Mode Akses Pohon Keluarga Ini
              </label>
              <select
                disabled={!canManageSettings}
                value={accessMode}
                onChange={(e) => setAccessMode(e.target.value as 'public' | 'private')}
                className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3.5 py-2 text-sm text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none disabled:bg-[#FAF7F0] disabled:text-[#526058] dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF] dark:disabled:bg-[#17221C] dark:disabled:text-[#8CA195]"
              >
                <option value="public">
                  Publik (Boleh dilihat pengunjung tanpa login; edit tetap butuh Admin/Kepala)
                </option>
                <option value="private">
                  Privat (Hanya akun terdaftar keluarga ini & Admin yang dapat membaca/mengedit)
                </option>
              </select>
            </div>
          </div>
        </div>

        <div className="border-t border-[#EFEBE3] pt-5 dark:border-[#24362C]">
          <h3 className="text-xs font-semibold tracking-wide text-[#7A5C43] dark:text-[#D1AA89]">
            Label Generasi Kustom
          </h3>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {['1', '2', '3', '4', '5', '6'].map((num) => (
              <div key={num}>
                <label className="block text-xs font-medium text-[#526058] dark:text-[#9CB0A4]">
                  Generasi {num}
                </label>
                <input
                  type="text"
                  disabled={!canManageSettings}
                  value={generationLabels[num] || ''}
                  onChange={(e) =>
                    setGenerationLabels((prev) => ({ ...prev, [num]: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-xs text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none disabled:bg-[#FAF7F0] disabled:text-[#526058] dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF] dark:disabled:bg-[#17221C] dark:disabled:text-[#8CA195]"
                />
              </div>
            ))}
          </div>
        </div>

        {canManageSettings && (
          <div className="flex justify-end border-t border-[#EFEBE3] pt-4 dark:border-[#24362C]">
            <button
              type="submit"
              disabled={saving || uploadingLogo}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1B3B2B] px-5 py-2 text-xs font-medium text-white hover:bg-[#132B1F] disabled:opacity-50 dark:bg-[#2E5D46]"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>Simpan Pengaturan</span>
            </button>
          </div>
        )}
      </form>

      {/* Supabase RLS & Security Information */}
      <section className="rounded-xl border border-[#E4DFD5] bg-white p-6 space-y-3 dark:border-[#24362C] dark:bg-[#15201A]">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-[#1B3B2B] dark:text-[#7AC49A]" />
          <h3 className="font-serif text-base font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
            Kebijakan Akses Row Level Security (RLS) & Isolasi `family_id`
          </h3>
        </div>
        <p className="text-xs leading-relaxed text-[#526058] dark:text-[#9CB0A4]">
          Aplikasi terhubung secara realtime ke{' '}
          <span className="font-mono text-[#1A241E] dark:text-[#ECF1EE]">{SUPABASE_URL}</span> dan diverifikasi langsung oleh fungsi RLS PostgreSQL melalui header sesi{' '}
          <span className="font-mono text-[#1A241E] dark:text-[#ECF1EE]">x-silsilah-token</span>. Setiap data dipisahkan secara ketat menggunakan{' '}
          <span className="font-mono text-[#1A241E] dark:text-[#ECF1EE]">family_id</span>, sementara background kartu Family Tree otomatis mengikuti foto profil masing-masing anggota.
        </p>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3 text-xs">
          <div className="rounded-lg border border-[#EAE5DC] bg-[#FAF7F0] p-4 dark:border-[#283B31] dark:bg-[#1A2720]">
            <p className="font-semibold text-[#1B3B2B] dark:text-[#9EDBBA]">1. Admin Utama</p>
            <p className="mt-1 text-[#526058] dark:text-[#9CB0A4] leading-relaxed">
              Memiliki akses penuh lintas seluruh pohon keluarga, penetapan Kepala Keluarga, pengelolaan akun, struktur generasi, serta pengaturan & keamanan database.
            </p>
          </div>
          <div className="rounded-lg border border-[#EAE5DC] bg-[#FAF7F0] p-4 dark:border-[#283B31] dark:bg-[#1A2720]">
            <p className="font-semibold text-[#7A5C43] dark:text-[#D1AA89]">2. Kepala Keluarga</p>
            <p className="mt-1 text-[#526058] dark:text-[#9CB0A4] leading-relaxed">
              Dapat melihat dan mengedit anggota, relasi, pernikahan, generasi, galeri, serta timeline khusus pada pohon keluarga yang menjadi tanggung jawabnya saja.
            </p>
          </div>
          <div className="rounded-lg border border-[#EAE5DC] bg-[#FAF7F0] p-4 dark:border-[#283B31] dark:bg-[#1A2720]">
            <p className="font-semibold text-[#34423A] dark:text-[#D5E1DA]">
              3. Anggota & Pengunjung
            </p>
            <p className="mt-1 text-[#526058] dark:text-[#9CB0A4] leading-relaxed">
              Memiliki akses baca (`SELECT`) terhadap pohon keluarganya sendiri. Anggota yang tertaut ke profil pribadinya dapat mengganti foto profilnya sendiri secara mandiri.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
