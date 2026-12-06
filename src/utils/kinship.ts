import type {
  FamilyGuardian,
  FamilyMarriage,
  FamilyMember,
  FamilyRelationship,
  MemberKinship,
  RelationshipCategory,
  RelationshipSide,
  RelationshipType,
  RelativeRelationItem,
} from '../types/family';
import {
  getRelationshipLabel,
  getRelationshipOption,
  GUARDIAN_TYPE_META,
  RELATIONSHIP_SIDE_LABELS,
} from './relationshipCatalog';

export const DEFAULT_GENERATION_LABELS: Record<string, string> = {
  '1': 'Buyut / Leluhur',
  '2': 'Kakek & Nenek',
  '3': 'Ayah & Ibu',
  '4': 'Anak',
  '5': 'Cucu',
  '6': 'Cicit',
  '7': 'Piut',
  '8': 'Keturunan Lanjutan',
};

const BIO_PARENT_TYPES = new Set<RelationshipType>(['parent', 'father', 'mother']);
const BIO_CHILD_TYPES = new Set<RelationshipType>(['child', 'son', 'daughter']);
const ADOPTIVE_PARENT_TYPES = new Set<RelationshipType>([
  'adoptive_parent',
  'adoptive_father',
  'adoptive_mother',
]);
const FOSTER_PARENT_TYPES = new Set<RelationshipType>(['foster_parent']);
const STEP_PARENT_TYPES = new Set<RelationshipType>(['step_father', 'step_mother']);
const SPOUSE_REL_TYPES = new Set<RelationshipType>(['spouse', 'husband', 'wife']);
const SIBLING_REL_TYPES = new Set<RelationshipType>([
  'sibling',
  'brother',
  'sister',
  'older_sibling',
  'younger_sibling',
]);

export interface KinshipGraph {
  membersMap: Map<string, FamilyMember>;
  /** Strictly biological parents (used for bloodline, generation calculation, siblings, grandparents, uncles, cousins) */
  parentsOf: Map<string, Set<string>>;
  bioParentsOf: Map<string, Set<string>>;
  /** Strictly biological children */
  childrenOf: Map<string, Set<string>>;
  bioChildrenOf: Map<string, Set<string>>;
  adoptiveParentsOf: Map<string, Set<string>>;
  adoptedChildrenOf: Map<string, Set<string>>;
  fosterParentsOf: Map<string, Set<string>>;
  fosterChildrenOf: Map<string, Set<string>>;
  stepParentsOf: Map<string, Set<string>>;
  stepChildrenOf: Map<string, Set<string>>;
  guardiansOf: Map<string, Set<string>>;
  wardsOf: Map<string, Set<string>>;
  guardianRecords: FamilyGuardian[];
  spousesOf: Map<string, Set<string>>;
  explicitSiblingsOf: Map<string, Set<string>>;
  explicitOlderSiblingsOf: Map<string, Set<string>>;
  explicitYoungerSiblingsOf: Map<string, Set<string>>;
  marriagesOf: Map<string, FamilyMarriage[]>;
  relationships: FamilyRelationship[];
  generations: Map<string, number | null>;
}

export function buildKinshipGraph(
  members: FamilyMember[],
  relationships: FamilyRelationship[],
  marriages: FamilyMarriage[],
  guardians: FamilyGuardian[] = []
): KinshipGraph {
  const membersMap = new Map<string, FamilyMember>();
  const bioParentsOf = new Map<string, Set<string>>();
  const bioChildrenOf = new Map<string, Set<string>>();
  const adoptiveParentsOf = new Map<string, Set<string>>();
  const adoptedChildrenOf = new Map<string, Set<string>>();
  const fosterParentsOf = new Map<string, Set<string>>();
  const fosterChildrenOf = new Map<string, Set<string>>();
  const stepParentsOf = new Map<string, Set<string>>();
  const stepChildrenOf = new Map<string, Set<string>>();
  const guardiansOf = new Map<string, Set<string>>();
  const wardsOf = new Map<string, Set<string>>();
  const spousesOf = new Map<string, Set<string>>();
  const explicitSiblingsOf = new Map<string, Set<string>>();
  const explicitOlderSiblingsOf = new Map<string, Set<string>>();
  const explicitYoungerSiblingsOf = new Map<string, Set<string>>();
  const marriagesOf = new Map<string, FamilyMarriage[]>();

  for (const m of members) {
    membersMap.set(m.id, m);
    bioParentsOf.set(m.id, new Set());
    bioChildrenOf.set(m.id, new Set());
    adoptiveParentsOf.set(m.id, new Set());
    adoptedChildrenOf.set(m.id, new Set());
    fosterParentsOf.set(m.id, new Set());
    fosterChildrenOf.set(m.id, new Set());
    stepParentsOf.set(m.id, new Set());
    stepChildrenOf.set(m.id, new Set());
    guardiansOf.set(m.id, new Set());
    wardsOf.set(m.id, new Set());
    spousesOf.set(m.id, new Set());
    explicitSiblingsOf.set(m.id, new Set());
    explicitOlderSiblingsOf.set(m.id, new Set());
    explicitYoungerSiblingsOf.set(m.id, new Set());
    marriagesOf.set(m.id, []);
  }

  const guardianRecords: FamilyGuardian[] = [];
  const seenGuardianKeys = new Set<string>();

  for (const g of guardians) {
    if (
      !membersMap.has(g.member_id) ||
      !membersMap.has(g.guardian_member_id) ||
      g.member_id === g.guardian_member_id
    ) {
      continue;
    }
    guardianRecords.push(g);
    const key = `${g.member_id}:${g.guardian_member_id}`;
    seenGuardianKeys.add(key);
    guardiansOf.get(g.member_id)!.add(g.guardian_member_id);
    wardsOf.get(g.guardian_member_id)!.add(g.member_id);
  }

  for (const rel of relationships) {
    const sourceId = rel.source_member_id || rel.person_id;
    const targetId = rel.target_member_id || rel.related_person_id;
    const { relationship_type } = rel;

    if (!membersMap.has(sourceId) || !membersMap.has(targetId) || sourceId === targetId) {
      continue;
    }

    if (BIO_PARENT_TYPES.has(relationship_type)) {
      bioParentsOf.get(targetId)!.add(sourceId);
      bioChildrenOf.get(sourceId)!.add(targetId);
    } else if (BIO_CHILD_TYPES.has(relationship_type)) {
      bioParentsOf.get(sourceId)!.add(targetId);
      bioChildrenOf.get(targetId)!.add(sourceId);
    } else if (ADOPTIVE_PARENT_TYPES.has(relationship_type)) {
      adoptiveParentsOf.get(targetId)!.add(sourceId);
      adoptedChildrenOf.get(sourceId)!.add(targetId);
    } else if (relationship_type === 'adopted_child') {
      adoptiveParentsOf.get(sourceId)!.add(targetId);
      adoptedChildrenOf.get(targetId)!.add(sourceId);
    } else if (FOSTER_PARENT_TYPES.has(relationship_type)) {
      fosterParentsOf.get(targetId)!.add(sourceId);
      fosterChildrenOf.get(sourceId)!.add(targetId);
    } else if (relationship_type === 'foster_child') {
      fosterParentsOf.get(sourceId)!.add(targetId);
      fosterChildrenOf.get(targetId)!.add(sourceId);
    } else if (STEP_PARENT_TYPES.has(relationship_type)) {
      stepParentsOf.get(targetId)!.add(sourceId);
      stepChildrenOf.get(sourceId)!.add(targetId);
    } else if (relationship_type === 'step_child') {
      stepParentsOf.get(sourceId)!.add(targetId);
      stepChildrenOf.get(targetId)!.add(sourceId);
    } else if (relationship_type === 'guardian') {
      // Legacy guardian row in family_relationships (sourceId is guardian of targetId)
      guardiansOf.get(targetId)!.add(sourceId);
      wardsOf.get(sourceId)!.add(targetId);
      const key = `${targetId}:${sourceId}`;
      if (!seenGuardianKeys.has(key)) {
        seenGuardianKeys.add(key);
        guardianRecords.push({
          id: `legacy-${rel.id}`,
          family_id: rel.family_id,
          member_id: targetId,
          guardian_member_id: sourceId,
          guardian_type: 'family',
          relationship_side: rel.relationship_side ?? 'neutral',
          start_date: rel.start_date ?? null,
          end_date: rel.end_date ?? null,
          is_active: true,
          notes: rel.notes,
          created_at: rel.created_at,
          updated_at: rel.updated_at || rel.created_at,
        });
      }
    } else if (SPOUSE_REL_TYPES.has(relationship_type)) {
      spousesOf.get(sourceId)!.add(targetId);
      spousesOf.get(targetId)!.add(sourceId);
    } else if (SIBLING_REL_TYPES.has(relationship_type)) {
      explicitSiblingsOf.get(sourceId)!.add(targetId);
      explicitSiblingsOf.get(targetId)!.add(sourceId);
      if (relationship_type === 'older_sibling') {
        explicitOlderSiblingsOf.get(targetId)!.add(sourceId);
        explicitYoungerSiblingsOf.get(sourceId)!.add(targetId);
      } else if (relationship_type === 'younger_sibling') {
        explicitYoungerSiblingsOf.get(targetId)!.add(sourceId);
        explicitOlderSiblingsOf.get(sourceId)!.add(targetId);
      }
    }
  }

  const seenMarriageIds = new Set<string>();
  const seenMarriagePairs = new Set<string>();
  for (const marriage of marriages) {
    if (!membersMap.has(marriage.person_one_id) || !membersMap.has(marriage.person_two_id)) continue;
    if (seenMarriageIds.has(marriage.id)) continue;
    seenMarriageIds.add(marriage.id);

    spousesOf.get(marriage.person_one_id)!.add(marriage.person_two_id);
    spousesOf.get(marriage.person_two_id)!.add(marriage.person_one_id);

    const pairKey = [marriage.person_one_id, marriage.person_two_id].sort().join('--');
    if (!seenMarriagePairs.has(pairKey)) {
      seenMarriagePairs.add(pairKey);
      marriagesOf.get(marriage.person_one_id)!.push(marriage);
      marriagesOf.get(marriage.person_two_id)!.push(marriage);
    }
  }

  // Strictly biological generation calculation (never altered by guardians)
  const generations = computeGenerations(
    members,
    bioParentsOf,
    bioChildrenOf,
    spousesOf,
    adoptiveParentsOf,
    fosterParentsOf,
    stepParentsOf
  );

  return {
    membersMap,
    parentsOf: bioParentsOf,
    bioParentsOf,
    childrenOf: bioChildrenOf,
    bioChildrenOf,
    adoptiveParentsOf,
    adoptedChildrenOf,
    fosterParentsOf,
    fosterChildrenOf,
    stepParentsOf,
    stepChildrenOf,
    guardiansOf,
    wardsOf,
    guardianRecords,
    spousesOf,
    explicitSiblingsOf,
    explicitOlderSiblingsOf,
    explicitYoungerSiblingsOf,
    marriagesOf,
    relationships,
    generations,
  };
}

/**
 * Computes biological generation index (1-based) while keeping spouses aligned.
 * Guardians NEVER affect generation calculation.
 * Children with only adoptive/foster/step parents (no biological parent) are placed cleanly 1 level below
 * their caregiver if they belong to a separate disconnected component.
 */
function computeGenerations(
  members: FamilyMember[],
  bioParentsOf: Map<string, Set<string>>,
  bioChildrenOf: Map<string, Set<string>>,
  spousesOf: Map<string, Set<string>>,
  adoptiveParentsOf: Map<string, Set<string>>,
  fosterParentsOf: Map<string, Set<string>>,
  stepParentsOf: Map<string, Set<string>>
): Map<string, number | null> {
  const result = new Map<string, number | null>();
  if (members.length === 0) return result;

  const visited = new Set<string>();
  const components: string[][] = [];

  for (const m of members) {
    if (visited.has(m.id)) continue;
    const queue = [m.id];
    const comp: string[] = [];
    visited.add(m.id);

    while (queue.length > 0) {
      const curr = queue.shift()!;
      comp.push(curr);
      const neighbors = [
        ...(bioParentsOf.get(curr) || []),
        ...(bioChildrenOf.get(curr) || []),
        ...(spousesOf.get(curr) || []),
      ];
      for (const n of neighbors) {
        if (!visited.has(n)) {
          visited.add(n);
          queue.push(n);
        }
      }
    }
    components.push(comp);
  }

  for (const comp of components) {
    const hasBioOrSpouse = comp.some(
      (id) =>
        (bioParentsOf.get(id)?.size || 0) > 0 ||
        (bioChildrenOf.get(id)?.size || 0) > 0 ||
        (spousesOf.get(id)?.size || 0) > 0
    );

    if (!hasBioOrSpouse) {
      for (const id of comp) {
        const member = members.find((x) => x.id === id);
        result.set(id, member?.custom_generation ?? null);
      }
      continue;
    }

    const level = new Map<string, number>();
    const roots = comp.filter((id) => (bioParentsOf.get(id)?.size || 0) === 0);
    const seed = roots[0] || comp[0];
    level.set(seed, 0);

    let changed = true;
    let iter = 0;
    const maxIter = comp.length * 4 + 4;
    while (changed && iter < maxIter) {
      changed = false;
      iter += 1;
      for (const id of comp) {
        const currLevel = level.get(id);
        if (currLevel === undefined) continue;

        for (const childId of bioChildrenOf.get(id) || []) {
          const target = currLevel + 1;
          const prev = level.get(childId);
          if (prev === undefined || target > prev) {
            level.set(childId, target);
            changed = true;
          }
        }
        for (const parentId of bioParentsOf.get(id) || []) {
          const target = currLevel - 1;
          if (!level.has(parentId)) {
            level.set(parentId, target);
            changed = true;
          }
        }
        for (const spouseId of spousesOf.get(id) || []) {
          if (!level.has(spouseId)) {
            level.set(spouseId, currLevel);
            changed = true;
          }
        }
      }
    }

    let minLevel = Infinity;
    for (const id of comp) {
      const l = level.get(id) ?? 0;
      if (l < minLevel) minLevel = l;
    }
    const shift = 1 - minLevel;
    for (const id of comp) {
      const member = members.find((x) => x.id === id);
      const computed = (level.get(id) ?? 0) + shift;
      result.set(id, member?.custom_generation ?? computed);
    }
  }

  // Anchor disconnected adoptive/foster/step children who have no biological parents or spouses
  for (const m of members) {
    if (result.get(m.id) !== null && result.get(m.id) !== undefined) continue;
    const nonBioParents = [
      ...(adoptiveParentsOf.get(m.id) || []),
      ...(fosterParentsOf.get(m.id) || []),
      ...(stepParentsOf.get(m.id) || []),
    ];
    for (const np of nonBioParents) {
      const parentGen = result.get(np);
      if (typeof parentGen === 'number') {
        result.set(m.id, m.custom_generation ?? parentGen + 1);
        break;
      }
    }
  }

  return result;
}

export function getGenerationLabel(
  gen: number | null | undefined,
  customLabels?: Record<string, string>
): string {
  if (gen === null || gen === undefined) return 'Generasi Belum Terhubung';
  const merged = { ...DEFAULT_GENERATION_LABELS, ...(customLabels || {}) };
  return merged[String(gen)]
    ? `Generasi ${gen} · ${merged[String(gen)]}`
    : `Generasi ${gen}`;
}

function getSiblingsSet(memberId: string, graph: KinshipGraph): Set<string> {
  const siblingIds = new Set<string>(graph.explicitSiblingsOf.get(memberId) || []);
  for (const pId of graph.bioParentsOf.get(memberId) || []) {
    for (const cId of graph.bioChildrenOf.get(pId) || []) {
      if (cId !== memberId) siblingIds.add(cId);
    }
  }
  return siblingIds;
}

function compareBirthDates(a: FamilyMember, b: FamilyMember): number | null {
  if (!a.birth_date || !b.birth_date) return null;
  if (a.birth_date === b.birth_date) return 0;
  return a.birth_date < b.birth_date ? -1 : 1;
}

export function getMemberKinship(
  memberId: string,
  graph: KinshipGraph,
  customLabels?: Record<string, string>
): MemberKinship | null {
  const member = graph.membersMap.get(memberId);
  if (!member) return null;

  const sortMembers = (ids: Iterable<string>): FamilyMember[] =>
    Array.from(ids)
      .map((id) => graph.membersMap.get(id))
      .filter((m): m is FamilyMember => Boolean(m))
      .sort((a, b) => (a.birth_date || '9999').localeCompare(b.birth_date || '9999'));

  const sortRelationItems = (items: RelativeRelationItem[]): RelativeRelationItem[] =>
    [...items].sort((a, b) =>
      (a.member.birth_date || '9999').localeCompare(b.member.birth_date || '9999')
    );

  // 1. Biological Parents
  const biologicalParents = sortMembers(graph.bioParentsOf.get(memberId) || []);
  const adoptiveParents = sortMembers(graph.adoptiveParentsOf.get(memberId) || []);
  const parents = biologicalParents;

  const father = biologicalParents.find((p) => p.gender === 'male') || null;
  const mother = biologicalParents.find((p) => p.gender === 'female') || null;
  const neutralBioParents = biologicalParents.filter((p) => p.id !== father?.id && p.id !== mother?.id);

  // 2. Biological Children
  const children = sortMembers(graph.bioChildrenOf.get(memberId) || []);
  const sons = children.filter((c) => c.gender === 'male');
  const daughters = children.filter((c) => c.gender === 'female');

  // 3. Biological Siblings
  const siblingIds = getSiblingsSet(memberId, graph);
  const siblings = sortMembers(siblingIds);
  const brothers = siblings.filter((s) => s.gender === 'male');
  const sisters = siblings.filter((s) => s.gender === 'female');

  const olderSiblings: FamilyMember[] = [];
  const youngerSiblings: FamilyMember[] = [];
  const explicitOlder = graph.explicitOlderSiblingsOf.get(memberId) || new Set<string>();
  const explicitYounger = graph.explicitYoungerSiblingsOf.get(memberId) || new Set<string>();

  for (const sib of siblings) {
    if (explicitOlder.has(sib.id)) {
      olderSiblings.push(sib);
    } else if (explicitYounger.has(sib.id)) {
      youngerSiblings.push(sib);
    } else {
      const cmp = compareBirthDates(sib, member);
      if (cmp !== null && cmp < 0) olderSiblings.push(sib);
      else if (cmp !== null && cmp > 0) youngerSiblings.push(sib);
    }
  }

  // 4. Spouses & marriages
  const memberMarriages = graph.marriagesOf.get(memberId) || [];
  const spouses = sortMembers(graph.spousesOf.get(memberId) || []).map((spouse) => {
    const pairMarriages = memberMarriages.filter(
      (m) =>
        (m.person_one_id === memberId && m.person_two_id === spouse.id) ||
        (m.person_two_id === memberId && m.person_one_id === spouse.id)
    );
    const marriage =
      pairMarriages.find((m) => m.marriage_status === 'married') || pairMarriages[0] || null;
    return { member: spouse, marriage };
  });

  // 5. Grandparents (Paternal vs Maternal) + Great-grandparents
  const paternalGpIds = new Set<string>();
  const maternalGpIds = new Set<string>();
  const otherGpIds = new Set<string>();

  if (father) {
    for (const gp of graph.bioParentsOf.get(father.id) || []) paternalGpIds.add(gp);
  }
  if (mother) {
    for (const gp of graph.bioParentsOf.get(mother.id) || []) maternalGpIds.add(gp);
  }
  for (const np of neutralBioParents) {
    for (const gp of graph.bioParentsOf.get(np.id) || []) otherGpIds.add(gp);
  }

  // Merge manual grandparent relationships
  const greatGpIds = new Set<string>();
  for (const gpId of new Set([...paternalGpIds, ...maternalGpIds, ...otherGpIds])) {
    for (const ggp of graph.bioParentsOf.get(gpId) || []) {
      greatGpIds.add(ggp);
    }
  }

  // 6. Grandchildren, Great-grandchildren, 4th gen (Piut), & further generations
  const gcIds = new Set<string>();
  for (const c of children) {
    for (const gc of graph.bioChildrenOf.get(c.id) || []) gcIds.add(gc);
  }
  const ggcIds = new Set<string>();
  for (const gc of gcIds) {
    for (const ggc of graph.bioChildrenOf.get(gc) || []) ggcIds.add(ggc);
  }
  const g4Ids = new Set<string>();
  for (const ggc of ggcIds) {
    for (const g4 of graph.bioChildrenOf.get(ggc) || []) g4Ids.add(g4);
  }

  // BFS upward & downward for ancestors / all descendants + depths
  const ancestorIds = new Set<string>();
  const ancQueue = [...(graph.bioParentsOf.get(memberId) || [])];
  while (ancQueue.length > 0) {
    const id = ancQueue.shift()!;
    if (ancestorIds.has(id)) continue;
    ancestorIds.add(id);
    for (const p of graph.bioParentsOf.get(id) || []) {
      if (!ancestorIds.has(p)) ancQueue.push(p);
    }
  }

  const descendantDepth = new Map<string, number>();
  const descQueue: Array<{ id: string; depth: number }> = Array.from(
    graph.bioChildrenOf.get(memberId) || []
  ).map((id) => ({ id, depth: 1 }));
  while (descQueue.length > 0) {
    const { id, depth } = descQueue.shift()!;
    if (descendantDepth.has(id)) continue;
    descendantDepth.set(id, depth);
    for (const c of graph.bioChildrenOf.get(id) || []) {
      if (!descendantDepth.has(c)) {
        descQueue.push({ id: c, depth: depth + 1 });
      }
    }
  }

  const furtherDescendants: Array<{ member: FamilyMember; depth: number; label: string }> = [];
  for (const [dId, depth] of descendantDepth.entries()) {
    if (depth >= 5) {
      const dm = graph.membersMap.get(dId);
      if (dm) {
        furtherDescendants.push({
          member: dm,
          depth,
          label: depth === 5 ? 'Canggah (Gen +5)' : `Keturunan Gen +${depth}`,
        });
      }
    }
  }
  furtherDescendants.sort((a, b) => a.depth - b.depth);

  // 7. Paternal & Maternal Uncles/Aunts + Cousins (automatic from biological parents & their siblings + spouses)
  const paternalUaMap = new Map<string, RelativeRelationItem>();
  const maternalUaMap = new Map<string, RelativeRelationItem>();
  const paternalCousinMap = new Map<string, RelativeRelationItem>();
  const maternalCousinMap = new Map<string, RelativeRelationItem>();

  const collectUnclesAuntsForParent = (
    parent: FamilyMember | null,
    side: 'paternal' | 'maternal',
    uaTarget: Map<string, RelativeRelationItem>,
    cousinTarget: Map<string, RelativeRelationItem>
  ) => {
    if (!parent) return;
    const sideText = side === 'paternal' ? 'dari pihak Ayah' : 'dari pihak Ibu';
    const parentSibs = getSiblingsSet(parent.id, graph);

    for (const sibId of parentSibs) {
      const sib = graph.membersMap.get(sibId);
      if (!sib || sib.id === memberId) continue;

      const label =
        sib.gender === 'female' ? `Bibi ${sideText}` : `Paman ${sideText}`;
      const shortLabel = sib.gender === 'female' ? `Bibi (${side === 'paternal' ? 'Ayah' : 'Ibu'})` : `Paman (${side === 'paternal' ? 'Ayah' : 'Ibu'})`;

      uaTarget.set(sib.id, {
        member: sib,
        label,
        shortLabel,
        side,
        category: 'extended',
        source: 'auto',
      });

      // Biological children of parent's sibling -> Sepupu
      for (const cousinId of graph.bioChildrenOf.get(sib.id) || []) {
        const cousin = graph.membersMap.get(cousinId);
        if (!cousin || cousin.id === memberId) continue;
        const genderText =
          cousin.gender === 'male'
            ? 'Laki-laki '
            : cousin.gender === 'female'
            ? 'Perempuan '
            : '';
        cousinTarget.set(cousin.id, {
          member: cousin,
          label: `Sepupu ${genderText}${sideText}`.trim(),
          shortLabel: `Sepupu (${side === 'paternal' ? 'Ayah' : 'Ibu'})`,
          side,
          category: 'extended',
          source: 'auto',
        });
      }

      // Spouse of parent's sibling -> Paman / Bibi ipar
      for (const spId of graph.spousesOf.get(sib.id) || []) {
        if (spId === memberId || parentSibs.has(spId)) continue;
        const sp = graph.membersMap.get(spId);
        if (!sp || uaTarget.has(sp.id)) continue;
        const spLabel =
          sp.gender === 'female' ? `Bibi ${sideText}` : `Paman ${sideText}`;
        uaTarget.set(sp.id, {
          member: sp,
          label: spLabel,
          shortLabel: sp.gender === 'female' ? `Bibi (${side === 'paternal' ? 'Ayah' : 'Ibu'})` : `Paman (${side === 'paternal' ? 'Ayah' : 'Ibu'})`,
          side,
          category: 'marriage',
          source: 'auto',
        });
      }
    }
  };

  collectUnclesAuntsForParent(father, 'paternal', paternalUaMap, paternalCousinMap);
  collectUnclesAuntsForParent(mother, 'maternal', maternalUaMap, maternalCousinMap);

  // 8. Nephews & Nieces (Keponakan: biological children of siblings)
  const nephewNieceMap = new Map<string, RelativeRelationItem>();
  for (const sib of siblings) {
    for (const kidId of graph.bioChildrenOf.get(sib.id) || []) {
      const kid = graph.membersMap.get(kidId);
      if (!kid || kid.id === memberId) continue;
      const label =
        kid.gender === 'male'
          ? 'Keponakan Laki-laki'
          : kid.gender === 'female'
          ? 'Keponakan Perempuan'
          : 'Keponakan';
      nephewNieceMap.set(kid.id, {
        member: kid,
        label,
        shortLabel: label,
        side: 'neutral',
        category: 'extended',
        source: 'auto',
      });
    }
  }

  // 9. Marriage In-Laws (Mertua, Menantu, Saudara Ipar)
  const inLawMap = new Map<string, RelativeRelationItem>();
  for (const { member: sp } of spouses) {
    // Mertua: biological parents of spouse
    for (const spParentId of graph.bioParentsOf.get(sp.id) || []) {
      if (spParentId === memberId) continue;
      const spParent = graph.membersMap.get(spParentId);
      if (!spParent) continue;
      const label =
        spParent.gender === 'male'
          ? 'Ayah Mertua'
          : spParent.gender === 'female'
          ? 'Ibu Mertua'
          : 'Mertua';
      inLawMap.set(spParent.id, {
        member: spParent,
        label,
        shortLabel: 'Mertua',
        side: 'neutral',
        category: 'marriage',
        source: 'auto',
      });
    }

    // Saudara Ipar: siblings of spouse
    for (const spSibId of getSiblingsSet(sp.id, graph)) {
      if (spSibId === memberId) continue;
      const spSib = graph.membersMap.get(spSibId);
      if (!spSib || inLawMap.has(spSib.id)) continue;
      inLawMap.set(spSib.id, {
        member: spSib,
        label: 'Saudara Ipar',
        shortLabel: 'Ipar',
        side: 'neutral',
        category: 'marriage',
        source: 'auto',
      });
    }
  }

  // Menantu: spouses of biological children
  for (const child of children) {
    for (const chSpId of graph.spousesOf.get(child.id) || []) {
      if (chSpId === memberId) continue;
      const chSp = graph.membersMap.get(chSpId);
      if (!chSp || inLawMap.has(chSp.id)) continue;
      inLawMap.set(chSp.id, {
        member: chSp,
        label: 'Menantu',
        shortLabel: 'Menantu',
        side: 'neutral',
        category: 'marriage',
        source: 'auto',
      });
    }
  }

  // Saudara Ipar: spouses of member's siblings
  for (const sib of siblings) {
    for (const sibSpId of graph.spousesOf.get(sib.id) || []) {
      if (sibSpId === memberId) continue;
      const sibSp = graph.membersMap.get(sibSpId);
      if (!sibSp || inLawMap.has(sibSp.id)) continue;
      inLawMap.set(sibSp.id, {
        member: sibSp,
        label: 'Saudara Ipar',
        shortLabel: 'Ipar',
        side: 'neutral',
        category: 'marriage',
        source: 'auto',
      });
    }
  }

  // 10. Step-relations (Tiri: auto-derived from parent remarriages + manual step links)
  const stepMap = new Map<string, RelativeRelationItem>();
  for (const bioParent of biologicalParents) {
    for (const parentSpId of graph.spousesOf.get(bioParent.id) || []) {
      if (graph.bioParentsOf.get(memberId)?.has(parentSpId) || parentSpId === memberId) continue;
      const stepParent = graph.membersMap.get(parentSpId);
      if (!stepParent) continue;
      const label =
        stepParent.gender === 'female'
          ? 'Ibu Tiri'
          : stepParent.gender === 'male'
          ? 'Ayah Tiri'
          : 'Orang Tua Tiri';
      stepMap.set(stepParent.id, {
        member: stepParent,
        label,
        shortLabel: label,
        side: bioParent.gender === 'male' ? 'paternal' : bioParent.gender === 'female' ? 'maternal' : 'neutral',
        category: 'step',
        source: 'auto',
      });

      // Step-siblings: biological children of step-parent who are NOT biological children of member's biological parents
      for (const stepChildId of graph.bioChildrenOf.get(stepParent.id) || []) {
        if (stepChildId === memberId || siblingIds.has(stepChildId)) continue;
        const stepSib = graph.membersMap.get(stepChildId);
        if (!stepSib || stepMap.has(stepSib.id)) continue;
        stepMap.set(stepSib.id, {
          member: stepSib,
          label: 'Saudara Tiri',
          shortLabel: 'Saudara Tiri',
          side: 'neutral',
          category: 'step',
          source: 'auto',
        });
      }
    }
  }

  // Step-children: biological children of member's spouse(s) who are NOT member's biological children
  for (const { member: sp } of spouses) {
    for (const spChildId of graph.bioChildrenOf.get(sp.id) || []) {
      if (spChildId === memberId || graph.bioChildrenOf.get(memberId)?.has(spChildId)) continue;
      const spChild = graph.membersMap.get(spChildId);
      if (!spChild || stepMap.has(spChild.id)) continue;
      stepMap.set(spChild.id, {
        member: spChild,
        label: 'Anak Tiri',
        shortLabel: 'Anak Tiri',
        side: 'neutral',
        category: 'step',
        source: 'auto',
      });
    }
  }

  // 11. Caregiving (Adoptive & Foster)
  const caregivingMap = new Map<string, RelativeRelationItem>();
  for (const apId of graph.adoptiveParentsOf.get(memberId) || []) {
    const ap = graph.membersMap.get(apId);
    if (!ap) continue;
    const label =
      ap.gender === 'male'
        ? 'Ayah Angkat'
        : ap.gender === 'female'
        ? 'Ibu Angkat'
        : 'Orang Tua Angkat';
    caregivingMap.set(`ap:${ap.id}`, {
      member: ap,
      label,
      shortLabel: label,
      category: 'adoptive',
      source: 'manual',
    });
  }
  for (const acId of graph.adoptedChildrenOf.get(memberId) || []) {
    const ac = graph.membersMap.get(acId);
    if (!ac) continue;
    caregivingMap.set(`ac:${ac.id}`, {
      member: ac,
      label: 'Anak Angkat',
      shortLabel: 'Anak Angkat',
      category: 'adoptive',
      source: 'manual',
    });
  }
  for (const fpId of graph.fosterParentsOf.get(memberId) || []) {
    const fp = graph.membersMap.get(fpId);
    if (!fp) continue;
    caregivingMap.set(`fp:${fp.id}`, {
      member: fp,
      label: 'Orang Tua Asuh',
      shortLabel: 'Ortu Asuh',
      category: 'foster',
      source: 'manual',
    });
  }
  for (const fcId of graph.fosterChildrenOf.get(memberId) || []) {
    const fc = graph.membersMap.get(fcId);
    if (!fc) continue;
    caregivingMap.set(`fc:${fc.id}`, {
      member: fc,
      label: 'Anak Asuh',
      shortLabel: 'Anak Asuh',
      category: 'foster',
      source: 'manual',
    });
  }

  // 12. Guardians & Wards (Strictly separated from biological line)
  const guardianRelations: RelativeRelationItem[] = [];
  const wards: RelativeRelationItem[] = [];
  const guardianMembersSet = new Set<string>();

  for (const g of graph.guardianRecords) {
    const typeMeta = GUARDIAN_TYPE_META[g.guardian_type] || GUARDIAN_TYPE_META.family;
    if (g.member_id === memberId) {
      const gm = graph.membersMap.get(g.guardian_member_id);
      if (gm) {
        guardianMembersSet.add(gm.id);
        const sideText =
          g.relationship_side === 'paternal' || g.relationship_side === 'maternal'
            ? ` (${RELATIONSHIP_SIDE_LABELS[g.relationship_side]})`
            : '';
        guardianRelations.push({
          member: gm,
          label: `${typeMeta.label}${sideText}${g.is_active ? '' : ' (Nonaktif)'}`,
          shortLabel: typeMeta.shortLabel,
          side: g.relationship_side,
          category: 'guardian',
          source: 'manual',
          notes: g.notes,
          guardianRecord: g,
        });
      }
    } else if (g.guardian_member_id === memberId) {
      const ward = graph.membersMap.get(g.member_id);
      if (ward) {
        wards.push({
          member: ward,
          label: `Anak / Anggota Perwalian (${typeMeta.label})${g.is_active ? '' : ' · Nonaktif'}`,
          shortLabel: `Perwalian (${typeMeta.shortLabel})`,
          side: g.relationship_side,
          category: 'guardian',
          source: 'manual',
          notes: g.notes,
          guardianRecord: g,
        });
      }
    }
  }
  const guardians = sortMembers(guardianMembersSet);

  // 13. Merge explicit/manual extended, step, grandparent, descendant, and custom relationships
  const otherRelationsMap = new Map<string, RelativeRelationItem>();

  const registerManualExtra = (
    otherMember: FamilyMember,
    type: RelationshipType,
    isReverseDirection: boolean,
    rel: FamilyRelationship
  ) => {
    const side = rel.relationship_side || getRelationshipOption(type).defaultSide;

    // Directional handling for explicit non-core links
    if (!isReverseDirection) {
      // rel: otherMember (source) is [type] of memberId (target)
      switch (type) {
        case 'paternal_uncle':
        case 'paternal_aunt':
          if (!paternalUaMap.has(otherMember.id)) {
            paternalUaMap.set(otherMember.id, {
              member: otherMember,
              label: getRelationshipLabel(type, rel.custom_label, side, otherMember.gender),
              shortLabel: type === 'paternal_aunt' ? 'Bibi (Ayah)' : 'Paman (Ayah)',
              side: 'paternal',
              category: 'extended',
              source: 'manual',
              notes: rel.notes,
            });
          }
          return;
        case 'maternal_uncle':
        case 'maternal_aunt':
          if (!maternalUaMap.has(otherMember.id)) {
            maternalUaMap.set(otherMember.id, {
              member: otherMember,
              label: getRelationshipLabel(type, rel.custom_label, side, otherMember.gender),
              shortLabel: type === 'maternal_aunt' ? 'Bibi (Ibu)' : 'Paman (Ibu)',
              side: 'maternal',
              category: 'extended',
              source: 'manual',
              notes: rel.notes,
            });
          }
          return;
        case 'paternal_grandfather':
        case 'paternal_grandmother':
          paternalGpIds.add(otherMember.id);
          return;
        case 'maternal_grandfather':
        case 'maternal_grandmother':
          maternalGpIds.add(otherMember.id);
          return;
        case 'grandparent':
          if (side === 'paternal') paternalGpIds.add(otherMember.id);
          else if (side === 'maternal') maternalGpIds.add(otherMember.id);
          else otherGpIds.add(otherMember.id);
          return;
        case 'great_grandparent':
          greatGpIds.add(otherMember.id);
          return;
        case 'grandson':
        case 'granddaughter':
        case 'grandchild':
          gcIds.add(otherMember.id);
          return;
        case 'great_grandson':
        case 'great_granddaughter':
        case 'great_grandchild':
          ggcIds.add(otherMember.id);
          return;
        case 'descendant_4th':
          g4Ids.add(otherMember.id);
          return;
        case 'extended_descendant':
          if (!furtherDescendants.some((x) => x.member.id === otherMember.id)) {
            furtherDescendants.push({
              member: otherMember,
              depth: 5,
              label: 'Keturunan Lanjutan',
            });
          }
          return;
        case 'nephew':
        case 'niece':
          if (!nephewNieceMap.has(otherMember.id)) {
            nephewNieceMap.set(otherMember.id, {
              member: otherMember,
              label: getRelationshipLabel(type, rel.custom_label, side, otherMember.gender),
              shortLabel: type === 'niece' ? 'Keponakan Pr' : 'Keponakan Lk',
              side,
              category: 'extended',
              source: 'manual',
              notes: rel.notes,
            });
          }
          return;
        case 'parent_in_law':
        case 'child_in_law':
          if (!inLawMap.has(otherMember.id)) {
            inLawMap.set(otherMember.id, {
              member: otherMember,
              label: getRelationshipLabel(type, rel.custom_label, side, otherMember.gender),
              shortLabel: type === 'parent_in_law' ? 'Mertua' : 'Menantu',
              side,
              category: 'marriage',
              source: 'manual',
              notes: rel.notes,
            });
          }
          return;
        case 'step_father':
        case 'step_mother':
        case 'step_child':
          if (!stepMap.has(otherMember.id)) {
            stepMap.set(otherMember.id, {
              member: otherMember,
              label: getRelationshipLabel(type, rel.custom_label, side, otherMember.gender),
              shortLabel: getRelationshipLabel(type, rel.custom_label, side, otherMember.gender),
              side,
              category: 'step',
              source: 'manual',
              notes: rel.notes,
            });
          }
          return;
        default:
          break;
      }
    } else {
      // Reverse perspective: memberId is [type] of otherMember
      switch (type) {
        case 'paternal_uncle':
        case 'paternal_aunt':
        case 'maternal_uncle':
        case 'maternal_aunt':
          if (!nephewNieceMap.has(otherMember.id)) {
            const lbl =
              otherMember.gender === 'male'
                ? 'Keponakan Laki-laki'
                : otherMember.gender === 'female'
                ? 'Keponakan Perempuan'
                : 'Keponakan';
            nephewNieceMap.set(otherMember.id, {
              member: otherMember,
              label: lbl,
              shortLabel: lbl,
              side: type.startsWith('paternal') ? 'paternal' : 'maternal',
              category: 'extended',
              source: 'manual',
              notes: rel.notes,
            });
          }
          return;
        case 'paternal_grandfather':
        case 'paternal_grandmother':
        case 'maternal_grandfather':
        case 'maternal_grandmother':
        case 'grandparent':
          gcIds.add(otherMember.id);
          return;
        case 'great_grandparent':
          ggcIds.add(otherMember.id);
          return;
        case 'grandson':
        case 'granddaughter':
        case 'grandchild':
          otherGpIds.add(otherMember.id);
          return;
        case 'great_grandson':
        case 'great_granddaughter':
        case 'great_grandchild':
          greatGpIds.add(otherMember.id);
          return;
        case 'nephew':
        case 'niece': {
          const targetMap = side === 'maternal' ? maternalUaMap : paternalUaMap;
          if (!targetMap.has(otherMember.id)) {
            const lbl =
              otherMember.gender === 'female' ? 'Bibi' : 'Paman';
            targetMap.set(otherMember.id, {
              member: otherMember,
              label: side === 'maternal' ? `${lbl} dari pihak Ibu` : side === 'paternal' ? `${lbl} dari pihak Ayah` : lbl,
              shortLabel: lbl,
              side,
              category: 'extended',
              source: 'manual',
              notes: rel.notes,
            });
          }
          return;
        }
        case 'parent_in_law':
          if (!inLawMap.has(otherMember.id)) {
            inLawMap.set(otherMember.id, {
              member: otherMember,
              label: 'Menantu',
              shortLabel: 'Menantu',
              side,
              category: 'marriage',
              source: 'manual',
              notes: rel.notes,
            });
          }
          return;
        case 'child_in_law':
          if (!inLawMap.has(otherMember.id)) {
            inLawMap.set(otherMember.id, {
              member: otherMember,
              label: otherMember.gender === 'male' ? 'Ayah Mertua' : otherMember.gender === 'female' ? 'Ibu Mertua' : 'Mertua',
              shortLabel: 'Mertua',
              side,
              category: 'marriage',
              source: 'manual',
              notes: rel.notes,
            });
          }
          return;
        case 'step_father':
        case 'step_mother':
          if (!stepMap.has(otherMember.id)) {
            stepMap.set(otherMember.id, {
              member: otherMember,
              label: 'Anak Tiri',
              shortLabel: 'Anak Tiri',
              side,
              category: 'step',
              source: 'manual',
              notes: rel.notes,
            });
          }
          return;
        case 'step_child':
          if (!stepMap.has(otherMember.id)) {
            const lbl =
              otherMember.gender === 'female'
                ? 'Ibu Tiri'
                : otherMember.gender === 'male'
                ? 'Ayah Tiri'
                : 'Orang Tua Tiri';
            stepMap.set(otherMember.id, {
              member: otherMember,
              label: lbl,
              shortLabel: lbl,
              side,
              category: 'step',
              source: 'manual',
              notes: rel.notes,
            });
          }
          return;
        default:
          break;
      }
    }

    // Symmetric manual relationships (or fallback extended/custom)
    if (type === 'paternal_cousin') {
      if (!paternalCousinMap.has(otherMember.id)) {
        paternalCousinMap.set(otherMember.id, {
          member: otherMember,
          label: getRelationshipLabel(type, rel.custom_label, 'paternal', otherMember.gender),
          shortLabel: 'Sepupu (Ayah)',
          side: 'paternal',
          category: 'extended',
          source: 'manual',
          notes: rel.notes,
        });
      }
      return;
    }
    if (type === 'maternal_cousin') {
      if (!maternalCousinMap.has(otherMember.id)) {
        maternalCousinMap.set(otherMember.id, {
          member: otherMember,
          label: getRelationshipLabel(type, rel.custom_label, 'maternal', otherMember.gender),
          shortLabel: 'Sepupu (Ibu)',
          side: 'maternal',
          category: 'extended',
          source: 'manual',
          notes: rel.notes,
        });
      }
      return;
    }
    if (type === 'cousin') {
      const targetMap = side === 'maternal' ? maternalCousinMap : paternalCousinMap;
      if (!targetMap.has(otherMember.id)) {
        targetMap.set(otherMember.id, {
          member: otherMember,
          label: getRelationshipLabel(type, rel.custom_label, side, otherMember.gender),
          shortLabel: 'Sepupu',
          side,
          category: 'extended',
          source: 'manual',
          notes: rel.notes,
        });
      }
      return;
    }
    if (type === 'sibling_in_law' || type === 'in_law') {
      if (!inLawMap.has(otherMember.id)) {
        inLawMap.set(otherMember.id, {
          member: otherMember,
          label: getRelationshipLabel(type, rel.custom_label, side, otherMember.gender),
          shortLabel: 'Ipar',
          side,
          category: 'marriage',
          source: 'manual',
          notes: rel.notes,
        });
      }
      return;
    }
    if (type === 'step_sibling') {
      if (!stepMap.has(otherMember.id)) {
        stepMap.set(otherMember.id, {
          member: otherMember,
          label: 'Saudara Tiri',
          shortLabel: 'Saudara Tiri',
          side,
          category: 'step',
          source: 'manual',
          notes: rel.notes,
        });
      }
      return;
    }
    if (type === 'relative' || type === 'distant_family' || type === 'custom') {
      const lbl = getRelationshipLabel(type, rel.custom_label, side, otherMember.gender);
      otherRelationsMap.set(otherMember.id, {
        member: otherMember,
        label: lbl,
        shortLabel: type === 'custom' && rel.custom_label ? rel.custom_label : lbl,
        side,
        category: type === 'custom' ? 'custom' : 'extended',
        source: 'manual',
        notes: rel.notes,
      });
    }
  };

  for (const rel of graph.relationships) {
    const src = rel.source_member_id || rel.person_id;
    const tgt = rel.target_member_id || rel.related_person_id;
    if (tgt === memberId) {
      const other = graph.membersMap.get(src);
      if (other) registerManualExtra(other, rel.relationship_type, false, rel);
    } else if (src === memberId) {
      const other = graph.membersMap.get(tgt);
      if (other) registerManualExtra(other, rel.relationship_type, true, rel);
    }
  }

  const paternalGrandparents = sortMembers(paternalGpIds);
  const maternalGrandparents = sortMembers(maternalGpIds);
  const grandparents = sortMembers(new Set([...paternalGpIds, ...maternalGpIds, ...otherGpIds]));
  const greatGrandparents = sortMembers(greatGpIds);
  const grandchildren = sortMembers(gcIds);
  const greatGrandchildren = sortMembers(ggcIds);
  const fourthGenDescendants = sortMembers(g4Ids);
  const ancestors = sortMembers(ancestorIds);
  const descendants = sortMembers(descendantDepth.keys());

  const paternalUnclesAunts = sortRelationItems(Array.from(paternalUaMap.values()));
  const maternalUnclesAunts = sortRelationItems(Array.from(maternalUaMap.values()));
  const paternalCousins = sortRelationItems(Array.from(paternalCousinMap.values()));
  const maternalCousins = sortRelationItems(Array.from(maternalCousinMap.values()));
  const nephewsNieces = sortRelationItems(Array.from(nephewNieceMap.values()));
  const inLaws = sortRelationItems(Array.from(inLawMap.values()));
  const stepRelations = sortRelationItems(Array.from(stepMap.values()));
  const caregivingRelations = sortRelationItems(Array.from(caregivingMap.values()));
  const otherRelations = sortRelationItems(Array.from(otherRelationsMap.values()));

  // Build exact relation lookup map relative to memberId (for highlighting & card badge on Family Tree)
  const relationByMemberId = new Map<string, RelativeRelationItem>();
  const setRelationIfAbsent = (
    target: FamilyMember,
    label: string,
    shortLabel: string,
    category: RelationshipCategory,
    side: RelationshipSide = 'neutral',
    source: 'auto' | 'manual' = 'auto',
    notes?: string | null,
    guardianRecord?: FamilyGuardian
  ) => {
    if (target.id === memberId) return;
    if (!relationByMemberId.has(target.id)) {
      relationByMemberId.set(target.id, {
        member: target,
        label,
        shortLabel,
        side,
        category,
        source,
        notes,
        guardianRecord,
      });
    }
  };

  if (father) setRelationIfAbsent(father, 'Ayah', 'Ayah', 'biological', 'paternal');
  if (mother) setRelationIfAbsent(mother, 'Ibu', 'Ibu', 'biological', 'maternal');
  for (const np of neutralBioParents) setRelationIfAbsent(np, 'Orang Tua', 'Orang Tua', 'biological');

  for (const { member: sp, marriage } of spouses) {
    const label =
      sp.gender === 'male'
        ? 'Suami'
        : sp.gender === 'female'
        ? 'Istri'
        : marriage
        ? 'Pasangan'
        : 'Pasangan';
    setRelationIfAbsent(sp, label, label, 'marriage');
  }

  for (const c of children) {
    const label =
      c.gender === 'male' ? 'Anak Laki-laki' : c.gender === 'female' ? 'Anak Perempuan' : 'Anak';
    setRelationIfAbsent(c, label, label, 'biological');
  }

  for (const sib of siblings) {
    const isOlder = olderSiblings.some((o) => o.id === sib.id);
    const isYounger = youngerSiblings.some((y) => y.id === sib.id);
    const base =
      sib.gender === 'male'
        ? 'Saudara Laki-laki'
        : sib.gender === 'female'
        ? 'Saudara Perempuan'
        : 'Saudara Kandung';
    const label = isOlder ? `Kakak (${base})` : isYounger ? `Adik (${base})` : base;
    const shortLabel = isOlder ? 'Kakak' : isYounger ? 'Adik' : base;
    setRelationIfAbsent(sib, label, shortLabel, 'biological');
  }

  for (const gp of paternalGrandparents) {
    const lbl = gp.gender === 'female' ? 'Nenek dari pihak Ayah' : 'Kakek dari pihak Ayah';
    setRelationIfAbsent(gp, lbl, gp.gender === 'female' ? 'Nenek (Ayah)' : 'Kakek (Ayah)', 'biological', 'paternal');
  }
  for (const gp of maternalGrandparents) {
    const lbl = gp.gender === 'female' ? 'Nenek dari pihak Ibu' : 'Kakek dari pihak Ibu';
    setRelationIfAbsent(gp, lbl, gp.gender === 'female' ? 'Nenek (Ibu)' : 'Kakek (Ibu)', 'biological', 'maternal');
  }
  for (const gp of grandparents) {
    const lbl = gp.gender === 'female' ? 'Nenek' : 'Kakek';
    setRelationIfAbsent(gp, lbl, lbl, 'biological');
  }
  for (const ggp of greatGrandparents) {
    setRelationIfAbsent(ggp, 'Buyut (Leluhur)', 'Buyut', 'biological');
  }

  for (const gc of grandchildren) {
    const lbl =
      gc.gender === 'male' ? 'Cucu Laki-laki' : gc.gender === 'female' ? 'Cucu Perempuan' : 'Cucu';
    setRelationIfAbsent(gc, lbl, lbl, 'biological');
  }
  for (const ggc of greatGrandchildren) {
    const lbl =
      ggc.gender === 'male' ? 'Cicit Laki-laki' : ggc.gender === 'female' ? 'Cicit Perempuan' : 'Cicit';
    setRelationIfAbsent(ggc, lbl, lbl, 'biological');
  }
  for (const g4 of fourthGenDescendants) {
    setRelationIfAbsent(g4, 'Piut (Generasi Ke-4)', 'Piut', 'biological');
  }
  for (const fd of furtherDescendants) {
    setRelationIfAbsent(fd.member, fd.label, fd.label, 'biological');
  }

  for (const item of [
    ...paternalUnclesAunts,
    ...maternalUnclesAunts,
    ...paternalCousins,
    ...maternalCousins,
    ...nephewsNieces,
    ...inLaws,
    ...stepRelations,
    ...caregivingRelations,
    ...otherRelations,
  ]) {
    setRelationIfAbsent(
      item.member,
      item.label,
      item.shortLabel,
      item.category,
      item.side || 'neutral',
      item.source,
      item.notes
    );
  }

  // Guardian overlay: if someone is ALSO a blood/marriage relative, enrich label so guardian role is clearly visible too
  for (const gr of guardianRelations) {
    const existing = relationByMemberId.get(gr.member.id);
    if (existing) {
      relationByMemberId.set(gr.member.id, {
        ...existing,
        label: `${existing.label} · ${gr.shortLabel}`,
        shortLabel: `${existing.shortLabel} + ${gr.shortLabel}`,
        guardianRecord: gr.guardianRecord,
      });
    } else {
      relationByMemberId.set(gr.member.id, gr);
    }
  }
  for (const w of wards) {
    const existing = relationByMemberId.get(w.member.id);
    if (existing) {
      relationByMemberId.set(w.member.id, {
        ...existing,
        label: `${existing.label} · ${w.shortLabel}`,
        shortLabel: `${existing.shortLabel} + Perwalian`,
        guardianRecord: w.guardianRecord,
      });
    } else {
      relationByMemberId.set(w.member.id, w);
    }
  }

  // Remaining ancestors beyond 3rd generation
  for (const anc of ancestors) {
    setRelationIfAbsent(anc, 'Leluhur', 'Leluhur', 'biological');
  }

  const generation = graph.generations.get(memberId) ?? null;

  return {
    member,
    generation,
    generationLabel: getGenerationLabel(generation, customLabels),
    father,
    mother,
    parents,
    biologicalParents,
    adoptiveParents,
    guardians,
    spouses,
    children,
    sons,
    daughters,
    siblings,
    brothers,
    sisters,
    olderSiblings,
    youngerSiblings,
    grandparents,
    paternalGrandparents,
    maternalGrandparents,
    greatGrandparents,
    grandchildren,
    greatGrandchildren,
    fourthGenDescendants,
    furtherDescendants,
    paternalUnclesAunts,
    maternalUnclesAunts,
    paternalCousins,
    maternalCousins,
    nephewsNieces,
    inLaws,
    stepRelations,
    caregivingRelations,
    guardianRelations,
    wards,
    otherRelations,
    relationByMemberId,
    ancestors,
    descendants,
  };
}

/**
 * Checks if adding biological parentId -> childId would create a cycle.
 * Strictly walks biological parent edges only (guardians never enter this check).
 */
export function wouldCreateParentChildCycle(
  parentId: string,
  childId: string,
  graph: KinshipGraph
): boolean {
  if (parentId === childId) return true;
  const visited = new Set<string>();
  const queue = [parentId];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (curr === childId) return true;
    if (visited.has(curr)) continue;
    visited.add(curr);
    for (const p of graph.bioParentsOf.get(curr) || []) {
      if (!visited.has(p)) queue.push(p);
    }
  }
  return false;
}

export function getAllDescendantIds(memberId: string, graph: KinshipGraph): Set<string> {
  const visited = new Set<string>();
  const queue = Array.from(graph.bioChildrenOf.get(memberId) || []);
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (visited.has(cur)) continue;
    visited.add(cur);
    for (const c of graph.bioChildrenOf.get(cur) || []) {
      if (!visited.has(c)) queue.push(c);
    }
  }
  return visited;
}

export function getMemberMaritalStatusKey(
  memberId: string,
  graph: KinshipGraph
): 'married' | 'recorded_partner' | 'unmarried' | 'divorced' | 'widowed' | 'separated' {
  const spouseIds = graph.spousesOf.get(memberId);
  if (!spouseIds || spouseIds.size === 0) return 'unmarried';
  const memberMarriages = graph.marriagesOf.get(memberId) || [];
  if (memberMarriages.some((m) => m.marriage_status === 'married')) return 'married';
  if (memberMarriages.length > 0) return memberMarriages[0].marriage_status;
  return 'recorded_partner';
}
