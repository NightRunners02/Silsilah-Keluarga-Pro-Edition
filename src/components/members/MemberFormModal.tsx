import { CheckCircle2, Loader2, ShieldCheck, Upload, UserRound, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { createFamilyMember, updateFamilyMember } from '../../services/familyService';
import {
  createFamilyMarriage,
  createFamilyRelationship,
} from '../../services/relationshipService';
import { uploadFileToSupabase } from '../../services/storageService';
import type { FamilyMember, Gender } from '../../types/family';
import { getAllDescendantIds, wouldCreateParentChildCycle, type KinshipGraph } from '../../utils/kinship';
import {
  buildMemberDiffPatch,
  buildSelectOptionsWithStored,
  EDUCATION_OPTIONS,
  normalizeDateInputValue,
  RELIGION_OPTIONS,
  validateMemberDraft,
  type MemberFormDraft,
  type MemberUpdatePatch,
} from '../../utils/memberOptions';
import { isSafeHttpUrl } from '../../utils/formatters';

export interface PresetRelationContext {
  relationRole: 'child' | 'father' | 'mother' | 'spouse';
  targetMember: FamilyMember;
}

interface MemberFormModalProps {
  open: boolean;
  familyId: string | null;
  editMember?: FamilyMember | null;
  presetRelation?: PresetRelationContext | null;
  allMembers: FamilyMember[];
  graph: KinshipGraph;
  onClose: () => void;
  onSaved: (member: FamilyMember, isNew: boolean) => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

interface PendingConfirmState {
  patch: MemberUpdatePatch;
  changedLabels: string[];
}

export function MemberFormModal({
  open,
  familyId,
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
  const [customGeneration, setCustomGeneration] = useState('');
  const [fatherId, setFatherId] = useState('');
  const [motherId, setMotherId] = useState('');
  const [spouseId, setSpouseId] = useState('');

  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [pendingEditPatch, setPendingEditPatch] = useState<MemberUpdatePatch | null>(null);
  const [pendingChangedLabels, setPendingChangedLabels] = useState<string[]>([]);

  // Guard so background realtime syncs never overwrite active typing in an open form
  const lastSessionKeyRef = useRef<string>('');
  const baselineMemberRef = useRef<FamilyMember | null>(null);

  useEffect(() => {
    if (!open) {
      lastSessionKeyRef.current = '';
      baselineMemberRef.current = null;
      setShowConfirmModal(false);
      setPendingEditPatch(null);
      setPendingChangedLabels([]);
      return;
    }

    const sessionKey = `${editMember?.id || 'new'}:${presetRelation?.relationRole || ''}:${
      presetRelation?.targetMember.id || ''
    }`;
    if (lastSessionKeyRef.current === sessionKey) {
      return;
    }
    lastSessionKeyRef.current = sessionKey;
    setFormError(null);
    setShowConfirmModal(false);
    setPendingEditPatch(null);
    setPendingChangedLabels([]);

    if (editMember) {
      baselineMemberRef.current = editMember;
      setFullName(editMember.full_name || '');
      setNickname(editMember.nickname || '');
      setGender(editMember.gender || 'male');
      setBirthPlace(editMember.birth_place || '');
      setBirthDate(normalizeDateInputValue(editMember.birth_date));
      setIsAlive(editMember.is_alive);
      setDeathDate(normalizeDateInputValue(editMember.death_date));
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

      const bioParents = Array.from(graph.bioParentsOf.get(editMember.id) || []);
      const fInit = editMember.father_id || bioParents.find((id) => graph.membersMap.get(id)?.gender === 'male') || '';
      const mInit = editMember.mother_id || bioParents.find((id) => graph.membersMap.get(id)?.gender === 'female') || '';
      setFatherId(fInit);
      setMotherId(mInit);
      setSpouseId('');
    } else {
      baselineMemberRef.current = null;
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

  const educationOptions = useMemo(
    () => buildSelectOptionsWithStored(EDUCATION_OPTIONS, baselineMemberRef.current?.education || education),
    [education]
  );

  const religionOptions = useMemo(
    () => buildSelectOptionsWithStored(RELIGION_OPTIONS, baselineMemberRef.current?.religion || religion),
    [religion]
  );

  const descendantIds = useMemo(() => {
    if (!open || !editMember) return new Set<string>();
    return getAllDescendantIds(editMember.id, graph);
  }, [open, editMember, graph]);

  if (!open) return null;

  const currentDraft: MemberFormDraft = {
    full_name: fullName,
    nickname,
    gender,
    birth_place: birthPlace,
    birth_date: birthDate,
    is_alive: isAlive,
    death_date: deathDate,
    death_place: deathPlace,
    religion,
    occupation,
    education,
    address,
    phone,
    email,
    biography,
    life_story: lifeStory,
    achievements,
    notes,
    photo_url: photoUrl,
    custom_generation: customGeneration,
    father_id: fatherId,
    mother_id: motherId,
  };

  const fatherObj = fatherId ? graph.membersMap.get(fatherId) : null;
  const motherObj = motherId ? graph.membersMap.get(motherId) : null;
  const fatherGen = fatherObj?.generation_number ?? (fatherId ? graph.generations.get(fatherId) : null) ?? null;
  const motherGen = motherObj?.generation_number ?? (motherId ? graph.generations.get(motherId) : null) ?? null;

  let detectedGen: number | null = null;
  let hasParentConflict = false;
  let generationExplanation = '';

  if (fatherGen !== null && motherGen !== null) {
    if (fatherGen === motherGen) {
      detectedGen = fatherGen + 1;
      hasParentConflict = false;
      generationExplanation = `Otomatis: Generasi ${detectedGen} (1 tingkat di bawah Ayah & Ibu Gen ${fatherGen})`;
    } else {
      detectedGen = null;
      hasParentConflict = true;
      generationExplanation = `Ayah (Generasi ${fatherGen}) dan Ibu (Generasi ${motherGen}) berbeda generasi. Sistem tidak menetapkan nomor generasi secara sembarangan untuk menjaga keaslian nasab.`;
    }
  } else if (fatherGen !== null) {
    detectedGen = fatherGen + 1;
    hasParentConflict = false;
    generationExplanation = `Otomatis: Generasi ${detectedGen} (1 tingkat di bawah Ayah Gen ${fatherGen})`;
  } else if (motherGen !== null) {
    detectedGen = motherGen + 1;
    hasParentConflict = false;
    generationExplanation = `Otomatis: Generasi ${detectedGen} (1 tingkat di bawah Ibu Gen ${motherGen})`;
  } else if (!editMember && (presetRelation?.relationRole === 'father' || presetRelation?.relationRole === 'mother')) {
    const tGen = presetRelation.targetMember.generation_number ?? graph.generations.get(presetRelation.targetMember.id) ?? null;
    if (tGen !== null && tGen > 1) {
      detectedGen = tGen - 1;
      generationExplanation = `Otomatis: Generasi ${detectedGen} (Orang tua dari ${presetRelation.targetMember.full_name} Gen ${tGen})`;
    }
  }

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.target;
    const file = inputEl.files?.[0];
    if (!file || !familyId) return;
    setUploadingPhoto(true);
    setFormError(null);
    try {
      const photoFolder = editMember ? `avatars/${editMember.id}` : 'avatars';
      const { url } = await uploadFileToSupabase('family-photos', file, photoFolder, familyId);
      setPhotoUrl(url);
      onNotify('success', 'Foto profil berhasil diunggah ke Supabase Storage.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengunggah foto.';
      setFormError(msg);
      onNotify('error', msg);
    } finally {
      inputEl.value = '';
      setUploadingPhoto(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!familyId) {
      setFormError('Pohon keluarga aktif tidak ditemukan.');
      return;
    }

    const validationError = validateMemberDraft(currentDraft);
    if (validationError) {
      setFormError(validationError);
      return;
    }

    if (fatherId && motherId && fatherId === motherId) {
      setFormError('Ayah dan Ibu biologis tidak boleh merupakan orang yang sama.');
      return;
    }

    if (editMember) {
      if (fatherId === editMember.id) {
        setFormError('Anggota tidak dapat menjadi ayah bagi dirinya sendiri.');
        return;
      }
      if (motherId === editMember.id) {
        setFormError('Anggota tidak dapat menjadi ibu bagi dirinya sendiri.');
        return;
      }
      if (fatherId && wouldCreateParentChildCycle(fatherId, editMember.id, graph)) {
        setFormError('Ayah biologis tidak boleh dipilih dari keturunan anggota ini (mencegah siklus silsilah).');
        return;
      }
      if (motherId && wouldCreateParentChildCycle(motherId, editMember.id, graph)) {
        setFormError('Ibu biologis tidak boleh dipilih dari keturunan anggota ini (mencegah siklus silsilah).');
        return;
      }
    }

    if (customGeneration.trim()) {
      const cGen = Number(customGeneration);
      if (isNaN(cGen) || cGen < 1 || cGen > 30) {
        setFormError('Nomor generasi harus berupa angka bulat antara 1 sampai 30.');
        return;
      }
    }

    const baseline = baselineMemberRef.current || editMember;
    if (baseline) {
      const { patch, changedLabels } = buildMemberDiffPatch(baseline, currentDraft);
      if (changedLabels.length === 0) {
        onNotify('info', 'Tidak ada perubahan kolom pada profil ini.');
        onClose();
        return;
      }
      setPendingEditPatch(patch);
      setPendingChangedLabels(changedLabels);
    } else {
      setPendingEditPatch(null);
      setPendingChangedLabels([]);
    }

    setShowConfirmModal(true);
  };

  const handleExecuteSave = async () => {
    if (saving || !familyId) return;
    setSaving(true);
    setFormError(null);

    try {
      const baseline = baselineMemberRef.current || editMember;
      if (baseline && pendingEditPatch) {
        const updated = await updateFamilyMember(baseline.id, familyId, pendingEditPatch);
        baselineMemberRef.current = updated;
        onNotify('success', `Perubahan profil ${updated.full_name} berhasil disimpan.`);
        onSaved(updated, false);
        setShowConfirmModal(false);
        onClose();
      } else {
        const payload = {
          full_name: fullName.trim(),
          nickname: nickname.trim() || null,
          gender,
          birth_place: birthPlace.trim() || null,
          birth_date: normalizeDateInputValue(birthDate) || null,
          is_alive: isAlive,
          death_date: isAlive ? null : normalizeDateInputValue(deathDate) || null,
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
          father_id: fatherId || null,
          mother_id: motherId || null,
          custom_generation: customGeneration.trim() ? Number(customGeneration) : null,
        };

        const created = await createFamilyMember(familyId, payload);

        if (fatherId) {
          await createFamilyRelationship(familyId, fatherId, created.id, 'father', null, graph);
        }
        if (motherId && motherId !== fatherId) {
          await createFamilyRelationship(familyId, motherId, created.id, 'mother', null, graph);
        }
        if (spouseId) {
          await createFamilyMarriage(
            familyId,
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
            familyId,
            created.id,
            presetRelation.targetMember.id,
            presetRelation.relationRole,
            null,
            graph
          );
        }

        onNotify('success', `${created.full_name} berhasil ditambahkan ke silsilah keluarga.`);
        onSaved(created, true);
        setShowConfirmModal(false);
        onClose();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan data anggota.';
      setFormError(msg);
      onNotify('error', msg);
      setShowConfirmModal(false);
    } finally {
      setSaving(false);
    }
  };

  const title = editMember
    ? `Edit Profil · ${editMember.full_name}`
    : presetRelation
    ? presetRelation.relationRole === 'child'
      ? `Tambah Anak untuk ${presetRelation.targetMember.full_name}`
      : presetRelation.relationRole === 'spouse'
      ? `Tambah Pasangan untuk ${presetRelation.targetMember.full_name}`
      : `Tambah Orang Tua untuk ${presetRelation.targetMember.full_name}`
    : 'Tambah Anggota Keluarga Baru';

  const inputCls =
    'mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-sm text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]';

  const clearConfirmOnChange = () => {
    if (showConfirmModal) setShowConfirmModal(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#142019]/55 p-3 backdrop-blur-xs md:p-6">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#E4DFD5] bg-white shadow-2xl dark:border-[#283B31] dark:bg-[#15201A]">
        <div className="flex items-center justify-between border-b border-[#E4DFD5] bg-[#FAF7F0] px-6 py-4 dark:border-[#24362C] dark:bg-[#18261F]">
          <div>
            <h2 className="font-serif text-xl font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">{title}</h2>
            <p className="mt-0.5 text-xs text-[#64726A] dark:text-[#9CB0A4]">
              {editMember
                ? 'Hanya kolom yang Anda ubah yang akan diperbarui di database; data lainnya tetap tersimpan aman.'
                : 'Lengkapi identitas, relasi keluarga, dan riwayat hidup anggota.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-[#526058] hover:bg-[#EDE7DA] dark:text-[#9CB0A4] dark:hover:bg-[#24372D]"
            aria-label="Tutup formulir"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800 dark:border-red-900/50 dark:bg-red-950/50 dark:text-red-200">
              {formError}
            </div>
          )}

          <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
            <div className="flex flex-col items-center gap-2.5 sm:w-36 shrink-0">
              <div className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-2xl border border-[#DCD5C9] bg-[#F4F0E7] dark:border-[#2F4237] dark:bg-[#1C2A22]">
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
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#D5CEC2] bg-white px-3 py-1.5 text-xs font-medium text-[#1B3B2B] hover:bg-[#F3EFE6] dark:border-[#2F4237] dark:bg-[#18261F] dark:text-[#9EDBBA]">
                {uploadingPhoto ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Upload className="h-3.5 w-3.5" />
                )}
                <span>{uploadingPhoto ? 'Mengunggah...' : 'Unggah Foto'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handlePhotoUpload}
                  disabled={uploadingPhoto}
                  className="hidden"
                />
              </label>
              {photoUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setPhotoUrl('');
                    clearConfirmOnChange();
                  }}
                  className="text-[11px] font-medium text-[#9A342B] hover:underline dark:text-red-400"
                >
                  Hapus Foto
                </button>
              )}
            </div>

            <div className="grid flex-1 grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#34423A] dark:text-[#D5E1DA]">
                  Nama Lengkap *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    clearConfirmOnChange();
                  }}
                  placeholder="Contoh: H. Ahmad Wijaya"
                  className={inputCls}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#34423A] dark:text-[#D5E1DA]">
                  Nama Panggilan
                </label>
                <input
                  type="text"
                  value={nickname}
                  onChange={(e) => {
                    setNickname(e.target.value);
                    clearConfirmOnChange();
                  }}
                  placeholder="Contoh: Pak Ahmad"
                  className={inputCls}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#34423A] dark:text-[#D5E1DA]">
                  Jenis Kelamin *
                </label>
                <select
                  value={gender}
                  onChange={(e) => {
                    setGender(e.target.value as Gender);
                    clearConfirmOnChange();
                  }}
                  className={inputCls}
                >
                  <option value="male">Laki-laki</option>
                  <option value="female">Perempuan</option>
                  <option value="other">Lainnya</option>
                </select>
              </div>
            </div>
          </div>

          <div className="border-t border-[#ECE7DD] pt-5 dark:border-[#24362C]">
            <h3 className="text-xs font-semibold tracking-wide text-[#7A5C43] dark:text-[#D1AA89]">
              Kelahiran & Status Kehidupan
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-[#49574F] dark:text-[#B9CBC0]">Tempat Lahir</label>
                <input
                  type="text"
                  value={birthPlace}
                  onChange={(e) => {
                    setBirthPlace(e.target.value);
                    clearConfirmOnChange();
                  }}
                  placeholder="Kota / Kabupaten"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#49574F] dark:text-[#B9CBC0]">Tanggal Lahir</label>
                <input
                  type="date"
                  value={birthDate}
                  onChange={(e) => {
                    setBirthDate(e.target.value);
                    clearConfirmOnChange();
                  }}
                  className={`${inputCls} tabular-nums`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#49574F] dark:text-[#B9CBC0]">
                  Status Kehidupan
                </label>
                <select
                  value={isAlive ? 'alive' : 'deceased'}
                  onChange={(e) => {
                    setIsAlive(e.target.value === 'alive');
                    clearConfirmOnChange();
                  }}
                  className={inputCls}
                >
                  <option value="alive">Masih Hidup</option>
                  <option value="deceased">Telah Meninggal</option>
                </select>
              </div>

              {!isAlive && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-[#49574F] dark:text-[#B9CBC0]">
                      Tanggal Meninggal
                    </label>
                    <input
                      type="date"
                      value={deathDate}
                      onChange={(e) => {
                        setDeathDate(e.target.value);
                        clearConfirmOnChange();
                      }}
                      className={`${inputCls} tabular-nums`}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#49574F] dark:text-[#B9CBC0]">
                      Tempat Meninggal / Dimakamkan
                    </label>
                    <input
                      type="text"
                      value={deathPlace}
                      onChange={(e) => {
                        setDeathPlace(e.target.value);
                        clearConfirmOnChange();
                      }}
                      placeholder="Kota / Lokasi pemakaman"
                      className={inputCls}
                    />
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="border-t border-[#ECE7DD] pt-5 dark:border-[#24362C]">
            <h3 className="text-xs font-semibold tracking-wide text-[#7A5C43] dark:text-[#D1AA89]">
              Keterkaitan Keluarga & Generasi
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#49574F] dark:text-[#B9CBC0]">
                  Ayah Biologis (Opsional)
                </label>
                <select
                  value={fatherId}
                  onChange={(e) => {
                    setFatherId(e.target.value);
                    clearConfirmOnChange();
                  }}
                  className={inputCls}
                >
                  <option value="">— Tidak diketahui / Atur nanti —</option>
                  {allMembers
                    .filter(
                      (m) =>
                        m.gender !== 'female' &&
                        (!editMember || m.id !== editMember.id) &&
                        !descendantIds.has(m.id)
                    )
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.full_name}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#49574F] dark:text-[#B9CBC0]">
                  Ibu Biologis (Opsional)
                </label>
                <select
                  value={motherId}
                  onChange={(e) => {
                    setMotherId(e.target.value);
                    clearConfirmOnChange();
                  }}
                  className={inputCls}
                >
                  <option value="">— Tidak diketahui / Atur nanti —</option>
                  {allMembers
                    .filter(
                      (m) =>
                        m.gender !== 'male' &&
                        (!editMember || m.id !== editMember.id) &&
                        !descendantIds.has(m.id)
                    )
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.full_name}
                      </option>
                    ))}
                </select>
              </div>
              {!editMember && (
                <div>
                  <label className="block text-xs font-medium text-[#49574F] dark:text-[#B9CBC0]">
                    Pasangan (Opsional)
                  </label>
                  <select
                    value={spouseId}
                    onChange={(e) => setSpouseId(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">— Tidak ada / Atur nanti —</option>
                    {allMembers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.full_name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-[#49574F] dark:text-[#B9CBC0]">
                  Penyesuaian Nomor Generasi (Opsional)
                </label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={customGeneration}
                  onChange={(e) => {
                    setCustomGeneration(e.target.value);
                    clearConfirmOnChange();
                  }}
                  placeholder={
                    detectedGen
                      ? `Otomatis: Gen ${detectedGen}`
                      : 'Otomatis dari relasi orang tua (atau Gen 1)'
                  }
                  className={`${inputCls} tabular-nums`}
                />
                {hasParentConflict ? (
                  <div className="mt-1.5 rounded-lg border border-amber-300/70 bg-amber-50/90 p-2 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                    <p className="font-semibold text-[11.5px]">Peringatan Konflik Generasi Orang Tua</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed">
                      Ayah (Gen {fatherGen}) dan Ibu (Gen {motherGen}) memiliki generasi berbeda. Sistem tidak menetapkan nomor generasi secara sembarangan untuk menjaga keaslian nasab. Silakan gunakan Penyesuaian Nomor Generasi manual jika diperlukan.
                    </p>
                  </div>
                ) : detectedGen ? (
                  <p className="mt-1 text-xs text-[#2A4D3B] dark:text-[#88D3A8]">
                    Hasil deteksi otomatis: <strong className="font-semibold text-[#1B3B2B] dark:text-[#A7E8C2]">Generasi {detectedGen}</strong> (1 tingkat di bawah orang tua).
                  </p>
                ) : (
                  <p className="mt-1 text-[11px] text-[#526058] dark:text-[#9CB0A4]">
                    Belum ada orang tua biologis dengan generasi tercatat. Anggota akan ditempatkan pada Generasi 1 (akar silsilah) kecuali diatur manual pada kolom ini.
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="border-t border-[#ECE7DD] pt-5 dark:border-[#24362C]">
            <h3 className="text-xs font-semibold tracking-wide text-[#7A5C43] dark:text-[#D1AA89]">
              Profesi, Pendidikan, Agama & Domisili
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-[#49574F] dark:text-[#B9CBC0]">Pekerjaan</label>
                <input
                  type="text"
                  value={occupation}
                  onChange={(e) => {
                    setOccupation(e.target.value);
                    clearConfirmOnChange();
                  }}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#49574F] dark:text-[#B9CBC0]">Pendidikan</label>
                <select
                  value={education}
                  onChange={(e) => {
                    setEducation(e.target.value);
                    clearConfirmOnChange();
                  }}
                  className={inputCls}
                >
                  <option value="">— Pilih Pendidikan —</option>
                  {educationOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#49574F] dark:text-[#B9CBC0]">
                  Agama (Opsional)
                </label>
                <select
                  value={religion}
                  onChange={(e) => {
                    setReligion(e.target.value);
                    clearConfirmOnChange();
                  }}
                  className={inputCls}
                >
                  <option value="">— Pilih Agama —</option>
                  {religionOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-[#49574F] dark:text-[#B9CBC0]">
                  Alamat / Domisili
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => {
                    setAddress(e.target.value);
                    clearConfirmOnChange();
                  }}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#49574F] dark:text-[#B9CBC0]">
                  Telepon (Opsional)
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    clearConfirmOnChange();
                  }}
                  className={`${inputCls} tabular-nums`}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#49574F] dark:text-[#B9CBC0]">
                  Email (Opsional)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    clearConfirmOnChange();
                  }}
                  className={inputCls}
                />
              </div>
            </div>
          </div>

          <div className="border-t border-[#ECE7DD] pt-5 space-y-4 dark:border-[#24362C]">
            <h3 className="text-xs font-semibold tracking-wide text-[#7A5C43] dark:text-[#D1AA89]">
              Biografi, Cerita Kehidupan & Catatan
            </h3>
            <div>
              <label className="block text-xs font-medium text-[#49574F] dark:text-[#B9CBC0]">Biografi Singkat</label>
              <textarea
                rows={2}
                value={biography}
                onChange={(e) => {
                  setBiography(e.target.value);
                  clearConfirmOnChange();
                }}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#49574F] dark:text-[#B9CBC0]">Cerita Kehidupan</label>
              <textarea
                rows={3}
                value={lifeStory}
                onChange={(e) => {
                  setLifeStory(e.target.value);
                  clearConfirmOnChange();
                }}
                className={inputCls}
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#49574F] dark:text-[#B9CBC0]">
                  Prestasi / Pencapaian
                </label>
                <textarea
                  rows={2}
                  value={achievements}
                  onChange={(e) => {
                    setAchievements(e.target.value);
                    clearConfirmOnChange();
                  }}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#49574F] dark:text-[#B9CBC0]">
                  Catatan Keluarga
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => {
                    setNotes(e.target.value);
                    clearConfirmOnChange();
                  }}
                  className={inputCls}
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#ECE7DD] pt-4 dark:border-[#24362C]">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-lg border border-[#D9D2C5] bg-white px-4 py-2 text-sm font-medium text-[#34423A] hover:bg-[#F8F6F1] dark:border-[#2F4237] dark:bg-[#18261F] dark:text-[#D5E1DA]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving || uploadingPhoto}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1B3B2B] px-5 py-2 text-sm font-medium text-white hover:bg-[#132B1F] disabled:opacity-50 dark:bg-[#2E5D46]"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{editMember ? 'Simpan Perubahan' : 'Simpan Anggota'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Dialog Konfirmasi Sebelum Menyimpan Anggota (Add & Edit) */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#D9D2C5] bg-white p-6 shadow-2xl dark:border-[#2F4237] dark:bg-[#15201A]">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EFF6F1] text-[#1B3B2B] dark:bg-[#192B21] dark:text-[#7AC49A]">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <h3 className="font-serif text-lg font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
                  {editMember ? 'Konfirmasi Perubahan Data Anggota' : 'Konfirmasi Simpan Anggota Baru'}
                </h3>
                <p className="text-xs text-[#526058] dark:text-[#9CB0A4]">
                  Pastikan data penting silsilah berikut telah sesuai sebelum disimpan ke database.
                </p>
              </div>
            </div>

            <div className="mt-5 rounded-xl border border-[#ECE7DD] bg-[#FAF8F5] p-4 text-xs dark:border-[#24362C] dark:bg-[#101914]">
              <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
                <div>
                  <span className="text-[#68766E] dark:text-[#8EA295]">Nama Lengkap:</span>
                  <p className="font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
                    {fullName} {nickname ? `(${nickname})` : ''}
                  </p>
                </div>
                <div>
                  <span className="text-[#68766E] dark:text-[#8EA295]">Jenis Kelamin:</span>
                  <p className="font-medium text-[#1B3B2B] dark:text-[#ECF1EE]">
                    {gender === 'female' ? 'Perempuan' : gender === 'male' ? 'Laki-laki' : 'Lainnya'}
                  </p>
                </div>
                <div>
                  <span className="text-[#68766E] dark:text-[#8EA295]">Status Kehidupan:</span>
                  <p className="font-medium text-[#1B3B2B] dark:text-[#ECF1EE]">
                    {isAlive ? 'Masih Hidup' : 'Telah Meninggal'}
                  </p>
                </div>
                <div>
                  <span className="text-[#68766E] dark:text-[#8EA295]">Nomor Generasi:</span>
                  <p className="font-semibold text-[#1B3B2B] dark:text-[#7AC49A]">
                    {customGeneration.trim()
                      ? `Generasi ${customGeneration} (Penyesuaian Manual)`
                      : detectedGen
                      ? `Generasi ${detectedGen} (Otomatis dari Orang Tua)`
                      : editMember?.generation_number
                      ? `Generasi ${editMember.generation_number}`
                      : 'Generasi 1 (Akar Silsilah)'}
                  </p>
                </div>
                <div>
                  <span className="text-[#68766E] dark:text-[#8EA295]">Ayah Biologis:</span>
                  <p className="font-medium text-[#1B3B2B] dark:text-[#ECF1EE]">
                    {fatherObj ? fatherObj.full_name : 'Tidak ditentukan / Atur nanti'}
                  </p>
                </div>
                <div>
                  <span className="text-[#68766E] dark:text-[#8EA295]">Ibu Biologis:</span>
                  <p className="font-medium text-[#1B3B2B] dark:text-[#ECF1EE]">
                    {motherObj ? motherObj.full_name : 'Tidak ditentukan / Atur nanti'}
                  </p>
                </div>
                <div className="col-span-2 border-t border-[#E8E2D5] pt-2 dark:border-[#1E2D24]">
                  <span className="text-[#68766E] dark:text-[#8EA295]">Status Pernikahan / Pasangan:</span>
                  <p className="font-medium text-[#1B3B2B] dark:text-[#ECF1EE]">
                    {spouseId
                      ? `Menikah (Pasangan: ${graph.membersMap.get(spouseId)?.full_name || 'Tercatat'})`
                      : editMember
                      ? editMember.marital_status === 'married'
                        ? 'Menikah'
                        : editMember.marital_status === 'divorced'
                        ? 'Cerai'
                        : editMember.marital_status === 'widowed'
                        ? 'Wafat (Duda/Janda)'
                        : 'Belum Menikah'
                      : 'Belum Menikah'}
                  </p>
                </div>
                {(birthPlace || birthDate) && (
                  <div className="col-span-2 border-t border-[#E8E2D5] pt-2 dark:border-[#1E2D24]">
                    <span className="text-[#68766E] dark:text-[#8EA295]">Kelahiran:</span>
                    <p className="font-medium text-[#1B3B2B] dark:text-[#ECF1EE]">
                      {birthPlace || '-'}, {birthDate || '-'}
                    </p>
                  </div>
                )}
              </div>

              {editMember && pendingChangedLabels.length > 0 && (
                <div className="mt-3 border-t border-[#E8E2D5] pt-2.5 text-[11px] text-[#34423A] dark:border-[#1E2D24] dark:text-[#B9CBC0]">
                  <span className="font-semibold text-[#1B3B2B] dark:text-[#9EDBBA]">
                    Kolom yang diperbarui ({pendingChangedLabels.length}):
                  </span>{' '}
                  {pendingChangedLabels.join(', ')}. Seluruh data lain yang tidak diubah tetap tersimpan aman.
                </div>
              )}

              {hasParentConflict && (
                <div className="mt-3 rounded-lg border border-amber-300/80 bg-amber-50/80 p-2 text-[11px] text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200">
                  Perhatian: Ayah dan Ibu memiliki nomor generasi berbeda. Pastikan nasab atau nomor generasi telah diperiksa dengan benar.
                </div>
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                disabled={saving}
                className="rounded-lg border border-[#D9D2C5] bg-white px-4 py-2 text-xs font-medium text-[#34423A] hover:bg-[#F8F6F1] disabled:opacity-50 dark:border-[#2F4237] dark:bg-[#18261F] dark:text-[#D5E1DA]"
              >
                Kembali untuk Mengedit
              </button>
              <button
                type="button"
                onClick={handleExecuteSave}
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-[#1B3B2B] px-5 py-2 text-xs font-medium text-white hover:bg-[#132B1F] disabled:opacity-50 dark:bg-[#2E5D46]"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                <span>
                  {saving
                    ? 'Menyimpan ke Database...'
                    : editMember
                    ? 'Ya, Simpan Perubahan'
                    : 'Ya, Simpan Anggota'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
