export type Gender = 'male' | 'female' | 'other';

export type UserRole = 'admin' | 'kepala_keluarga' | 'anggota' | 'guest_viewer';

export type RelationshipSide = 'paternal' | 'maternal' | 'both' | 'neutral';

export type RelationshipCategory =
  | 'biological'
  | 'marriage'
  | 'adoptive'
  | 'step'
  | 'guardian'
  | 'foster'
  | 'extended'
  | 'custom';

export type GuardianType = 'legal' | 'caregiving' | 'family';

export type RelationshipType =
  | 'father'
  | 'mother'
  | 'parent'
  | 'child'
  | 'son'
  | 'daughter'
  | 'husband'
  | 'wife'
  | 'spouse'
  | 'sibling'
  | 'brother'
  | 'sister'
  | 'older_sibling'
  | 'younger_sibling'
  | 'paternal_uncle'
  | 'paternal_aunt'
  | 'maternal_uncle'
  | 'maternal_aunt'
  | 'paternal_cousin'
  | 'maternal_cousin'
  | 'cousin'
  | 'nephew'
  | 'niece'
  | 'paternal_grandfather'
  | 'paternal_grandmother'
  | 'maternal_grandfather'
  | 'maternal_grandmother'
  | 'grandparent'
  | 'grandchild'
  | 'grandson'
  | 'granddaughter'
  | 'great_grandchild'
  | 'great_grandson'
  | 'great_granddaughter'
  | 'great_grandparent'
  | 'descendant_4th'
  | 'extended_descendant'
  | 'parent_in_law'
  | 'child_in_law'
  | 'sibling_in_law'
  | 'in_law'
  | 'step_father'
  | 'step_mother'
  | 'step_child'
  | 'step_sibling'
  | 'adoptive_parent'
  | 'adoptive_father'
  | 'adoptive_mother'
  | 'adopted_child'
  | 'foster_parent'
  | 'foster_child'
  | 'guardian'
  | 'relative'
  | 'distant_family'
  | 'custom';

export type MarriageStatus = 'married' | 'divorced' | 'widowed' | 'separated';

export type EventType =
  | 'birth'
  | 'marriage'
  | 'childbirth'
  | 'education'
  | 'career'
  | 'relocation'
  | 'reunion'
  | 'death'
  | 'other';

export type GalleryCategory =
  | 'wedding'
  | 'childhood'
  | 'reunion'
  | 'family_portrait'
  | 'archive'
  | 'other';

export type DocumentType =
  | 'birth_certificate'
  | 'marriage_certificate'
  | 'deed'
  | 'letter'
  | 'photo_archive'
  | 'archive'
  | 'other';

export interface Family {
  id: string;
  name: string;
  slug: string | null;
  description: string | null;
  logo_url: string | null;
  head_member_id: string | null;
  head_name: string | null;
  allow_public_read: boolean;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface FamilyGeneration {
  id: string;
  family_id: string;
  generation_number: number;
  label: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface AppUser {
  id: string;
  family_id: string | null;
  member_id: string | null;
  role: 'admin' | 'kepala_keluarga' | 'anggota';
  full_name: string;
  username: string | null;
  email: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AuthUserSession {
  id: string | null;
  role: UserRole;
  full_name: string;
  email: string | null;
  username: string | null;
  family_id: string | null;
  member_id: string | null;
}

export interface FamilyMember {
  id: string;
  family_id: string;
  full_name: string;
  nickname: string | null;
  gender: Gender;
  birth_place: string | null;
  birth_date: string | null;
  death_date: string | null;
  death_place: string | null;
  is_alive: boolean;
  religion: string | null;
  occupation: string | null;
  education: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  biography: string | null;
  life_story: string | null;
  achievements: string | null;
  notes: string | null;
  photo_url: string | null;
  custom_generation?: number | null;
  father_id?: string | null;
  mother_id?: string | null;
  generation_number?: number | null;
  generation_conflict?: boolean;
  generation_conflict_note?: string | null;
  marital_status?: string;
  created_at: string;
  updated_at: string;
}

export interface FamilyRelationship {
  id: string;
  family_id: string;
  person_id: string;
  related_person_id: string;
  source_member_id?: string | null;
  target_member_id?: string | null;
  relationship_type: RelationshipType;
  relationship_side?: RelationshipSide | null;
  relationship_category?: RelationshipCategory;
  custom_label?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  notes: string | null;
  created_at: string;
  updated_at?: string;
}

export interface FamilyGuardian {
  id: string;
  family_id: string;
  member_id: string;
  guardian_member_id: string;
  guardian_type: GuardianType;
  relationship_side: RelationshipSide | null;
  start_date: string | null;
  end_date: string | null;
  is_active: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface FamilyMarriage {
  id: string;
  family_id: string;
  person_one_id: string;
  person_two_id: string;
  marriage_date: string | null;
  divorce_date: string | null;
  marriage_status: MarriageStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface FamilyEvent {
  id: string;
  family_id: string;
  title: string;
  description: string | null;
  event_date: string;
  event_type: EventType;
  location: string | null;
  created_at: string;
  updated_at: string;
  member_ids?: string[];
}

export interface FamilyEventMember {
  id: string;
  family_id: string;
  event_id: string;
  member_id: string;
  created_at: string;
}

export interface FamilyGalleryItem {
  id: string;
  family_id: string;
  title: string;
  description: string | null;
  image_url: string;
  category: GalleryCategory;
  event_date: string | null;
  uploaded_at: string;
  member_ids?: string[];
}

export interface FamilyGalleryMember {
  id: string;
  family_id: string;
  gallery_id: string;
  member_id: string;
}

export interface FamilyDocument {
  id: string;
  family_id: string;
  member_id: string | null;
  document_name: string;
  document_type: DocumentType;
  file_url: string;
  file_size: number | null;
  notes: string | null;
  created_at: string;
}

export interface FamilySettings {
  id: string;
  family_id: string;
  family_name: string;
  description: string | null;
  logo_url: string | null;
  generation_labels: Record<string, string>;
  access_mode: 'public' | 'private';
  created_at: string;
  updated_at: string;
}

export interface FamilyActivityLog {
  id: string;
  family_id: string;
  actor_name?: string | null;
  action_type: 'create' | 'update' | 'delete';
  entity_type:
    | 'member'
    | 'relationship'
    | 'guardian'
    | 'marriage'
    | 'event'
    | 'gallery'
    | 'document'
    | 'settings';
  entity_id: string | null;
  description: string;
  created_at: string;
}

export interface RelativeRelationItem {
  member: FamilyMember;
  label: string;
  shortLabel: string;
  side?: RelationshipSide | null;
  category: RelationshipCategory;
  source: 'auto' | 'manual';
  notes?: string | null;
  guardianRecord?: FamilyGuardian;
}

export interface MemberKinship {
  member: FamilyMember;
  generation: number | null;
  generationLabel: string;
  father: FamilyMember | null;
  mother: FamilyMember | null;
  parents: FamilyMember[];
  biologicalParents: FamilyMember[];
  adoptiveParents: FamilyMember[];
  guardians: FamilyMember[];
  spouses: Array<{ member: FamilyMember; marriage: FamilyMarriage | null }>;
  children: FamilyMember[];
  sons: FamilyMember[];
  daughters: FamilyMember[];
  siblings: FamilyMember[];
  brothers: FamilyMember[];
  sisters: FamilyMember[];
  olderSiblings: FamilyMember[];
  youngerSiblings: FamilyMember[];
  grandparents: FamilyMember[];
  paternalGrandparents: FamilyMember[];
  maternalGrandparents: FamilyMember[];
  greatGrandparents: FamilyMember[];
  grandchildren: FamilyMember[];
  greatGrandchildren: FamilyMember[];
  fourthGenDescendants: FamilyMember[];
  furtherDescendants: Array<{ member: FamilyMember; depth: number; label: string }>;
  paternalUnclesAunts: RelativeRelationItem[];
  maternalUnclesAunts: RelativeRelationItem[];
  paternalCousins: RelativeRelationItem[];
  maternalCousins: RelativeRelationItem[];
  nephewsNieces: RelativeRelationItem[];
  inLaws: RelativeRelationItem[];
  stepRelations: RelativeRelationItem[];
  caregivingRelations: RelativeRelationItem[];
  guardianRelations: RelativeRelationItem[];
  wards: RelativeRelationItem[];
  otherRelations: RelativeRelationItem[];
  relationByMemberId: Map<string, RelativeRelationItem>;
  ancestors: FamilyMember[];
  descendants: FamilyMember[];
}

export type TreeViewMode = 'full' | 'ancestors' | 'descendants' | 'couple' | 'generation';

export type NavSection =
  | 'dashboard'
  | 'tree'
  | 'members'
  | 'relationships'
  | 'generations'
  | 'gallery'
  | 'timeline'
  | 'settings'
  | 'admin';
