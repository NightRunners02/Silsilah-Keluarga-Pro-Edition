import {
  ArrowDownRight,
  ArrowUpRight,
  Crosshair,
  Edit3,
  ExternalLink,
  Heart,
  Loader2,
  Plus,
  UserPlus,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { updateFamilyMember } from '../../services/familyService';
import type { FamilyMember, Gender, MemberKinship } from '../../types/family';
import {
  calculateAge,
  formatDateId,
  genderLabel,
  getInitials,
  isSafeHttpUrl,
} from '../../utils/formatters';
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
  onMemberUpdated: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export function MemberInfoDrawer({
  familyId,
  canEdit,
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

  useEffect(() => {
    if (!kinship) {
      setInlineEditing(false);
      return;
    }
    const m = kinship.member;
    setInlineEditing(false);
    setFullName(m.full_name);
    setNickname(m.nickname || '');
    setGender(m.gender);
    setBirthPlace(m.birth_place || '');
    setBirthDate(m.birth_date || '');
    setIsAlive(m.is_alive);
    setDeathDate(m.death_date || '');
    setDeathPlace(m.death_place || '');
    setOccupation(m.occupation || '');
    setEducation(m.education || '');
    setReligion(m.religion || '');
    setAddress(m.address || '');
    setBiography(m.biography || '');
    setLifeStory(m.life_story || '');
    setNotes(m.notes || '');
  }, [kinship]);

  if (!kinship) return null;

  const { member } = kinship;
  const age = calculateAge(member.birth_date, member.death_date, member.is_alive);

  const handleSaveInline = async (e: FormEvent) => {
    e.preventDefault();
    if (!canEdit || !familyId) return;
    if (!fullName.trim()) {
      onNotify('error', 'Nama lengkap tidak boleh kosong.');
      return;
    }
    setSaving(true);
    try {
      await updateFamilyMember(member.id, familyId, {
        full_name: fullName.trim(),
        nickname: nickname.trim() || null,
        gender,
        birth_place: birthPlace.trim() || null,
        birth_date: birthDate || null,
        is_alive: isAlive,
        death_date: isAlive ? null : deathDate || null,
        death_place: isAlive ? null : deathPlace.trim() || null,
        occupation: occupation.trim() || null,
        education: education.trim() || null,
        religion: religion.trim() || null,
        address: address.trim() || null,
        biography: biography.trim() || null,
        life_story: lifeStory.trim() || null,
        notes: notes.trim() || null,
      });
      setInlineEditing(false);
      onMemberUpdated();
      onNotify('success', `Data ${fullName.trim()} langsung diperbarui.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memperbarui anggota.');
    } finally {
      setSaving(false);
    }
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
              onClick={() => setInlineEditing((v) => !v)}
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
                Edit Langsung di Family Tree
              </p>
              <div>
                <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">Nama Lengkap *</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-sm focus:border-[#1B3B2B] focus:outline-none dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">Panggilan</label>
                  <input
                    type="text"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-sm dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">Jenis Kelamin</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as Gender)}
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
                    onChange={(e) => setBirthPlace(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-sm dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">Tanggal Lahir</label>
                  <input
                    type="date"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-sm tabular-nums dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">Status Kehidupan</label>
                <select
                  value={isAlive ? 'alive' : 'deceased'}
                  onChange={(e) => setIsAlive(e.target.value === 'alive')}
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
                      onChange={(e) => setDeathDate(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-sm tabular-nums dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">Tempat Wafat</label>
                    <input
                      type="text"
                      value={deathPlace}
                      onChange={(e) => setDeathPlace(e.target.value)}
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
                    onChange={(e) => setOccupation(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-sm dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">Pendidikan</label>
                  <input
                    type="text"
                    value={education}
                    onChange={(e) => setEducation(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-sm dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">Agama</label>
                  <input
                    type="text"
                    value={religion}
                    onChange={(e) => setReligion(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-sm dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">Domisili</label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-sm dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">Biografi</label>
                <textarea
                  rows={2}
                  value={biography}
                  onChange={(e) => setBiography(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-sm dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">Cerita Kehidupan</label>
                <textarea
                  rows={2}
                  value={lifeStory}
                  onChange={(e) => setLifeStory(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-sm dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">Catatan Keluarga</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-sm dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setInlineEditing(false)}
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
                  Informasi Keluarga (Klik Nama untuk Menelusuri)
                </h3>

                <div className="space-y-2.5 text-xs">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="mb-1 text-[#6D7B72] dark:text-[#92A69B]">Ayah</p>
                      {kinship.father ? (
                        renderRelativeButton(kinship.father)
                      ) : (
                        <span className="text-[#7A877F]">Belum diketahui</span>
                      )}
                    </div>
                    <div>
                      <p className="mb-1 text-[#6D7B72] dark:text-[#92A69B]">Ibu</p>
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
                        {kinship.children.map((c) => renderRelativeButton(c))}
                      </div>
                    ) : (
                      <span className="text-[#7A877F]">Belum ada anak tercatat</span>
                    )}
                  </div>

                  <div>
                    <p className="mb-1 text-[#6D7B72] tabular-nums dark:text-[#92A69B]">
                      Saudara Kandung ({kinship.siblings.length})
                    </p>
                    {kinship.siblings.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {kinship.siblings.map((s) => renderRelativeButton(s))}
                      </div>
                    ) : (
                      <span className="text-[#7A877F]">Belum ada saudara kandung</span>
                    )}
                  </div>

                  {kinship.grandparents.length > 0 && (
                    <div>
                      <p className="mb-1 text-[#6D7B72] dark:text-[#92A69B]">Kakek & Nenek</p>
                      <div className="flex flex-wrap gap-1.5">
                        {kinship.grandparents.map((gp) => renderRelativeButton(gp))}
                      </div>
                    </div>
                  )}

                  {kinship.grandchildren.length > 0 && (
                    <div>
                      <p className="mb-1 text-[#6D7B72] tabular-nums dark:text-[#92A69B]">
                        Cucu ({kinship.grandchildren.length})
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {kinship.grandchildren.map((gc) => renderRelativeButton(gc))}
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
