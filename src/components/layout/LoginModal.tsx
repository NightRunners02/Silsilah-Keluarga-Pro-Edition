import { KeyRound, Loader2, Lock, ShieldCheck, Users, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { AuthUserSession, Family } from '../../types/family';

interface LoginModalProps {
  open: boolean;
  hasAdmin: boolean;
  families: Family[];
  activeFamilyId: string | null;
  currentSession: AuthUserSession | null;
  onClose: () => void;
  onClaimAdmin: (input: { password: string; email?: string; fullName?: string }) => Promise<AuthUserSession>;
  onLogin: (input: {
    loginMode: 'admin' | 'family';
    password: string;
    identifier?: string;
    familyId?: string | null;
  }) => Promise<AuthUserSession>;
  onSuccessNotify: (msg: string) => void;
}

export function LoginModal({
  open,
  hasAdmin,
  families,
  activeFamilyId,
  currentSession,
  onClose,
  onClaimAdmin,
  onLogin,
  onSuccessNotify,
}: LoginModalProps) {
  const [tab, setTab] = useState<'admin' | 'family' | 'claim'>('admin');
  const [emailOrUsername, setEmailOrUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('Administrator Utama');
  const [selectedFamilyId, setSelectedFamilyId] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setPassword('');
    setConfirmPassword('');
    setEmailOrUsername('');
    setTab(!hasAdmin ? 'claim' : 'admin');
    setSelectedFamilyId(activeFamilyId || families[0]?.id || '');
  }, [open, hasAdmin, activeFamilyId, families]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!password) {
      setErrorMsg('Kata sandi wajib diisi.');
      return;
    }

    if (tab === 'claim') {
      if (password.length < 6) {
        setErrorMsg('Kata sandi Admin minimal 6 karakter.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Konfirmasi kata sandi tidak cocok.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (tab === 'claim') {
        await onClaimAdmin({
          password,
          email: emailOrUsername.trim() || undefined,
          fullName: fullName.trim() || 'Administrator Utama',
        });
        onSuccessNotify('Akun Admin berhasil dibuat dan aktif.');
        onClose();
      } else if (tab === 'admin') {
        const user = await onLogin({
          loginMode: 'admin',
          password,
          identifier: emailOrUsername.trim() || undefined,
          familyId: activeFamilyId || families[0]?.id || null,
        });
        onSuccessNotify(`Berhasil masuk sebagai Admin (${user.full_name}).`);
        onClose();
      } else {
        if (!selectedFamilyId) {
          setErrorMsg('Pilih pohon keluarga terlebih dahulu.');
          setSubmitting(false);
          return;
        }
        const user = await onLogin({
          loginMode: 'family',
          password,
          identifier: emailOrUsername.trim() || undefined,
          familyId: selectedFamilyId,
        });
        const roleName = user.role === 'kepala_keluarga' ? 'Kepala Keluarga' : 'Anggota';
        onSuccessNotify(`Berhasil masuk sebagai ${roleName} (${user.full_name}).`);
        onClose();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal melakukan autentikasi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#101A15]/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#E4DFD5] bg-white shadow-2xl dark:border-[#2B3D33] dark:bg-[#15201A]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E4DFD5] bg-[#FAF7F0] px-5 py-4 dark:border-[#26372E] dark:bg-[#19271F]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1B3B2B] text-white dark:bg-[#2C5A43]">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-serif text-base font-semibold text-[#1B3B2B] dark:text-[#EDF3EF]">
                {!hasAdmin && tab === 'claim' ? 'Aktivasi Admin Pertama' : 'Akses Akun & Peran'}
              </h2>
              <p className="text-[11px] text-[#526058] dark:text-[#9CB0A4]">
                {currentSession?.role === 'admin'
                  ? 'Sesi Admin aktif'
                  : currentSession?.role === 'kepala_keluarga'
                  ? `Kepala Keluarga · ${currentSession.full_name}`
                  : currentSession?.role === 'anggota'
                  ? `Anggota · ${currentSession.full_name}`
                  : 'Mode Baca · Masuk untuk mengelola data'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#526058] hover:bg-[#EAE3D5] dark:text-[#9CB0A4] dark:hover:bg-[#25372D]"
            aria-label="Tutup dialog login"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Role Tabs */}
        <div className="border-b border-[#EFEBE3] bg-[#FCFBF8] px-5 py-2.5 dark:border-[#24342B] dark:bg-[#121C17]">
          <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-[#EFEBE3] p-1 dark:bg-[#1D2B24]">
            {!hasAdmin ? (
              <button
                type="button"
                onClick={() => setTab('claim')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  tab === 'claim'
                    ? 'bg-[#1B3B2B] text-white dark:bg-[#2E5D46]'
                    : 'text-[#49574F] dark:text-[#B1C2B8]'
                }`}
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>Atur Admin Awal</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setTab('admin')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  tab === 'admin'
                    ? 'bg-[#1B3B2B] text-white dark:bg-[#2E5D46]'
                    : 'text-[#49574F] dark:text-[#B1C2B8]'
                }`}
              >
                <Lock className="h-3.5 w-3.5" />
                <span>Login Admin</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setTab('family')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                tab === 'family'
                  ? 'bg-[#1B3B2B] text-white dark:bg-[#2E5D46]'
                  : 'text-[#49574F] dark:text-[#B1C2B8]'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>Kepala / Anggota</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {errorMsg && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800 dark:border-red-900/50 dark:bg-red-950/50 dark:text-red-200">
              {errorMsg}
            </div>
          )}

          {tab === 'claim' && (
            <div className="space-y-3">
              <div className="rounded-lg border border-[#DCD5C9] bg-[#FAF7F0] p-3 text-xs text-[#49574F] dark:border-[#2C3E34] dark:bg-[#1B2A22] dark:text-[#B9CBC0]">
                Belum ada kata sandi Admin yang terdaftar di database. Buat kata sandi Admin sekarang untuk mengaktifkan Dashboard Admin.
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#34423A] dark:text-[#D5E1DA]">
                  Nama Admin
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-sm text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                />
              </div>
            </div>
          )}

          {tab === 'family' && (
            <div>
              <label className="block text-xs font-semibold text-[#34423A] dark:text-[#D5E1DA]">
                Pilih Pohon Keluarga *
              </label>
              <select
                required
                value={selectedFamilyId}
                onChange={(e) => setSelectedFamilyId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-sm text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
              >
                <option value="">Pilih keluarga...</option>
                {families.map((fam) => (
                  <option key={fam.id} value={fam.id}>
                    {fam.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#34423A] dark:text-[#D5E1DA]">
              {tab === 'family' ? 'Email / Username (Opsional)' : 'Email Admin (Opsional)'}
            </label>
            <input
              type="text"
              value={emailOrUsername}
              onChange={(e) => setEmailOrUsername(e.target.value)}
              placeholder={
                tab === 'family'
                  ? 'Kosongkan jika langsung memakai kata sandi keluarga'
                  : 'Opsional — boleh dikosongkan'
              }
              autoComplete="username"
              className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-sm text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#34423A] dark:text-[#D5E1DA]">
              Kata Sandi *
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={tab === 'claim' ? 'Minimal 6 karakter' : 'Masukkan kata sandi'}
              autoComplete={tab === 'claim' ? 'new-password' : 'current-password'}
              className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-sm text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
            />
          </div>

          {tab === 'claim' && (
            <div>
              <label className="block text-xs font-semibold text-[#34423A] dark:text-[#D5E1DA]">
                Konfirmasi Kata Sandi Admin *
              </label>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Ulangi kata sandi"
                autoComplete="new-password"
                className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-sm text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
              />
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#DCD5C9] px-4 py-2 text-xs font-medium text-[#34423A] hover:bg-[#F3EFE6] dark:border-[#2F4237] dark:text-[#D5E1DA] dark:hover:bg-[#1E2C24]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B3B2B] px-5 py-2 text-xs font-medium text-white hover:bg-[#132B1F] disabled:opacity-50 dark:bg-[#2E5D46] dark:hover:bg-[#387054]"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>
                {tab === 'claim'
                  ? 'Aktifkan Admin'
                  : tab === 'admin'
                  ? 'Masuk sebagai Admin'
                  : 'Masuk ke Keluarga'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
