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
import type { FamilyMarriage, FamilyMember, TreeViewMode } from '../../types/family';
import { exportTreeToPdf, exportTreeToPng } from '../../utils/exportUtils';
import { getMemberKinship, type KinshipGraph } from '../../utils/kinship';
import { buildFamilyTreeElements, type FamilyNodeData } from '../../utils/treeLayout';
import { FamilyNode } from './FamilyNode';
import { MemberInfoDrawer } from './MemberInfoDrawer';
import { TreeControls } from './TreeControls';

interface FamilyTreeProps {
  members: FamilyMember[];
  marriages: FamilyMarriage[];
  graph: KinshipGraph;
  familyName: string;
  customLabels?: Record<string, string>;
  initialFocusMemberId?: string | null;
  onOpenFullProfile: (memberId: string) => void;
  onQuickAddRelation: (
    role: 'child' | 'father' | 'mother' | 'spouse',
    target: FamilyMember
  ) => void;
  onAddFirstMember: () => void;
  onDataChanged: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

const nodeTypes: NodeTypes = {
  familyNode: FamilyNode,
};

function FamilyTreeInner({
  members,
  marriages,
  graph,
  familyName,
  customLabels,
  initialFocusMemberId,
  onOpenFullProfile,
  onQuickAddRelation,
  onAddFirstMember,
  onDataChanged,
  onNotify,
}: FamilyTreeProps) {
  const { fitView, zoomIn, zoomOut, setCenter } = useReactFlow();
  const canvasWrapperRef = useRef<HTMLDivElement | null>(null);

  const [viewMode, setViewMode] = useState<TreeViewMode>('full');
  const [focusMemberId, setFocusMemberId] = useState<string | null>(initialFocusMemberId || null);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(
    initialFocusMemberId || null
  );
  const [drawerMemberId, setDrawerMemberId] = useState<string | null>(null);
  const [generationFilter, setGenerationFilter] = useState<number | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());
  const [exporting, setExporting] = useState(false);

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

  const handleQuickAddChild = useCallback(
    (memberId: string) => {
      const target = graph.membersMap.get(memberId);
      if (target) onQuickAddRelation('child', target);
    },
    [graph.membersMap, onQuickAddRelation]
  );

  const { nodes, edges } = useMemo(
    () =>
      buildFamilyTreeElements({
        members,
        marriages,
        graph,
        viewMode,
        focusMemberId,
        selectedMemberId,
        generationFilter,
        collapsedIds,
        customLabels,
        onOpenInfo: handleOpenInfo,
        onToggleCollapse: handleToggleCollapse,
        onQuickAddChild: handleQuickAddChild,
      }),
    [
      members,
      marriages,
      graph,
      viewMode,
      focusMemberId,
      selectedMemberId,
      generationFilter,
      collapsedIds,
      customLabels,
      handleOpenInfo,
      handleToggleCollapse,
      handleQuickAddChild,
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
      const node = nodes.find((n) => n.id === memberId);
      if (node) {
        setCenter(node.position.x + 124, node.position.y + 66, {
          zoom: 1.05,
          duration: 450,
        });
      }
    },
    [nodes, setCenter]
  );

  // Center viewport on initialFocusMemberId once nodes exist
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
      await exportTreeToPdf(
        canvasWrapperRef.current,
        familyName,
        `${familyName.toLowerCase().replace(/\s+/g, '-')}-tree.pdf`
      );
      onNotify('success', 'Bagan Family Tree berhasil diunduh sebagai PDF.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal mengekspor PDF.');
    } finally {
      setExporting(false);
    }
  };

  if (members.length === 0) {
    return (
      <div className="flex min-h-[540px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#D5CEC2] bg-white p-8 text-center">
        <div className="rounded-2xl bg-[#F3EFE6] p-4 text-[#1B3B2B]">
          <TreePine className="h-8 w-8" />
        </div>
        <h2 className="mt-4 font-serif text-xl font-semibold text-[#1B3B2B]">
          Pohon Silsilah Keluarga Masih Kosong
        </h2>
        <p className="mt-2 max-w-md text-sm text-[#526058]">
          Tambahkan anggota keluarga pertama (misalnya kakek/nenek atau leluhur tertua) untuk mulai
          membentuk bagan silsilah interaktif secara otomatis.
        </p>
        <button
          type="button"
          onClick={onAddFirstMember}
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#1B3B2B] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#132B1F]"
        >
          <Plus className="h-4 w-4" />
          <span>Tambah Anggota Pertama</span>
        </button>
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
        onExportPng={handleExportPng}
        onExportPdf={handleExportPdf}
        onPrint={() => window.print()}
        exporting={exporting}
      />

      {/* Interactive Tree Canvas */}
      <div
        ref={canvasWrapperRef}
        className="relative h-[68vh] min-h-[520px] w-full overflow-hidden rounded-2xl border border-[#DCD5C9] bg-[#F8F6F1]"
      >
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          fitView
          fitViewOptions={{ padding: 0.22 }}
          minZoom={0.2}
          maxZoom={2}
          nodesDraggable={false}
          nodesConnectable={false}
          onNodeClick={(_, node) => {
            // Highlight card & lineage without shifting tree layout
            setSelectedMemberId(node.id);
          }}
          onPaneClick={() => setSelectedMemberId(null)}
        >
          <Background variant={BackgroundVariant.Dots} gap={22} size={1.2} color="#D4CEC2" />
          <Controls showInteractive={false} />
          <MiniMap
            pannable
            zoomable
            nodeColor={(n) => {
              const member = (n.data as FamilyNodeData | undefined)?.member;
              if (!member) return '#1B3B2B';
              if (!member.is_alive) return '#7E7A72';
              return member.gender === 'female' ? '#7A5C43' : '#1B3B2B';
            }}
          />
        </ReactFlow>

        {/* Legend & Brief Selected Member Bar */}
        <div className="no-export pointer-events-none absolute bottom-3 left-14 right-4 z-10 flex flex-wrap items-end justify-between gap-3">
          {selectedKinship ? (
            <div className="pointer-events-auto flex max-w-xl flex-wrap items-center gap-3 rounded-xl border border-[#DCD5C9] bg-white/95 px-4 py-2.5 text-xs shadow-md backdrop-blur-xs">
              <div>
                <p className="font-semibold text-[#1B3B2B]">
                  {selectedKinship.member.full_name}
                </p>
                <p className="text-[11px] text-[#526058]">
                  Ayah: {selectedKinship.father?.full_name || '—'} · Ibu:{' '}
                  {selectedKinship.mother?.full_name || '—'} · Pasangan:{' '}
                  {selectedKinship.spouses.map((s) => s.member.full_name).join(', ') || '—'} · Anak:{' '}
                  {selectedKinship.children.length}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerMemberId(selectedKinship.member.id)}
                className="inline-flex items-center gap-1 rounded-lg bg-[#1B3B2B] px-3 py-1.5 text-[11px] font-medium text-white hover:bg-[#132B1F]"
              >
                <Info className="h-3 w-3" />
                <span>Buka Panel Info</span>
              </button>
            </div>
          ) : (
            <div className="pointer-events-auto rounded-lg border border-[#E4DFD5] bg-white/90 px-3 py-1.5 text-[11px] text-[#526058] backdrop-blur-xs">
              Klik kartu untuk menyorot hubungan · Klik ikon <strong className="text-[#1B3B2B]">ⓘ</strong> pada kartu mana saja untuk info lengkap
            </div>
          )}
        </div>
      </div>

      {/* Member Info Drawer (Side Drawer Desktop / Bottom Sheet Mobile) */}
      <MemberInfoDrawer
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
        onMemberUpdated={onDataChanged}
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
