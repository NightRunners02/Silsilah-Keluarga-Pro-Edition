import {
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  GitFork,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { FamilyMember, FamilySettings, MemberKinship } from '../types/family';
import { exportMembersToSpreadsheet } from '../utils/exportUtils';
import {
  calculateAge,
  formatDateId,
  genderLabel,
  getInitials,
  getYearFromDate,
  isSafeHttpUrl,
} from '../utils/formatters';
import { getGenerationLabel, getMemberKinship, type KinshipGraph } from '../utils/kinship';
import type { MemberListFilter } from './Dashboard';

interface MembersProps {
  members: FamilyMember[];
  settings: FamilySettings | null;
  graph: KinshipGraph;
  initialFilter?: MemberListFilter | null;
  onAddMember: () => void;
  onEditMember: (member: FamilyMember) => void;
  onViewMember: (memberId: string) => void;
  onDeleteMember: (kinship: MemberKinship) => void;
  onFocusOnTree: (memberId: string) => void;
}

export function Members({
  members,
  settings,
  graph,
  initialFilter,
  onAddMember,
  onEditMember,
  onViewMember,
  onDeleteMember,
  onFocusOnTree,
}: MembersProps) {
  const [search, setSearch] = useState('');
  const [genderFilter, setGenderFilter] = useState<'all' | 'male' | 'female'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'alive' | 'deceased'>('all');
  const [genFilter, setGenFilter] = useState<string>('all');
  const [birthYearFilter, setBirthYearFilter] = useState('');
  const [relationFilter, setRelationFilter] = useState<
    'all' | 'has_spouse' | 'has_children' | 'is_child'
  >('all');

  useEffect(() => {
    if (!initialFilter) return;
    if (initialFilter.gender) setGenderFilter(initialFilter.gender);
    if (initialFilter.status) setStatusFilter(initialFilter.status);
    if (initialFilter.generation !== undefined) {
      setGenFilter(initialFilter.generation === 'all' ? 'all' : String(initialFilter.generation));
    }
    if (initialFilter.onlyChildren) setRelationFilter('is_child');
  }, [initialFilter]);

  const availableGens = useMemo(() => {
    const s = new Set<number>();
    for (const g of graph.generations.values()) {
      if (typeof g === 'number') s.add(g);
    }
    return Array.from(s).sort((a, b) => a - b);
  }, [graph.generations]);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const yr = birthYearFilter.trim();

    return members.filter((m) => {
      if (q) {
        const matchName = m.full_name.toLowerCase().includes(q);
        const matchNick = m.nickname?.toLowerCase().includes(q);
        const matchPlace = m.birth_place?.toLowerCase().includes(q);
        if (!matchName && !matchNick && !matchPlace) return false;
      }
      if (genderFilter !== 'all' && m.gender !== genderFilter) return false;
      if (statusFilter === 'alive' && !m.is_alive) return false;
      if (statusFilter === 'deceased' && m.is_alive) return false;
      if (genFilter !== 'all') {
        const g = graph.generations.get(m.id);
        if (String(g ?? '') !== genFilter) return false;
      }
      if (yr && getYearFromDate(m.birth_date) !== yr) return false;
      if (relationFilter === 'has_spouse' && (graph.spousesOf.get(m.id)?.size || 0) === 0) {
        return false;
      }
      if (relationFilter === 'has_children' && (graph.childrenOf.get(m.id)?.size || 0) === 0) {
        return false;
      }
      if (relationFilter === 'is_child' && (graph.parentsOf.get(m.id)?.size || 0) === 0) {
        return false;
      }
      return true;
    });
  }, [
    members,
    search,
    genderFilter,
    statusFilter,
    genFilter,
    birthYearFilter,
    relationFilter,
    graph,
  ]);

  const customLabels = settings?.generation_labels;

  return (
    <div className="space-y-5">
      {/* Header & Exports */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl font-semibold text-[#1B3B2B]">
            Direktori Anggota Keluarga
          </h2>
          <p className="text-xs text-[#526058] tabular-nums">
            Menampilkan {filteredMembers.length} dari {members.length} anggota tercatat
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={filteredMembers.length === 0}
            onClick={() =>
              exportMembersToSpreadsheet(filteredMembers, graph, customLabels, 'xlsx')
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs font-medium text-[#1B3B2B] hover:bg-[#F3EFE6] disabled:opacity-50"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>Ekspor Excel</span>
          </button>
          <button
            type="button"
            disabled={filteredMembers.length === 0}
            onClick={() =>
              exportMembersToSpreadsheet(filteredMembers, graph, customLabels, 'csv')
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs font-medium text-[#34423A] hover:bg-[#F3EFE6] disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Ekspor CSV</span>
          </button>
          <button
            type="button"
            onClick={onAddMember}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B3B2B] px-4 py-2 text-xs font-medium text-white hover:bg-[#132B1F]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Tambah Anggota</span>
          </button>
        </div>
      </div>

      {/* Multi-Criteria Search & Filter Bar */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#E4DFD5] bg-white p-4 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#6D7B72]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, panggilan, tempat lahir..."
            className="w-full rounded-lg border border-[#DCD5C9] py-2 pl-9 pr-3 text-xs focus:border-[#1B3B2B] focus:outline-none"
          />
        </div>
        <select
          value={genderFilter}
          onChange={(e) => setGenderFilter(e.target.value as 'all' | 'male' | 'female')}
          className="rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs focus:border-[#1B3B2B] focus:outline-none"
        >
          <option value="all">Semua Jenis Kelamin</option>
          <option value="male">Laki-laki</option>
          <option value="female">Perempuan</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | 'alive' | 'deceased')}
          className="rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs focus:border-[#1B3B2B] focus:outline-none"
        >
          <option value="all">Semua Status</option>
          <option value="alive">Masih Hidup</option>
          <option value="deceased">Telah Meninggal</option>
        </select>
        <select
          value={genFilter}
          onChange={(e) => setGenFilter(e.target.value)}
          className="rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs focus:border-[#1B3B2B] focus:outline-none"
        >
          <option value="all">Semua Generasi</option>
          {availableGens.map((g) => (
            <option key={g} value={String(g)}>
              Generasi {g}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <input
            type="text"
            value={birthYearFilter}
            onChange={(e) => setBirthYearFilter(e.target.value)}
            placeholder="Thn lahir"
            maxLength={4}
            className="w-24 rounded-lg border border-[#DCD5C9] px-2.5 py-2 text-xs tabular-nums focus:border-[#1B3B2B] focus:outline-none"
          />
          <select
            value={relationFilter}
            onChange={(e) =>
              setRelationFilter(
                e.target.value as 'all' | 'has_spouse' | 'has_children' | 'is_child'
              )
            }
            className="min-w-0 flex-1 rounded-lg border border-[#DCD5C9] bg-white px-2.5 py-2 text-xs focus:border-[#1B3B2B] focus:outline-none"
          >
            <option value="all">Semua Relasi</option>
            <option value="has_spouse">Memiliki Pasangan</option>
            <option value="has_children">Memiliki Anak</option>
            <option value="is_child">Tercatat Sebagai Anak</option>
          </select>
        </div>
      </div>

      {/* Table / Empty State */}
      {filteredMembers.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D5CEC2] bg-white py-14 text-center">
          <Users className="h-8 w-8 text-[#96A29B]" />
          <p className="mt-3 font-serif text-base font-semibold text-[#1B3B2B]">
            Tidak Ada Anggota yang Sesuai
          </p>
          <p className="mt-1 text-xs text-[#6D7B72]">
            Ubah kata kunci pencarian atau tambahkan anggota keluarga baru.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#E4DFD5] bg-white">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="border-b border-[#E4DFD5] bg-[#FAF7F0] text-[#526058]">
              <tr>
                <th className="px-4 py-3 font-semibold">Anggota</th>
                <th className="px-4 py-3 font-semibold">Generasi</th>
                <th className="px-4 py-3 font-semibold">Kelahiran & Usia</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Keterkaitan</th>
                <th className="px-4 py-3 text-right font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEBE3]">
              {filteredMembers.map((m) => {
                const age = calculateAge(m.birth_date, m.death_date, m.is_alive);
                const gen = graph.generations.get(m.id);
                const parentsCount = graph.parentsOf.get(m.id)?.size || 0;
                const childrenCount = graph.childrenOf.get(m.id)?.size || 0;
                const spousesCount = graph.spousesOf.get(m.id)?.size || 0;
                return (
                  <tr key={m.id} className="hover:bg-[#FCFBF8]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg text-xs font-semibold text-white ${
                            !m.is_alive
                              ? 'bg-[#6F6B64]'
                              : m.gender === 'female'
                              ? 'bg-[#7A5C43]'
                              : 'bg-[#1B3B2B]'
                          }`}
                        >
                          {isSafeHttpUrl(m.photo_url) ? (
                            <img
                              src={m.photo_url!}
                              alt={m.full_name}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            getInitials(m.full_name)
                          )}
                        </div>
                        <div>
                          <p className="font-semibold text-[#1A241E]">{m.full_name}</p>
                          <p className="text-[11px] text-[#6D7B72]">
                            {m.nickname ? `"${m.nickname}" · ` : ''}
                            {genderLabel(m.gender)}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[#34423A]">
                      {getGenerationLabel(gen, customLabels)}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-[#34423A]">
                      <p>{formatDateId(m.birth_date)}</p>
                      <p className="text-[11px] text-[#6D7B72]">
                        {age !== null ? `${age} tahun` : m.birth_place || '—'}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-[#34423A]">
                      {m.is_alive ? 'Masih Hidup' : 'Telah Meninggal'}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-[#526058]">
                      Ortu {parentsCount} · Pasangan {spousesCount} · Anak {childrenCount}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onViewMember(m.id)}
                          title="Lihat detail profil"
                          className="rounded-lg border border-[#DCD5C9] p-1.5 text-[#1B3B2B] hover:bg-[#F3EFE6]"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onFocusOnTree(m.id)}
                          title="Fokus pada Family Tree"
                          className="rounded-lg border border-[#DCD5C9] p-1.5 text-[#7A5C43] hover:bg-[#F3EFE6]"
                        >
                          <GitFork className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditMember(m)}
                          title="Edit anggota"
                          className="rounded-lg border border-[#DCD5C9] p-1.5 text-[#34423A] hover:bg-[#F3EFE6]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const k = getMemberKinship(m.id, graph, customLabels);
                            if (k) onDeleteMember(k);
                          }}
                          title="Hapus anggota"
                          className="rounded-lg border border-red-200 p-1.5 text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
