import type {
  FamilyMarriage,
  FamilyMember,
  FamilyRelationship,
  MemberKinship,
} from '../types/family';

export const DEFAULT_GENERATION_LABELS: Record<string, string> = {
  '1': 'Buyut / Leluhur',
  '2': 'Kakek & Nenek',
  '3': 'Ayah & Ibu',
  '4': 'Anak',
  '5': 'Cucu',
  '6': 'Cicit',
};

const PARENT_REL_TYPES = new Set(['parent', 'father', 'mother', 'adoptive_parent', 'guardian']);
const BIO_PARENT_REL_TYPES = new Set(['parent', 'father', 'mother']);
const SPOUSE_REL_TYPES = new Set(['spouse', 'husband', 'wife']);

export interface KinshipGraph {
  membersMap: Map<string, FamilyMember>;
  parentsOf: Map<string, Set<string>>;
  bioParentsOf: Map<string, Set<string>>;
  adoptiveParentsOf: Map<string, Set<string>>;
  guardiansOf: Map<string, Set<string>>;
  childrenOf: Map<string, Set<string>>;
  spousesOf: Map<string, Set<string>>;
  explicitSiblingsOf: Map<string, Set<string>>;
  marriagesOf: Map<string, FamilyMarriage[]>;
  generations: Map<string, number | null>;
}

export function buildKinshipGraph(
  members: FamilyMember[],
  relationships: FamilyRelationship[],
  marriages: FamilyMarriage[]
): KinshipGraph {
  const membersMap = new Map<string, FamilyMember>();
  const parentsOf = new Map<string, Set<string>>();
  const bioParentsOf = new Map<string, Set<string>>();
  const adoptiveParentsOf = new Map<string, Set<string>>();
  const guardiansOf = new Map<string, Set<string>>();
  const childrenOf = new Map<string, Set<string>>();
  const spousesOf = new Map<string, Set<string>>();
  const explicitSiblingsOf = new Map<string, Set<string>>();
  const marriagesOf = new Map<string, FamilyMarriage[]>();

  for (const m of members) {
    membersMap.set(m.id, m);
    parentsOf.set(m.id, new Set());
    bioParentsOf.set(m.id, new Set());
    adoptiveParentsOf.set(m.id, new Set());
    guardiansOf.set(m.id, new Set());
    childrenOf.set(m.id, new Set());
    spousesOf.set(m.id, new Set());
    explicitSiblingsOf.set(m.id, new Set());
    marriagesOf.set(m.id, []);
  }

  const addParentChild = (parentId: string, childId: string, relType: string) => {
    if (!membersMap.has(parentId) || !membersMap.has(childId) || parentId === childId) return;
    parentsOf.get(childId)!.add(parentId);
    childrenOf.get(parentId)!.add(childId);
    if (relType === 'adoptive_parent' || relType === 'adopted_child') {
      adoptiveParentsOf.get(childId)!.add(parentId);
    } else if (relType === 'guardian') {
      guardiansOf.get(childId)!.add(parentId);
    } else {
      bioParentsOf.get(childId)!.add(parentId);
    }
  };

  for (const rel of relationships) {
    const { person_id, related_person_id, relationship_type } = rel;
    if (!membersMap.has(person_id) || !membersMap.has(related_person_id)) continue;

    if (PARENT_REL_TYPES.has(relationship_type)) {
      addParentChild(person_id, related_person_id, relationship_type);
    } else if (relationship_type === 'child' || relationship_type === 'adopted_child') {
      addParentChild(related_person_id, person_id, relationship_type);
    } else if (SPOUSE_REL_TYPES.has(relationship_type)) {
      spousesOf.get(person_id)!.add(related_person_id);
      spousesOf.get(related_person_id)!.add(person_id);
    } else if (relationship_type === 'sibling') {
      explicitSiblingsOf.get(person_id)!.add(related_person_id);
      explicitSiblingsOf.get(related_person_id)!.add(person_id);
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

  const generations = computeGenerations(members, parentsOf, childrenOf, spousesOf);

  return {
    membersMap,
    parentsOf,
    bioParentsOf,
    adoptiveParentsOf,
    guardiansOf,
    childrenOf,
    spousesOf,
    explicitSiblingsOf,
    marriagesOf,
    generations,
  };
}

/**
 * Computes generation index (1-based) across connected components while keeping
 * spouses aligned on the same generation level and handling incomplete branches cleanly.
 */
function computeGenerations(
  members: FamilyMember[],
  parentsOf: Map<string, Set<string>>,
  childrenOf: Map<string, Set<string>>,
  spousesOf: Map<string, Set<string>>
): Map<string, number | null> {
  const result = new Map<string, number | null>();
  if (members.length === 0) return result;

  // Build connected components across parent, child, and spouse links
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
        ...(parentsOf.get(curr) || []),
        ...(childrenOf.get(curr) || []),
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
    const hasAnyRelation = comp.some(
      (id) =>
        (parentsOf.get(id)?.size || 0) > 0 ||
        (childrenOf.get(id)?.size || 0) > 0 ||
        (spousesOf.get(id)?.size || 0) > 0
    );

    if (!hasAnyRelation) {
      // Isolated member with unknown ancestry: respect custom_generation if specified, else null
      for (const id of comp) {
        const member = members.find((x) => x.id === id);
        result.set(id, member?.custom_generation ?? null);
      }
      continue;
    }

    // Assign relative offsets via BFS longest-path relaxation inside component
    const level = new Map<string, number>();
    const roots = comp.filter((id) => (parentsOf.get(id)?.size || 0) === 0);
    const seed = roots[0] || comp[0];
    level.set(seed, 0);

    // Relax edges up to comp.length * 2 times for DAG + spouse alignment
    let changed = true;
    let iter = 0;
    const maxIter = comp.length * 4 + 4;
    while (changed && iter < maxIter) {
      changed = false;
      iter += 1;
      for (const id of comp) {
        const currLevel = level.get(id);
        if (currLevel === undefined) continue;

        for (const childId of childrenOf.get(id) || []) {
          const target = currLevel + 1;
          const prev = level.get(childId);
          if (prev === undefined || target > prev) {
            level.set(childId, target);
            changed = true;
          }
        }
        for (const parentId of parentsOf.get(id) || []) {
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

    // Normalize component min level to 1 (unless custom_generation anchors exist)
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

  const parents = sortMembers(graph.parentsOf.get(memberId) || []);
  const bioParents = sortMembers(graph.bioParentsOf.get(memberId) || []);
  const adoptiveParents = sortMembers(graph.adoptiveParentsOf.get(memberId) || []);
  const guardians = sortMembers(graph.guardiansOf.get(memberId) || []);

  const father =
    bioParents.find((p) => p.gender === 'male') ||
    parents.find((p) => p.gender === 'male') ||
    null;
  const mother =
    bioParents.find((p) => p.gender === 'female') ||
    parents.find((p) => p.gender === 'female') ||
    null;

  const children = sortMembers(graph.childrenOf.get(memberId) || []);

  // Derive siblings from shared parents + explicit sibling links
  const siblingIds = new Set<string>(graph.explicitSiblingsOf.get(memberId) || []);
  for (const pId of graph.parentsOf.get(memberId) || []) {
    for (const cId of graph.childrenOf.get(pId) || []) {
      if (cId !== memberId) siblingIds.add(cId);
    }
  }
  const siblings = sortMembers(siblingIds);

  // Spouses & marriage records (deduplicated per partner pair)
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

  // Grandparents (parents of parents)
  const gpIds = new Set<string>();
  for (const p of parents) {
    for (const gp of graph.parentsOf.get(p.id) || []) {
      gpIds.add(gp);
    }
  }
  const grandparents = sortMembers(gpIds);

  // Grandchildren (children of children)
  const gcIds = new Set<string>();
  for (const c of children) {
    for (const gc of graph.childrenOf.get(c.id) || []) {
      gcIds.add(gc);
    }
  }
  const grandchildren = sortMembers(gcIds);

  // Great-grandchildren
  const ggcIds = new Set<string>();
  for (const gc of grandchildren) {
    for (const ggc of graph.childrenOf.get(gc.id) || []) {
      ggcIds.add(ggc);
    }
  }
  const greatGrandchildren = sortMembers(ggcIds);

  // All Ancestors (BFS upward)
  const ancestorIds = new Set<string>();
  const ancQueue = [...(graph.parentsOf.get(memberId) || [])];
  while (ancQueue.length > 0) {
    const id = ancQueue.shift()!;
    if (ancestorIds.has(id)) continue;
    ancestorIds.add(id);
    for (const p of graph.parentsOf.get(id) || []) {
      if (!ancestorIds.has(p)) ancQueue.push(p);
    }
  }
  const ancestors = sortMembers(ancestorIds);

  // All Descendants (BFS downward)
  const descendantIds = new Set<string>();
  const descQueue = [...(graph.childrenOf.get(memberId) || [])];
  while (descQueue.length > 0) {
    const id = descQueue.shift()!;
    if (descendantIds.has(id)) continue;
    descendantIds.add(id);
    for (const c of graph.childrenOf.get(id) || []) {
      if (!descendantIds.has(c)) descQueue.push(c);
    }
  }
  const descendants = sortMembers(descendantIds);

  const generation = graph.generations.get(memberId) ?? null;

  return {
    member,
    generation,
    generationLabel: getGenerationLabel(generation, customLabels),
    father,
    mother,
    parents,
    adoptiveParents,
    guardians,
    spouses,
    children,
    siblings,
    grandparents,
    grandchildren,
    greatGrandchildren,
    ancestors,
    descendants,
  };
}

/**
 * Checks if adding parentId -> childId would create a cycle.
 */
export function wouldCreateParentChildCycle(
  parentId: string,
  childId: string,
  graph: KinshipGraph
): boolean {
  if (parentId === childId) return true;
  // Walk upward from parentId: if we ever reach childId, adding parentId -> childId creates a cycle
  const visited = new Set<string>();
  const queue = [parentId];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (curr === childId) return true;
    if (visited.has(curr)) continue;
    visited.add(curr);
    for (const p of graph.parentsOf.get(curr) || []) {
      if (!visited.has(p)) queue.push(p);
    }
  }
  return false;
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
