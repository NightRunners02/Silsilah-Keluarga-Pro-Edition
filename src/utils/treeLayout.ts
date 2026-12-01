import type { Edge, Node } from '@xyflow/react';
import type { FamilyMarriage, FamilyMember, TreeViewMode } from '../types/family';
import { getGenerationLabel, getMemberKinship, type KinshipGraph } from './kinship';

export interface FamilyNodeData extends Record<string, unknown> {
  member: FamilyMember;
  generation: number | null;
  generationLabel: string;
  isSelected: boolean;
  isHighlighted: boolean;
  isDimmed: boolean;
  isCollapsed: boolean;
  hasChildren: boolean;
  childrenCount: number;
  spousesCount: number;
  onOpenInfo: (memberId: string) => void;
  onToggleCollapse: (memberId: string) => void;
  onQuickAddChild: (memberId: string) => void;
}

export interface TreeLayoutOptions {
  members: FamilyMember[];
  marriages: FamilyMarriage[];
  graph: KinshipGraph;
  viewMode: TreeViewMode;
  focusMemberId: string | null;
  selectedMemberId: string | null;
  generationFilter: number | 'all';
  collapsedIds: Set<string>;
  customLabels?: Record<string, string>;
  onOpenInfo: (memberId: string) => void;
  onToggleCollapse: (memberId: string) => void;
  onQuickAddChild: (memberId: string) => void;
}

const NODE_WIDTH = 248;
const NODE_HEIGHT = 132;
const H_GAP = 44;
const SPOUSE_GAP = 36;
const V_GAP = 108;

export function buildFamilyTreeElements(options: TreeLayoutOptions): {
  nodes: Node<FamilyNodeData>[];
  edges: Edge[];
} {
  const {
    members,
    graph,
    viewMode,
    focusMemberId,
    selectedMemberId,
    generationFilter,
    collapsedIds,
    customLabels,
    onOpenInfo,
    onToggleCollapse,
    onQuickAddChild,
  } = options;

  if (members.length === 0) {
    return { nodes: [], edges: [] };
  }

  // 1. Determine visible member IDs based on viewMode
  const activeFocusId =
    (focusMemberId && graph.membersMap.has(focusMemberId) ? focusMemberId : null) ||
    (selectedMemberId && graph.membersMap.has(selectedMemberId) ? selectedMemberId : null) ||
    members[0]?.id ||
    null;

  let candidateIds = new Set<string>();

  if (viewMode === 'full' || viewMode === 'generation') {
    for (const m of members) candidateIds.add(m.id);
  } else if (viewMode === 'ancestors' && activeFocusId) {
    candidateIds.add(activeFocusId);
    const kinship = getMemberKinship(activeFocusId, graph, customLabels);
    for (const a of kinship?.ancestors || []) candidateIds.add(a.id);
    // Include spouses of focus or ancestors if they are co-parents
    for (const id of Array.from(candidateIds)) {
      for (const p of graph.parentsOf.get(id) || []) candidateIds.add(p);
    }
  } else if (viewMode === 'descendants' && activeFocusId) {
    candidateIds.add(activeFocusId);
    const kinship = getMemberKinship(activeFocusId, graph, customLabels);
    for (const s of kinship?.spouses || []) candidateIds.add(s.member.id);
    for (const d of kinship?.descendants || []) {
      candidateIds.add(d.id);
      for (const sp of graph.spousesOf.get(d.id) || []) {
        candidateIds.add(sp);
      }
    }
  } else if (viewMode === 'couple' && activeFocusId) {
    candidateIds.add(activeFocusId);
    const kinship = getMemberKinship(activeFocusId, graph, customLabels);
    for (const p of kinship?.parents || []) candidateIds.add(p.id);
    for (const s of kinship?.spouses || []) candidateIds.add(s.member.id);
    for (const c of kinship?.children || []) candidateIds.add(c.id);
  } else {
    for (const m of members) candidateIds.add(m.id);
  }

  // 2. Apply generation filter if set
  if (generationFilter !== 'all') {
    const filtered = new Set<string>();
    for (const id of candidateIds) {
      if (graph.generations.get(id) === generationFilter) {
        filtered.add(id);
      }
    }
    candidateIds = filtered;
  }

  // 3. Apply collapsed subtrees (hide descendants of collapsed nodes when in full/descendants mode)
  if ((viewMode === 'full' || viewMode === 'descendants') && collapsedIds.size > 0) {
    const hiddenByCollapse = new Set<string>();
    for (const collapsedId of collapsedIds) {
      if (!candidateIds.has(collapsedId)) continue;
      const queue = [...(graph.childrenOf.get(collapsedId) || [])];
      while (queue.length > 0) {
        const cid = queue.shift()!;
        if (hiddenByCollapse.has(cid)) continue;
        // Only hide if all of cid's visible parents are collapsed or hidden
        const visibleParents = Array.from(graph.parentsOf.get(cid) || []).filter((p) =>
          candidateIds.has(p)
        );
        const allParentsBlocked = visibleParents.every(
          (p) => collapsedIds.has(p) || hiddenByCollapse.has(p)
        );
        if (allParentsBlocked) {
          hiddenByCollapse.add(cid);
          for (const gc of graph.childrenOf.get(cid) || []) queue.push(gc);
        }
      }
    }
    for (const hid of hiddenByCollapse) {
      candidateIds.delete(hid);
    }
  }

  // 4. Determine highlighted lineage when a node is selected
  const highlightedIds = new Set<string>();
  const highlightedEdgeKeys = new Set<string>();
  if (selectedMemberId && candidateIds.has(selectedMemberId)) {
    highlightedIds.add(selectedMemberId);
    for (const p of graph.parentsOf.get(selectedMemberId) || []) {
      if (candidateIds.has(p)) {
        highlightedIds.add(p);
        highlightedEdgeKeys.add(`parent:${p}->${selectedMemberId}`);
      }
    }
    for (const c of graph.childrenOf.get(selectedMemberId) || []) {
      if (candidateIds.has(c)) {
        highlightedIds.add(c);
        highlightedEdgeKeys.add(`parent:${selectedMemberId}->${c}`);
      }
    }
    for (const s of graph.spousesOf.get(selectedMemberId) || []) {
      if (candidateIds.has(s)) {
        highlightedIds.add(s);
        const pairKey = [selectedMemberId, s].sort().join('--');
        highlightedEdgeKeys.add(`spouse:${pairKey}`);
      }
    }
  }

  // 5. Group visible members by generation layer
  const layers = new Map<number, FamilyMember[]>();
  for (const id of candidateIds) {
    const member = graph.membersMap.get(id);
    if (!member) continue;
    const gen = graph.generations.get(id) ?? 99;
    if (!layers.has(gen)) layers.set(gen, []);
    layers.get(gen)!.push(member);
  }

  const sortedGenKeys = Array.from(layers.keys()).sort((a, b) => a - b);

  // Order each generation layer keeping spouses adjacent and children near parents
  const positions = new Map<string, { x: number; y: number }>();

  sortedGenKeys.forEach((genKey, layerIdx) => {
    const layerMembers = layers.get(genKey) || [];
    const placed = new Set<string>();
    const units: FamilyMember[][] = [];

    // Sort initially by parent average X (if parents already positioned) then birth date
    const parentAvgX = (memberId: string): number => {
      const pXs: number[] = [];
      for (const p of graph.parentsOf.get(memberId) || []) {
        const pos = positions.get(p);
        if (pos) pXs.push(pos.x);
      }
      if (pXs.length === 0) return Number.MAX_SAFE_INTEGER;
      return pXs.reduce((sum, val) => sum + val, 0) / pXs.length;
    };

    const sorted = [...layerMembers].sort((a, b) => {
      const ax = parentAvgX(a.id);
      const bx = parentAvgX(b.id);
      if (ax !== bx) return ax - bx;
      return (a.birth_date || '9999').localeCompare(b.birth_date || '9999');
    });

    for (const m of sorted) {
      if (placed.has(m.id)) continue;
      const unit: FamilyMember[] = [m];
      placed.add(m.id);

      // Pair visible spouses right next to this member in the same generation
      for (const spouseId of graph.spousesOf.get(m.id) || []) {
        if (!placed.has(spouseId) && candidateIds.has(spouseId)) {
          const spMember = layerMembers.find((lm) => lm.id === spouseId);
          if (spMember) {
            unit.push(spMember);
            placed.add(spouseId);
          }
        }
      }
      units.push(unit);
    }

    // Calculate total width of this generation row to center-align rows cleanly
    const unitWidths = units.map(
      (u) => u.length * NODE_WIDTH + Math.max(0, u.length - 1) * SPOUSE_GAP
    );
    const totalRowWidth =
      unitWidths.reduce((s, w) => s + w, 0) + Math.max(0, units.length - 1) * H_GAP;

    let cursorX = -totalRowWidth / 2;
    const y = layerIdx * (NODE_HEIGHT + V_GAP);

    units.forEach((unit, uIdx) => {
      let innerX = cursorX;
      for (const member of unit) {
        positions.set(member.id, { x: innerX, y });
        innerX += NODE_WIDTH + SPOUSE_GAP;
      }
      cursorX += unitWidths[uIdx] + H_GAP;
    });
  });

  // 6. Build React Flow Nodes
  const nodes: Node<FamilyNodeData>[] = [];
  for (const id of candidateIds) {
    const member = graph.membersMap.get(id);
    if (!member) continue;
    const pos = positions.get(id) || { x: 0, y: 0 };
    const gen = graph.generations.get(id) ?? null;
    const childrenCount = graph.childrenOf.get(id)?.size || 0;
    const spousesCount = graph.spousesOf.get(id)?.size || 0;
    const hasSelected = Boolean(selectedMemberId && candidateIds.has(selectedMemberId));

    nodes.push({
      id,
      type: 'familyNode',
      position: pos,
      data: {
        member,
        generation: gen,
        generationLabel: getGenerationLabel(gen, customLabels),
        isSelected: selectedMemberId === id,
        isHighlighted: highlightedIds.has(id),
        isDimmed: hasSelected && !highlightedIds.has(id),
        isCollapsed: collapsedIds.has(id),
        hasChildren: childrenCount > 0,
        childrenCount,
        spousesCount,
        onOpenInfo,
        onToggleCollapse,
        onQuickAddChild,
      },
    });
  }

  // 7. Build React Flow Edges (Parent-Child & Spouse)
  const edges: Edge[] = [];
  const seenSpousePairs = new Set<string>();
  const hasSelected = Boolean(selectedMemberId && candidateIds.has(selectedMemberId));

  // Parent -> Child edges
  for (const childId of candidateIds) {
    for (const parentId of graph.parentsOf.get(childId) || []) {
      if (!candidateIds.has(parentId)) continue;
      const isAdoptiveOrGuardian =
        graph.adoptiveParentsOf.get(childId)?.has(parentId) ||
        graph.guardiansOf.get(childId)?.has(parentId);
      const edgeKey = `parent:${parentId}->${childId}`;
      const isHighlighted = highlightedEdgeKeys.has(edgeKey);

      edges.push({
        id: edgeKey,
        source: parentId,
        target: childId,
        sourceHandle: 'bottom',
        targetHandle: 'top',
        type: 'smoothstep',
        animated: isHighlighted,
        style: {
          stroke: isHighlighted ? '#1B3B2B' : isAdoptiveOrGuardian ? '#9A7B5C' : '#6A7B71',
          strokeWidth: isHighlighted ? 2.8 : 1.7,
          strokeDasharray: isAdoptiveOrGuardian ? '6 4' : undefined,
          opacity: hasSelected && !isHighlighted ? 0.25 : 1,
        },
      });
    }
  }

  // Spouse <-> Spouse edges
  for (const memberId of candidateIds) {
    for (const spouseId of graph.spousesOf.get(memberId) || []) {
      if (!candidateIds.has(spouseId)) continue;
      const pair = [memberId, spouseId].sort();
      const pairKey = pair.join('--');
      if (seenSpousePairs.has(pairKey)) continue;
      seenSpousePairs.add(pairKey);

      const posA = positions.get(pair[0]);
      const posB = positions.get(pair[1]);
      const leftId = posA && posB && posA.x <= posB.x ? pair[0] : pair[1];
      const rightId = leftId === pair[0] ? pair[1] : pair[0];

      const edgeKey = `spouse:${pairKey}`;
      const isHighlighted = highlightedEdgeKeys.has(edgeKey);

      const marriage = (graph.marriagesOf.get(memberId) || []).find(
        (m) =>
          (m.person_one_id === memberId && m.person_two_id === spouseId) ||
          (m.person_two_id === memberId && m.person_one_id === spouseId)
      );
      const isDivorced = marriage?.marriage_status === 'divorced';

      edges.push({
        id: edgeKey,
        source: leftId,
        target: rightId,
        sourceHandle: 'right',
        targetHandle: 'left',
        type: 'straight',
        style: {
          stroke: isHighlighted ? '#7A5C43' : isDivorced ? '#B91C1C' : '#A68364',
          strokeWidth: isHighlighted ? 2.8 : 2,
          strokeDasharray: isDivorced ? '4 4' : undefined,
          opacity: hasSelected && !isHighlighted ? 0.25 : 1,
        },
        label: isDivorced ? 'Cerai' : 'Pasangan',
        labelStyle: {
          fontSize: 10,
          fontWeight: 600,
          fill: isDivorced ? '#B91C1C' : '#7A5C43',
        },
        labelBgStyle: {
          fill: '#F8F6F1',
          fillOpacity: 0.92,
        },
      });
    }
  }

  return { nodes, edges };
}
