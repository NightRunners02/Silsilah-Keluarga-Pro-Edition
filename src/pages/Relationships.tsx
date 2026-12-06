import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Compass,
  FileDown,
  GitBranch,
  Heart,
  HeartHandshake,
  Info,
  Link2,
  Loader2,
  Lock,
  Plus,
  Search,
  Shield,
  ShieldAlert,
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
  createFamilyGuardian,
  createFamilyMarriage,
  createFamilyRelationship,
  deleteFamilyGuardian,
  deleteFamilyMarriage,
  deleteFamilyRelationship,
  updateFamilyGuardian,
  updateFamilyMarriage,
} from '../services/relationshipService';
import type {
  FamilyGuardian,
  FamilyMarriage,
  FamilyMember,
  FamilyRelationship,
  GuardianType,
  MarriageStatus,
  RelationshipCategory,
  RelationshipSide,
  RelationshipType,
  RelativeRelationItem,
} from '../types/family';
import { exportMarriagesToPdf } from '../utils/exportUtils';
import {
  formatDateId,
  genderLabel,
  getInitials,
  isSafeHttpUrl,
  relationshipSideLabel,
} from '../utils/formatters';
import { getMemberKinship, type KinshipGraph } from '../utils/kinship';
import {
  getRelationshipCategoryLabel,
  getRelationshipOption,
  getRelationshipPhrase,
  GUARDIAN_TYPE_META,
  RELATIONSHIP_GROUPS,
  RELATIONSHIP_OPTIONS,
} from '../utils/relationshipCatalog';

interface RelationshipsProps {
  familyId: string | null;
  familyName?: string;
  headName?: string | null;
  canEdit: boolean;
  members: FamilyMember[];
  relationships: FamilyRelationship[];
  guardians?: FamilyGuardian[];
  marriages: FamilyMarriage[];
  graph: KinshipGraph;
  onDataChanged: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

type RelationshipsViewTab = 'all' | 'kinship' | 'guardians' | 'marriages' | 'inspector';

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

function getCategoryBadgeClasses(category: RelationshipCategory): string {
  switch (category) {
    case 'biological':
      return 'border-[#C5DEC9] bg-[#EFF7F1] text-[#1B432C] dark:border-[#2C533D] dark:bg-[#16291F] dark:text-[#98DAB5]';
    case 'marriage':
      return 'border-[#ECCCD1] bg-[#FDF2F4] text-[#9E2A3F] dark:border-[#5D2933] dark:bg-[#2C161B] dark:text-[#F49AA9]';
    case 'adoptive':
    case 'foster':
    case 'step':
      return 'border-[#E7CFA7] bg-[#FBF4E6] text-[#8A5A12] dark:border-[#5C4422] dark:bg-[#2B2112] dark:text-[#ECC787]';
    case 'guardian':
      return 'border-[#B9D3EE] bg-[#EDF5FD] text-[#1D4E89] dark:border-[#2C4E73] dark:bg-[#16273B] dark:text-[#98C8FB]';
    case 'custom':
      return 'border-[#D5CCE8] bg-[#F5F2FA] text-[#553C8B] dark:border-[#433364] dark:bg-[#211A31] dark:text-[#C5B3EE]';
    default:
      return 'border-[#DED7CB] bg-[#F7F4EE] text-[#5B4D3C] dark:border-[#39423D] dark:bg-[#1E2722] dark:text-[#C6BEB2]';
  }
}

export function Relationships({
  familyId,
  familyName = 'Silsilah Keluarga Besar',
  headName = null,
  canEdit,
  members,
  relationships,
  guardians = [],
  marriages,
  graph,
  onDataChanged,
  onNotify,
}: RelationshipsProps) {
  const [activeTab, setActiveTab] = useState<RelationshipsViewTab>('all');

  // 1. Relationship form state
  const [personId, setPersonId] = useState('');
  const [relType, setRelType] = useState<RelationshipType>('father');
  const [relatedPersonId, setRelatedPersonId] = useState('');
  const [relSide, setRelSide] = useState<RelationshipSide>('neutral');
  const [customLabel, setCustomLabel] = useState('');
  const [relNotes, setRelNotes] = useState('');
  const [savingRel, setSavingRel] = useState(false);

  // 2. Guardian form state
  const [wardMemberId, setWardMemberId] = useState('');
  const [guardianMemberId, setGuardianMemberId] = useState('');
  const [guardianType, setGuardianType] = useState<GuardianType>('legal');
  const [guardianSide, setGuardianSide] = useState<RelationshipSide>('neutral');
  const [guardianStartDate, setGuardianStartDate] = useState('');
  const [guardianEndDate, setGuardianEndDate] = useState('');
  const [guardianIsActive, setGuardianIsActive] = useState(true);
  const [guardianNotes, setGuardianNotes] = useState('');
  const [savingGuardian, setSavingGuardian] = useState(false);
  const [updatingGuardianId, setUpdatingGuardianId] = useState<string | null>(null);

  // 3. Marriage form state
  const [p1Id, setP1Id] = useState('');
  const [p2Id, setP2Id] = useState('');
  const [marriageDate, setMarriageDate] = useState('');
  const [divorceDate, setDivorceDate] = useState('');
  const [marriageStatus, setMarriageStatus] = useState<MarriageStatus>('married');
  const [marriageNotes, setMarriageNotes] = useState('');
  const [savingMarriage, setSavingMarriage] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  // 4. List filters
  const [relSearch, setRelSearch] = useState('');
  const [relCategoryFilter, setRelCategoryFilter] = useState<'all' | RelationshipCategory>('all');

  // 5. Automatic kinship inspector
  const [inspectorMemberId, setInspectorMemberId] = useState<string>(() => members[0]?.id || '');

  const selectedRelMeta = useMemo(() => getRelationshipOption(relType), [relType]);
  const effectiveRelSide: RelationshipSide = selectedRelMeta.supportsSide
    ? relSide
    : selectedRelMeta.defaultSide;

  const selectedPersonA = personId ? graph.membersMap.get(personId) : undefined;
  const selectedPersonB = relatedPersonId ? graph.membersMap.get(relatedPersonId) : undefined;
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

  const filteredRelationships = useMemo(() => {
    const q = relSearch.trim().toLowerCase();
    return relationships.filter((r) => {
      const meta = getRelationshipOption(r.relationship_type);
      const category = r.relationship_category || meta.category;
      if (relCategoryFilter !== 'all' && category !== relCategoryFilter) return false;
      if (!q) return true;
      const p1 = (graph.membersMap.get(r.person_id)?.full_name || '').toLowerCase();
      const p2 = (graph.membersMap.get(r.related_person_id)?.full_name || '').toLowerCase();
      const phrase = getRelationshipPhrase(
        r.relationship_type,
        r.custom_label,
        r.relationship_side
      ).toLowerCase();
      const notes = (r.notes || '').toLowerCase();
      return p1.includes(q) || p2.includes(q) || phrase.includes(q) || notes.includes(q);
    });
  }, [relationships, relSearch, relCategoryFilter, graph.membersMap]);

  const resolvedInspectorId = useMemo(() => {
    if (inspectorMemberId && graph.membersMap.has(inspectorMemberId)) return inspectorMemberId;
    return members[0]?.id || '';
  }, [inspectorMemberId, graph.membersMap, members]);

  const inspectorKinship = useMemo(() => {
    if (!resolvedInspectorId) return null;
    return getMemberKinship(resolvedInspectorId, graph);
  }, [resolvedInspectorId, graph]);

  const handleRelTypeChange = (nextType: RelationshipType) => {
    setRelType(nextType);
    const meta = getRelationshipOption(nextType);
    setRelSide(meta.defaultSide);
    if (nextType !== 'custom') setCustomLabel('');
  };

  const handleAddRelationship = async (e: FormEvent) => {
    e.preventDefault();
    if (!canEdit || !familyId) return;
    if (!personId || !relatedPersonId) {
      onNotify('error', 'Pilih kedua anggota keluarga terlebih dahulu.');
      return;
    }
    if (personId === relatedPersonId) {
      onNotify('error', 'Anggota pertama dan kedua harus merupakan dua orang berbeda.');
      return;
    }
    if (relType === 'custom' && !customLabel.trim()) {
      onNotify('error', 'Isi nama hubungan khusus terlebih dahulu.');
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
        graph,
        {
          relationship_side: effectiveRelSide,
          custom_label: relType === 'custom' ? customLabel.trim() : null,
        }
      );
      setRelNotes('');
      if (relType === 'custom') setCustomLabel('');
      onNotify('success', 'Hubungan kekerabatan berhasil disimpan.');
      onDataChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menambahkan relasi.');
    } finally {
      setSavingRel(false);
    }
  };

  const handleAddGuardian = async (e: FormEvent) => {
    e.preventDefault();
    if (!canEdit || !familyId) return;
    if (!wardMemberId || !guardianMemberId) {
      onNotify('error', 'Pilih anggota yang diwalikan dan anggota wali terlebih dahulu.');
      return;
    }
    if (wardMemberId === guardianMemberId) {
      onNotify('error', 'Anggota tidak dapat ditetapkan sebagai wali bagi dirinya sendiri.');
      return;
    }
    if (guardianStartDate && guardianEndDate && guardianEndDate < guardianStartDate) {
      onNotify('error', 'Tanggal berakhir perwalian tidak boleh lebih awal dari tanggal mulai.');
      return;
    }

    setSavingGuardian(true);
    try {
      await createFamilyGuardian(
        familyId,
        {
          member_id: wardMemberId,
          guardian_member_id: guardianMemberId,
          guardian_type: guardianType,
          relationship_side: guardianSide,
          start_date: guardianStartDate || null,
          end_date: guardianEndDate || null,
          is_active: guardianIsActive,
          notes: guardianNotes.trim() || null,
        },
        graph
      );
      setGuardianNotes('');
      setGuardianStartDate('');
      setGuardianEndDate('');
      onNotify('success', 'Penetapan wali keluarga berhasil disimpan.');
      onDataChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan data wali.');
    } finally {
      setSavingGuardian(false);
    }
  };

  const handleToggleGuardianActive = async (g: FamilyGuardian) => {
    if (!canEdit || !familyId) return;
    setUpdatingGuardianId(g.id);
    try {
      await updateFamilyGuardian(g.id, familyId, { is_active: !g.is_active });
      onNotify(
        'success',
        `Status perwalian diperbarui menjadi ${!g.is_active ? 'Aktif' : 'Nonaktif'}.`
      );
      onDataChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memperbarui status wali.');
    } finally {
      setUpdatingGuardianId(null);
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
    const chA = graph.bioChildrenOf.get(idA);
    const chB = graph.bioChildrenOf.get(idB);
    if (!chA || !chB) return 0;
    let count = 0;
    for (const cid of chA) {
      if (chB.has(cid)) count += 1;
    }
    return count;
  };

  const previewMeta = getMaritalVisualMeta(marriageStatus);
  const PreviewIcon = previewMeta.Icon;

  const showKinshipSection = activeTab === 'all' || activeTab === 'kinship';
  const showGuardianSection = activeTab === 'all' || activeTab === 'guardians';
  const showMarriageSection = activeTab === 'all' || activeTab === 'marriages';
  const showInspectorSection = activeTab === 'all' || activeTab === 'inspector';

  const renderInspectorRow = (
    title: string,
    items: Array<{ id: string; name: string; tag?: string; source?: 'auto' | 'manual' }>,
    emptyText = 'Belum tercatat'
  ) => (
    <div className="rounded-lg border border-[#EAE5DC] bg-[#FCFBF8] p-3 dark:border-[#283B31] dark:bg-[#1A2720]">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#526058] dark:text-[#9CB0A4]">
          {title}
        </p>
        <span className="text-[11px] font-medium text-[#7A5C43] tabular-nums dark:text-[#D1AA89]">
          {items.length}
        </span>
      </div>
      {items.length === 0 ? (
        <p className="mt-1.5 text-[11px] italic text-[#8A968E] dark:text-[#73887C]">{emptyText}</p>
      ) : (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {items.map((it) => (
            <button
              key={`${title}-${it.id}-${it.tag || ''}`}
              type="button"
              onClick={() => setInspectorMemberId(it.id)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#DCD5C9] bg-white px-2 py-1 text-left text-[11px] text-[#1A241E] transition-colors hover:border-[#1B3B2B] hover:bg-[#F3EFE6] dark:border-[#2F4237] dark:bg-[#121D17] dark:text-[#EDF3EF] dark:hover:border-[#7AC49A] dark:hover:bg-[#1C2C23]"
            >
              <span className="font-medium">{it.name}</span>
              {it.tag && (
                <span className="text-[10px] text-[#6D7B72] dark:text-[#9CB0A4]">· {it.tag}</span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );

  const mapItemsToInspector = (items: RelativeRelationItem[]) =>
    items.map((item) => ({
      id: item.member.id,
      name: item.member.full_name,
      tag: item.shortLabel,
      source: item.source,
    }));

  return (
    <div className="space-y-6">
      {/* Header & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
            Hubungan Kekerabatan, Wali & Pernikahan
          </h2>
          <p className="text-xs text-[#526058] dark:text-[#9CB0A4]">
            Kelola nasab biologis, paman/bibi, sepupu, keturunan lanjutan, keluarga tiri/angkat, perwalian terpisah, serta riwayat pernikahan.
          </p>
        </div>

        <button
          type="button"
          disabled={marriages.length === 0 || exportingPdf}
          onClick={handleExportMarriagesPdf}
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#DCD5C9] bg-white px-3.5 py-2 text-xs font-medium text-[#1B3B2B] hover:bg-[#F3EFE6] disabled:opacity-50 dark:border-[#2F4237] dark:bg-[#18261F] dark:text-[#9EDBBA] dark:hover:bg-[#22342B]"
        >
          {exportingPdf ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <FileDown className="h-3.5 w-3.5" />
          )}
          <span>Ekspor PDF Pernikahan</span>
        </button>
      </div>

      {/* Section Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-[#E4DFD5] pb-3 dark:border-[#24362C]">
        {(
          [
            { id: 'all', label: 'Semua Modul', count: null },
            { id: 'kinship', label: 'Hubungan Kekerabatan', count: relationships.length },
            { id: 'guardians', label: 'Wali Keluarga', count: guardians.length },
            {
              id: 'marriages',
              label: 'Pernikahan & Pasangan',
              count: marriages.length + informalPartnerPairs.length,
            },
            { id: 'inspector', label: 'Cek Kekerabatan Otomatis', count: null },
          ] as Array<{ id: RelationshipsViewTab; label: string; count: number | null }>
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? 'border-[#1B3B2B] bg-[#1B3B2B] text-white dark:border-[#2E5D46] dark:bg-[#2E5D46]'
                  : 'border-[#DCD5C9] bg-white text-[#49574F] hover:bg-[#F3EFE6] dark:border-[#2F4237] dark:bg-[#15201A] dark:text-[#B9CBC0] dark:hover:bg-[#1D2B23]'
              }`}
            >
              <span>{tab.label}</span>
              {tab.count !== null && (
                <span
                  className={`text-[11px] tabular-nums ${
                    active ? 'text-[#CFE6D8]' : 'text-[#7A877F] dark:text-[#82978B]'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {!canEdit && (
        <div className="flex items-center gap-2.5 rounded-xl border border-[#DCD5C9] bg-[#FAF7F0] px-4 py-3 text-xs text-[#49574F] dark:border-[#2B3D33] dark:bg-[#19261F] dark:text-[#B9CBC0]">
          <Lock className="h-4 w-4 shrink-0 text-[#7A5C43] dark:text-[#D1AA89]" />
          <span>
            Mode Lihat: Hubungan kekerabatan, penetapan wali, dan catatan pernikahan hanya dapat ditambah atau diubah oleh Admin maupun Kepala Keluarga terkait.
          </span>
        </div>
      )}

      {/* =================================================================== */}
      {/* 1. HUBUNGAN KEKERABATAN (FORM + DAFTAR TERDAFTAR)                  */}
      {/* =================================================================== */}
      {showKinshipSection && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {canEdit && (
            <form
              onSubmit={handleAddRelationship}
              className="space-y-4 rounded-xl border border-[#E4DFD5] bg-white p-5 lg:col-span-5 dark:border-[#24362C] dark:bg-[#15201A]"
            >
              <div className="flex items-center gap-2.5 border-b border-[#EFEBE3] pb-3 dark:border-[#24362C]">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EFF5F1] text-[#1B3B2B] dark:bg-[#1D2F25] dark:text-[#7AC49A]">
                  <Link2 className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-serif text-base font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
                    Tambah Hubungan Kekerabatan
                  </h3>
                  <p className="text-[11px] text-[#6D7B72] dark:text-[#92A69B]">
                    Pilih hubungan inti biologis, paman/bibi, sepupu, keturunan, tiri, angkat, atau hubungan khusus.
                  </p>
                </div>
              </div>

              <div className="space-y-3">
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
                    <option value="">Pilih anggota pertama...</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.full_name} ({genderLabel(m.gender)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#49574F] dark:text-[#B9CBC0]">
                    Jenis Hubungan (Anggota Pertama adalah ... dari Anggota Kedua)
                  </label>
                  <select
                    value={relType}
                    onChange={(e) => handleRelTypeChange(e.target.value as RelationshipType)}
                    className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                  >
                    {RELATIONSHIP_GROUPS.map((group) => {
                      const opts = RELATIONSHIP_OPTIONS.filter(
                        (opt) => opt.group === group.id && opt.type !== 'guardian'
                      );
                      if (opts.length === 0) return null;
                      return (
                        <optgroup key={group.id} label={group.label}>
                          {opts.map((opt) => (
                            <option key={opt.type} value={opt.type}>
                              {opt.label} ({opt.phraseFromAtoB})
                            </option>
                          ))}
                        </optgroup>
                      );
                    })}
                  </select>
                </div>

                {selectedRelMeta.supportsSide && (
                  <div>
                    <label className="block text-xs font-medium text-[#49574F] dark:text-[#B9CBC0]">
                      Garis / Pihak Keluarga
                    </label>
                    <select
                      value={relSide}
                      onChange={(e) => setRelSide(e.target.value as RelationshipSide)}
                      className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                    >
                      <option value="neutral">Netral / Umum</option>
                      <option value="paternal">Pihak Ayah</option>
                      <option value="maternal">Pihak Ibu</option>
                      <option value="both">Kedua Pihak</option>
                    </select>
                  </div>
                )}

                {relType === 'custom' && (
                  <div>
                    <label className="block text-xs font-medium text-[#49574F] dark:text-[#B9CBC0]">
                      Nama Hubungan Khusus *
                    </label>
                    <input
                      type="text"
                      required
                      value={customLabel}
                      onChange={(e) => setCustomLabel(e.target.value)}
                      placeholder="Contoh: Besan, Saudara Sesusuan, Tetua Adat"
                      className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                    />
                  </div>
                )}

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
                    <option value="">Pilih anggota kedua...</option>
                    {members
                      .filter((m) => m.id !== personId)
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.full_name} ({genderLabel(m.gender)})
                        </option>
                      ))}
                  </select>
                </div>

                {/* Live Relationship Sentence Preview */}
                <div className="rounded-lg border border-[#E4DFD5] bg-[#FAF7F0] p-3 text-xs dark:border-[#2B3D33] dark:bg-[#19261F]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-[#7A5C43] dark:text-[#D1AA89]">
                      Pratinjau Hubungan
                    </span>
                    <span
                      className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${getCategoryBadgeClasses(
                        selectedRelMeta.category
                      )}`}
                    >
                      {getRelationshipCategoryLabel(selectedRelMeta.category)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[#1A241E] dark:text-[#ECF1EE]">
                    <strong>{selectedPersonA?.full_name || 'Anggota 1'}</strong>{' '}
                    <span className="text-[#7A5C43] dark:text-[#D1AA89]">
                      {getRelationshipPhrase(relType, customLabel, effectiveRelSide)}
                    </span>{' '}
                    <strong>{selectedPersonB?.full_name || 'Anggota 2'}</strong>
                  </p>
                  {selectedRelMeta.category !== 'biological' && (
                    <p className="mt-1 flex items-center gap-1 text-[10px] text-[#6D7B72] dark:text-[#92A69B]">
                      <Info className="h-3 w-3 shrink-0" />
                      <span>
                        Hubungan non-biologis ini tidak mencampur atau mengubah nasab keturunan kandung.
                      </span>
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#49574F] dark:text-[#B9CBC0]">
                    Catatan Relasi (Opsional)
                  </label>
                  <input
                    type="text"
                    value={relNotes}
                    onChange={(e) => setRelNotes(e.target.value)}
                    placeholder="Contoh: Anak sulung, saudara seayah, atau keterangan adat"
                    className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingRel || members.length < 2}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#1B3B2B] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#132B1F] disabled:opacity-50 dark:bg-[#2E5D46]"
              >
                {savingRel ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                <span>Simpan Hubungan Kekerabatan</span>
              </button>
            </form>
          )}

          {/* Daftar Hubungan Terdaftar */}
          <div
            className={`rounded-xl border border-[#E4DFD5] bg-white p-5 dark:border-[#24362C] dark:bg-[#15201A] ${
              canEdit ? 'lg:col-span-7' : 'lg:col-span-12'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEBE3] pb-3 dark:border-[#24362C]">
              <div>
                <h3 className="font-serif text-base font-semibold text-[#1B3B2B] dark:text-[#ECF1EE] tabular-nums">
                  Daftar Hubungan Terdaftar ({filteredRelationships.length})
                </h3>
                <p className="text-[11px] text-[#6D7B72] dark:text-[#92A69B]">
                  Catatan relasi eksplisit yang tersimpan pada pohon keluarga ini.
                </p>
              </div>
              <Link2 className="h-4 w-4 text-[#6D7B72] dark:text-[#92A69B]" />
            </div>

            {relationships.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                <div className="relative min-w-[180px] flex-1">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#7A877F]" />
                  <input
                    type="text"
                    value={relSearch}
                    onChange={(e) => setRelSearch(e.target.value)}
                    placeholder="Cari nama anggota atau jenis hubungan..."
                    className="w-full rounded-lg border border-[#DCD5C9] bg-white py-1.5 pl-8 pr-3 text-xs text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                  />
                </div>
                <select
                  value={relCategoryFilter}
                  onChange={(e) =>
                    setRelCategoryFilter(e.target.value as 'all' | RelationshipCategory)
                  }
                  className="rounded-lg border border-[#DCD5C9] bg-white px-2.5 py-1.5 text-xs text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                >
                  <option value="all">Semua Kategori</option>
                  <option value="biological">Keturunan Biologis</option>
                  <option value="extended">Paman, Bibi, Sepupu & Kerabat</option>
                  <option value="marriage">Pernikahan, Mertua & Ipar</option>
                  <option value="step">Keluarga Tiri</option>
                  <option value="adoptive">Keluarga Angkat</option>
                  <option value="foster">Keluarga Asuh</option>
                  <option value="guardian">Perwalian (Lama)</option>
                  <option value="custom">Hubungan Khusus</option>
                </select>
              </div>
            )}

            {filteredRelationships.length === 0 ? (
              <p className="mt-4 text-xs text-[#7A877F] dark:text-[#82978B]">
                {relationships.length === 0
                  ? 'Belum ada hubungan kekerabatan tercatat.'
                  : 'Tidak ada hubungan yang cocok dengan filter pencarian.'}
              </p>
            ) : (
              <div className="mt-3 max-h-[460px] divide-y divide-[#EFEBE3] overflow-y-auto pr-1 dark:divide-[#24362C]">
                {filteredRelationships.map((r) => {
                  const opt = getRelationshipOption(r.relationship_type);
                  const category = r.relationship_category || opt.category;
                  const phrase = getRelationshipPhrase(
                    r.relationship_type,
                    r.custom_label,
                    r.relationship_side
                  );
                  return (
                    <div
                      key={r.id}
                      className="flex items-start justify-between gap-3 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="text-[#1A241E] dark:text-[#ECF1EE]">
                          <strong>{getName(r.person_id)}</strong>{' '}
                          <span className="text-[#7A5C43] dark:text-[#D1AA89]">{phrase}</span>{' '}
                          <strong>{getName(r.related_person_id)}</strong>
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${getCategoryBadgeClasses(
                              category
                            )}`}
                          >
                            {getRelationshipCategoryLabel(category)}
                          </span>
                          {r.relationship_side && r.relationship_side !== 'neutral' && (
                            <span className="text-[10px] font-medium text-[#526058] dark:text-[#9CB0A4]">
                              · {relationshipSideLabel(r.relationship_side)}
                            </span>
                          )}
                          {r.notes && (
                            <span className="text-[11px] italic text-[#6D7B72] dark:text-[#92A69B]">
                              · {r.notes}
                            </span>
                          )}
                        </div>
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
                          className="shrink-0 rounded-lg p-1.5 text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                          title="Hapus relasi"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* 2. PENGATURAN WALI KELUARGA (LEGAL, CAREGIVING, FAMILY)             */}
      {/* =================================================================== */}
      {showGuardianSection && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {canEdit && (
            <form
              onSubmit={handleAddGuardian}
              className="space-y-4 rounded-xl border border-[#E4DFD5] bg-white p-5 lg:col-span-5 dark:border-[#24362C] dark:bg-[#15201A]"
            >
              <div className="flex items-center gap-2.5 border-b border-[#EFEBE3] pb-3 dark:border-[#24362C]">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EDF5FD] text-[#1D4E89] dark:bg-[#16273B] dark:text-[#98C8FB]">
                  <Shield className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-serif text-base font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
                    Tetapkan Wali Keluarga
                  </h3>
                  <p className="text-[11px] text-[#6D7B72] dark:text-[#92A69B]">
                    Pisahkan Wali Hukum, Wali Pengasuhan, dan Wali Keluarga dari garis keturunan biologis.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2 rounded-lg border border-[#B9D3EE] bg-[#EDF5FD] px-3 py-2 text-[11px] text-[#1D4E89] dark:border-[#2C4E73] dark:bg-[#16273B] dark:text-[#98C8FB]">
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  Penetapan wali tidak akan mengubah orang tua biologis maupun tingkat generasi anggota pada Family Tree.
                </span>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-[#49574F] dark:text-[#B9CBC0]">
                    Anggota yang Diwalikan
                  </label>
                  <select
                    required
                    value={wardMemberId}
                    onChange={(e) => setWardMemberId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                  >
                    <option value="">Pilih anggota yang diwalikan...</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.full_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#49574F] dark:text-[#B9CBC0]">
                    Wali yang Ditunjuk
                  </label>
                  <select
                    required
                    value={guardianMemberId}
                    onChange={(e) => setGuardianMemberId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                  >
                    <option value="">Pilih anggota sebagai wali...</option>
                    {members
                      .filter((m) => m.id !== wardMemberId)
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.full_name}
                        </option>
                      ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-[#49574F] dark:text-[#B9CBC0]">
                      Jenis Wali
                    </label>
                    <select
                      value={guardianType}
                      onChange={(e) => setGuardianType(e.target.value as GuardianType)}
                      className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                    >
                      <option value="legal">Wali Hukum</option>
                      <option value="caregiving">Wali Pengasuhan</option>
                      <option value="family">Wali Keluarga</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#49574F] dark:text-[#B9CBC0]">
                      Pihak Keluarga
                    </label>
                    <select
                      value={guardianSide}
                      onChange={(e) => setGuardianSide(e.target.value as RelationshipSide)}
                      className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                    >
                      <option value="neutral">Netral / Umum</option>
                      <option value="paternal">Pihak Ayah</option>
                      <option value="maternal">Pihak Ibu</option>
                    </select>
                  </div>
                </div>

                <p className="text-[11px] text-[#6D7B72] dark:text-[#92A69B]">
                  {GUARDIAN_TYPE_META[guardianType].description}
                </p>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-[#49574F] dark:text-[#B9CBC0]">
                      Tanggal Mulai (Opsional)
                    </label>
                    <input
                      type="date"
                      value={guardianStartDate}
                      onChange={(e) => setGuardianStartDate(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs text-[#1A241E] tabular-nums focus:border-[#1B3B2B] focus:outline-none dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#49574F] dark:text-[#B9CBC0]">
                      Tanggal Berakhir (Opsional)
                    </label>
                    <input
                      type="date"
                      value={guardianEndDate}
                      onChange={(e) => setGuardianEndDate(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs text-[#1A241E] tabular-nums focus:border-[#1B3B2B] focus:outline-none dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-[#49574F] dark:text-[#B9CBC0]">
                  <input
                    type="checkbox"
                    checked={guardianIsActive}
                    onChange={(e) => setGuardianIsActive(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-[#DCD5C9] accent-[#1B3B2B]"
                  />
                  <span>Status perwalian saat ini masih aktif</span>
                </label>

                <div>
                  <label className="block text-xs font-medium text-[#49574F] dark:text-[#B9CBC0]">
                    Catatan Perwalian (Opsional)
                  </label>
                  <input
                    type="text"
                    value={guardianNotes}
                    onChange={(e) => setGuardianNotes(e.target.value)}
                    placeholder="Contoh: Wali nikah, penetapan pengadilan, wali sekolah"
                    className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingGuardian || members.length < 2}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#1D4E89] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#163D6B] disabled:opacity-50"
              >
                {savingGuardian ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Shield className="h-3.5 w-3.5" />
                )}
                <span>Simpan Data Wali</span>
              </button>
            </form>
          )}

          {/* Daftar Penetapan Wali */}
          <div
            className={`rounded-xl border border-[#E4DFD5] bg-white p-5 dark:border-[#24362C] dark:bg-[#15201A] ${
              canEdit ? 'lg:col-span-7' : 'lg:col-span-12'
            }`}
          >
            <div className="flex items-center justify-between border-b border-[#EFEBE3] pb-3 dark:border-[#24362C]">
              <div>
                <h3 className="font-serif text-base font-semibold text-[#1B3B2B] dark:text-[#ECF1EE] tabular-nums">
                  Daftar Wali Keluarga ({guardians.length})
                </h3>
                <p className="text-[11px] text-[#6D7B72] dark:text-[#92A69B]">
                  Catatan perwalian resmi tanpa memengaruhi nasab biologis ataupun generasi.
                </p>
              </div>
              <Shield className="h-4 w-4 text-[#1D4E89] dark:text-[#98C8FB]" />
            </div>

            {guardians.length === 0 ? (
              <p className="mt-4 text-xs text-[#7A877F] dark:text-[#82978B]">
                Belum ada penetapan wali yang dicatat.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {guardians.map((g) => {
                  const typeMeta = GUARDIAN_TYPE_META[g.guardian_type] || GUARDIAN_TYPE_META.family;
                  return (
                    <div
                      key={g.id}
                      className="rounded-xl border border-[#EAE5DC] bg-[#FCFBF8] p-3.5 text-xs dark:border-[#283B31] dark:bg-[#1A2720]"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold ${typeMeta.badgeClass}`}
                            >
                              <Shield className="h-3 w-3" />
                              <span>{typeMeta.label}</span>
                            </span>
                            {g.relationship_side && g.relationship_side !== 'neutral' && (
                              <span className="rounded-md border border-[#DED7CB] bg-white px-2 py-0.5 text-[10px] font-medium text-[#526058] dark:border-[#34483D] dark:bg-[#141F19] dark:text-[#9CB0A4]">
                                {relationshipSideLabel(g.relationship_side)}
                              </span>
                            )}
                            <span
                              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-medium ${
                                g.is_active
                                  ? 'border-[#B8D7C5] bg-[#EDF7F1] text-[#1B3B2B] dark:border-[#2F5740] dark:bg-[#172B20] dark:text-[#96D9B4]'
                                  : 'border-[#DDD6C9] bg-[#F4F1EA] text-[#6D7B72] dark:border-[#324039] dark:bg-[#18211C] dark:text-[#8E9F95]'
                              }`}
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              <span>{g.is_active ? 'Aktif' : 'Nonaktif'}</span>
                            </span>
                          </div>

                          <p className="mt-2 text-xs text-[#1A241E] dark:text-[#ECF1EE]">
                            <strong>{getName(g.guardian_member_id)}</strong>{' '}
                            <span className="text-[#6D7B72] dark:text-[#92A69B]">
                              bertindak sebagai {typeMeta.label.toLowerCase()} bagi
                            </span>{' '}
                            <strong>{getName(g.member_id)}</strong>
                          </p>
                        </div>

                        {canEdit && familyId && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={updatingGuardianId === g.id}
                              onClick={() => handleToggleGuardianActive(g)}
                              className="rounded-lg border border-[#DCD5C9] bg-white px-2.5 py-1 text-[11px] font-medium text-[#1B3B2B] hover:bg-[#F3EFE6] disabled:opacity-50 dark:border-[#2F4237] dark:bg-[#15201A] dark:text-[#9EDBBA]"
                            >
                              {g.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await deleteFamilyGuardian(g.id, familyId);
                                  onNotify('success', 'Data wali berhasil dihapus.');
                                  onDataChanged();
                                } catch (err) {
                                  onNotify(
                                    'error',
                                    err instanceof Error ? err.message : 'Gagal menghapus data wali.'
                                  );
                                }
                              }}
                              className="rounded-lg p-1.5 text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                              title="Hapus data wali"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      {(g.start_date || g.end_date || g.notes) && (
                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#6D7B72] tabular-nums dark:text-[#92A69B]">
                          {(g.start_date || g.end_date) && (
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              <span>
                                {g.start_date ? formatDateId(g.start_date) : 'Awal'} —{' '}
                                {g.end_date ? formatDateId(g.end_date) : 'Sekarang'}
                              </span>
                            </span>
                          )}
                          {g.notes && <span className="italic">{g.notes}</span>}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* 3. CATAT PERNIKAHAN / PASANGAN & RIWAYAT PERNIKAHAN                 */}
      {/* =================================================================== */}
      {showMarriageSection && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {canEdit && (
            <form
              onSubmit={handleAddMarriage}
              className="space-y-4 rounded-xl border border-[#E4DFD5] bg-white p-5 lg:col-span-5 dark:border-[#24362C] dark:bg-[#15201A]"
            >
              <div className="flex items-center justify-between gap-2 border-b border-[#EFEBE3] pb-3 dark:border-[#24362C]">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FDF2F4] text-[#B4384D] dark:bg-[#2E191E] dark:text-[#F49AA9]">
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
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#7A5C43] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#624833] disabled:opacity-50"
              >
                {savingMarriage ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Heart className="h-3.5 w-3.5" />
                )}
                <span>Simpan Catatan Pernikahan</span>
              </button>
            </form>
          )}

          {/* Riwayat Pernikahan & Pasangan Terstruktur */}
          <div
            className={`space-y-4 rounded-xl border border-[#E4DFD5] bg-white p-5 dark:border-[#24362C] dark:bg-[#15201A] ${
              canEdit ? 'lg:col-span-7' : 'lg:col-span-12'
            }`}
          >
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
                            setActiveTab('marriages');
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
      )}

      {/* =================================================================== */}
      {/* 4. PEMERIKSA KEKERABATAN OTOMATIS (AUTO-DERIVED + MANUAL)           */}
      {/* =================================================================== */}
      {showInspectorSection && (
        <div className="rounded-xl border border-[#E4DFD5] bg-white p-5 dark:border-[#24362C] dark:bg-[#15201A]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEBE3] pb-3 dark:border-[#24362C]">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EFF5F1] text-[#1B3B2B] dark:bg-[#1D2F25] dark:text-[#7AC49A]">
                <Compass className="h-4 w-4" />
              </div>
              <div>
                <h3 className="font-serif text-base font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
                  Pemeriksa Kekerabatan Otomatis & Pihak Keluarga
                </h3>
                <p className="text-[11px] text-[#6D7B72] dark:text-[#92A69B]">
                  Otomatis mengenali paman/bibi, sepupu (pihak Ayah & Ibu), keponakan, cucu/cicit/piut, mertua/menantu/ipar, dan wali dari data yang sah.
                </p>
              </div>
            </div>

            {members.length > 0 && (
              <div className="min-w-[230px]">
                <select
                  aria-label="Pilih anggota untuk diperiksa kekerabatannya"
                  value={resolvedInspectorId}
                  onChange={(e) => setInspectorMemberId(e.target.value)}
                  className="w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs font-medium text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                >
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      Lihat nasab: {m.full_name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {!inspectorKinship ? (
            <p className="mt-4 text-xs text-[#7A877F] dark:text-[#82978B]">
              Belum ada anggota keluarga untuk diperiksa.
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E4DFD5] bg-[#FAF7F0] px-3.5 py-2.5 text-xs dark:border-[#2B3D33] dark:bg-[#19261F]">
                <div className="flex items-center gap-2">
                  <GitBranch className="h-4 w-4 text-[#1B3B2B] dark:text-[#7AC49A]" />
                  <span className="font-semibold text-[#1A241E] dark:text-[#ECF1EE]">
                    {inspectorKinship.member.full_name}
                  </span>
                  <span className="text-[#6D7B72] dark:text-[#92A69B]">
                    · {inspectorKinship.generationLabel}
                  </span>
                </div>
                <span className="text-[11px] font-medium text-[#7A5C43] tabular-nums dark:text-[#D1AA89]">
                  {inspectorKinship.relationByMemberId.size} relasi teridentifikasi
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {renderInspectorRow('Orang Tua Biologis & Pasangan', [
                  ...(inspectorKinship.father
                    ? [{ id: inspectorKinship.father.id, name: inspectorKinship.father.full_name, tag: 'Ayah' }]
                    : []),
                  ...(inspectorKinship.mother
                    ? [{ id: inspectorKinship.mother.id, name: inspectorKinship.mother.full_name, tag: 'Ibu' }]
                    : []),
                  ...inspectorKinship.spouses.map((sp) => ({
                    id: sp.member.id,
                    name: sp.member.full_name,
                    tag:
                      sp.member.gender === 'male'
                        ? 'Suami'
                        : sp.member.gender === 'female'
                        ? 'Istri'
                        : 'Pasangan',
                  })),
                ])}

                {renderInspectorRow(
                  'Anak & Saudara Kandung',
                  [
                    ...inspectorKinship.children.map((c) => ({
                      id: c.id,
                      name: c.full_name,
                      tag: c.gender === 'male' ? 'Anak Lk' : c.gender === 'female' ? 'Anak Pr' : 'Anak',
                    })),
                    ...inspectorKinship.siblings.map((s) => {
                      const isOlder = inspectorKinship.olderSiblings.some((o) => o.id === s.id);
                      const isYounger = inspectorKinship.youngerSiblings.some((y) => y.id === s.id);
                      return {
                        id: s.id,
                        name: s.full_name,
                        tag: isOlder ? 'Kakak' : isYounger ? 'Adik' : 'Saudara',
                      };
                    }),
                  ]
                )}

                {renderInspectorRow('Kakek, Nenek & Buyut', [
                  ...inspectorKinship.paternalGrandparents.map((gp) => ({
                    id: gp.id,
                    name: gp.full_name,
                    tag: gp.gender === 'female' ? 'Nenek (Ayah)' : 'Kakek (Ayah)',
                  })),
                  ...inspectorKinship.maternalGrandparents.map((gp) => ({
                    id: gp.id,
                    name: gp.full_name,
                    tag: gp.gender === 'female' ? 'Nenek (Ibu)' : 'Kakek (Ibu)',
                  })),
                  ...inspectorKinship.greatGrandparents.map((ggp) => ({
                    id: ggp.id,
                    name: ggp.full_name,
                    tag: 'Buyut',
                  })),
                ])}

                {renderInspectorRow(
                  'Pihak Ayah (Paman, Bibi, Sepupu)',
                  [
                    ...mapItemsToInspector(inspectorKinship.paternalUnclesAunts),
                    ...mapItemsToInspector(inspectorKinship.paternalCousins),
                  ]
                )}

                {renderInspectorRow(
                  'Pihak Ibu (Paman, Bibi, Sepupu)',
                  [
                    ...mapItemsToInspector(inspectorKinship.maternalUnclesAunts),
                    ...mapItemsToInspector(inspectorKinship.maternalCousins),
                  ]
                )}

                {renderInspectorRow(
                  'Keponakan & Cucu / Cicit / Piut',
                  [
                    ...mapItemsToInspector(inspectorKinship.nephewsNieces),
                    ...inspectorKinship.grandchildren.map((gc) => ({
                      id: gc.id,
                      name: gc.full_name,
                      tag: gc.gender === 'male' ? 'Cucu Lk' : gc.gender === 'female' ? 'Cucu Pr' : 'Cucu',
                    })),
                    ...inspectorKinship.greatGrandchildren.map((ggc) => ({
                      id: ggc.id,
                      name: ggc.full_name,
                      tag: ggc.gender === 'male' ? 'Cicit Lk' : ggc.gender === 'female' ? 'Cicit Pr' : 'Cicit',
                    })),
                    ...inspectorKinship.fourthGenDescendants.map((g4) => ({
                      id: g4.id,
                      name: g4.full_name,
                      tag: 'Piut',
                    })),
                    ...inspectorKinship.furtherDescendants.map((fd) => ({
                      id: fd.member.id,
                      name: fd.member.full_name,
                      tag: fd.label,
                    })),
                  ]
                )}

                {renderInspectorRow(
                  'Mertua, Menantu, Ipar & Tiri',
                  [
                    ...mapItemsToInspector(inspectorKinship.inLaws),
                    ...mapItemsToInspector(inspectorKinship.stepRelations),
                  ]
                )}

                {renderInspectorRow(
                  'Pengasuhan & Wali (Non-Biologis)',
                  [
                    ...mapItemsToInspector(inspectorKinship.caregivingRelations),
                    ...mapItemsToInspector(inspectorKinship.guardianRelations),
                    ...mapItemsToInspector(inspectorKinship.wards),
                  ]
                )}

                {renderInspectorRow(
                  'Kerabat & Hubungan Khusus',
                  mapItemsToInspector(inspectorKinship.otherRelations)
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
