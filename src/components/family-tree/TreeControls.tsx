import {
  Download,
  Expand,
  FileDown,
  Maximize2,
  Minimize2,
  Printer,
  RotateCcw,
  Search,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { FamilyMember, TreeViewMode } from '../../types/family';

interface TreeControlsProps {
  viewMode: TreeViewMode;
  onChangeViewMode: (mode: TreeViewMode) => void;
  members: FamilyMember[];
  focusMemberId: string | null;
  onChangeFocusMember: (memberId: string | null) => void;
  generationFilter: number | 'all';
  availableGenerations: number[];
  onChangeGenerationFilter: (gen: number | 'all') => void;
  searchQuery: string;
  onChangeSearchQuery: (q: string) => void;
  onSelectSearchMatch: (memberId: string) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitView: () => void;
  onResetView: () => void;
  onExpandAll: () => void;
  onCollapseAll: () => void;
  onExportPng: () => void;
  onExportPdf: () => void;
  onPrint: () => void;
  exporting: boolean;
}

const VIEW_MODES: Array<{ id: TreeViewMode; label: string }> = [
  { id: 'full', label: 'Full Tree' },
  { id: 'ancestors', label: 'Leluhur' },
  { id: 'descendants', label: 'Keturunan' },
  { id: 'couple', label: 'Pasangan' },
  { id: 'generation', label: 'Generasi' },
];

export function TreeControls({
  viewMode,
  onChangeViewMode,
  members,
  focusMemberId,
  onChangeFocusMember,
  generationFilter,
  availableGenerations,
  onChangeGenerationFilter,
  searchQuery,
  onChangeSearchQuery,
  onSelectSearchMatch,
  onZoomIn,
  onZoomOut,
  onFitView,
  onResetView,
  onExpandAll,
  onCollapseAll,
  onExportPng,
  onExportPdf,
  onPrint,
  exporting,
}: TreeControlsProps) {
  const searchMatches = searchQuery.trim()
    ? members
        .filter((m) => {
          const q = searchQuery.toLowerCase();
          return (
            m.full_name.toLowerCase().includes(q) ||
            (m.nickname && m.nickname.toLowerCase().includes(q))
          );
        })
        .slice(0, 6)
    : [];

  return (
    <div className="no-print space-y-3 rounded-xl border border-[#E4DFD5] bg-white p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* View Mode Switcher */}
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F3EFE6] p-1">
          {VIEW_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onChangeViewMode(m.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === m.id
                  ? 'bg-[#1B3B2B] text-white'
                  : 'text-[#49574F] hover:text-[#1A241E]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* Viewport & Export Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onZoomIn}
            title="Perbesar (Zoom In)"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCD5C9] bg-white text-[#34423A] hover:bg-[#F3EFE6]"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onZoomOut}
            title="Perkecil (Zoom Out)"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCD5C9] bg-white text-[#34423A] hover:bg-[#F3EFE6]"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onFitView}
            title="Sesuaikan Layar"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#DCD5C9] bg-white px-2.5 text-xs font-medium text-[#34423A] hover:bg-[#F3EFE6]"
          >
            <Expand className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Fit</span>
          </button>
          <button
            type="button"
            onClick={onResetView}
            title="Reset Tampilan"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#DCD5C9] bg-white px-2.5 text-xs font-medium text-[#34423A] hover:bg-[#F3EFE6]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>
          <button
            type="button"
            onClick={onExpandAll}
            title="Buka semua cabang"
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#DCD5C9] bg-white px-2.5 text-xs font-medium text-[#34423A] hover:bg-[#F3EFE6]"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Buka Cabang</span>
          </button>
          <button
            type="button"
            onClick={onCollapseAll}
            title="Lipat cabang bawah"
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#DCD5C9] bg-white px-2.5 text-xs font-medium text-[#34423A] hover:bg-[#F3EFE6]"
          >
            <Minimize2 className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Lipat Cabang</span>
          </button>

          <div className="mx-1 hidden h-5 w-px bg-[#E4DFD5] sm:block" />

          <button
            type="button"
            onClick={onExportPng}
            disabled={exporting}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#DCD5C9] bg-white px-2.5 text-xs font-medium text-[#1B3B2B] hover:bg-[#F3EFE6] disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>PNG</span>
          </button>
          <button
            type="button"
            onClick={onExportPdf}
            disabled={exporting}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#DCD5C9] bg-white px-2.5 text-xs font-medium text-[#1B3B2B] hover:bg-[#F3EFE6] disabled:opacity-50"
          >
            <FileDown className="h-3.5 w-3.5" />
            <span>PDF</span>
          </button>
          <button
            type="button"
            onClick={onPrint}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#DCD5C9] bg-white px-2.5 text-xs font-medium text-[#34423A] hover:bg-[#F3EFE6]"
          >
            <Printer className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Cetak</span>
          </button>
        </div>
      </div>

      {/* Search, Focus Member, and Generation Filter */}
      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#6D7B72]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onChangeSearchQuery(e.target.value)}
            placeholder="Cari nama atau panggilan di bagan..."
            className="w-full rounded-lg border border-[#DCD5C9] bg-[#FCFBF8] py-1.5 pl-8 pr-3 text-xs text-[#1A241E] focus:border-[#1B3B2B] focus:bg-white focus:outline-none"
          />
          {searchMatches.length > 0 && (
            <div className="absolute left-0 right-0 top-full z-30 mt-1 rounded-xl border border-[#DCD5C9] bg-white py-1 shadow-lg">
              {searchMatches.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectSearchMatch(m.id)}
                  className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-[#F3EFE6]"
                >
                  <span className="font-medium text-[#1A241E]">{m.full_name}</span>
                  {m.nickname && <span className="text-[#6D7B72]">{m.nickname}</span>}
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <select
            value={focusMemberId || ''}
            onChange={(e) => onChangeFocusMember(e.target.value || null)}
            className="w-full rounded-lg border border-[#DCD5C9] bg-[#FCFBF8] px-3 py-1.5 text-xs text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none"
          >
            <option value="">Fokus Anggota: Pilih anggota...</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                Fokus: {m.full_name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <select
            value={generationFilter === 'all' ? 'all' : String(generationFilter)}
            onChange={(e) =>
              onChangeGenerationFilter(
                e.target.value === 'all' ? 'all' : Number(e.target.value)
              )
            }
            className="w-full rounded-lg border border-[#DCD5C9] bg-[#FCFBF8] px-3 py-1.5 text-xs text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none"
          >
            <option value="all">Filter Generasi: Semua Generasi</option>
            {availableGenerations.map((g) => (
              <option key={g} value={g}>
                Hanya Generasi {g}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}
