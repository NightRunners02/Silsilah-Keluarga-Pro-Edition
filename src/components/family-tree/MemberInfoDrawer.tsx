import {
  ArrowDownRight,
  ArrowUpRight,
  Camera,
  CheckCircle2,
  Crosshair,
  Edit3,
  ExternalLink,
  Heart,
  Loader2,
  Plus,
  ShieldCheck,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { updateOwnMemberPhoto } from '../../services/authService';
import { updateFamilyMember } from '../../services/familyService';
import { uploadFileToSupabase } from '../../services/storageService';
import type { FamilyMember, Gender, MemberKinship } from '../../types/family';
import {
  calculateAge,
  formatDateId,
  genderLabel,
  getInitials,
  isSafeHttpUrl,
} from '../../utils/formatters';
import {
  buildMemberDiffPatch,
  buildSelectOptionsWithStored,
  EDUCATION_OPTIONS,
  normalizeDateInputValue,
  RELIGION_OPTIONS,
  validateMemberDraft,
  type MemberUpdatePatch,
} from '../../utils/memberOptions';
import {
  FamilyHeadBadge,
  LifeStatusBadge,
  MaritalStatusBadge,
  resolveMemberMaritalStatus,
  resolvePairMaritalStatus,
} from '../common/StatusBadge';

interface MemberInfoDrawerProps {
  familyId: string | null;
  canEdit: boolean;
  currentUserMemberId?: string | null;
  headMemberId?: string | null;
  kinship: MemberKinship | null;
  onClose: () => void;
  onSelectRelative: (memberId: string) => void;
  onOpenFullProfile: (memberId: string) => void;
  onViewAncestors: (memberId: string) => void;
  onViewDescendants: (memberId: string) => void;
  onFocusOnTree: (memberId: string) => void;
  onQuickAddRelation: (
    role: 'child' | 'father' | 'mother' | 'spouse',
    target: FamilyMember
  ) => void;
  onMemberUpdated: (updated: FamilyMember) => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export function MemberInfoDrawer({
  familyId,
  canEdit,
  currentUserMemberId = null,
  headMemberId = null,
  kinship,
  onClose,
  onSelectRelative,
  onOpenFullProfile,
  onViewAncestors,
  onViewDescendants,
  onFocusOnTree,
  onQuickAddRelation,
  onMemberUpdated,
  onNotify,
}: MemberInfoDrawerProps) {
  const [inlineEditing, setInlineEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<{
    patch: MemberUpdatePatch;
    changedLabels: string[];
  } | null>(null);

  const [fullName, setFullName] = useState('');
  const [nickname, setNickname] = useState('');
  const [gender, setGender] = useState<Gender>('male');
  const [birthPlace, setBirthPlace] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [isAlive, setIsAlive] = useState(true);
  const [deathDate, setDeathDate] = useState('');
  const [deathPlace, setDeathPlace] = useState('');
  const [occupation, setOccupation] = useState('');
  const [education, setEducation] = useState('');
  const [religion, setReligion] = useState('');
  const [address, setAddress] = useState('');
  const [biography, setBiography] = useState('');
  const [lifeStory, setLifeStory] = useState('');
  const [notes, setNotes] = useState('');

  const lastMemberIdRef = useRef<string | null>(null);

  const syncFieldsFromMember = (m: FamilyMember) => {
    setFullName(m.full_name || '');
    setNickname(m.nickname || '');
    setGender(m.gender || 'male');
    setBirthPlace(m.birth_place || '');
    setBirthDate(normalizeDateInputValue(m.birth_date));
    setIsAlive(m.is_alive);
    setDeathDate(normalizeDateInputValue(m.death_date));
    setDeathPlace(m.death_place || '');
    setOccupation(m.occupation || '');
    setEducation(m.education || '');
    setReligion(m.religion || '');
    setAddress(m.address || '');
    setBiography(m.biography || '');
    setLifeStory(m.life_story || '');
    setNotes(m.notes || '');
  };

  useEffect(() => {
    if (!kinship) {
      lastMemberIdRef.current = null;
      setInlineEditing(false);
      setInlineError(null);
      setPendingConfirm(null);
      return;
    }

    const m = kinship.member;
    const switchedMember = lastMemberIdRef.current !== m.id;
    lastMemberIdRef.current = m.id;

    if (switchedMember) {
      setInlineEditing(false);
      setInlineError(null);
      setPendingConfirm(null);
      syncFieldsFromMember(m);
    } else if (!inlineEditing) {
      // Only refresh local view state from realtime updates when user is NOT actively editing
      syncFieldsFromMember(m);
    }
  }, [kinship, inlineEditing]);

  const educationOptions = useMemo(
    () => buildSelectOptionsWithStored(EDUCATION_OPTIONS, kinship?.member.education || education),
    [kinship?.member.education, education]
  );

  const religionOptions = useMemo(
    () => buildSelectOptionsWithStored(RELIGION_OPTIONS, kinship?.member.religion || religion),
    [kinship?.member.religion, religion]
  );

  if (!kinship) return null;

  const { member } = kinship;
  const age = calculateAge(member.birth_date, member.death_date, member.is_alive);
  const isOwnProfile = Boolean(currentUserMemberId && member.id === currentUserMemberId);
  const canChangePhoto = canEdit || isOwnProfile;

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.target;
    const file = inputEl.files?.[0];
    if (!file || !familyId || !canChangePhoto) return;

    setUploadingPhoto(true);
    try {
      const { url } = await uploadFileToSupabase(
        'family-photos',
        file,
        `avatars/${member.id}`,
        familyId
      );
      const updated = canEdit
        ? await updateFamilyMember(member.id, familyId, { photo_url: url })
        : await updateOwnMemberPhoto(url);
      onMemberUpdated(updated);
      onNotify('success', 'Foto profil diperbarui dan otomatis menjadi latar kartu Family Tree.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memperbarui foto profil.');
    } finally {
      inputEl.value = '';
      setUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = async () => {
    if (!familyId || !canChangePhoto || !member.photo_url) return;
    setUploadingPhoto(true);
    try {
      const updated = canEdit
        ? await updateFamilyMember(member.id, familyId, { photo_url: null })
        : await updateOwnMemberPhoto(null);
      onMemberUpdated(updated);
      onNotify('success', 'Foto profil dihapus; kartu kembali menggunakan gradien bawaan.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menghapus foto profil.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSaveInline = async (e: FormEvent) => {
    e.preventDefault();
    if (!canEdit || !familyId) return;
    setInlineError(null);

    const draft = {
      full_name: fullName,
      nickname,
      gender,
      birth_place: birthPlace,
      birth_date: birthDate,
      is_alive: isAlive,
      death_date: deathDate,
      death_place: deathPlace,
      occupation,
      education,
      religion,
      address,
      biography,
      life_story: lifeStory,
      notes,
      phone: member.phone || '',
      email: member.email || '',
      achievements: member.achievements || '',
      photo_url: member.photo_url || '',
      custom_generation: member.custom_generation ? String(member.custom_generation) : '',
    };

    const validationError = validateMemberDraft(draft);
    if (validationError) {
      setInlineError(validationError);
      setPendingConfirm(null);
      return;
    }

    const { patch, changedLabels } = buildMemberDiffPatch(member, {
      full_name: fullName,
      nickname,
      gender,
      birth_place: birthPlace,
      birth_date: birthDate,
      is_alive: isAlive,
      death_date: deathDate,
      death_place: deathPlace,
      occupation,
      education,
      religion,
      address,
      biography,
      life_story: lifeStory,
      notes,
    });

    if (changedLabels.length === 0) {
      setInlineEditing(false);
      onNotify('info', 'Tidak ada perubahan data yang perlu disimpan.');
      return;
    }

    if (!pendingConfirm) {
      setPendingConfirm({ patch, changedLabels });
      return;
    }

    setSaving(true);
    try {
      const updated = await updateFamilyMember(member.id, familyId, pendingConfirm.patch);
      setInlineEditing(false);
      setPendingConfirm(null);
      onMemberUpdated(updated);
      onNotify('success', `Data ${updated.full_name} langsung diperbarui.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memperbarui anggota.';
      setInlineError(msg);
      onNotify('error', msg);
    } finally {
      setSaving(false);
    }
  };

  const clearConfirm = () => {
    if (pendingConfirm) setPendingConfirm(null);
  };

  const renderRelativeButton = (rel: FamilyMember, sublabel?: string) => (
    <button
      key={rel.id}
      type="button"
      onClick={() => onSelectRelative(rel.id)}
      className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD5C9] bg-[#FAF7F0] px-2.5 py-1.5 text-left text-xs font-medium text-[#1B3B2B] transition-colors hover:border-[#1B3B2B] hover:bg-[#EDE6D8] dark:border-[#2F4237] dark:bg-[#1B2B23] dark:text-[#D5E6DC] dark:hover:border-[#7AC49A]"
    >
      <span>{rel.full_name}</span>
      {sublabel && <span className="text-[11px] text-[#7A5C43] dark:text-[#D1AA89]">({sublabel})</span>}
    </button>
  );

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-[#142019]/40 backdrop-blur-xs md:hidden"
        onClick={onClose}
      />

      <aside
        aria-label="Panel Informasi Anggota Keluarga"
        className="fixed bottom-0 left-0 right-0 z-50 flex max-h-[85vh] flex-col rounded-t-2xl border-t border-[#DCD5C9] bg-white shadow-2xl dark:border-[#283B31] dark:bg-[#141F19] md:bottom-0 md:left-auto md:right-0 md:top-0 md:max-h-screen md:w-[440px] md:rounded-none md:border-l md:border-t-0"
      >
        <div className="flex justify-center pt-2.5 md:hidden">
          <div className="h-1 w-12 rounded-full bg-[#D5CEC2] dark:bg-[#3A4E43]" />
        </div>

        <div className="flex items-start justify-between gap-3 border-b border-[#E4DFD5] bg-[#FAF7F0] px-5 py-4 dark:border-[#24362C] dark:bg-[#18261F]">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#D8D0C2] bg-[#1B3B2B] text-white dark:border-[#324A3C] dark:bg-[#2E5D46]">
              {isSafeHttpUrl(member.photo_url) ? (
                <img
                  src={member.photo_url!}
                  alt={member.full_name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="font-serif text-lg font-semibold">
                  {getInitials(member.full_name)}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h2 className="truncate font-serif text-lg font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
                  {member.full_name}
                </h2>
                {headMemberId === member.id && <FamilyHeadBadge compact />}
              </div>
              <p className="mt-0.5 text-xs text-[#526058] dark:text-[#9CB0A4]">
                {member.nickname ? `"${member.nickname}" · ` : ''}
                {kinship.generationLabel}
              </p>
              <p className="mt-0.5 text-xs font-medium text-[#7A5C43] tabular-nums dark:text-[#D1AA89]">
                {genderLabel(member.gender)}
                {age !== null ? ` · ${age} tahun` : ''}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <LifeStatusBadge isAlive={member.is_alive} compact />
                <MaritalStatusBadge status={resolveMemberMaritalStatus(kinship.spouses)} compact />
              </div>
              {canChangePhoto && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#D4CCC0] bg-white px-2 py-1 text-[11px] font-medium text-[#1B3B2B] hover:bg-[#F3EFE6] dark:border-[#324A3C] dark:bg-[#141F19] dark:text-[#9EDBBA]">
                    {uploadingPhoto ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Camera className="h-3 w-3" />
                    )}
                    <span>{uploadingPhoto ? 'Mengunggah...' : 'Ganti Foto'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={handlePhotoUpload}
                      disabled={uploadingPhoto}
                      className="hidden"
                    />
                  </label>
                  {isSafeHttpUrl(member.photo_url) && (
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      disabled={uploadingPhoto}
                      className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-medium text-[#9A342B] hover:bg-red-50 disabled:opacity-50 dark:text-red-400 dark:hover:bg-red-950/30"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Hapus Foto</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#526058] hover:bg-[#EAE3D5] dark:text-[#9CB0A4] dark:hover:bg-[#24372D]"
            aria-label="Tutup Panel"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1.5 border-b border-[#E4DFD5] bg-white px-4 py-3 dark:border-[#24362C] dark:bg-[#141F19]">
          <button
            type="button"
            onClick={() => onOpenFullProfile(member.id)}
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#DCD5C9] px-2 py-1.5 text-[11px] font-medium text-[#1A241E] hover:bg-[#F3EFE6] dark:border-[#2F4237] dark:text-[#D5E1DA] dark:hover:bg-[#1E2E25]"
          >
            <ExternalLink className="h-3 w-3" />
            <span className="truncate">Profil Lengkap</span>
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                if (inlineEditing) {
                  setInlineEditing(false);
                  setInlineError(null);
                  setPendingConfirm(null);
                  syncFieldsFromMember(member);
                } else {
                  syncFieldsFromMember(member);
                  setInlineError(null);
                  setPendingConfirm(null);
                  setInlineEditing(true);
                }
              }}
              className={`inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-medium ${
                inlineEditing
                  ? 'bg-[#7A5C43] text-white'
                  : 'bg-[#1B3B2B] text-white hover:bg-[#132B1F] dark:bg-[#2E5D46]'
              }`}
            >
              <Edit3 className="h-3 w-3" />
              <span className="truncate">{inlineEditing ? 'Batal Edit' : 'Edit Data'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onFocusOnTree(member.id)}
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#DCD5C9] px-2 py-1.5 text-[11px] font-medium text-[#1B3B2B] hover:bg-[#F3EFE6] dark:border-[#2F4237] dark:text-[#9EDBBA] dark:hover:bg-[#1E2E25]"
          >
            <Crosshair className="h-3 w-3" />
            <span className="truncate">Fokus Tree</span>
          </button>
          <button
            type="button"
            onClick={() => onViewAncestors(member.id)}
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#DCD5C9] px-2 py-1.5 text-[11px] font-medium text-[#34423A] hover:bg-[#F3EFE6] dark:border-[#2F4237] dark:text-[#D5E1DA] dark:hover:bg-[#1E2E25]"
          >
            <ArrowUpRight className="h-3 w-3" />
            <span className="truncate">Lihat Leluhur</span>
          </button>
          <button
            type="button"
            onClick={() => onViewDescendants(member.id)}
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#DCD5C9] px-2 py-1.5 text-[11px] font-medium text-[#34423A] hover:bg-[#F3EFE6] dark:border-[#2F4237] dark:text-[#D5E1DA] dark:hover:bg-[#1E2E25]"
          >
            <ArrowDownRight className="h-3 w-3" />
            <span className="truncate">Lihat Keturunan</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#DCD5C9] px-2 py-1.5 text-[11px] font-medium text-[#526058] hover:bg-[#F3EFE6] dark:border-[#2F4237] dark:text-[#9CB0A4] dark:hover:bg-[#1E2E25]"
          >
            <X className="h-3 w-3" />
            <span className="truncate">Tutup Panel</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {inlineEditing && canEdit ? (
            <form onSubmit={handleSaveInline} className="space-y-3.5">
              <p className="text-xs font-semibold text-[#7A5C43] dark:text-[#D1AA89]">
                Edit Langsung di Family Tree (Kolom lain tetap aman)
              </p>

              {inlineError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800 dark:border-red-900/50 dark:bg-red-950/50 dark:text-red-200">
                  {inlineError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">Nama Lengkap *</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    clearConfirm();
                  }}
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-sm focus:border-[#1B3B2B] focus:outline-none dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">Panggilan</label>
                  <input
                    type="text"
                    value={nickname}
                    onChange={(e) => {
                      setNickname(e.target.value);
                      clearConfirm();
                    }}
                    className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-sm dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">Jenis Kelamin</label>
                  <select
                    value={gender}
                    onChange={(e) => {
                      setGender(e.target.value as Gender);
                      clearConfirm();
                    }}
                    className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-sm dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                  >
                    <option value="male">Laki-laki</option>
                    <option value="female">Perempuan</option>
                    <option value="other">Lainnya</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">Tempat Lahir</label>
                  <input
                    type="text"
                    value={birthPlace}
                    onChange={(e) => {
                      setBirthPlace(e.target.value);
                      clearConfirm();
                    }}
                    className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-sm dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">Tanggal Lahir</label>
                  <input
                    type="date"
                    value={birthDate}
                    onChange={(e) => {
                      setBirthDate(e.target.value);
                      clearConfirm();
                    }}
                    className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-sm tabular-nums dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">Status Kehidupan</label>
                <select
                  value={isAlive ? 'alive' : 'deceased'}
                  onChange={(e) => {
                    setIsAlive(e.target.value === 'alive');
                    clearConfirm();
                  }}
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-sm dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                >
                  <option value="alive">Masih Hidup</option>
                  <option value="deceased">Telah Meninggal</option>
                </select>
              </div>
              {!isAlive && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">Tanggal Wafat</label>
                    <input
                      type="date"
                      value={deathDate}
                      onChange={(e) => {
                        setDeathDate(e.target.value);
                        clearConfirm();
                      }}
                      className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-sm tabular-nums dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">Tempat Wafat</label>
                    <input
                      type="text"
                      value={deathPlace}
                      onChange={(e) => {
                        setDeathPlace(e.target.value);
                        clearConfirm();
                      }}
                      className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-sm dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                    />
                  </div>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">Pekerjaan</label>
                  <input
                    type="text"
                    value={occupation}
                    onChange={(e) => {
                      setOccupation(e.target.value);
                      clearConfirm();
                    }}
                    className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-sm dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">Pendidikan</label>
                  <select
                    value={education}
                    onChange={(e) => {
                      setEducation(e.target.value);
                      clearConfirm();
                    }}
                    className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-sm dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                  >
                    <option value="">— Pilih Pendidikan —</option>
                    {educationOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">Agama</label>
                  <select
                    value={religion}
                    onChange={(e) => {
                      setReligion(e.target.value);
                      clearConfirm();
                    }}
                    className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-sm dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                  >
                    <option value="">— Pilih Agama —</option>
                    {religionOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">Domisili</label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => {
                      setAddress(e.target.value);
                      clearConfirm();
                    }}
                    className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-sm dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">Biografi</label>
                <textarea
                  rows={2}
                  value={biography}
                  onChange={(e) => {
                    setBiography(e.target.value);
                    clearConfirm();
                  }}
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-sm dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">Cerita Kehidupan</label>
                <textarea
                  rows={2}
                  value={lifeStory}
                  onChange={(e) => {
                    setLifeStory(e.target.value);
                    clearConfirm();
                  }}
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-sm dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">Catatan Keluarga</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => {
                    setNotes(e.target.value);
                    clearConfirm();
                  }}
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-sm dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                />
              </div>

              {pendingConfirm && (
                <div className="rounded-lg border border-[#C7D7CD] bg-[#EFF6F1] p-3 text-[11px] dark:border-[#325240] dark:bg-[#192B21]">
                  <p className="flex items-center gap-1.5 font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#1B3B2B] dark:text-[#7AC49A]" />
                    <span>Konfirmasi Simpan ({pendingConfirm.changedLabels.length} kolom)</span>
                  </p>
                  <p className="mt-1 text-[#3A4F42] dark:text-[#B9CBC0]">
                    Diperbarui: <strong>{pendingConfirm.changedLabels.join(', ')}</strong>. Data lain tidak berubah.
                  </p>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                {pendingConfirm ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setPendingConfirm(null)}
                      disabled={saving}
                      className="rounded-lg border border-[#DCD5C9] px-3.5 py-2 text-xs font-medium text-[#34423A] dark:border-[#2F4237] dark:text-[#D5E1DA]"
                    >
                      Periksa Lagi
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B3B2B] px-4 py-2 text-xs font-medium text-white hover:bg-[#132B1F] disabled:opacity-50 dark:bg-[#2E5D46]"
                    >
                      {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                      <span>Konfirmasi & Simpan</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setInlineEditing(false);
                        setInlineError(null);
                        setPendingConfirm(null);
                        syncFieldsFromMember(member);
                      }}
                      className="rounded-lg border border-[#DCD5C9] px-3.5 py-2 text-xs font-medium text-[#34423A] dark:border-[#2F4237] dark:text-[#D5E1DA]"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B3B2B] px-4 py-2 text-xs font-medium text-white hover:bg-[#132B1F] disabled:opacity-50 dark:bg-[#2E5D46]"
                    >
                      {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      <span>Simpan Perubahan</span>
                    </button>
                  </>
                )}
              </div>
            </form>
          ) : (
            <>
              {canEdit && (
                <div className="rounded-xl border border-[#E4DFD5] bg-[#FAF7F0] p-3 dark:border-[#283B31] dark:bg-[#1A2720]">
                  <p className="text-[11px] font-semibold text-[#7A5C43] dark:text-[#D1AA89]">
                    Tambah Relasi Langsung
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => onQuickAddRelation('child', member)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#D8D0C2] bg-white px-2.5 py-1.5 text-xs font-medium text-[#1B3B2B] hover:border-[#1B3B2B] dark:border-[#324A3C] dark:bg-[#141F19] dark:text-[#9EDBBA]"
                    >
                      <Plus className="h-3 w-3" />
                      Tambah Anak
                    </button>
                    <button
                      type="button"
                      onClick={() => onQuickAddRelation('spouse', member)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#D8D0C2] bg-white px-2.5 py-1.5 text-xs font-medium text-[#7A5C43] hover:border-[#7A5C43] dark:border-[#324A3C] dark:bg-[#141F19] dark:text-[#D1AA89]"
                    >
                      <Heart className="h-3 w-3" />
                      Tambah Pasangan
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onQuickAddRelation(kinship.father ? 'mother' : 'father', member)
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-[#D8D0C2] bg-white px-2.5 py-1.5 text-xs font-medium text-[#34423A] hover:border-[#1B3B2B] dark:border-[#324A3C] dark:bg-[#141F19] dark:text-[#D5E1DA]"
                    >
                      <UserPlus className="h-3 w-3" />
                      Tambah Orang Tua
                    </button>
                  </div>
                </div>
              )}

              <section className="space-y-2.5">
                <h3 className="text-xs font-semibold tracking-wide text-[#7A5C43] dark:text-[#D1AA89]">
                  Identitas Pribadi
                </h3>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                  <div>
                    <dt className="text-[#6D7B72] dark:text-[#92A69B]">Tempat Lahir</dt>
                    <dd className="mt-0.5 font-medium text-[#1A241E] dark:text-[#ECF1EE]">
                      {member.birth_place || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#6D7B72] dark:text-[#92A69B]">Tanggal Lahir</dt>
                    <dd className="mt-0.5 font-medium text-[#1A241E] tabular-nums dark:text-[#ECF1EE]">
                      {formatDateId(member.birth_date)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#6D7B72] dark:text-[#92A69B]">Usia</dt>
                    <dd className="mt-0.5 font-medium text-[#1A241E] tabular-nums dark:text-[#ECF1EE]">
                      {age !== null ? `${age} tahun` : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#6D7B72] dark:text-[#92A69B]">Status</dt>
                    <dd className="mt-0.5 font-medium text-[#1A241E] dark:text-[#ECF1EE]">
                      {member.is_alive ? 'Masih Hidup' : 'Telah Meninggal'}
                    </dd>
                  </div>
                  {!member.is_alive && (
                    <>
                      <div>
                        <dt className="text-[#6D7B72] dark:text-[#92A69B]">Tanggal Meninggal</dt>
                        <dd className="mt-0.5 font-medium text-[#1A241E] tabular-nums dark:text-[#ECF1EE]">
                          {formatDateId(member.death_date)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#6D7B72] dark:text-[#92A69B]">Tempat Meninggal</dt>
                        <dd className="mt-0.5 font-medium text-[#1A241E] dark:text-[#ECF1EE]">
                          {member.death_place || '—'}
                        </dd>
                      </div>
                    </>
                  )}
                </dl>
              </section>

              <section className="space-y-3 border-t border-[#ECE7DD] pt-4 dark:border-[#24362C]">
                <h3 className="text-xs font-semibold tracking-wide text-[#7A5C43] dark:text-[#D1AA89]">
                  Informasi Kekerabatan & Wali (Klik Nama untuk Menelusuri)
                </h3>

                <div className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="mb-1 text-[#6D7B72] dark:text-[#92A69B]">Ayah Biologis</p>
                      {kinship.father ? (
                        renderRelativeButton(kinship.father)
                      ) : (
                        <span className="text-[#7A877F]">Belum diketahui</span>
                      )}
                    </div>
                    <div>
                      <p className="mb-1 text-[#6D7B72] dark:text-[#92A69B]">Ibu Biologis</p>
                      {kinship.mother ? (
                        renderRelativeButton(kinship.mother)
                      ) : (
                        <span className="text-[#7A877F]">Belum diketahui</span>
                      )}
                    </div>
                  </div>

                  <div>
                    <p className="mb-1 text-[#6D7B72] dark:text-[#92A69B]">Pasangan & Status Pernikahan</p>
                    {kinship.spouses.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {kinship.spouses.map(({ member: sp, marriage }) => (
                          <button
                            key={sp.id}
                            type="button"
                            onClick={() => onSelectRelative(sp.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD5C9] bg-[#FAF7F0] px-2.5 py-1.5 text-left text-xs font-medium text-[#1B3B2B] transition-colors hover:border-[#1B3B2B] hover:bg-[#EDE6D8] dark:border-[#2F4237] dark:bg-[#1B2B23] dark:text-[#D5E6DC] dark:hover:border-[#7AC49A]"
                          >
                            <span>{sp.full_name}</span>
                            <MaritalStatusBadge
                              status={resolvePairMaritalStatus(marriage)}
                              compact
                            />
                          </button>
                        ))}
                      </div>
                    ) : (
                      <MaritalStatusBadge status="unmarried" compact />
                    )}
                  </div>

                  <div>
                    <p className="mb-1 text-[#6D7B72] tabular-nums dark:text-[#92A69B]">
                      Anak ({kinship.children.length})
                    </p>
                    {kinship.children.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {kinship.children.map((c) =>
                          renderRelativeButton(
                            c,
                            c.gender === 'male' ? 'Lk' : c.gender === 'female' ? 'Pr' : undefined
                          )
                        )}
                      </div>
                    ) : (
                      <span className="text-[#7A877F]">Belum ada anak tercatat</span>
                    )}
                  </div>

                  <div>
                    <p className="mb-1 text-[#6D7B72] tabular-nums dark:text-[#92A69B]">
                      Saudara ({kinship.siblings.length})
                    </p>
                    {kinship.siblings.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {kinship.siblings.map((s) => {
                          const isOlder = kinship.olderSiblings.some((o) => o.id === s.id);
                          const isYounger = kinship.youngerSiblings.some((y) => y.id === s.id);
                          const sub = isOlder
                            ? 'Kakak'
                            : isYounger
                            ? 'Adik'
                            : s.gender === 'male'
                            ? 'Lk'
                            : s.gender === 'female'
                            ? 'Pr'
                            : undefined;
                          return renderRelativeButton(s, sub);
                        })}
                      </div>
                    ) : (
                      <span className="text-[#7A877F]">Belum ada saudara kandung</span>
                    )}
                  </div>

                  {(kinship.paternalGrandparents.length > 0 ||
                    kinship.maternalGrandparents.length > 0 ||
                    kinship.grandparents.length > 0 ||
                    kinship.greatGrandparents.length > 0) && (
                    <div className="space-y-2 border-t border-[#F0ECE3] pt-2.5 dark:border-[#24362C]">
                      <p className="text-[11px] font-semibold text-[#526058] dark:text-[#9CB0A4]">
                        Kakek, Nenek & Buyut
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {kinship.paternalGrandparents.map((gp) =>
                          renderRelativeButton(
                            gp,
                            gp.gender === 'female' ? 'Nenek · Pihak Ayah' : 'Kakek · Pihak Ayah'
                          )
                        )}
                        {kinship.maternalGrandparents.map((gp) =>
                          renderRelativeButton(
                            gp,
                            gp.gender === 'female' ? 'Nenek · Pihak Ibu' : 'Kakek · Pihak Ibu'
                          )
                        )}
                        {kinship.grandparents
                          .filter(
                            (gp) =>
                              !kinship.paternalGrandparents.some((p) => p.id === gp.id) &&
                              !kinship.maternalGrandparents.some((m) => m.id === gp.id)
                          )
                          .map((gp) =>
                            renderRelativeButton(gp, gp.gender === 'female' ? 'Nenek' : 'Kakek')
                          )}
                        {kinship.greatGrandparents.map((ggp) => renderRelativeButton(ggp, 'Buyut'))}
                      </div>
                    </div>
                  )}

                  {(kinship.paternalUnclesAunts.length > 0 ||
                    kinship.maternalUnclesAunts.length > 0) && (
                    <div className="space-y-1.5 border-t border-[#F0ECE3] pt-2.5 dark:border-[#24362C]">
                      <p className="text-[11px] font-semibold text-[#526058] dark:text-[#9CB0A4]">
                        Paman & Bibi
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {kinship.paternalUnclesAunts.map((item) =>
                          renderRelativeButton(item.member, item.label)
                        )}
                        {kinship.maternalUnclesAunts.map((item) =>
                          renderRelativeButton(item.member, item.label)
                        )}
                      </div>
                    </div>
                  )}

                  {(kinship.paternalCousins.length > 0 ||
                    kinship.maternalCousins.length > 0 ||
                    kinship.nephewsNieces.length > 0) && (
                    <div className="space-y-1.5 border-t border-[#F0ECE3] pt-2.5 dark:border-[#24362C]">
                      <p className="text-[11px] font-semibold text-[#526058] dark:text-[#9CB0A4]">
                        Sepupu & Keponakan
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {kinship.paternalCousins.map((item) =>
                          renderRelativeButton(item.member, item.label)
                        )}
                        {kinship.maternalCousins.map((item) =>
                          renderRelativeButton(item.member, item.label)
                        )}
                        {kinship.nephewsNieces.map((item) =>
                          renderRelativeButton(item.member, item.label)
                        )}
                      </div>
                    </div>
                  )}

                  {(kinship.grandchildren.length > 0 ||
                    kinship.greatGrandchildren.length > 0 ||
                    kinship.fourthGenDescendants.length > 0 ||
                    kinship.furtherDescendants.length > 0) && (
                    <div className="space-y-1.5 border-t border-[#F0ECE3] pt-2.5 dark:border-[#24362C]">
                      <p className="text-[11px] font-semibold text-[#526058] dark:text-[#9CB0A4]">
                        Cucu, Cicit, Piut & Keturunan Lanjutan
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {kinship.grandchildren.map((gc) =>
                          renderRelativeButton(
                            gc,
                            gc.gender === 'male'
                              ? 'Cucu Lk'
                              : gc.gender === 'female'
                              ? 'Cucu Pr'
                              : 'Cucu'
                          )
                        )}
                        {kinship.greatGrandchildren.map((ggc) =>
                          renderRelativeButton(
                            ggc,
                            ggc.gender === 'male'
                              ? 'Cicit Lk'
                              : ggc.gender === 'female'
                              ? 'Cicit Pr'
                              : 'Cicit'
                          )
                        )}
                        {kinship.fourthGenDescendants.map((g4) => renderRelativeButton(g4, 'Piut'))}
                        {kinship.furtherDescendants.map((fd) =>
                          renderRelativeButton(fd.member, fd.label)
                        )}
                      </div>
                    </div>
                  )}

                  {(kinship.inLaws.length > 0 || kinship.stepRelations.length > 0) && (
                    <div className="space-y-1.5 border-t border-[#F0ECE3] pt-2.5 dark:border-[#24362C]">
                      <p className="text-[11px] font-semibold text-[#526058] dark:text-[#9CB0A4]">
                        Hubungan Pernikahan & Keluarga Tiri
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {kinship.inLaws.map((item) =>
                          renderRelativeButton(item.member, item.label)
                        )}
                        {kinship.stepRelations.map((item) =>
                          renderRelativeButton(item.member, item.label)
                        )}
                      </div>
                    </div>
                  )}

                  {(kinship.guardianRelations.length > 0 ||
                    kinship.wards.length > 0 ||
                    kinship.caregivingRelations.length > 0) && (
                    <div className="space-y-2 rounded-xl border border-[#CFE0F5] bg-[#F4F8FE] p-3 dark:border-[#294361] dark:bg-[#14202E]">
                      <p className="text-[11px] font-semibold text-[#1D4E89] dark:text-[#93C5FD]">
                        Pengaturan Wali & Pengasuhan (Non-Biologis)
                      </p>
                      {kinship.guardianRelations.length > 0 && (
                        <div className="space-y-1">
                          <p className="text-[10.5px] font-medium text-[#475569] dark:text-[#94A3B8]">
                            Wali yang Menjaga:
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {kinship.guardianRelations.map((gr) =>
                              renderRelativeButton(gr.member, gr.label)
                            )}
                          </div>
                        </div>
                      )}
                      {kinship.wards.length > 0 && (
                        <div className="space-y-1">
                          <p className="text-[10.5px] font-medium text-[#475569] dark:text-[#94A3B8]">
                            Dalam Perwalian:
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {kinship.wards.map((w) => renderRelativeButton(w.member, w.label))}
                          </div>
                        </div>
                      )}
                      {kinship.caregivingRelations.length > 0 && (
                        <div className="space-y-1">
                          <p className="text-[10.5px] font-medium text-[#475569] dark:text-[#94A3B8]">
                            Keluarga Angkat & Asuh:
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {kinship.caregivingRelations.map((c) =>
                              renderRelativeButton(c.member, c.label)
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {kinship.otherRelations.length > 0 && (
                    <div className="space-y-1.5 border-t border-[#F0ECE3] pt-2.5 dark:border-[#24362C]">
                      <p className="text-[11px] font-semibold text-[#526058] dark:text-[#9CB0A4]">
                        Kerabat & Hubungan Khusus
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {kinship.otherRelations.map((item) =>
                          renderRelativeButton(item.member, item.label)
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </section>

              <section className="space-y-2.5 border-t border-[#ECE7DD] pt-4 dark:border-[#24362C]">
                <h3 className="text-xs font-semibold tracking-wide text-[#7A5C43] dark:text-[#D1AA89]">
                  Informasi Tambahan
                </h3>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                  <div>
                    <dt className="text-[#6D7B72] dark:text-[#92A69B]">Pekerjaan</dt>
                    <dd className="mt-0.5 font-medium text-[#1A241E] dark:text-[#ECF1EE]">
                      {member.occupation || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#6D7B72] dark:text-[#92A69B]">Pendidikan</dt>
                    <dd className="mt-0.5 font-medium text-[#1A241E] dark:text-[#ECF1EE]">
                      {member.education || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#6D7B72] dark:text-[#92A69B]">Agama</dt>
                    <dd className="mt-0.5 font-medium text-[#1A241E] dark:text-[#ECF1EE]">
                      {member.religion || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#6D7B72] dark:text-[#92A69B]">Domisili</dt>
                    <dd className="mt-0.5 font-medium text-[#1A241E] dark:text-[#ECF1EE]">
                      {member.address || '—'}
                    </dd>
                  </div>
                </dl>

                {member.biography && (
                  <div className="pt-1">
                    <p className="text-xs font-medium text-[#6D7B72] dark:text-[#92A69B]">Biografi</p>
                    <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-[#2C3831] dark:text-[#CBD7D0]">
                      {member.biography}
                    </p>
                  </div>
                )}
                {member.life_story && (
                  <div className="pt-1">
                    <p className="text-xs font-medium text-[#6D7B72] dark:text-[#92A69B]">Cerita Kehidupan</p>
                    <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-[#2C3831] dark:text-[#CBD7D0]">
                      {member.life_story}
                    </p>
                  </div>
                )}
                {member.notes && (
                  <div className="pt-1">
                    <p className="text-xs font-medium text-[#6D7B72] dark:text-[#92A69B]">Catatan Keluarga</p>
                    <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-[#2C3831] dark:text-[#CBD7D0]">
                      {member.notes}
                    </p>
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </aside>
    </>
  );
}
