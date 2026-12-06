import {
  AlertCircle,
  Calendar,
  FileDown,
  Heart,
  HeartHandshake,
  Link2,
  Loader2,
  Lock,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import {
  getMaritalVisualMeta,
  MaritalStatusBadge,
  resolvePairMaritalStatus,
} from '../components/common/StatusBadge';
import {
  createFamilyMarriage,
  createFamilyRelationship,
  deleteFamilyMarriage,
  deleteFamilyRelationship,
  updateFamilyMarriage,
} from '../services/relationshipService';
import type {
  FamilyMarriage,
  FamilyMember,
  FamilyRelationship,
  MarriageStatus,
  RelationshipType,
} from '../types/family';
import { exportMarriagesToPdf } from '../utils/exportUtils';
import { formatDateId, genderLabel, getInitials, isSafeHttpUrl } from '../utils/formatters';
import type { KinshipGraph } from '../utils/kinship';

interface RelationshipsProps {
  familyId: string | null;
  familyName?: string;
  headName?: string | null;
  canEdit: boolean;
  members: FamilyMember[];
  relationships: FamilyRelationship[];
  marriages: FamilyMarriage[];
  graph: KinshipGraph;
  onDataChanged: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

const REL_LABELS: Record<RelationshipType, string> = {
  father: 'Ayah dari',
  mother: 'Ibu dari',
  parent: 'Orang Tua dari',
  child: 'Anak dari',
  adoptive_parent: 'Orang Tua Angkat dari',
  adopted_child: 'Anak Angkat dari',
  guardian: 'Wali dari',
  sibling: 'Saudara Kandung dari',
  husband: 'Suami dari',
  wife: 'Istri dari',
  spouse: 'Pasangan dari',
};

function orderCoupleRoles(
  m1: FamilyMember | undefined,
  m2: FamilyMember | undefined
): {
  left: FamilyMember | undefined;
  leftRole: string;
  right: FamilyMember | undefined;
  rightRole: string;
} {
  if (m1?.gender === 'female' && m2?.gender === 'male') {
    return {
      left: m2,
      leftRole: 'Suami',
      right: m1,
      rightRole: 'Istri',
    };
  }
  return {
    left: m1,
    leftRole: m1?.gender === 'male' ? 'Suami' : m1?.gender === 'female' ? 'Istri' : 'Pasangan 1',
    right: m2,
    rightRole: m2?.gender === 'female' ? 'Istri' : m2?.gender === 'male' ? 'Suami' : 'Pasangan 2',
  };
}

export function Relationships({
  familyId,
  familyName = 'Silsilah Keluarga Besar',
  headName = null,
  canEdit,
  members,
  relationships,
  marriages,
  graph,
  onDataChanged,
  onNotify,
}: RelationshipsProps) {
  // Relationship form
  const [personId, setPersonId] = useState('');
  const [relType, setRelType] = useState<RelationshipType>('father');
  const [relatedPersonId, setRelatedPersonId] = useState('');
  const [relNotes, setRelNotes] = useState('');
  const [savingRel, setSavingRel] = useState(false);

  // Marriage form
  const [p1Id, setP1Id] = useState('');
  const [p2Id, setP2Id] = useState('');
  const [marriageDate, setMarriageDate] = useState('');
  const [divorceDate, setDivorceDate] = useState('');
  const [marriageStatus, setMarriageStatus] = useState<MarriageStatus>('married');
  const [marriageNotes, setMarriageNotes] = useState('');
  const [savingMarriage, setSavingMarriage] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  const selectedP1 = p1Id ? graph.membersMap.get(p1Id) : undefined;
  const selectedP2 = p2Id ? graph.membersMap.get(p2Id) : undefined;

  const existingDuplicateMarriage = useMemo(() => {
    if (!p1Id || !p2Id || p1Id === p2Id) return null;
    return (
      marriages.find(
        (m) =>
          (m.person_one_id === p1Id && m.person_two_id === p2Id) ||
          (m.person_one_id === p2Id && m.person_two_id === p1Id)
      ) || null
    );
  }, [marriages, p1Id, p2Id]);

  // Pasangan yang tercatat lewat relasi spouse/husband/wife tetapi belum memiliki baris catatan pernikahan formal
  const informalPartnerPairs = useMemo(() => {
    const formalPairs = new Set(
      marriages.map((m) => [m.person_one_id, m.person_two_id].sort().join('--'))
    );
    const seen = new Set<string>();
    const pairs: Array<{ left: FamilyMember; right: FamilyMember }> = [];

    for (const [mId, spSet] of graph.spousesOf.entries()) {
      for (const spId of spSet) {
        const key = [mId, spId].sort().join('--');
        if (formalPairs.has(key) || seen.has(key)) continue;
        seen.add(key);
        const a = graph.membersMap.get(mId);
        const b = graph.membersMap.get(spId);
        if (a && b) {
          const ordered = orderCoupleRoles(a, b);
          if (ordered.left && ordered.right) {
            pairs.push({ left: ordered.left, right: ordered.right });
          }
        }
      }
    }
    return pairs;
  }, [marriages, graph.spousesOf, graph.membersMap]);

  const handleAddRelationship = async (e: FormEvent) => {
    e.preventDefault();
    if (!canEdit || !familyId) return;
    if (!personId || !relatedPersonId) {
      onNotify('error', 'Pilih kedua anggota keluarga terlebih dahulu.');
      return;
    }
    setSavingRel(true);
    try {
      await createFamilyRelationship(
        familyId,
        personId,
        relatedPersonId,
        relType,
        relNotes.trim() || null,
        graph
      );
      setRelNotes('');
      onNotify('success', 'Relasi keluarga berhasil disimpan.');
      onDataChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menambahkan relasi.');
    } finally {
      setSavingRel(false);
    }
  };

  const handleAddMarriage = async (e: FormEvent) => {
    e.preventDefault();
    if (!canEdit || !familyId) return;
    if (!p1Id || !p2Id) {
      onNotify('error', 'Pilih kedua pasangan terlebih dahulu.');
      return;
    }
    if (p1Id === p2Id) {
      onNotify('error', 'Suami dan Istri / Pasangan harus terdiri dari dua anggota berbeda.');
      return;
    }
    if (existingDuplicateMarriage) {
      onNotify(
        'error',
        'Pasangan ini sudah memiliki catatan pernikahan. Ubah status pada daftar Riwayat Pernikahan.'
      );
      return;
    }
    if (marriageDate && divorceDate && divorceDate < marriageDate) {
      onNotify('error', 'Tanggal perceraian tidak boleh lebih awal dari tanggal pernikahan.');
      return;
    }
    setSavingMarriage(true);
    try {
      await createFamilyMarriage(
        familyId,
        {
          person_one_id: p1Id,
          person_two_id: p2Id,
          marriage_date: marriageDate || null,
          divorce_date: divorceDate || null,
          marriage_status: marriageStatus,
          notes: marriageNotes.trim() || null,
        },
        graph
      );
      setP1Id('');
      setP2Id('');
      setMarriageDate('');
      setDivorceDate('');
      setMarriageNotes('');
      onNotify('success', 'Catatan pernikahan berhasil disimpan dan terhubung di Family Tree.');
      onDataChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan pernikahan.');
    } finally {
      setSavingMarriage(false);
    }
  };

  const handleToggleMarriageStatus = async (m: FamilyMarriage, nextStatus: MarriageStatus) => {
    if (!canEdit || !familyId) return;
    try {
      await updateFamilyMarriage(m.id, familyId, { marriage_status: nextStatus });
      onNotify('success', 'Status pernikahan diperbarui.');
      onDataChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memperbarui status.');
    }
  };

  const handleExportMarriagesPdf = async () => {
    setExportingPdf(true);
    try {
      await exportMarriagesToPdf(marriages, graph, { familyName, headName });
      onNotify('success', 'Daftar pernikahan resmi berhasil diunduh sebagai PDF.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal mengekspor PDF pernikahan.');
    } finally {
      setExportingPdf(false);
    }
  };

  const getName = (id: string) => graph.membersMap.get(id)?.full_name || 'Anggota Dihapus';

  const getSharedChildrenCount = (idA: string, idB: string): number => {
    const chA = graph.childrenOf.get(idA);
    const chB = graph.childrenOf.get(idB);
    if (!chA || !chB) return 0;
    let count = 0;
    for (const cid of chA) {
      if (chB.has(cid)) count += 1;
    }
    return count;
  };

  const previewMeta = getMaritalVisualMeta(marriageStatus);
  const PreviewIcon = previewMeta.Icon;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
            Manajemen Hubungan & Pernikahan Keluarga
          </h2>
          <p className="text-xs text-[#526058] dark:text-[#9CB0A4]">
            Hubungkan orang tua, anak, wali, serta catat pernikahan suami dan istri. Sistem otomatis mencegah duplikasi pasangan maupun siklus keturunan.
          </p>
        </div>

        <button
          type="button"
          disabled={marriages.length === 0 || exportingPdf}
          onClick={handleExportMarriagesPdf}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD5C9] bg-white px-3.5 py-2 text-xs font-medium text-[#1B3B2B] hover:bg-[#F3EFE6] disabled:opacity-50 dark:border-[#2F4237] dark:bg-[#18261F] dark:text-[#9EDBBA] dark:hover:bg-[#22342B]"
        >
          {exportingPdf ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <FileDown className="h-3.5 w-3.5" />
          )}
          <span>Ekspor PDF Pernikahan</span>
        </button>
      </div>

      {!canEdit && (
        <div className="flex items-center gap-2.5 rounded-xl border border-[#DCD5C9] bg-[#FAF7F0] px-4 py-3 text-xs text-[#49574F] dark:border-[#2B3D33] dark:bg-[#19261F] dark:text-[#B9CBC0]">
          <Lock className="h-4 w-4 shrink-0 text-[#7A5C43] dark:text-[#D1AA89]" />
          <span>
            Mode Lihat: Hubungan kekerabatan dan catatan pernikahan hanya dapat ditambah atau diubah oleh Admin maupun Kepala Keluarga terkait.
          </span>
        </div>
      )}

      {canEdit && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Form Relasi Orang Tua / Anak / Wali */}
          <form
            onSubmit={handleAddRelationship}
            className="space-y-4 rounded-xl border border-[#E4DFD5] bg-white p-5 dark:border-[#24362C] dark:bg-[#15201A]"
          >
            <div className="flex items-center gap-2 border-b border-[#EFEBE3] pb-3 dark:border-[#24362C]">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFF5F1] text-[#1B3B2B] dark:bg-[#1D2F25] dark:text-[#7AC49A]">
                <Link2 className="h-4 w-4" />
              </div>
              <div>
                <h3 className="font-serif text-base font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
                  Tambah Hubungan Keturunan & Wali
                </h3>
                <p className="text-[11px] text-[#6D7B72] dark:text-[#92A69B]">
                  Hubungkan ayah, ibu, anak, saudara kandung, atau wali keluarga.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-[#49574F] dark:text-[#B9CBC0]">
                  Anggota Pertama
                </label>
                <select
                  required
                  value={personId}
                  onChange={(e) => setPersonId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                >
                  <option value="">Pilih anggota...</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.full_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#49574F] dark:text-[#B9CBC0]">
                  Adalah
                </label>
                <select
                  value={relType}
                  onChange={(e) => setRelType(e.target.value as RelationshipType)}
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                >
                  <option value="father">Ayah dari</option>
                  <option value="mother">Ibu dari</option>
                  <option value="parent">Orang Tua dari</option>
                  <option value="adoptive_parent">Orang Tua Angkat dari</option>
                  <option value="guardian">Wali dari</option>
                  <option value="sibling">Saudara Kandung dari</option>
                  <option value="child">Anak dari</option>
                  <option value="adopted_child">Anak Angkat dari</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#49574F] dark:text-[#B9CBC0]">
                  Anggota Kedua
                </label>
                <select
                  required
                  value={relatedPersonId}
                  onChange={(e) => setRelatedPersonId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                >
                  <option value="">Pilih anggota...</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.full_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#49574F] dark:text-[#B9CBC0]">
                Catatan Relasi (Opsional)
              </label>
              <input
                type="text"
                value={relNotes}
                onChange={(e) => setRelNotes(e.target.value)}
                placeholder="Contoh: Anak sulung, wali sejak 2010"
                className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
              />
            </div>

            <button
              type="submit"
              disabled={savingRel || members.length < 2}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B3B2B] px-4 py-2 text-xs font-medium text-white hover:bg-[#132B1F] disabled:opacity-50 dark:bg-[#2E5D46]"
            >
              {savingRel ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              <span>Simpan Hubungan</span>
            </button>
          </form>

          {/* Form Catat Pernikahan / Pasangan Terstruktur */}
          <form
            onSubmit={handleAddMarriage}
            className="space-y-4 rounded-xl border border-[#E4DFD5] bg-white p-5 dark:border-[#24362C] dark:bg-[#15201A]"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#EFEBE3] pb-3 dark:border-[#24362C]">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FDF2F4] text-[#B4384D] dark:bg-[#2E191E] dark:text-[#F49AA9]">
                  <HeartHandshake className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-serif text-base font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
                    Catat Pernikahan / Pasangan
                  </h3>
                  <p className="text-[11px] text-[#6D7B72] dark:text-[#92A69B]">
                    Hubungkan suami dan istri secara terstruktur di Family Tree tanpa duplikasi.
                  </p>
                </div>
              </div>
              <MaritalStatusBadge status={marriageStatus} />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-[#EAE5DC] bg-[#FCFBF8] p-3 dark:border-[#283B31] dark:bg-[#1A2720]">
                <label className="block text-[11px] font-semibold text-[#1B3B2B] dark:text-[#9EDBBA]">
                  Suami / Pasangan 1
                </label>
                <select
                  required
                  value={p1Id}
                  onChange={(e) => setP1Id(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#DCD5C9] bg-white px-2.5 py-2 text-xs text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                >
                  <option value="">Pilih suami / pasangan 1...</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.full_name} ({genderLabel(m.gender)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="rounded-lg border border-[#EAE5DC] bg-[#FCFBF8] p-3 dark:border-[#283B31] dark:bg-[#1A2720]">
                <label className="block text-[11px] font-semibold text-[#7A5C43] dark:text-[#D1AA89]">
                  Istri / Pasangan 2
                </label>
                <select
                  required
                  value={p2Id}
                  onChange={(e) => setP2Id(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#DCD5C9] bg-white px-2.5 py-2 text-xs text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                >
                  <option value="">Pilih istri / pasangan 2...</option>
                  {members
                    .filter((m) => m.id !== p1Id)
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.full_name} ({genderLabel(m.gender)})
                      </option>
                    ))}
                </select>
              </div>
            </div>

            {/* Live Couple Pairing Preview */}
            {(selectedP1 || selectedP2) && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E4DFD5] bg-[#FAF7F0] px-3.5 py-2.5 text-xs dark:border-[#2B3D33] dark:bg-[#19261F]">
                <span className="font-semibold text-[#1A241E] dark:text-[#ECF1EE]">
                  {selectedP1?.full_name || 'Belum dipilih'}
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#7A5C43] dark:text-[#D1AA89]">
                  <PreviewIcon className={`h-3.5 w-3.5 ${previewMeta.iconClass}`} />
                  <span>{previewMeta.label}</span>
                </span>
                <span className="font-semibold text-[#1A241E] dark:text-[#ECF1EE]">
                  {selectedP2?.full_name || 'Belum dipilih'}
                </span>
              </div>
            )}

            {existingDuplicateMarriage && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  Pasangan ini sudah tercatat di daftar Riwayat Pernikahan. Ubah status langsung di daftar untuk menghindari data ganda.
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-[#49574F] dark:text-[#B9CBC0]">
                  Tanggal Nikah
                </label>
                <input
                  type="date"
                  value={marriageDate}
                  onChange={(e) => setMarriageDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs text-[#1A241E] tabular-nums focus:border-[#1B3B2B] focus:outline-none dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#49574F] dark:text-[#B9CBC0]">
                  Status Pernikahan
                </label>
                <select
                  value={marriageStatus}
                  onChange={(e) => setMarriageStatus(e.target.value as MarriageStatus)}
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                >
                  <option value="married">Menikah</option>
                  <option value="divorced">Bercerai</option>
                  <option value="widowed">Cerai Mati</option>
                  <option value="separated">Berpisah</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#49574F] dark:text-[#B9CBC0]">
                  Tanggal Cerai/Pisah
                </label>
                <input
                  type="date"
                  value={divorceDate}
                  onChange={(e) => setDivorceDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs text-[#1A241E] tabular-nums focus:border-[#1B3B2B] focus:outline-none dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#49574F] dark:text-[#B9CBC0]">
                Catatan Pernikahan (Opsional)
              </label>
              <input
                type="text"
                value={marriageNotes}
                onChange={(e) => setMarriageNotes(e.target.value)}
                placeholder="Contoh: Akad nikah di Yogyakarta"
                className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
              />
            </div>

            <button
              type="submit"
              disabled={savingMarriage || members.length < 2 || Boolean(existingDuplicateMarriage)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#7A5C43] px-4 py-2 text-xs font-medium text-white hover:bg-[#624833] disabled:opacity-50"
            >
              {savingMarriage ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Heart className="h-3.5 w-3.5" />
              )}
              <span>Simpan Catatan Pernikahan</span>
            </button>
          </form>
        </div>
      )}

      {/* Lists */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Daftar Hubungan */}
        <div className="rounded-xl border border-[#E4DFD5] bg-white p-5 dark:border-[#24362C] dark:bg-[#15201A]">
          <div className="flex items-center justify-between border-b border-[#EFEBE3] pb-3 dark:border-[#24362C]">
            <h3 className="font-serif text-base font-semibold text-[#1B3B2B] dark:text-[#ECF1EE] tabular-nums">
              Daftar Hubungan Terdaftar ({relationships.length})
            </h3>
            <Link2 className="h-4 w-4 text-[#6D7B72] dark:text-[#92A69B]" />
          </div>
          {relationships.length === 0 ? (
            <p className="mt-4 text-xs text-[#7A877F] dark:text-[#82978B]">
              Belum ada hubungan tercatat.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-[#EFEBE3] dark:divide-[#24362C]">
              {relationships.map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                  <div>
                    <p className="text-[#1A241E] dark:text-[#ECF1EE]">
                      <strong>{getName(r.person_id)}</strong>{' '}
                      <span className="text-[#7A5C43] dark:text-[#D1AA89]">
                        {REL_LABELS[r.relationship_type] || r.relationship_type}
                      </span>{' '}
                      <strong>{getName(r.related_person_id)}</strong>
                    </p>
                    {r.notes && (
                      <p className="mt-0.5 text-[11px] text-[#6D7B72] dark:text-[#92A69B]">
                        {r.notes}
                      </p>
                    )}
                  </div>
                  {canEdit && familyId && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await deleteFamilyRelationship(r.id, familyId);
                          onNotify('success', 'Relasi berhasil dihapus.');
                          onDataChanged();
                        } catch (err) {
                          onNotify(
                            'error',
                            err instanceof Error ? err.message : 'Gagal menghapus.'
                          );
                        }
                      }}
                      className="rounded-lg p-1.5 text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                      title="Hapus relasi"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Riwayat Pernikahan & Pasangan Terstruktur */}
        <div className="space-y-4 rounded-xl border border-[#E4DFD5] bg-white p-5 dark:border-[#24362C] dark:bg-[#15201A]">
          <div className="flex items-center justify-between border-b border-[#EFEBE3] pb-3 dark:border-[#24362C]">
            <h3 className="font-serif text-base font-semibold text-[#1B3B2B] dark:text-[#ECF1EE] tabular-nums">
              Riwayat Pernikahan & Pasangan ({marriages.length + informalPartnerPairs.length})
            </h3>
            <HeartHandshake className="h-4 w-4 text-[#7A5C43] dark:text-[#D1AA89]" />
          </div>

          {marriages.length === 0 && informalPartnerPairs.length === 0 ? (
            <p className="text-xs text-[#7A877F] dark:text-[#82978B]">
              Belum ada catatan pernikahan atau pasangan.
            </p>
          ) : (
            <div className="space-y-3">
              {marriages.map((m) => {
                const pOne = graph.membersMap.get(m.person_one_id);
                const pTwo = graph.membersMap.get(m.person_two_id);
                const ordered = orderCoupleRoles(pOne, pTwo);
                const sharedChildren = getSharedChildrenCount(m.person_one_id, m.person_two_id);
                const statusKey = resolvePairMaritalStatus(m);

                return (
                  <div
                    key={m.id}
                    className="rounded-xl border border-[#EAE5DC] bg-[#FCFBF8] p-3.5 dark:border-[#283B31] dark:bg-[#1A2720]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <MaritalStatusBadge status={statusKey} />

                      <div className="flex items-center gap-2">
                        {sharedChildren > 0 && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#526058] tabular-nums dark:text-[#9CB0A4]">
                            <Users className="h-3 w-3" />
                            <span>{sharedChildren} anak</span>
                          </span>
                        )}
                        {canEdit && familyId && (
                          <div className="flex items-center gap-1">
                            <select
                              value={m.marriage_status}
                              onChange={(e) =>
                                handleToggleMarriageStatus(m, e.target.value as MarriageStatus)
                              }
                              aria-label="Ubah status pernikahan"
                              className="rounded-lg border border-[#DCD5C9] bg-white px-2 py-1 text-[11px] text-[#1A241E] dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                            >
                              <option value="married">Menikah</option>
                              <option value="divorced">Bercerai</option>
                              <option value="widowed">Cerai Mati</option>
                              <option value="separated">Berpisah</option>
                            </select>
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await deleteFamilyMarriage(m.id, familyId);
                                  onNotify('success', 'Catatan pernikahan dihapus.');
                                  onDataChanged();
                                } catch (err) {
                                  onNotify(
                                    'error',
                                    err instanceof Error ? err.message : 'Gagal menghapus.'
                                  );
                                }
                              }}
                              className="rounded-lg p-1.5 text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                              title="Hapus catatan pernikahan"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Structured Husband & Wife Cards */}
                    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {[
                        { role: ordered.leftRole, person: ordered.left },
                        { role: ordered.rightRole, person: ordered.right },
                      ].map((slot, idx) => (
                        <div
                          key={idx}
                          className="flex items-center gap-2.5 rounded-lg border border-[#E4DFD5] bg-white px-2.5 py-2 dark:border-[#2B3D33] dark:bg-[#15201A]"
                        >
                          <div
                            className={`flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg text-[11px] font-semibold text-white ${
                              slot.person?.gender === 'female' ? 'bg-[#7A5C43]' : 'bg-[#1B3B2B]'
                            }`}
                          >
                            {slot.person && isSafeHttpUrl(slot.person.photo_url) ? (
                              <img
                                src={slot.person.photo_url!}
                                alt={slot.person.full_name}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              getInitials(slot.person?.full_name || '?')
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#7A5C43] dark:text-[#D1AA89]">
                              {slot.role}
                            </p>
                            <p className="truncate text-xs font-semibold text-[#1A241E] dark:text-[#ECF1EE]">
                              {slot.person?.full_name || 'Anggota Dihapus'}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>

                    {(m.marriage_date || m.divorce_date || m.notes) && (
                      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#6D7B72] tabular-nums dark:text-[#92A69B]">
                        {m.marriage_date && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            Nikah: {formatDateId(m.marriage_date)}
                          </span>
                        )}
                        {m.divorce_date && (
                          <span>Cerai/Pisah: {formatDateId(m.divorce_date)}</span>
                        )}
                        {m.notes && <span className="italic">{m.notes}</span>}
                      </div>
                    )}
                  </div>
                );
              })}

              {informalPartnerPairs.map(({ left, right }) => (
                <div
                  key={`${left.id}-${right.id}`}
                  className="rounded-xl border border-dashed border-[#D8CEBE] bg-[#FCFBF8] p-3.5 dark:border-[#32463B] dark:bg-[#19251E]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <MaritalStatusBadge status="recorded_partner" />
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => {
                          setP1Id(left.id);
                          setP2Id(right.id);
                          setMarriageStatus('married');
                        }}
                        className="rounded-lg border border-[#DCD5C9] bg-white px-2.5 py-1 text-[11px] font-medium text-[#1B3B2B] hover:bg-[#F3EFE6] dark:border-[#2F4237] dark:bg-[#15201A] dark:text-[#9EDBBA]"
                      >
                        Lengkapi Catatan Nikah
                      </button>
                    )}
                  </div>
                  <p className="mt-2 text-xs font-semibold text-[#1A241E] dark:text-[#ECF1EE]">
                    {left.full_name} & {right.full_name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#6D7B72] dark:text-[#92A69B]">
                    Terhubung sebagai pasangan tanpa akta/tanggal pernikahan formal.
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
