export type Gender = 'male' | 'female' | 'other';

export type RelationshipType =
  | 'father'
  | 'mother'
  | 'parent'
  | 'child'
  | 'husband'
  | 'wife'
  | 'spouse'
  | 'sibling'
  | 'adoptive_parent'
  | 'adopted_child'
  | 'guardian';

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

export interface FamilyMember {
  id: string;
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
  custom_generation: number | null;
  created_at: string;
  updated_at: string;
}

export interface FamilyRelationship {
  id: string;
  person_id: string;
  related_person_id: string;
  relationship_type: RelationshipType;
  notes: string | null;
  created_at: string;
}

export interface FamilyMarriage {
  id: string;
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
  event_id: string;
  member_id: string;
  created_at: string;
}

export interface FamilyGalleryItem {
  id: string;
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
  gallery_id: string;
  member_id: string;
}

export interface FamilyDocument {
  id: string;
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
  action_type: 'create' | 'update' | 'delete';
  entity_type: 'member' | 'relationship' | 'marriage' | 'event' | 'gallery' | 'document' | 'settings';
  entity_id: string | null;
  description: string;
  created_at: string;
}

export interface MemberKinship {
  member: FamilyMember;
  generation: number | null;
  generationLabel: string;
  father: FamilyMember | null;
  mother: FamilyMember | null;
  parents: FamilyMember[];
  adoptiveParents: FamilyMember[];
  guardians: FamilyMember[];
  spouses: Array<{ member: FamilyMember; marriage: FamilyMarriage | null }>;
  children: FamilyMember[];
  siblings: FamilyMember[];
  grandparents: FamilyMember[];
  grandchildren: FamilyMember[];
  greatGrandchildren: FamilyMember[];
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
  | 'settings';
