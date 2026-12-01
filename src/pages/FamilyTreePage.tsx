import { FamilyTree } from '../components/family-tree/FamilyTree';
import type { FamilyMarriage, FamilyMember, FamilySettings } from '../types/family';
import type { KinshipGraph } from '../utils/kinship';

interface FamilyTreePageProps {
  members: FamilyMember[];
  marriages: FamilyMarriage[];
  settings: FamilySettings | null;
  graph: KinshipGraph;
  initialFocusMemberId: string | null;
  onOpenFullProfile: (memberId: string) => void;
  onQuickAddRelation: (
    role: 'child' | 'father' | 'mother' | 'spouse',
    target: FamilyMember
  ) => void;
  onAddFirstMember: () => void;
  onDataChanged: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export function FamilyTreePage({
  members,
  marriages,
  settings,
  graph,
  initialFocusMemberId,
  onOpenFullProfile,
  onQuickAddRelation,
  onAddFirstMember,
  onDataChanged,
  onNotify,
}: FamilyTreePageProps) {
  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl font-semibold text-[#1B3B2B]">
            Pohon Silsilah Keluarga Interaktif
          </h2>
          <p className="text-xs text-[#526058]">
            Telusuri seluruh generasi, sorot garis keturunan, dan klik ikon informasi (ⓘ) pada setiap kartu untuk profil lengkap maupun edit langsung.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs text-[#526058]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#1B3B2B]" />
            Laki-laki
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#7A5C43]" />
            Perempuan
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#7E7A72]" />
            Telah Meninggal
          </span>
        </div>
      </div>

      <FamilyTree
        members={members}
        marriages={marriages}
        graph={graph}
        familyName={settings?.family_name || 'Silsilah Keluarga'}
        customLabels={settings?.generation_labels}
        initialFocusMemberId={initialFocusMemberId}
        onOpenFullProfile={onOpenFullProfile}
        onQuickAddRelation={onQuickAddRelation}
        onAddFirstMember={onAddFirstMember}
        onDataChanged={onDataChanged}
        onNotify={onNotify}
      />
    </div>
  );
}
