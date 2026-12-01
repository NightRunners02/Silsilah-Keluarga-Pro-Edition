import { Loader2, Upload, UserRound, X } from 'lucide-react';
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { createFamilyMember, updateFamilyMember } from '../../services/familyService';
import {
  createFamilyMarriage,
  createFamilyRelationship,
} from '../../services/relationshipService';
import { uploadFileToSupabase } from '../../services/storageService';
import type { FamilyMember, Gender } from '../../types/family';
import { isSafeHttpUrl } from '../../utils/formatters';
import type { KinshipGraph } from '../../utils/kinship';

export interface PresetRelationContext {
  relationRole: 'child' | 'father' | 'mother' | 'spouse';
  targetMember: FamilyMember;
}

interface MemberFormModalProps {
  open: boolean;
  editMember?: FamilyMember | null;
  presetRelation?: PresetRelationContext | null;
  allMembers: FamilyMember[];
  graph: KinshipGraph;
  onClose: () => void;
  onSaved: (member: FamilyMember, isNew: boolean) => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export function MemberFormModal({
  open,
  editMember,
  presetRelation,
  allMembers,
  graph,
  onClose,
  onSaved,
  onNotify,
}: MemberFormModalProps) {
  const [fullName, setFullName] = useState('');
  const [nickname, setNickname] = useState('');
  const [gender, setGender] = useState<Gender>('male');
  const [birthPlace, setBirthPlace] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [isAlive, setIsAlive] = useState(true);
  const [deathDate, setDeathDate] = useState('');
  const [deathPlace, setDeathPlace] = useState('');
  const [religion, setReligion] = useState('');
  const [occupation, setOccupation] = useState('');
  const [education, setEducation] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [biography, setBiography] = useState('');
  const [lifeStory, setLifeStory] = useState('');
  const [achievements, setAchievements] = useState('');
  const [notes, setNotes] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [customGeneration, setCustomGeneration] = useState<string>('');

  // Quick family linkages during creation
  const [fatherId, setFatherId] = useState('');
  const [motherId, setMotherId] = useState('');
  const [spouseId, setSpouseId] = useState('');

  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFormError(null);

    if (editMember) {
      setFullName(editMember.full_name);
      setNickname(editMember.nickname || '');
      setGender(editMember.gender);
      setBirthPlace(editMember.birth_place || '');
      setBirthDate(editMember.birth_date || '');
      setIsAlive(editMember.is_alive);
      setDeathDate(editMember.death_date || '');
      setDeathPlace(editMember.death_place || '');
      setReligion(editMember.religion || '');
      setOccupation(editMember.occupation || '');
      setEducation(editMember.education || '');
      setAddress(editMember.address || '');
      setPhone(editMember.phone || '');
      setEmail(editMember.email || '');
      setBiography(editMember.biography || '');
      setLifeStory(editMember.life_story || '');
      setAchievements(editMember.achievements || '');
      setNotes(editMember.notes || '');
      setPhotoUrl(editMember.photo_url || '');
      setCustomGeneration(editMember.custom_generation ? String(editMember.custom_generation) : '');
      setFatherId('');
      setMotherId('');
      setSpouseId('');
    } else {
      setFullName('');
      setNickname('');
      setGender(
        presetRelation?.relationRole === 'mother'
          ? 'female'
          : presetRelation?.relationRole === 'father'
          ? 'male'
          : 'male'
      );
      setBirthPlace('');
      setBirthDate('');
      setIsAlive(true);
      setDeathDate('');
      setDeathPlace('');
      setReligion('');
      setOccupation('');
      setEducation('');
      setAddress('');
      setPhone('');
      setEmail('');
      setBiography('');
      setLifeStory('');
      setAchievements('');
      setNotes('');
      setPhotoUrl('');
      setCustomGeneration('');

      // Pre-fill based on quick action from tree card
      if (presetRelation?.relationRole === 'child') {
        const target = presetRelation.targetMember;
        if (target.gender === 'female') {
          setMotherId(target.id);
          const sp = Array.from(graph.spousesOf.get(target.id) || [])[0] || '';
          setFatherId(sp);
        } else {
          setFatherId(target.id);
          const sp = Array.from(graph.spousesOf.get(target.id) || [])[0] || '';
          setMotherId(sp);
        }
        setSpouseId('');
      } else if (presetRelation?.relationRole === 'spouse') {
        setSpouseId(presetRelation.targetMember.id);
        setFatherId('');
        setMotherId('');
      } else {
        setFatherId('');
        setMotherId('');
        setSpouseId('');
      }
    }
  }, [open, editMember, presetRelation, graph]);

  if (!open) return null;

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setFormError(null);
    try {
      const { url } = await uploadFileToSupabase('family-photos', file, 'avatars');
      setPhotoUrl(url);
      onNotify('success', 'Foto profil berhasil diunggah ke Supabase Storage.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengunggah foto.';
      setFormError(msg);
      onNotify('error', msg);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!fullName.trim()) {
      setFormError('Nama lengkap wajib diisi.');
      return;
    }

    if (!isAlive && birthDate && deathDate && deathDate < birthDate) {
      setFormError('Tanggal meninggal tidak boleh lebih awal dari tanggal lahir.');
      return;
    }

    if (photoUrl.trim() && !isSafeHttpUrl(photoUrl.trim())) {
      setFormError('URL foto harus berupa tautan http:// atau https:// yang valid.');
      return;
    }

    const genNum = customGeneration.trim() ? Number(customGeneration) : null;
    if (genNum !== null && (Number.isNaN(genNum) || genNum < 1 || genNum > 30)) {
      setFormError('Nomor generasi harus antara 1 sampai 30.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        full_name: fullName.trim(),
        nickname: nickname.trim() || null,
        gender,
        birth_place: birthPlace.trim() || null,
        birth_date: birthDate || null,
        is_alive: isAlive,
        death_date: isAlive ? null : deathDate || null,
        death_place: isAlive ? null : deathPlace.trim() || null,
        religion: religion.trim() || null,
        occupation: occupation.trim() || null,
        education: education.trim() || null,
        address: address.trim() || null,
        phone: phone.trim() || null,
        email: email.trim() || null,
        biography: biography.trim() || null,
        life_story: lifeStory.trim() || null,
        achievements: achievements.trim() || null,
        notes: notes.trim() || null,
        photo_url: photoUrl.trim() || null,
        custom_generation: genNum,
      };

      if (editMember) {
        const updated = await updateFamilyMember(editMember.id, payload);
        onNotify('success', `Data ${updated.full_name} berhasil diperbarui.`);
        onSaved(updated, false);
        onClose();
      } else {
        const created = await createFamilyMember(payload);

        // Create optional parent / spouse linkages right away
        if (fatherId) {
          await createFamilyRelationship(fatherId, created.id, 'father', null, graph);
        }
        if (motherId && motherId !== fatherId) {
          await createFamilyRelationship(motherId, created.id, 'mother', null, graph);
        }
        if (spouseId) {
          await createFamilyMarriage(
            {
              person_one_id: spouseId,
              person_two_id: created.id,
              marriage_date: null,
              divorce_date: null,
              marriage_status: 'married',
              notes: null,
            },
            graph
          );
        }
        if (presetRelation?.relationRole === 'father' || presetRelation?.relationRole === 'mother') {
          await createFamilyRelationship(
            created.id,
            presetRelation.targetMember.id,
            presetRelation.relationRole,
            null,
            graph
          );
        }

        onNotify('success', `${created.full_name} berhasil ditambahkan ke silsilah keluarga.`);
        onSaved(created, true);
        onClose();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan data anggota.';
      setFormError(msg);
      onNotify('error', msg);
    } finally {
      setSaving(false);
    }
  };

  const title = editMember
    ? `Edit Data · ${editMember.full_name}`
    : presetRelation
    ? presetRelation.relationRole === 'child'
      ? `Tambah Anak untuk ${presetRelation.targetMember.full_name}`
      : presetRelation.relationRole === 'spouse'
      ? `Tambah Pasangan untuk ${presetRelation.targetMember.full_name}`
      : `Tambah Orang Tua untuk ${presetRelation.targetMember.full_name}`
    : 'Tambah Anggota Keluarga Baru';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#142019]/55 p-3 backdrop-blur-xs md:p-6">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#E4DFD5] bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E4DFD5] bg-[#FAF7F0] px-6 py-4">
          <div>
            <h2 className="font-serif text-xl font-semibold text-[#1B3B2B]">{title}</h2>
            <p className="mt-0.5 text-xs text-[#64726A]">
              Lengkapi identitas, relasi keluarga, dan riwayat hidup anggota.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-[#526058] hover:bg-[#EDE7DA]"
            aria-label="Tutup formulir"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
              {formError}
            </div>
          )}

          {/* Photo + Core Identity */}
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
            <div className="flex flex-col items-center gap-2.5 sm:w-36 shrink-0">
              <div className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-2xl border border-[#DCD5C9] bg-[#F4F0E7]">
                {isSafeHttpUrl(photoUrl) ? (
                  <img
                    src={photoUrl}
                    alt={fullName || 'Foto profil'}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <UserRound className="h-10 w-10 text-[#96A29B]" />
                )}
              </div>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#D5CEC2] bg-white px-3 py-1.5 text-xs font-medium text-[#1B3B2B] hover:bg-[#F3EFE6]">
                {uploadingPhoto ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Upload className="h-3.5 w-3.5" />
                )}
                <span>{uploadingPhoto ? 'Mengunggah...' : 'Unggah Foto'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoUpload}
                  disabled={uploadingPhoto}
                  className="hidden"
                />
              </label>
            </div>

            <div className="grid flex-1 grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#34423A]">
                  Nama Lengkap *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Contoh: H. Ahmad Wijaya"
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3.5 py-2 text-sm text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#34423A]">
                  Nama Panggilan
                </label>
                <input
                  type="text"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="Contoh: Pak Ahmad"
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3.5 py-2 text-sm text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#34423A]">
                  Jenis Kelamin *
                </label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as Gender)}
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3.5 py-2 text-sm text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none"
                >
                  <option value="male">Laki-laki</option>
                  <option value="female">Perempuan</option>
                  <option value="other">Lainnya</option>
                </select>
              </div>
            </div>
          </div>

          {/* Birth & Death */}
          <div className="border-t border-[#ECE7DD] pt-5">
            <h3 className="text-xs font-semibold tracking-wide text-[#7A5C43]">
              Kelahiran & Status Kehidupan
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-[#49574F]">Tempat Lahir</label>
                <input
                  type="text"
                  value={birthPlace}
                  onChange={(e) => setBirthPlace(e.target.value)}
                  placeholder="Kota / Kabupaten"
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3 py-2 text-sm focus:border-[#1B3B2B] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#49574F]">Tanggal Lahir</label>
                <input
                  type="date"
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3 py-2 text-sm tabular-nums focus:border-[#1B3B2B] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#49574F]">
                  Status Kehidupan
                </label>
                <select
                  value={isAlive ? 'alive' : 'deceased'}
                  onChange={(e) => setIsAlive(e.target.value === 'alive')}
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-sm focus:border-[#1B3B2B] focus:outline-none"
                >
                  <option value="alive">Masih Hidup</option>
                  <option value="deceased">Telah Meninggal</option>
                </select>
              </div>

              {!isAlive && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-[#49574F]">
                      Tanggal Meninggal
                    </label>
                    <input
                      type="date"
                      value={deathDate}
                      onChange={(e) => setDeathDate(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3 py-2 text-sm tabular-nums focus:border-[#1B3B2B] focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#49574F]">
                      Tempat Meninggal / Dimakamkan
                    </label>
                    <input
                      type="text"
                      value={deathPlace}
                      onChange={(e) => setDeathPlace(e.target.value)}
                      placeholder="Kota / Lokasi pemakaman"
                      className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3 py-2 text-sm focus:border-[#1B3B2B] focus:outline-none"
                    />
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Family Connection (only on create, or via custom generation override) */}
          <div className="border-t border-[#ECE7DD] pt-5">
            <h3 className="text-xs font-semibold tracking-wide text-[#7A5C43]">
              Keterkaitan Keluarga & Generasi
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {!editMember && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-[#49574F]">
                      Ayah (Opsional)
                    </label>
                    <select
                      value={fatherId}
                      onChange={(e) => setFatherId(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-sm focus:border-[#1B3B2B] focus:outline-none"
                    >
                      <option value="">— Tidak diketahui / Atur nanti —</option>
                      {allMembers
                        .filter((m) => m.gender !== 'female')
                        .map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.full_name}
                          </option>
                        ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#49574F]">
                      Ibu (Opsional)
                    </label>
                    <select
                      value={motherId}
                      onChange={(e) => setMotherId(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-sm focus:border-[#1B3B2B] focus:outline-none"
                    >
                      <option value="">— Tidak diketahui / Atur nanti —</option>
                      {allMembers
                        .filter((m) => m.gender !== 'male')
                        .map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.full_name}
                          </option>
                        ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#49574F]">
                      Pasangan (Opsional)
                    </label>
                    <select
                      value={spouseId}
                      onChange={(e) => setSpouseId(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-sm focus:border-[#1B3B2B] focus:outline-none"
                    >
                      <option value="">— Tidak ada / Atur nanti —</option>
                      {allMembers.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.full_name}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}
              <div>
                <label className="block text-xs font-medium text-[#49574F]">
                  Penyesuaian Nomor Generasi (Opsional)
                </label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={customGeneration}
                  onChange={(e) => setCustomGeneration(e.target.value)}
                  placeholder="Otomatis dari relasi jika dikosongkan"
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3 py-2 text-sm tabular-nums focus:border-[#1B3B2B] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Additional Info */}
          <div className="border-t border-[#ECE7DD] pt-5">
            <h3 className="text-xs font-semibold tracking-wide text-[#7A5C43]">
              Profesi, Kontak & Domisili
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-[#49574F]">Pekerjaan</label>
                <input
                  type="text"
                  value={occupation}
                  onChange={(e) => setOccupation(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3 py-2 text-sm focus:border-[#1B3B2B] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#49574F]">Pendidikan</label>
                <input
                  type="text"
                  value={education}
                  onChange={(e) => setEducation(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3 py-2 text-sm focus:border-[#1B3B2B] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#49574F]">
                  Agama (Opsional)
                </label>
                <input
                  type="text"
                  value={religion}
                  onChange={(e) => setReligion(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3 py-2 text-sm focus:border-[#1B3B2B] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-[#49574F]">
                  Alamat / Domisili
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3 py-2 text-sm focus:border-[#1B3B2B] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#49574F]">
                  Telepon (Opsional)
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3 py-2 text-sm tabular-nums focus:border-[#1B3B2B] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#49574F]">
                  Email (Opsional)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3 py-2 text-sm focus:border-[#1B3B2B] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Biography & Stories */}
          <div className="border-t border-[#ECE7DD] pt-5 space-y-4">
            <h3 className="text-xs font-semibold tracking-wide text-[#7A5C43]">
              Biografi, Cerita Kehidupan & Catatan
            </h3>
            <div>
              <label className="block text-xs font-medium text-[#49574F]">Biografi Singkat</label>
              <textarea
                rows={2}
                value={biography}
                onChange={(e) => setBiography(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3 py-2 text-sm focus:border-[#1B3B2B] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#49574F]">Cerita Kehidupan</label>
              <textarea
                rows={3}
                value={lifeStory}
                onChange={(e) => setLifeStory(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3 py-2 text-sm focus:border-[#1B3B2B] focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#49574F]">
                  Prestasi / Pencapaian
                </label>
                <textarea
                  rows={2}
                  value={achievements}
                  onChange={(e) => setAchievements(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3 py-2 text-sm focus:border-[#1B3B2B] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#49574F]">
                  Catatan Keluarga
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3 py-2 text-sm focus:border-[#1B3B2B] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2.5 border-t border-[#ECE7DD] pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-lg border border-[#D9D2C5] bg-white px-4 py-2 text-sm font-medium text-[#34423A] hover:bg-[#F8F6F1]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving || uploadingPhoto}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1B3B2B] px-5 py-2 text-sm font-medium text-white hover:bg-[#132B1F] disabled:opacity-50"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{editMember ? 'Simpan Perubahan' : 'Simpan Anggota'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
