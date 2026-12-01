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
  marriageStatusLabel,
} from '../../utils/formatters';

interface MemberInfoDrawerProps {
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

  // Inline edit state (updates card & drawer immediately without leaving Family Tree)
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
    if (!fullName.trim()) {
      onNotify('error', 'Nama lengkap tidak boleh kosong.');
      return;
    }
    setSaving(true);
    try {
      await updateFamilyMember(member.id, {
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
      className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD5C9] bg-[#FAF7F0] px-2.5 py-1.5 text-left text-xs font-medium text-[#1B3B2B] transition-colors hover:border-[#1B3B2B] hover:bg-[#EDE6D8]"
    >
      <span>{rel.full_name}</span>
      {sublabel && <span className="text-[11px] text-[#7A5C43]">({sublabel})</span>}
    </button>
  );

  return (
    <>
      {/* Backdrop for mobile bottom sheet */}
      <div
        className="fixed inset-0 z-40 bg-[#142019]/40 backdrop-blur-xs md:hidden"
        onClick={onClose}
      />

      {/* Side Drawer on Desktop / Bottom Sheet on Mobile */}
      <aside
        aria-label="Panel Informasi Anggota Keluarga"
        className="fixed bottom-0 left-0 right-0 z-50 flex max-h-[85vh] flex-col rounded-t-2xl border-t border-[#DCD5C9] bg-white shadow-2xl md:bottom-0 md:left-auto md:right-0 md:top-0 md:max-h-screen md:w-[440px] md:rounded-none md:border-l md:border-t-0"
      >
        {/* Mobile Handle Bar */}
        <div className="flex justify-center pt-2.5 md:hidden">
          <div className="h-1 w-12 rounded-full bg-[#D5CEC2]" />
        </div>

        {/* Drawer Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E4DFD5] bg-[#FAF7F0] px-5 py-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#D8D0C2] bg-[#1B3B2B] text-white">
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
              <h2 className="truncate font-serif text-lg font-semibold text-[#1B3B2B]">
                {member.full_name}
              </h2>
              <p className="mt-0.5 text-xs text-[#526058]">
                {member.nickname ? `"${member.nickname}" · ` : ''}
                {kinship.generationLabel}
              </p>
              <p className="mt-0.5 text-xs font-medium text-[#7A5C43]">
                {genderLabel(member.gender)} ·{' '}
                {member.is_alive ? 'Masih Hidup' : 'Telah Meninggal'}
                {age !== null ? ` · ${age} tahun` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#526058] hover:bg-[#EAE3D5]"
            aria-label="Tutup Panel"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 6 Mandatory Action Buttons */}
        <div className="grid grid-cols-3 gap-1.5 border-b border-[#E4DFD5] bg-white px-4 py-3">
          <button
            type="button"
            onClick={() => onOpenFullProfile(member.id)}
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#DCD5C9] px-2 py-1.5 text-[11px] font-medium text-[#1A241E] hover:bg-[#F3EFE6]"
          >
            <ExternalLink className="h-3 w-3" />
            <span className="truncate">Profil Lengkap</span>
          </button>
          <button
            type="button"
            onClick={() => setInlineEditing((v) => !v)}
            className={`inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-medium ${
              inlineEditing
                ? 'bg-[#7A5C43] text-white'
                : 'bg-[#1B3B2B] text-white hover:bg-[#132B1F]'
            }`}
          >
            <Edit3 className="h-3 w-3" />
            <span className="truncate">{inlineEditing ? 'Batal Edit' : 'Edit Data'}</span>
          </button>
          <button
            type="button"
            onClick={() => onFocusOnTree(member.id)}
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#DCD5C9] px-2 py-1.5 text-[11px] font-medium text-[#1B3B2B] hover:bg-[#F3EFE6]"
          >
            <Crosshair className="h-3 w-3" />
            <span className="truncate">Fokus Tree</span>
          </button>
          <button
            type="button"
            onClick={() => onViewAncestors(member.id)}
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#DCD5C9] px-2 py-1.5 text-[11px] font-medium text-[#34423A] hover:bg-[#F3EFE6]"
          >
            <ArrowUpRight className="h-3 w-3" />
            <span className="truncate">Lihat Leluhur</span>
          </button>
          <button
            type="button"
            onClick={() => onViewDescendants(member.id)}
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#DCD5C9] px-2 py-1.5 text-[11px] font-medium text-[#34423A] hover:bg-[#F3EFE6]"
          >
            <ArrowDownRight className="h-3 w-3" />
            <span className="truncate">Lihat Keturunan</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#DCD5C9] px-2 py-1.5 text-[11px] font-medium text-[#526058] hover:bg-[#F3EFE6]"
          >
            <X className="h-3 w-3" />
            <span className="truncate">Tutup Panel</span>
          </button>
        </div>

        {/* Scrollable Body: Inline Edit Form OR Detailed Info */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {inlineEditing ? (
            <form onSubmit={handleSaveInline} className="space-y-3.5">
              <p className="text-xs font-semibold text-[#7A5C43]">
                Edit Langsung di Family Tree
              </p>
              <div>
                <label className="block text-xs font-medium text-[#34423A]">Nama Lengkap *</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3 py-1.5 text-sm focus:border-[#1B3B2B] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#34423A]">Panggilan</label>
                  <input
                    type="text"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3 py-1.5 text-sm focus:border-[#1B3B2B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#34423A]">Jenis Kelamin</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as Gender)}
                    className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-sm focus:border-[#1B3B2B] focus:outline-none"
                  >
                    <option value="male">Laki-laki</option>
                    <option value="female">Perempuan</option>
                    <option value="other">Lainnya</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#34423A]">Tempat Lahir</label>
                  <input
                    type="text"
                    value={birthPlace}
                    onChange={(e) => setBirthPlace(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3 py-1.5 text-sm focus:border-[#1B3B2B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#34423A]">Tanggal Lahir</label>
                  <input
                    type="date"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3 py-1.5 text-sm tabular-nums focus:border-[#1B3B2B] focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#34423A]">Status Kehidupan</label>
                <select
                  value={isAlive ? 'alive' : 'deceased'}
                  onChange={(e) => setIsAlive(e.target.value === 'alive')}
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-sm focus:border-[#1B3B2B] focus:outline-none"
                >
                  <option value="alive">Masih Hidup</option>
                  <option value="deceased">Telah Meninggal</option>
                </select>
              </div>
              {!isAlive && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#34423A]">
                      Tanggal Wafat
                    </label>
                    <input
                      type="date"
                      value={deathDate}
                      onChange={(e) => setDeathDate(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3 py-1.5 text-sm tabular-nums focus:border-[#1B3B2B] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#34423A]">
                      Tempat Wafat
                    </label>
                    <input
                      type="text"
                      value={deathPlace}
                      onChange={(e) => setDeathPlace(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3 py-1.5 text-sm focus:border-[#1B3B2B] focus:outline-none"
                    />
                  </div>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#34423A]">Pekerjaan</label>
                  <input
                    type="text"
                    value={occupation}
                    onChange={(e) => setOccupation(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3 py-1.5 text-sm focus:border-[#1B3B2B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#34423A]">Pendidikan</label>
                  <input
                    type="text"
                    value={education}
                    onChange={(e) => setEducation(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3 py-1.5 text-sm focus:border-[#1B3B2B] focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#34423A]">Agama</label>
                  <input
                    type="text"
                    value={religion}
                    onChange={(e) => setReligion(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3 py-1.5 text-sm focus:border-[#1B3B2B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#34423A]">Domisili</label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3 py-1.5 text-sm focus:border-[#1B3B2B] focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#34423A]">Biografi</label>
                <textarea
                  rows={2}
                  value={biography}
                  onChange={(e) => setBiography(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3 py-1.5 text-sm focus:border-[#1B3B2B] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#34423A]">
                  Cerita Kehidupan
                </label>
                <textarea
                  rows={2}
                  value={lifeStory}
                  onChange={(e) => setLifeStory(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3 py-1.5 text-sm focus:border-[#1B3B2B] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#34423A]">
                  Catatan Keluarga
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3 py-1.5 text-sm focus:border-[#1B3B2B] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setInlineEditing(false)}
                  className="rounded-lg border border-[#DCD5C9] px-3.5 py-2 text-xs font-medium text-[#34423A]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B3B2B] px-4 py-2 text-xs font-medium text-white hover:bg-[#132B1F] disabled:opacity-50"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Simpan Perubahan</span>
                </button>
              </div>
            </form>
          ) : (
            <>
              {/* Quick Add Family Connections directly from Tree */}
              <div className="rounded-xl border border-[#E4DFD5] bg-[#FAF7F0] p-3">
                <p className="text-[11px] font-semibold text-[#7A5C43]">
                  Tambah Relasi Langsung
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => onQuickAddRelation('child', member)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#D8D0C2] bg-white px-2.5 py-1.5 text-xs font-medium text-[#1B3B2B] hover:border-[#1B3B2B]"
                  >
                    <Plus className="h-3 w-3" />
                    Tambah Anak
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickAddRelation('spouse', member)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#D8D0C2] bg-white px-2.5 py-1.5 text-xs font-medium text-[#7A5C43] hover:border-[#7A5C43]"
                  >
                    <Heart className="h-3 w-3" />
                    Tambah Pasangan
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onQuickAddRelation(kinship.father ? 'mother' : 'father', member)
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-[#D8D0C2] bg-white px-2.5 py-1.5 text-xs font-medium text-[#34423A] hover:border-[#1B3B2B]"
                  >
                    <UserPlus className="h-3 w-3" />
                    Tambah Orang Tua
                  </button>
                </div>
              </div>

              {/* Personal Identity */}
              <section className="space-y-2.5">
                <h3 className="text-xs font-semibold tracking-wide text-[#7A5C43]">
                  Identitas Pribadi
                </h3>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                  <div>
                    <dt className="text-[#6D7B72]">Tempat Lahir</dt>
                    <dd className="mt-0.5 font-medium text-[#1A241E]">
                      {member.birth_place || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#6D7B72]">Tanggal Lahir</dt>
                    <dd className="mt-0.5 font-medium text-[#1A241E] tabular-nums">
                      {formatDateId(member.birth_date)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#6D7B72]">Usia</dt>
                    <dd className="mt-0.5 font-medium text-[#1A241E] tabular-nums">
                      {age !== null ? `${age} tahun` : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#6D7B72]">Status</dt>
                    <dd className="mt-0.5 font-medium text-[#1A241E]">
                      {member.is_alive ? 'Masih Hidup' : 'Telah Meninggal'}
                    </dd>
                  </div>
                  {!member.is_alive && (
                    <>
                      <div>
                        <dt className="text-[#6D7B72]">Tanggal Meninggal</dt>
                        <dd className="mt-0.5 font-medium text-[#1A241E] tabular-nums">
                          {formatDateId(member.death_date)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#6D7B72]">Tempat Meninggal</dt>
                        <dd className="mt-0.5 font-medium text-[#1A241E]">
                          {member.death_place || '—'}
                        </dd>
                      </div>
                    </>
                  )}
                </dl>
              </section>

              {/* Family Information (Every name clickable) */}
              <section className="space-y-3 border-t border-[#ECE7DD] pt-4">
                <h3 className="text-xs font-semibold tracking-wide text-[#7A5C43]">
                  Informasi Keluarga (Klik Nama untuk Menelusuri)
                </h3>

                <div className="space-y-2.5 text-xs">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="mb-1 text-[#6D7B72]">Ayah</p>
                      {kinship.father ? (
                        renderRelativeButton(kinship.father)
                      ) : (
                        <span className="text-[#7A877F]">Belum diketahui</span>
                      )}
                    </div>
                    <div>
                      <p className="mb-1 text-[#6D7B72]">Ibu</p>
                      {kinship.mother ? (
                        renderRelativeButton(kinship.mother)
                      ) : (
                        <span className="text-[#7A877F]">Belum diketahui</span>
                      )}
                    </div>
                  </div>

                  <div>
                    <p className="mb-1 text-[#6D7B72]">Pasangan</p>
                    {kinship.spouses.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {kinship.spouses.map(({ member: sp, marriage }) =>
                          renderRelativeButton(
                            sp,
                            marriage ? marriageStatusLabel(marriage.marriage_status) : undefined
                          )
                        )}
                      </div>
                    ) : (
                      <span className="text-[#7A877F]">Belum tercatat</span>
                    )}
                  </div>

                  <div>
                    <p className="mb-1 text-[#6D7B72] tabular-nums">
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
                    <p className="mb-1 text-[#6D7B72] tabular-nums">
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
                      <p className="mb-1 text-[#6D7B72]">Kakek & Nenek</p>
                      <div className="flex flex-wrap gap-1.5">
                        {kinship.grandparents.map((gp) => renderRelativeButton(gp))}
                      </div>
                    </div>
                  )}

                  {kinship.grandchildren.length > 0 && (
                    <div>
                      <p className="mb-1 text-[#6D7B72] tabular-nums">
                        Cucu ({kinship.grandchildren.length})
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {kinship.grandchildren.map((gc) => renderRelativeButton(gc))}
                      </div>
                    </div>
                  )}
                </div>
              </section>

              {/* Additional Information */}
              <section className="space-y-2.5 border-t border-[#ECE7DD] pt-4">
                <h3 className="text-xs font-semibold tracking-wide text-[#7A5C43]">
                  Informasi Tambahan
                </h3>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                  <div>
                    <dt className="text-[#6D7B72]">Pekerjaan</dt>
                    <dd className="mt-0.5 font-medium text-[#1A241E]">
                      {member.occupation || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#6D7B72]">Pendidikan</dt>
                    <dd className="mt-0.5 font-medium text-[#1A241E]">
                      {member.education || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#6D7B72]">Agama</dt>
                    <dd className="mt-0.5 font-medium text-[#1A241E]">
                      {member.religion || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#6D7B72]">Domisili</dt>
                    <dd className="mt-0.5 font-medium text-[#1A241E]">
                      {member.address || '—'}
                    </dd>
                  </div>
                </dl>

                {member.biography && (
                  <div className="pt-1">
                    <p className="text-xs font-medium text-[#6D7B72]">Biografi</p>
                    <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-[#2C3831]">
                      {member.biography}
                    </p>
                  </div>
                )}
                {member.life_story && (
                  <div className="pt-1">
                    <p className="text-xs font-medium text-[#6D7B72]">Cerita Kehidupan</p>
                    <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-[#2C3831]">
                      {member.life_story}
                    </p>
                  </div>
                )}
                {member.notes && (
                  <div className="pt-1">
                    <p className="text-xs font-medium text-[#6D7B72]">Catatan Keluarga</p>
                    <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-[#2C3831]">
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
