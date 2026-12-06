import type { Edge, Node } from '@xyflow/react';
import type { FamilyMarriage, FamilyMember, TreeViewMode } from '../types/family';
import { marriageStatusLabel } from './formatters';
import {
  getGenerationLabel,
  getMemberKinship,
  getMemberMaritalStatusKey,
  type KinshipGraph,
} from './kinship';

export type TreeMaritalStatus =
  | 'married'
  | 'recorded_partner'
  | 'unmarried'
  | 'divorced'
  | 'widowed'
  | 'separated';

export interface FamilyNodeData extends Record<string, unknown> {
  member: FamilyMember;
  generation: number | null;
  generationLabel: string;
  isFamilyHead: boolean;
  maritalStatus: TreeMaritalStatus;
  isSelected: boolean;
  isHighlighted: boolean;
  isDimmed: boolean;
  isCollapsed: boolean;
  hasChildren: boolean;
  childrenCount: number;
  spousesCount: number;
  canEdit: boolean;
  onOpenInfo: (memberId: string) => void;
  onToggleCollapse: (memberId: string) => void;
  onQuickAddChild: (memberId: string) => void;
}

export interface MarriageHubNodeData extends Record<string, unknown> {
  status: TreeMaritalStatus;
  statusLabel: string;
  isHighlighted: boolean;
  isDimmed: boolean;
}

export type TreeFlowNode = Node<FamilyNodeData, 'familyNode'> | Node<MarriageHubNodeData, 'marriageHub'>;

export interface TreeLayoutOptions {
  members: FamilyMember[];
  marriages: FamilyMarriage[];
  graph: KinshipGraph;
  viewMode: TreeViewMode;
  focusMemberId: string | null;
  selectedMemberId: string | null;
  headMemberId?: string | null;
  generationFilter: number | 'all';
  collapsedIds: Set<string>;
  customLabels?: Record<string, string>;
  canEdit: boolean;
  isDark?: boolean;
  onOpenInfo: (memberId: string) => void;
  onToggleCollapse: (memberId: string) => void;
  onQuickAddChild: (memberId: string) => void;
}

export const TREE_NODE_WIDTH = 264;
export const TREE_NODE_HEIGHT = 156;
const H_GAP = 72;
const SPOUSE_GAP = 104;
const V_GAP = 148;
const HUB_SIZE = 22;

interface CoupleUnit {
  id: string;
  members: FamilyMember[];
  width: number;
  subtreeWidth: number;
  x: number;
  y: number;
}

export function buildFamilyTreeElements(options: TreeLayoutOptions): {
  nodes: TreeFlowNode[];
  edges: Edge[];
} {
  const {
    members,
    graph,
    viewMode,
    focusMemberId,
    selectedMemberId,
    headMemberId = null,
    generationFilter,
    collapsedIds,
    customLabels,
    canEdit,
    isDark = false,
    onOpenInfo,
    onToggleCollapse,
    onQuickAddChild,
  } = options;

  if (members.length === 0) {
    return { nodes: [], edges: [] };
  }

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

  if (generationFilter !== 'all') {
    const filtered = new Set<string>();
    for (const id of candidateIds) {
      if (graph.generations.get(id) === generationFilter) {
        filtered.add(id);
      }
    }
    candidateIds = filtered;
  }

  if ((viewMode === 'full' || viewMode === 'descendants') && collapsedIds.size > 0) {
    const hiddenByCollapse = new Set<string>();
    for (const collapsedId of collapsedIds) {
      if (!candidateIds.has(collapsedId)) continue;
      const queue = [...(graph.childrenOf.get(collapsedId) || [])];
      while (queue.length > 0) {
        const cid = queue.shift()!;
        if (hiddenByCollapse.has(cid)) continue;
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

  // Group candidate members by generation layer
  const layers = new Map<number, FamilyMember[]>();
  for (const id of candidateIds) {
    const member = graph.membersMap.get(id);
    if (!member) continue;
    const gen = graph.generations.get(id) ?? 99;
    if (!layers.has(gen)) layers.set(gen, []);
    layers.get(gen)!.push(member);
  }

  const sortedGenKeys = Array.from(layers.keys()).sort((a, b) => a - b);

  // Build CoupleUnits per layer, ordering male left & female right when appropriate
  const layerUnits = new Map<number, CoupleUnit[]>();
  const unitOfMember = new Map<string, CoupleUnit>();

  sortedGenKeys.forEach((genKey, layerIdx) => {
    const layerMembers = layers.get(genKey) || [];
    const placed = new Set<string>();
    const units: CoupleUnit[] = [];

    const sorted = [...layerMembers].sort((a, b) => {
      const aParents = graph.parentsOf.get(a.id)?.size || 0;
      const bParents = graph.parentsOf.get(b.id)?.size || 0;
      if (aParents !== bParents) return bParents - aParents;
      return (a.birth_date || '9999').localeCompare(b.birth_date || '9999');
    });

    for (const m of sorted) {
      if (placed.has(m.id)) continue;
      const unitMembers: FamilyMember[] = [m];
      placed.add(m.id);

      for (const spouseId of graph.spousesOf.get(m.id) || []) {
        if (!placed.has(spouseId) && candidateIds.has(spouseId)) {
          const spMember = layerMembers.find((lm) => lm.id === spouseId);
          if (spMember) {
            unitMembers.push(spMember);
            placed.add(spouseId);
          }
        }
      }

      // Consistent pair ordering: if 2 spouses of male/female, place male on left, female on right
      if (unitMembers.length === 2) {
        const [a, b] = unitMembers;
        if (a.gender === 'female' && b.gender === 'male') {
          unitMembers[0] = b;
          unitMembers[1] = a;
        }
      }

      const width =
        unitMembers.length * TREE_NODE_WIDTH +
        Math.max(0, unitMembers.length - 1) * SPOUSE_GAP;

      const unit: CoupleUnit = {
        id: `unit:${unitMembers.map((u) => u.id).join('+')}`,
        members: unitMembers,
        width,
        subtreeWidth: width,
        x: 0,
        y: layerIdx * (TREE_NODE_HEIGHT + V_GAP),
      };

      for (const um of unitMembers) {
        unitOfMember.set(um.id, unit);
      }
      units.push(unit);
    }

    layerUnits.set(genKey, units);
  });

  // Map each child unit to its primary parent unit in an upper layer
  const childUnitsOfParentUnit = new Map<string, CoupleUnit[]>();
  const parentUnitOfChildUnit = new Map<string, CoupleUnit>();

  for (let i = 1; i < sortedGenKeys.length; i += 1) {
    const genKey = sortedGenKeys[i];
    for (const unit of layerUnits.get(genKey) || []) {
      let chosenParentUnit: CoupleUnit | null = null;
      for (const member of unit.members) {
        for (const pId of graph.parentsOf.get(member.id) || []) {
          const pu = unitOfMember.get(pId);
          if (pu && pu.y < unit.y) {
            chosenParentUnit = pu;
            break;
          }
        }
        if (chosenParentUnit) break;
      }
      if (chosenParentUnit) {
        parentUnitOfChildUnit.set(unit.id, chosenParentUnit);
        if (!childUnitsOfParentUnit.has(chosenParentUnit.id)) {
          childUnitsOfParentUnit.set(chosenParentUnit.id, []);
        }
        childUnitsOfParentUnit.get(chosenParentUnit.id)!.push(unit);
      }
    }
  }

  // Bottom-up subtree width computation so large sibling branches reserve space cleanly
  for (let i = sortedGenKeys.length - 1; i >= 0; i -= 1) {
    const units = layerUnits.get(sortedGenKeys[i]) || [];
    for (const unit of units) {
      const children = childUnitsOfParentUnit.get(unit.id) || [];
      if (children.length > 0) {
        const childrenSpan =
          children.reduce((s, c) => s + c.subtreeWidth, 0) +
          Math.max(0, children.length - 1) * H_GAP;
        unit.subtreeWidth = Math.max(unit.width, childrenSpan);
      }
    }
  }

  // Top-down barycenter placement with guaranteed non-overlapping collision sweep
  const positions = new Map<string, { x: number; y: number }>();

  sortedGenKeys.forEach((genKey, layerIdx) => {
    const units = layerUnits.get(genKey) || [];
    if (units.length === 0) return;

    if (layerIdx === 0) {
      const totalSpan =
        units.reduce((s, u) => s + u.subtreeWidth, 0) +
        Math.max(0, units.length - 1) * H_GAP;
      let cursor = -totalSpan / 2;
      for (const unit of units) {
        unit.x = cursor + (unit.subtreeWidth - unit.width) / 2;
        cursor += unit.subtreeWidth + H_GAP;
      }
    } else {
      // Determine desired center X for each unit from its parent unit(s)
      const desiredMap = new Map<string, number>();
      const fallbackStart = 1_000_000;
      let fallbackIdx = 0;

      for (const unit of units) {
        const parentUnit = parentUnitOfChildUnit.get(unit.id);
        if (parentUnit) {
          const siblings = childUnitsOfParentUnit.get(parentUnit.id) || [unit];
          const totalChildrenSpan =
            siblings.reduce((s, c) => s + c.subtreeWidth, 0) +
            Math.max(0, siblings.length - 1) * H_GAP;
          const parentCenter = parentUnit.x + parentUnit.width / 2;
          let offset = parentCenter - totalChildrenSpan / 2;
          for (const sib of siblings) {
            if (sib.id === unit.id) {
              desiredMap.set(unit.id, offset + unit.subtreeWidth / 2);
              break;
            }
            offset += sib.subtreeWidth + H_GAP;
          }
        } else {
          desiredMap.set(unit.id, fallbackStart + fallbackIdx * (TREE_NODE_WIDTH + H_GAP));
          fallbackIdx += 1;
        }
      }

      units.sort((a, b) => {
        const da = desiredMap.get(a.id) ?? 0;
        const db = desiredMap.get(b.id) ?? 0;
        if (da !== db) return da - db;
        return (a.members[0]?.birth_date || '9999').localeCompare(
          b.members[0]?.birth_date || '9999'
        );
      });

      // Place each unit near its desired X, resolving any left collisions cleanly
      let minAllowedX = -Infinity;
      for (const unit of units) {
        const desiredCenter = desiredMap.get(unit.id);
        let targetX: number;
        if (desiredCenter !== undefined && desiredCenter < fallbackStart) {
          targetX = desiredCenter - unit.width / 2;
        } else {
          targetX = Number.isFinite(minAllowedX) ? minAllowedX : 0;
        }
        const placedX = Math.max(targetX, minAllowedX);
        unit.x = placedX;
        minAllowedX = placedX + unit.width + H_GAP;
      }
    }

    for (const unit of units) {
      let innerX = unit.x;
      for (const m of unit.members) {
        positions.set(m.id, { x: innerX, y: unit.y });
        innerX += TREE_NODE_WIDTH + SPOUSE_GAP;
      }
    }
  });

  // Gentle bottom-up parent centering pass within collision-safe bounds
  for (let i = sortedGenKeys.length - 2; i >= 0; i -= 1) {
    const units = layerUnits.get(sortedGenKeys[i]) || [];
    for (let uIdx = 0; uIdx < units.length; uIdx += 1) {
      const unit = units[uIdx];
      const children = childUnitsOfParentUnit.get(unit.id);
      if (!children || children.length === 0) continue;

      const childMinX = Math.min(...children.map((c) => c.x));
      const childMaxX = Math.max(...children.map((c) => c.x + c.width));
      const idealX = (childMinX + childMaxX) / 2 - unit.width / 2;

      const leftBound =
        uIdx > 0 ? units[uIdx - 1].x + units[uIdx - 1].width + H_GAP : -Infinity;
      const rightBound =
        uIdx < units.length - 1 ? units[uIdx + 1].x - H_GAP - unit.width : Infinity;

      const clampedX = Math.min(Math.max(idealX, leftBound), rightBound);
      unit.x = clampedX;
      let innerX = unit.x;
      for (const m of unit.members) {
        positions.set(m.id, { x: innerX, y: unit.y });
        innerX += TREE_NODE_WIDTH + SPOUSE_GAP;
      }
    }
  }

  // Center entire tree horizontally around x = 0 for clean initial viewport framing
  let globalMinX = Infinity;
  let globalMaxX = -Infinity;
  for (const [id, pos] of positions.entries()) {
    if (!candidateIds.has(id)) continue;
    globalMinX = Math.min(globalMinX, pos.x);
    globalMaxX = Math.max(globalMaxX, pos.x + TREE_NODE_WIDTH);
  }
  if (Number.isFinite(globalMinX) && Number.isFinite(globalMaxX)) {
    const centerShift = -(globalMinX + globalMaxX) / 2;
    for (const [id, pos] of positions.entries()) {
      positions.set(id, { x: pos.x + centerShift, y: pos.y });
    }
  }

  // Build Member Nodes
  const nodes: TreeFlowNode[] = [];
  const hasSelected = Boolean(selectedMemberId && candidateIds.has(selectedMemberId));

  for (const id of candidateIds) {
    const member = graph.membersMap.get(id);
    if (!member) continue;
    const pos = positions.get(id) || { x: 0, y: 0 };
    const gen = graph.generations.get(id) ?? null;
    const childrenCount = graph.childrenOf.get(id)?.size || 0;
    const spousesCount = graph.spousesOf.get(id)?.size || 0;

    nodes.push({
      id,
      type: 'familyNode',
      position: pos,
      data: {
        member,
        generation: gen,
        generationLabel: getGenerationLabel(gen, customLabels),
        isFamilyHead: Boolean(headMemberId && headMemberId === id),
        maritalStatus: getMemberMaritalStatusKey(id, graph),
        isSelected: selectedMemberId === id,
        isHighlighted: highlightedIds.has(id),
        isDimmed: hasSelected && !highlightedIds.has(id),
        isCollapsed: collapsedIds.has(id),
        hasChildren: childrenCount > 0,
        childrenCount,
        spousesCount,
        canEdit,
        onOpenInfo,
        onToggleCollapse,
        onQuickAddChild,
      },
    });
  }

  // Detect eligible couple hubs (both spouses visible on the exact same row and sharing >= 1 visible child)
  const edges: Edge[] = [];
  const seenSpousePairs = new Set<string>();
  const coupleHubByPair = new Map<
    string,
    { hubId: string; leftId: string; rightId: string; status: TreeMaritalStatus }
  >();
  const handledChildViaHub = new Set<string>(); // `${parentId}->${childId}`

  for (const memberId of candidateIds) {
    for (const spouseId of graph.spousesOf.get(memberId) || []) {
      if (!candidateIds.has(spouseId)) continue;
      const pair = [memberId, spouseId].sort();
      const pairKey = pair.join('--');
      if (seenSpousePairs.has(pairKey)) continue;
      seenSpousePairs.add(pairKey);

      const pos0 = positions.get(pair[0]);
      const pos1 = positions.get(pair[1]);
      if (!pos0 || !pos1) continue;

      const leftId = pos0.x <= pos1.x ? pair[0] : pair[1];
      const rightId = leftId === pair[0] ? pair[1] : pair[0];
      const leftPos = positions.get(leftId)!;
      const rightPos = positions.get(rightId)!;

      const marriage = (graph.marriagesOf.get(memberId) || []).find(
        (m) =>
          (m.person_one_id === memberId && m.person_two_id === spouseId) ||
          (m.person_two_id === memberId && m.person_one_id === spouseId)
      );
      const coupleStatus: TreeMaritalStatus = marriage
        ? marriage.marriage_status
        : 'recorded_partner';

      // Shared biological/adoptive/recorded children visible in tree
      const childrenA = graph.childrenOf.get(leftId) || new Set<string>();
      const childrenB = graph.childrenOf.get(rightId) || new Set<string>();
      const sharedChildren = Array.from(childrenA).filter(
        (cid) => candidateIds.has(cid) && childrenB.has(cid)
      );

      const sameRowAdjacent =
        Math.abs(leftPos.y - rightPos.y) < 4 &&
        Math.abs(rightPos.x - (leftPos.x + TREE_NODE_WIDTH) - SPOUSE_GAP) < 20;

      const spouseEdgeKey = `spouse:${pairKey}`;
      const isSpouseHighlighted =
        highlightedEdgeKeys.has(spouseEdgeKey) ||
        sharedChildren.some((cid) => cid === selectedMemberId);

      const strokeColor = isSpouseHighlighted
        ? '#D1AA89'
        : coupleStatus === 'divorced'
        ? '#DC2626'
        : coupleStatus === 'widowed'
        ? isDark
          ? '#94A3B8'
          : '#64748B'
        : isDark
        ? '#C29A78'
        : '#9A7556';

      if (sameRowAdjacent && sharedChildren.length > 0) {
        const hubId = `hub:${pairKey}`;
        const hubX = leftPos.x + TREE_NODE_WIDTH + SPOUSE_GAP / 2 - HUB_SIZE / 2;
        const hubY = leftPos.y + TREE_NODE_HEIGHT / 2 - HUB_SIZE / 2;

        coupleHubByPair.set(pairKey, { hubId, leftId, rightId, status: coupleStatus });

        nodes.push({
          id: hubId,
          type: 'marriageHub',
          position: { x: hubX, y: hubY },
          draggable: false,
          selectable: false,
          data: {
            status: coupleStatus,
            statusLabel: marriageStatusLabel(coupleStatus),
            isHighlighted: isSpouseHighlighted,
            isDimmed: hasSelected && !isSpouseHighlighted,
          },
        });

        edges.push(
          {
            id: `${spouseEdgeKey}:L`,
            source: leftId,
            target: hubId,
            sourceHandle: 'right',
            targetHandle: 'left',
            type: 'straight',
            style: {
              stroke: strokeColor,
              strokeWidth: isSpouseHighlighted ? 2.6 : 1.9,
              strokeDasharray: coupleStatus === 'divorced' ? '5 4' : undefined,
              opacity: hasSelected && !isSpouseHighlighted ? 0.25 : 1,
            },
          },
          {
            id: `${spouseEdgeKey}:R`,
            source: hubId,
            target: rightId,
            sourceHandle: 'right',
            targetHandle: 'left',
            type: 'straight',
            style: {
              stroke: strokeColor,
              strokeWidth: isSpouseHighlighted ? 2.6 : 1.9,
              strokeDasharray: coupleStatus === 'divorced' ? '5 4' : undefined,
              opacity: hasSelected && !isSpouseHighlighted ? 0.25 : 1,
            },
          }
        );

        for (const childId of sharedChildren) {
          handledChildViaHub.add(`${leftId}->${childId}`);
          handledChildViaHub.add(`${rightId}->${childId}`);

          const isChildHighlighted =
            highlightedEdgeKeys.has(`parent:${leftId}->${childId}`) ||
            highlightedEdgeKeys.has(`parent:${rightId}->${childId}`);

          const isAdoptiveOrGuardian =
            graph.adoptiveParentsOf.get(childId)?.has(leftId) ||
            graph.adoptiveParentsOf.get(childId)?.has(rightId) ||
            graph.guardiansOf.get(childId)?.has(leftId) ||
            graph.guardiansOf.get(childId)?.has(rightId);

          edges.push({
            id: `hub:${pairKey}->${childId}`,
            source: hubId,
            target: childId,
            sourceHandle: 'bottom',
            targetHandle: 'top',
            type: 'smoothstep',
            animated: isChildHighlighted,
            style: {
              stroke: isChildHighlighted
                ? isDark
                  ? '#7AC49A'
                  : '#1B3B2B'
                : isAdoptiveOrGuardian
                ? '#B69270'
                : isDark
                ? '#6F8B7B'
                : '#5E7266',
              strokeWidth: isChildHighlighted ? 2.8 : 1.8,
              strokeDasharray: isAdoptiveOrGuardian ? '6 4' : undefined,
              opacity: hasSelected && !isChildHighlighted ? 0.22 : 1,
            },
          });
        }
      } else {
        // Direct horizontal spouse connector with spacious pill label
        edges.push({
          id: spouseEdgeKey,
          source: leftId,
          target: rightId,
          sourceHandle: 'right',
          targetHandle: 'left',
          type: 'straight',
          style: {
            stroke: strokeColor,
            strokeWidth: isSpouseHighlighted ? 2.8 : 2,
            strokeDasharray: coupleStatus === 'divorced' ? '5 4' : undefined,
            opacity: hasSelected && !isSpouseHighlighted ? 0.25 : 1,
          },
          label: marriageStatusLabel(coupleStatus),
          labelStyle: {
            fontSize: 10,
            fontWeight: 600,
            fill:
              coupleStatus === 'divorced'
                ? isDark
                  ? '#FCA5A5'
                  : '#B91C1C'
                : isDark
                ? '#E5C6AA'
                : '#7A5C43',
          },
          labelBgPadding: [6, 3],
          labelBgBorderRadius: 6,
          labelBgStyle: {
            fill: isDark ? '#18261F' : '#FFFFFF',
            stroke: isDark ? '#324A3C' : '#E2D8C8',
            strokeWidth: 1,
            fillOpacity: 0.98,
          },
        });
      }
    }
  }

  // Single-parent or non-hub parent-child links
  for (const childId of candidateIds) {
    for (const parentId of graph.parentsOf.get(childId) || []) {
      if (!candidateIds.has(parentId)) continue;
      if (handledChildViaHub.has(`${parentId}->${childId}`)) continue;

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
          stroke: isHighlighted
            ? isDark
              ? '#7AC49A'
              : '#1B3B2B'
            : isAdoptiveOrGuardian
            ? '#B69270'
            : isDark
            ? '#6F8B7B'
            : '#5E7266',
          strokeWidth: isHighlighted ? 2.8 : 1.8,
          strokeDasharray: isAdoptiveOrGuardian ? '6 4' : undefined,
          opacity: hasSelected && !isHighlighted ? 0.22 : 1,
        },
      });
    }
  }

  return { nodes, edges };
}
