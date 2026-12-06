import {
  Check,
  Crown,
  Edit3,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  Plus,
  Shield,
  Trash2,
  Trees,
  UserPlus,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  adminAssignFamilyHead,
  adminChangeOwnPassword,
  adminCreateFamily,
  adminDeleteFamily,
  adminDeleteUser,
  adminListUsers,
  adminUpdateFamily,
  adminUpsertUser,
} from '../services/authService';
import { fetchFamilyMembersByFamily } from '../services/familyService';
import type { AppUser, Family, FamilyMember } from '../types/family';

interface AdminDashboardProps {
  families: Family[];
  activeFamilyId: string | null;
  activeFamilyMembers: FamilyMember[];
  onSwitchFamily: (familyId: string) => Promise<void>;
  onFamiliesUpdated: () => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export function AdminDashboard({
  families,
  activeFamilyId,
  activeFamilyMembers,
  onSwitchFamily,
  onFamiliesUpdated,
  onNotify,
}: AdminDashboardProps) {
  const [users, setUsers] = useState<AppUser[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);

  // Create / Edit Family Form
  const [editingFamilyId, setEditingFamilyId] = useState<string | null>(null);
  const [famName, setFamName] = useState('');
  const [famDesc, setFamDesc] = useState('');
  const [famPublic, setFamPublic] = useState(true);
  const [savingFamily, setSavingFamily] = useState(false);

  // Assign Head Form
  const [headFamilyId, setHeadFamilyId] = useState<string>(activeFamilyId || '');
  const [headMemberId, setHeadMemberId] = useState<string>('');
  const [headUserId, setHeadUserId] = useState<string>('');
  const [savingHead, setSavingHead] = useState(false);

  // User Management Form
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<'kepala_keluarga' | 'anggota' | 'admin'>('kepala_keluarga');
  const [userFamilyId, setUserFamilyId] = useState<string>(activeFamilyId || '');
  const [userMemberId, setUserMemberId] = useState<string>('');
  const [familyMembersForUser, setFamilyMembersForUser] = useState<FamilyMember[]>(activeFamilyMembers);
  const [loadingFamilyMembers, setLoadingFamilyMembers] = useState(false);
  const [userFullName, setUserFullName] = useState('');
  const [userUsername, setUserUsername] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [userPassword, setUserPassword] = useState('');
  const [userActive, setUserActive] = useState(true);
  const [savingUser, setSavingUser] = useState(false);

  // Admin Own Credential Form
  const [curAdminPass, setCurAdminPass] = useState('');
  const [newAdminPass, setNewAdminPass] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [savingAdminPass, setSavingAdminPass] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoadingUsers(true);
    try {
      const list = await adminListUsers();
      setUsers(list);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memuat daftar pengguna.');
    } finally {
      setLoadingUsers(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    if (activeFamilyId) {
      setHeadFamilyId(activeFamilyId);
      setUserFamilyId((prev) => prev || activeFamilyId);
    }
  }, [activeFamilyId]);

  useEffect(() => {
    if (userRole === 'admin' || !userFamilyId) {
      setFamilyMembersForUser([]);
      return;
    }
    if (userFamilyId === activeFamilyId) {
      setFamilyMembersForUser(activeFamilyMembers);
      return;
    }

    let cancelled = false;
    setLoadingFamilyMembers(true);
    fetchFamilyMembersByFamily(userFamilyId)
      .then((list) => {
        if (!cancelled) setFamilyMembersForUser(list);
      })
      .catch(() => {
        if (!cancelled) setFamilyMembersForUser([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingFamilyMembers(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userRole, userFamilyId, activeFamilyId, activeFamilyMembers]);

  const handleSaveFamily = async (e: FormEvent) => {
    e.preventDefault();
    if (!famName.trim()) return;
    setSavingFamily(true);
    try {
      if (editingFamilyId) {
        await adminUpdateFamily({
          familyId: editingFamilyId,
          name: famName.trim(),
          description: famDesc.trim() || null,
          allowPublicRead: famPublic,
        });
        onNotify('success', 'Data pohon keluarga berhasil diperbarui.');
      } else {
        const created = await adminCreateFamily({
          name: famName.trim(),
          description: famDesc.trim() || null,
          allowPublicRead: famPublic,
        });
        onNotify('success', `Keluarga "${created.name}" berhasil ditambahkan.`);
      }
      setEditingFamilyId(null);
      setFamName('');
      setFamDesc('');
      setFamPublic(true);
      await onFamiliesUpdated();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan data keluarga.');
    } finally {
      setSavingFamily(false);
    }
  };

  const handleAssignHead = async (e: FormEvent) => {
    e.preventDefault();
    if (!headFamilyId) return;
    setSavingHead(true);
    try {
      await adminAssignFamilyHead({
        familyId: headFamilyId,
        memberId: headMemberId || null,
        userId: headUserId || null,
      });
      onNotify('success', 'Kepala Keluarga berhasil ditetapkan.');
      await Promise.all([onFamiliesUpdated(), loadUsers()]);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menetapkan Kepala Keluarga.');
    } finally {
      setSavingHead(false);
    }
  };

  const handleSaveUser = async (e: FormEvent) => {
    e.preventDefault();
    if (!userFullName.trim()) {
      onNotify('error', 'Nama pengguna wajib diisi.');
      return;
    }
    setSavingUser(true);
    try {
      await adminUpsertUser({
        id: editingUserId,
        role: userRole,
        family_id: userRole === 'admin' ? null : userFamilyId || activeFamilyId || null,
        member_id: userRole === 'admin' ? null : userMemberId || null,
        full_name: userFullName.trim(),
        username: userUsername.trim() || null,
        email: userEmail.trim() || null,
        password: userPassword || null,
        is_active: userActive,
      });
      onNotify(
        'success',
        editingUserId ? 'Akun pengguna berhasil diperbarui.' : 'Akun pengguna baru berhasil dibuat.'
      );
      setEditingUserId(null);
      setUserMemberId('');
      setUserFullName('');
      setUserUsername('');
      setUserEmail('');
      setUserPassword('');
      setUserActive(true);
      await loadUsers();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan akun pengguna.');
    } finally {
      setSavingUser(false);
    }
  };

  const handleChangeOwnPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!curAdminPass || newAdminPass.length < 6) {
      onNotify('error', 'Masukkan sandi lama dan sandi baru minimal 6 karakter.');
      return;
    }
    setSavingAdminPass(true);
    try {
      await adminChangeOwnPassword({
        currentPassword: curAdminPass,
        newPassword: newAdminPass,
        newEmail: newAdminEmail.trim() || null,
      });
      setCurAdminPass('');
      setNewAdminPass('');
      setNewAdminEmail('');
      onNotify('success', 'Kredensial Admin berhasil diperbarui.');
      await loadUsers();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal mengubah kredensial Admin.');
    } finally {
      setSavingAdminPass(false);
    }
  };

  const familyNameOf = (fid: string | null) =>
    families.find((f) => f.id === fid)?.name || 'Semua Keluarga';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
            Dashboard Admin & Manajemen Silsilah
          </h2>
          <p className="text-xs text-[#526058] dark:text-[#9CB0A4]">
            Kelola seluruh pohon keluarga, akun Kepala Keluarga & Anggota, penetapan Kepala Keluarga, serta isolasi akses data.
          </p>
        </div>
      </div>

      {/* Overview Stats */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[#E4DFD5] bg-white p-4 dark:border-[#24362C] dark:bg-[#15201A]">
          <div className="flex items-center justify-between text-xs text-[#526058] dark:text-[#9CB0A4]">
            <span>Total Pohon Keluarga</span>
            <Trees className="h-4 w-4 text-[#1B3B2B] dark:text-[#7AC49A]" />
          </div>
          <p className="mt-2 font-serif text-3xl font-semibold text-[#1B3B2B] dark:text-[#ECF1EE] tabular-nums">
            {families.length}
          </p>
        </div>
        <div className="rounded-xl border border-[#E4DFD5] bg-white p-4 dark:border-[#24362C] dark:bg-[#15201A]">
          <div className="flex items-center justify-between text-xs text-[#526058] dark:text-[#9CB0A4]">
            <span>Kepala Keluarga & Anggota</span>
            <Users className="h-4 w-4 text-[#7A5C43] dark:text-[#D1AA89]" />
          </div>
          <p className="mt-2 font-serif text-3xl font-semibold text-[#1B3B2B] dark:text-[#ECF1EE] tabular-nums">
            {users.filter((u) => u.role !== 'admin').length}
          </p>
        </div>
        <div className="rounded-xl border border-[#E4DFD5] bg-white p-4 dark:border-[#24362C] dark:bg-[#15201A]">
          <div className="flex items-center justify-between text-xs text-[#526058] dark:text-[#9CB0A4]">
            <span>Keluarga Aktif Saat Ini</span>
            <Shield className="h-4 w-4 text-[#1B3B2B] dark:text-[#7AC49A]" />
          </div>
          <p className="mt-2 truncate font-serif text-lg font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
            {familyNameOf(activeFamilyId)}
          </p>
        </div>
      </section>

      {/* Row 1: Families Management + Head of Family Assignment */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-4 rounded-xl border border-[#E4DFD5] bg-white p-5 lg:col-span-2 dark:border-[#24362C] dark:bg-[#15201A]">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-base font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
              Daftar Pohon Keluarga Terpisah
            </h3>
          </div>

          <form
            onSubmit={handleSaveFamily}
            className="grid grid-cols-1 gap-3 rounded-xl border border-[#EAE5DC] bg-[#FAF7F0] p-4 sm:grid-cols-2 dark:border-[#283B31] dark:bg-[#1A2720]"
          >
            <div>
              <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">
                Nama Pohon Keluarga *
              </label>
              <input
                type="text"
                required
                value={famName}
                onChange={(e) => setFamName(e.target.value)}
                placeholder="Contoh: Keluarga Besar Bani Hasan"
                className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">
                Deskripsi Singkat
              </label>
              <input
                type="text"
                value={famDesc}
                onChange={(e) => setFamDesc(e.target.value)}
                placeholder="Kota asal atau catatan cabang keluarga"
                className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
              />
            </div>
            <div className="flex items-center justify-between sm:col-span-2 gap-3 flex-wrap">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#34423A] dark:text-[#D5E1DA]">
                <input
                  type="checkbox"
                  checked={famPublic}
                  onChange={(e) => setFamPublic(e.target.checked)}
                  className="accent-[#1B3B2B]"
                />
                <span>Izinkan akses baca publik (Mode Lihat tanpa login)</span>
              </label>
              <div className="flex items-center gap-2">
                {editingFamilyId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingFamilyId(null);
                      setFamName('');
                      setFamDesc('');
                      setFamPublic(true);
                    }}
                    className="rounded-lg border border-[#DCD5C9] px-3 py-1.5 text-xs font-medium text-[#34423A] dark:border-[#2F4237] dark:text-[#D5E1DA]"
                  >
                    Batal
                  </button>
                )}
                <button
                  type="submit"
                  disabled={savingFamily}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B3B2B] px-4 py-2 text-xs font-medium text-white hover:bg-[#132B1F] disabled:opacity-50 dark:bg-[#2E5D46]"
                >
                  {savingFamily ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                  <span>{editingFamilyId ? 'Simpan Perubahan' : 'Buat Keluarga Baru'}</span>
                </button>
              </div>
            </div>
          </form>

          <div className="divide-y divide-[#EFEBE3] dark:divide-[#24362C]">
            {families.map((fam) => {
              const isCurrent = fam.id === activeFamilyId;
              return (
                <div
                  key={fam.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-[#1A241E] dark:text-[#ECF1EE]">{fam.name}</p>
                      {isCurrent && (
                        <span className="inline-flex items-center gap-1 rounded bg-[#1B3B2B]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#1B3B2B] dark:bg-[#2E5D46]/40 dark:text-[#9EDBBA]">
                          <Check className="h-3 w-3" /> Aktif
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-[10px] text-[#6D7B72] dark:text-[#92A69B]">
                        {fam.allow_public_read ? (
                          <>
                            <Globe className="h-3 w-3" /> Baca Publik
                          </>
                        ) : (
                          <>
                            <Lock className="h-3 w-3" /> Privat
                          </>
                        )}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#6D7B72] dark:text-[#92A69B]">
                      Kepala Keluarga: <strong className="text-[#34423A] dark:text-[#D5E1DA]">{fam.head_name || 'Belum ditetapkan'}</strong>
                      {fam.description ? ` · ${fam.description}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {!isCurrent && (
                      <button
                        type="button"
                        onClick={() => onSwitchFamily(fam.id)}
                        className="rounded-lg border border-[#DCD5C9] px-2.5 py-1.5 text-[11px] font-medium text-[#1B3B2B] hover:bg-[#F3EFE6] dark:border-[#2F4237] dark:text-[#9EDBBA] dark:hover:bg-[#1E2E25]"
                      >
                        Kelola Pohon Ini
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setEditingFamilyId(fam.id);
                        setFamName(fam.name);
                        setFamDesc(fam.description || '');
                        setFamPublic(fam.allow_public_read);
                      }}
                      title="Edit keluarga"
                      className="rounded-lg border border-[#DCD5C9] p-1.5 text-[#34423A] hover:bg-[#F3EFE6] dark:border-[#2F4237] dark:text-[#D5E1DA] dark:hover:bg-[#1E2E25]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    {!fam.is_default && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await adminDeleteFamily(fam.id);
                            onNotify('success', `Keluarga "${fam.name}" berhasil dihapus.`);
                            await onFamiliesUpdated();
                          } catch (err) {
                            onNotify(
                              'error',
                              err instanceof Error ? err.message : 'Gagal menghapus keluarga.'
                            );
                          }
                        }}
                        title="Hapus keluarga"
                        className="rounded-lg border border-red-200 p-1.5 text-red-700 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400 dark:hover:bg-red-950/40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Assign / Change Kepala Keluarga */}
        <form
          onSubmit={handleAssignHead}
          className="space-y-4 rounded-xl border border-[#E4DFD5] bg-white p-5 dark:border-[#24362C] dark:bg-[#15201A]"
        >
          <div className="flex items-center gap-2">
            <Crown className="h-4 w-4 text-[#7A5C43] dark:text-[#D1AA89]" />
            <h3 className="font-serif text-base font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
              Penetapan Kepala Keluarga
            </h3>
          </div>
          <p className="text-xs text-[#526058] dark:text-[#9CB0A4]">
            Tentukan tokoh Kepala Keluarga di pohon dan/atau promosikan akun menjadi Kepala Keluarga.
          </p>

          <div>
            <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">
              Pilih Keluarga
            </label>
            <select
              value={headFamilyId}
              onChange={(e) => {
                setHeadFamilyId(e.target.value);
                setHeadMemberId('');
              }}
              className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
            >
              {families.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>

          {headFamilyId === activeFamilyId && (
            <div>
              <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">
                Anggota Sebagai Kepala Keluarga
              </label>
              <select
                value={headMemberId}
                onChange={(e) => setHeadMemberId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
              >
                <option value="">— Opsional: Pilih dari daftar anggota aktif —</option>
                {activeFamilyMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">
              Akun Pengelola Kepala Keluarga
            </label>
            <select
              value={headUserId}
              onChange={(e) => setHeadUserId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
            >
              <option value="">— Pilih akun keluarga (opsional) —</option>
              {users
                .filter((u) => u.role !== 'admin')
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.full_name} ({u.role === 'kepala_keluarga' ? 'Kepala' : 'Anggota'})
                  </option>
                ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={savingHead || !headFamilyId}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#7A5C43] px-4 py-2 text-xs font-medium text-white hover:bg-[#624833] disabled:opacity-50"
          >
            {savingHead && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>Simpan Kepala Keluarga</span>
          </button>
        </form>
      </section>

      {/* Row 2: Account Management + Admin Password Update */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-4 rounded-xl border border-[#E4DFD5] bg-white p-5 lg:col-span-2 dark:border-[#24362C] dark:bg-[#15201A]">
          <div className="flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-[#1B3B2B] dark:text-[#7AC49A]" />
            <h3 className="font-serif text-base font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
              Akun Kepala Keluarga & Anggota
            </h3>
          </div>

          <form
            onSubmit={handleSaveUser}
            className="grid grid-cols-1 gap-3 rounded-xl border border-[#EAE5DC] bg-[#FAF7F0] p-4 sm:grid-cols-3 dark:border-[#283B31] dark:bg-[#1A2720]"
          >
            <div>
              <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">
                Peran Akun *
              </label>
              <select
                value={userRole}
                onChange={(e) =>
                  setUserRole(e.target.value as 'kepala_keluarga' | 'anggota' | 'admin')
                }
                className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
              >
                <option value="kepala_keluarga">Kepala Keluarga (Kelola Sendiri)</option>
                <option value="anggota">Anggota (Hanya Baca)</option>
                <option value="admin">Admin Tambahan</option>
              </select>
            </div>

            {userRole !== 'admin' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">
                    Keluarga Terkait *
                  </label>
                  <select
                    required
                    value={userFamilyId}
                    onChange={(e) => {
                      setUserFamilyId(e.target.value);
                      setUserMemberId('');
                    }}
                    className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                  >
                    <option value="">Pilih keluarga...</option>
                    {families.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">
                    Profil Anggota Terkait (Opsional)
                  </label>
                  <select
                    value={userMemberId}
                    onChange={(e) => setUserMemberId(e.target.value)}
                    disabled={loadingFamilyMembers || !userFamilyId}
                    className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs disabled:opacity-60 dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                  >
                    <option value="">
                      {loadingFamilyMembers
                        ? 'Memuat anggota...'
                        : '— Belum ditautkan ke profil anggota —'}
                    </option>
                    {familyMembersForUser.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.full_name}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">
                Nama Lengkap *
              </label>
              <input
                type="text"
                required
                value={userFullName}
                onChange={(e) => setUserFullName(e.target.value)}
                placeholder="Nama pemegang akun"
                className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">
                Username (Opsional)
              </label>
              <input
                type="text"
                value={userUsername}
                onChange={(e) => setUserUsername(e.target.value)}
                placeholder="cth: kepala_hasan"
                className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">
                Email (Opsional)
              </label>
              <input
                type="email"
                value={userEmail}
                onChange={(e) => setUserEmail(e.target.value)}
                placeholder="email@keluarga.id"
                className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">
                {editingUserId ? 'Kata Sandi Baru (Opsional)' : 'Kata Sandi * (Min 6)'}
              </label>
              <input
                type="password"
                required={!editingUserId}
                value={userPassword}
                onChange={(e) => setUserPassword(e.target.value)}
                placeholder={editingUserId ? 'Kosongkan jika tetap' : 'Minimal 6 karakter'}
                className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
              />
            </div>

            <div className="flex items-center justify-between sm:col-span-3 pt-1">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#34423A] dark:text-[#D5E1DA]">
                <input
                  type="checkbox"
                  checked={userActive}
                  onChange={(e) => setUserActive(e.target.checked)}
                  className="accent-[#1B3B2B]"
                />
                <span>Akun Aktif</span>
              </label>
              <div className="flex items-center gap-2">
                {editingUserId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingUserId(null);
                      setUserMemberId('');
                      setUserFullName('');
                      setUserUsername('');
                      setUserEmail('');
                      setUserPassword('');
                    }}
                    className="rounded-lg border border-[#DCD5C9] px-3 py-1.5 text-xs font-medium dark:border-[#2F4237]"
                  >
                    Batal
                  </button>
                )}
                <button
                  type="submit"
                  disabled={savingUser}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B3B2B] px-4 py-2 text-xs font-medium text-white hover:bg-[#132B1F] disabled:opacity-50 dark:bg-[#2E5D46]"
                >
                  {savingUser && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{editingUserId ? 'Perbarui Akun' : 'Tambah Akun'}</span>
                </button>
              </div>
            </div>
          </form>

          {loadingUsers ? (
            <p className="text-xs text-[#6D7B72]">Memuat daftar akun...</p>
          ) : (
            <div className="divide-y divide-[#EFEBE3] dark:divide-[#24362C]">
              {users.map((u) => (
                <div key={u.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#1A241E] dark:text-[#ECF1EE]">
                      {u.full_name}{' '}
                      <span className="ml-1 font-normal text-[#7A5C43] dark:text-[#D1AA89]">
                        ·{' '}
                        {u.role === 'admin'
                          ? 'Admin'
                          : u.role === 'kepala_keluarga'
                          ? 'Kepala Keluarga'
                          : 'Anggota'}
                      </span>
                    </p>
                    <p className="text-[11px] text-[#6D7B72] dark:text-[#92A69B]">
                      {u.role === 'admin' ? 'Akses Seluruh Keluarga' : familyNameOf(u.family_id)}
                      {u.username ? ` · @${u.username}` : ''}
                      {u.email ? ` · ${u.email}` : ''}
                      {u.member_id ? ' · Terhubung ke profil anggota' : ''}
                      {!u.is_active ? ' · Nonaktif' : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingUserId(u.id);
                        setUserRole(u.role);
                        setUserFamilyId(u.family_id || activeFamilyId || '');
                        setUserMemberId(u.member_id || '');
                        setUserFullName(u.full_name);
                        setUserUsername(u.username || '');
                        setUserEmail(u.email || '');
                        setUserPassword('');
                        setUserActive(u.is_active);
                      }}
                      className="rounded-lg border border-[#DCD5C9] p-1.5 text-[#34423A] hover:bg-[#F3EFE6] dark:border-[#2F4237] dark:text-[#D5E1DA] dark:hover:bg-[#1E2E25]"
                      title="Edit akun"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    {u.role !== 'admin' && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await adminDeleteUser(u.id);
                            onNotify('success', `Akun ${u.full_name} dihapus.`);
                            await loadUsers();
                          } catch (err) {
                            onNotify('error', err instanceof Error ? err.message : 'Gagal menghapus akun.');
                          }
                        }}
                        className="rounded-lg border border-red-200 p-1.5 text-red-700 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400"
                        title="Hapus akun"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Admin Security Credential Update */}
        <form
          onSubmit={handleChangeOwnPassword}
          className="space-y-4 rounded-xl border border-[#E4DFD5] bg-white p-5 dark:border-[#24362C] dark:bg-[#15201A]"
        >
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#1B3B2B] dark:text-[#7AC49A]" />
            <h3 className="font-serif text-base font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
              Keamanan Akun Admin
            </h3>
          </div>
          <p className="text-xs text-[#526058] dark:text-[#9CB0A4]">
            Perbarui kata sandi atau email opsional milik akun Admin yang sedang login.
          </p>
          <div>
            <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">
              Kata Sandi Saat Ini *
            </label>
            <input
              type="password"
              required
              value={curAdminPass}
              onChange={(e) => setCurAdminPass(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">
              Kata Sandi Baru * (Min 6 karakter)
            </label>
            <input
              type="password"
              required
              value={newAdminPass}
              onChange={(e) => setNewAdminPass(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">
              Email Admin (Opsional)
            </label>
            <input
              type="email"
              value={newAdminEmail}
              onChange={(e) => setNewAdminEmail(e.target.value)}
              placeholder="Biarkan kosong jika tidak diubah"
              className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
            />
          </div>
          <button
            type="submit"
            disabled={savingAdminPass}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#1B3B2B] px-4 py-2 text-xs font-medium text-white hover:bg-[#132B1F] disabled:opacity-50 dark:bg-[#2E5D46]"
          >
            {savingAdminPass && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>Perbarui Kredensial Admin</span>
          </button>
        </form>
      </section>
    </div>
  );
}
