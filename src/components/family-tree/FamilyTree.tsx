import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type NodeTypes,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Info, Plus, TreePine } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ThemeMode } from '../../hooks/useTheme';
import type { FamilyMarriage, FamilyMember, TreeViewMode } from '../../types/family';
import { exportTreeToPdf, exportTreeToPng } from '../../utils/exportUtils';
import { getMemberKinship, type KinshipGraph } from '../../utils/kinship';
import { buildFamilyTreeElements, type FamilyNodeData } from '../../utils/treeLayout';
import { FamilyNode, MarriageHubNode } from './FamilyNode';
import { MemberInfoDrawer } from './MemberInfoDrawer';
import { TreeControls } from './TreeControls';

interface FamilyTreeProps {
  familyId: string | null;
  canEdit: boolean;
  currentUserMemberId?: string | null;
  theme: ThemeMode;
  members: FamilyMember[];
  marriages: FamilyMarriage[];
  graph: KinshipGraph;
  familyName: string;
  headMemberId?: string | null;
  headName?: string | null;
  customLabels?: Record<string, string>;
  initialFocusMemberId?: string | null;
  onOpenFullProfile: (memberId: string) => void;
  onQuickAddRelation: (
    role: 'child' | 'father' | 'mother' | 'spouse',
    target: FamilyMember
  ) => void;
  onAddFirstMember: () => void;
  onMemberUpdated: (member: FamilyMember) => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

const nodeTypes: NodeTypes = {
  familyNode: FamilyNode,
  marriageHub: MarriageHubNode,
};

function FamilyTreeInner({
  familyId,
  canEdit,
  currentUserMemberId = null,
  theme,
  members,
  marriages,
  graph,
  familyName,
  headMemberId = null,
  headName = null,
  customLabels,
  initialFocusMemberId,
  onOpenFullProfile,
  onQuickAddRelation,
  onAddFirstMember,
  onMemberUpdated,
  onNotify,
}: FamilyTreeProps) {
  const { fitView, zoomIn, zoomOut, setCenter } = useReactFlow();
  const canvasWrapperRef = useRef<HTMLDivElement | null>(null);
  const isDark = theme === 'dark';

  const [viewMode, setViewMode] = useState<TreeViewMode>('full');
  const [focusMemberId, setFocusMemberId] = useState<string | null>(initialFocusMemberId || null);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(
    initialFocusMemberId || null
  );
  const [drawerMemberId, setDrawerMemberId] = useState<string | null>(null);
  const [generationFilter, setGenerationFilter] = useState<number | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());
  const [showCareLinks, setShowCareLinks] = useState(true);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    setDrawerMemberId(null);
    setSelectedMemberId(null);
    setFocusMemberId(null);
    setCollapsedIds(new Set());
  }, [familyId]);

  useEffect(() => {
    if (initialFocusMemberId && graph.membersMap.has(initialFocusMemberId)) {
      setFocusMemberId(initialFocusMemberId);
      setSelectedMemberId(initialFocusMemberId);
    }
  }, [initialFocusMemberId, graph.membersMap]);

  const handleOpenInfo = useCallback((memberId: string) => {
    setSelectedMemberId(memberId);
    setDrawerMemberId(memberId);
  }, []);

  const handleToggleCollapse = useCallback((memberId: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(memberId)) next.delete(memberId);
      else next.add(memberId);
      return next;
    });
  }, []);

  const { nodes, edges } = useMemo(
    () =>
      buildFamilyTreeElements({
        members,
        marriages,
        graph,
        viewMode,
        focusMemberId,
        selectedMemberId,
        headMemberId,
        generationFilter,
        collapsedIds,
        showGuardianAndCareLinks: showCareLinks,
        customLabels,
        isDark,
        onOpenInfo: handleOpenInfo,
        onToggleCollapse: handleToggleCollapse,
      }),
    [
      members,
      marriages,
      graph,
      viewMode,
      focusMemberId,
      selectedMemberId,
      headMemberId,
      generationFilter,
      collapsedIds,
      showCareLinks,
      customLabels,
      isDark,
      handleOpenInfo,
      handleToggleCollapse,
    ]
  );

  const availableGenerations = useMemo(() => {
    const gens = new Set<number>();
    for (const g of graph.generations.values()) {
      if (typeof g === 'number') gens.add(g);
    }
    return Array.from(gens).sort((a, b) => a - b);
  }, [graph.generations]);

  const focusViewportOnMember = useCallback(
    (memberId: string) => {
      const node = nodes.find((n) => n.id === memberId && n.type === 'familyNode');
      if (node) {
        setCenter(node.position.x + 132, node.position.y + 68, {
          zoom: 1,
          duration: 450,
        });
      }
    },
    [nodes, setCenter]
  );

  useEffect(() => {
    if (initialFocusMemberId) {
      const timer = setTimeout(() => {
        focusViewportOnMember(initialFocusMemberId);
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [initialFocusMemberId, focusViewportOnMember]);

  const selectedKinship = useMemo(
    () =>
      selectedMemberId ? getMemberKinship(selectedMemberId, graph, customLabels) : null,
    [selectedMemberId, graph, customLabels]
  );

  const drawerKinship = useMemo(
    () => (drawerMemberId ? getMemberKinship(drawerMemberId, graph, customLabels) : null),
    [drawerMemberId, graph, customLabels]
  );

  const handleResetView = () => {
    setViewMode('full');
    setGenerationFilter('all');
    setCollapsedIds(new Set());
    setSelectedMemberId(null);
    setFocusMemberId(null);
    setSearchQuery('');
    setTimeout(() => fitView({ padding: 0.2, duration: 350 }), 80);
  };

  const handleCollapseAll = () => {
    const parentsWithChildren = new Set<string>();
    for (const m of members) {
      if ((graph.childrenOf.get(m.id)?.size || 0) > 0) {
        parentsWithChildren.add(m.id);
      }
    }
    setCollapsedIds(parentsWithChildren);
  };

  const handleExportPng = async () => {
    if (!canvasWrapperRef.current) return;
    setExporting(true);
    try {
      await exportTreeToPng(
        canvasWrapperRef.current,
        `${familyName.toLowerCase().replace(/\s+/g, '-')}-tree.png`
      );
      onNotify('success', 'Bagan Family Tree berhasil diunduh sebagai PNG.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal mengekspor PNG.');
    } finally {
      setExporting(false);
    }
  };

  const handleExportPdf = async () => {
    if (!canvasWrapperRef.current) return;
    setExporting(true);
    try {
      await exportTreeToPdf(canvasWrapperRef.current, {
        familyName,
        headName,
        totalMembers: members.length,
        totalGenerations: availableGenerations.length,
        filename: `${familyName.toLowerCase().replace(/\s+/g, '-')}-tree.pdf`,
      });
      onNotify('success', 'Bagan Family Tree berhasil diunduh sebagai PDF.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal mengekspor PDF.');
    } finally {
      setExporting(false);
    }
  };

  if (members.length === 0) {
    return (
      <div className="flex min-h-[540px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#D5CEC2] bg-white p-8 text-center dark:border-[#2C3F34] dark:bg-[#15201A]">
        <div className="rounded-2xl bg-[#F3EFE6] p-4 text-[#1B3B2B] dark:bg-[#1E2E25] dark:text-[#9EDBBA]">
          <TreePine className="h-8 w-8" />
        </div>
        <h2 className="mt-4 font-serif text-xl font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
          Pohon Silsilah Keluarga Masih Kosong
        </h2>
        <p className="mt-2 max-w-md text-sm text-[#526058] dark:text-[#9CB0A4]">
          {canEdit
            ? 'Tambahkan anggota keluarga pertama (misalnya kakek/nenek atau leluhur tertua) untuk mulai membentuk bagan silsilah interaktif secara otomatis.'
            : 'Belum ada anggota yang tercatat pada pohon keluarga ini. Masuk sebagai Admin atau Kepala Keluarga untuk mulai menambahkan anggota.'}
        </p>
        {canEdit && (
          <button
            type="button"
            onClick={onAddFirstMember}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#1B3B2B] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#132B1F] dark:bg-[#2E5D46]"
          >
            <Plus className="h-4 w-4" />
            <span>Tambah Anggota Pertama</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <TreeControls
        viewMode={viewMode}
        onChangeViewMode={(mode) => {
          setViewMode(mode);
          if (mode !== 'full' && !focusMemberId && members[0]) {
            setFocusMemberId(selectedMemberId || members[0].id);
          }
          setTimeout(() => fitView({ padding: 0.2, duration: 350 }), 100);
        }}
        members={members}
        focusMemberId={focusMemberId}
        onChangeFocusMember={(id) => {
          setFocusMemberId(id);
          if (id) {
            setSelectedMemberId(id);
            setTimeout(() => focusViewportOnMember(id), 100);
          }
        }}
        generationFilter={generationFilter}
        availableGenerations={availableGenerations}
        onChangeGenerationFilter={(g) => {
          setGenerationFilter(g);
          setTimeout(() => fitView({ padding: 0.2, duration: 350 }), 100);
        }}
        searchQuery={searchQuery}
        onChangeSearchQuery={setSearchQuery}
        onSelectSearchMatch={(id) => {
          setSearchQuery('');
          setSelectedMemberId(id);
          setFocusMemberId(id);
          setTimeout(() => focusViewportOnMember(id), 100);
        }}
        onZoomIn={() => zoomIn({ duration: 200 })}
        onZoomOut={() => zoomOut({ duration: 200 })}
        onFitView={() => fitView({ padding: 0.2, duration: 350 })}
        onResetView={handleResetView}
        onExpandAll={() => setCollapsedIds(new Set())}
        onCollapseAll={handleCollapseAll}
        showCareLinks={showCareLinks}
        onToggleCareLinks={() => setShowCareLinks((v) => !v)}
        onExportPng={handleExportPng}
        onExportPdf={handleExportPdf}
        onPrint={() => window.print()}
        exporting={exporting}
      />

      <div
        ref={canvasWrapperRef}
        className="relative h-[66vh] min-h-[460px] w-full overflow-hidden rounded-2xl border border-[#DCD5C9] bg-[#F8F6F1] md:h-[70vh] md:min-h-[540px] dark:border-[#24362C] dark:bg-[#0D1511]"
      >
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          fitView
          fitViewOptions={{ padding: 0.2 }}
          minZoom={0.2}
          maxZoom={2}
          nodesDraggable={false}
          nodesConnectable={false}
          onNodeClick={(_, node) => {
            if (node.type === 'familyNode') setSelectedMemberId(node.id);
          }}
          onNodeDoubleClick={(_, node) => {
            if (node.type === 'familyNode') handleOpenInfo(node.id);
          }}
          onPaneClick={() => setSelectedMemberId(null)}
        >
          <Background
            variant={BackgroundVariant.Dots}
            gap={22}
            size={1.2}
            color={isDark ? '#273B30' : '#D4CEC2'}
          />
          <Controls showInteractive={false} />
          <MiniMap
            pannable
            zoomable
            className="hidden sm:block"
            nodeColor={(n) => {
              if (n.type !== 'familyNode') return 'transparent';
              const data = n.data as FamilyNodeData | undefined;
              const member = data?.member;
              if (!member) return '#1B3B2B';
              if (!member.is_alive) return '#7E7A72';
              if (data?.isFamilyHead) return '#B07A22';
              return member.gender === 'female' ? '#7A5C43' : '#1B3B2B';
            }}
          />
        </ReactFlow>

        <div className="no-export pointer-events-none absolute bottom-3 left-3 right-3 z-10 flex flex-wrap items-end justify-between gap-3 md:left-14 md:right-4">
          {selectedKinship ? (
            <div className="pointer-events-auto flex max-w-2xl flex-wrap items-center gap-3 rounded-xl border border-[#DCD5C9] bg-white/95 px-4 py-2.5 text-xs shadow-md backdrop-blur-xs dark:border-[#2F4237] dark:bg-[#15201A]/95">
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
                  {selectedKinship.member.full_name}
                </p>
                <p className="text-[11px] text-[#526058] dark:text-[#9CB0A4]">
                  Ayah: {selectedKinship.father?.full_name || '—'} · Ibu:{' '}
                  {selectedKinship.mother?.full_name || '—'} · Pasangan:{' '}
                  {selectedKinship.spouses.map((s) => s.member.full_name).join(', ') || '—'} · Anak:{' '}
                  {selectedKinship.children.length}
                  {selectedKinship.guardianRelations.length > 0 &&
                    ` · Wali: ${selectedKinship.guardianRelations
                      .map((g) => g.member.full_name)
                      .join(', ')}`}
                </p>
                <p className="mt-0.5 text-[10.5px] text-[#7A5C43] dark:text-[#D1AA89] tabular-nums">
                  {selectedKinship.relationByMemberId.size} relasi kekerabatan & perwalian disorot pada bagan
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerMemberId(selectedKinship.member.id)}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#1B3B2B] px-3 py-1.5 text-[11px] font-medium text-white hover:bg-[#132B1F] dark:bg-[#2E5D46]"
              >
                <Info className="h-3 w-3" />
                <span>Buka Panel Info</span>
              </button>
            </div>
          ) : (
            <div className="pointer-events-auto rounded-lg border border-[#E4DFD5] bg-white/90 px-3 py-1.5 text-[11px] text-[#526058] backdrop-blur-xs dark:border-[#2B3D33] dark:bg-[#15201A]/90 dark:text-[#9CB0A4]">
              Klik kartu untuk menampilkan label hubungan kekerabatan · Klik dua kali atau ikon{' '}
              <strong className="text-[#1B3B2B] dark:text-[#9EDBBA]">ⓘ</strong> untuk detail lengkap
            </div>
          )}
        </div>
      </div>

      <MemberInfoDrawer
        familyId={familyId}
        canEdit={canEdit}
        currentUserMemberId={currentUserMemberId}
        headMemberId={headMemberId}
        kinship={drawerKinship}
        onClose={() => setDrawerMemberId(null)}
        onSelectRelative={(id) => {
          setDrawerMemberId(id);
          setSelectedMemberId(id);
          focusViewportOnMember(id);
        }}
        onOpenFullProfile={(id) => onOpenFullProfile(id)}
        onViewAncestors={(id) => {
          setFocusMemberId(id);
          setSelectedMemberId(id);
          setViewMode('ancestors');
          setTimeout(() => fitView({ padding: 0.2, duration: 350 }), 100);
        }}
        onViewDescendants={(id) => {
          setFocusMemberId(id);
          setSelectedMemberId(id);
          setViewMode('descendants');
          setTimeout(() => fitView({ padding: 0.2, duration: 350 }), 100);
        }}
        onFocusOnTree={(id) => {
          setFocusMemberId(id);
          setSelectedMemberId(id);
          setViewMode('full');
          setTimeout(() => focusViewportOnMember(id), 120);
        }}
        onQuickAddRelation={onQuickAddRelation}
        onMemberUpdated={onMemberUpdated}
        onNotify={onNotify}
      />
    </div>
  );
}

export function FamilyTree(props: FamilyTreeProps) {
  return (
    <ReactFlowProvider>
      <FamilyTreeInner {...props} />
    </ReactFlowProvider>
  );
}
