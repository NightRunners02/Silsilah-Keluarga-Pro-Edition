import { Crown, Heart } from 'lucide-react';
import { FamilyTree } from '../components/family-tree/FamilyTree';
import type { ThemeMode } from '../hooks/useTheme';
import type { FamilyMarriage, FamilyMember, FamilySettings } from '../types/family';
import type { KinshipGraph } from '../utils/kinship';

interface FamilyTreePageProps {
  familyId: string | null;
  canEdit: boolean;
  currentUserMemberId?: string | null;
  theme: ThemeMode;
  members: FamilyMember[];
  marriages: FamilyMarriage[];
  settings: FamilySettings | null;
  headMemberId?: string | null;
  headName?: string | null;
  graph: KinshipGraph;
  initialFocusMemberId: string | null;
  onOpenFullProfile: (memberId: string) => void;
  onQuickAddRelation: (
    role: 'child' | 'father' | 'mother' | 'spouse',
    target: FamilyMember
  ) => void;
  onAddFirstMember: () => void;
  onMemberUpdated: (member: FamilyMember) => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export function FamilyTreePage({
  familyId,
  canEdit,
  currentUserMemberId = null,
  theme,
  members,
  marriages,
  settings,
  headMemberId = null,
  headName = null,
  graph,
  initialFocusMemberId,
  onOpenFullProfile,
  onQuickAddRelation,
  onAddFirstMember,
  onMemberUpdated,
  onNotify,
}: FamilyTreePageProps) {
  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
            Pohon Silsilah Keluarga Interaktif
          </h2>
          <p className="text-xs text-[#526058] dark:text-[#9CB0A4]">
            {canEdit
              ? 'Telusuri seluruh generasi, klik kartu untuk menyorot garis keturunan, dan klik dua kali atau ikon (ⓘ) untuk profil serta pengelolaan relasi.'
              : 'Telusuri seluruh generasi, klik kartu untuk menyorot garis keturunan, dan klik dua kali atau ikon (ⓘ) untuk melihat profil lengkap.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#526058] dark:text-[#9CB0A4]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#1B3B2B] dark:bg-[#3B8662]" />
            Laki-laki
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#7A5C43] dark:bg-[#B98D68]" />
            Perempuan
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Crown className="h-3.5 w-3.5 text-[#B07A22] dark:text-[#F0CB8B]" />
            Kepala Keluarga
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Heart className="h-3 w-3 text-[#B4384D] dark:text-[#F49AA9]" />
            Pasangan
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-4 border-t-2 border-[#5E7266] dark:border-[#6F8B7B]" />
            Biologis
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-4 border-t-2 border-dashed border-[#B6783A] dark:border-[#D49A5A]" />
            Angkat / Asuh / Tiri
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-4 border-t-2 border-dotted border-[#2563EB] dark:border-[#60A5FA]" />
            Wali
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#7E7A72]" />
            Wafat
          </span>
        </div>
      </div>

      <FamilyTree
        familyId={familyId}
        canEdit={canEdit}
        currentUserMemberId={currentUserMemberId}
        theme={theme}
        members={members}
        marriages={marriages}
        graph={graph}
        familyName={settings?.family_name || 'Silsilah Keluarga'}
        headMemberId={headMemberId}
        headName={headName}
        customLabels={settings?.generation_labels}
        initialFocusMemberId={initialFocusMemberId}
        onOpenFullProfile={onOpenFullProfile}
        onQuickAddRelation={onQuickAddRelation}
        onAddFirstMember={onAddFirstMember}
        onMemberUpdated={onMemberUpdated}
        onNotify={onNotify}
      />
    </div>
  );
}
