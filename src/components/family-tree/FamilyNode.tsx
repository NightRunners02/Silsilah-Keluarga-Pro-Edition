import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { ChevronDown, ChevronRight, Crown, Info, Shield } from 'lucide-react';
import { memo, useEffect, useState } from 'react';
import { resolveFamilyCardAppearance } from '../../utils/cardTheme';
import { getInitials, getYearFromDate, isSafeHttpUrl } from '../../utils/formatters';
import type { FamilyNodeData, MarriageHubNodeData } from '../../utils/treeLayout';
import {
  getMaritalVisualMeta,
  LifeStatusBadge,
  MaritalStatusBadge,
} from '../common/StatusBadge';

function FamilyNodeComponent({ data }: NodeProps<Node<FamilyNodeData>>) {
  const {
    member,
    generation,
    isFamilyHead,
    maritalStatus,
    isSelected,
    isHighlighted,
    isDimmed,
    isCollapsed,
    hasChildren,
    childrenCount,
    guardiansCount,
    relationToSelected,
    onOpenInfo,
    onToggleCollapse,
  } = data;

  const [photoBroken, setPhotoBroken] = useState(false);

  useEffect(() => {
    setPhotoBroken(false);
  }, [member.photo_url]);

  const birthYear = getYearFromDate(member.birth_date);
  const deathYear = getYearFromDate(member.death_date);
  const yearRange = birthYear
    ? member.is_alive
      ? `Lahir ${birthYear}`
      : `${birthYear} - ${deathYear || '?'}`
    : member.is_alive
    ? 'Tahun lahir -'
    : `Wafat ${deathYear || '-'}`;

  const appearance = resolveFamilyCardAppearance({
    member,
    isFamilyHead,
    photoBroken,
  });

  const avatarTint = !member.is_alive
    ? 'bg-[#6F6B64] text-[#F8F6F1]'
    : member.gender === 'female'
    ? 'bg-[#7A5C43] text-white'
    : 'bg-[#1B3B2B] text-white dark:bg-[#2E5D46]';

  const genderMarker =
    member.gender === 'female' ? 'Perempuan' : member.gender === 'male' ? 'Laki-laki' : 'Lainnya';

  const onPhoto = appearance.hasPhotoBackground;

  const relationToneClass = (() => {
    if (!relationToSelected) return '';
    if (relationToSelected.category === 'guardian') {
      return onPhoto
        ? 'border-t border-[#93C5FD]/40 bg-[#1E3A8A]/75 text-[#DBEAFE]'
        : 'border-t border-[#BFDBFE] bg-[#EFF6FF] text-[#1E40AF] dark:border-[#2C4E73] dark:bg-[#142233] dark:text-[#93C5FD]';
    }
    if (
      relationToSelected.category === 'adoptive' ||
      relationToSelected.category === 'foster' ||
      relationToSelected.category === 'step'
    ) {
      return onPhoto
        ? 'border-t border-[#FCD34D]/35 bg-[#78350F]/75 text-[#FEF3C7]'
        : 'border-t border-[#E7CFA7] bg-[#FBF4E6] text-[#8A5316] dark:border-[#5C4422] dark:bg-[#2B2112] dark:text-[#ECC787]';
    }
    if (relationToSelected.category === 'marriage') {
      return onPhoto
        ? 'border-t border-[#F9A8D4]/35 bg-[#831843]/70 text-[#FCE7F3]'
        : 'border-t border-[#E8CFD4] bg-[#FDF4F6] text-[#9D2B42] dark:border-[#5B2E39] dark:bg-[#2B171C] dark:text-[#F4A6B4]';
    }
    return onPhoto
      ? 'border-t border-[#6EE7B7]/35 bg-[#1B3B2B]/85 text-[#D1FAE5]'
      : 'border-t border-[#CBE0D2] bg-[#EDF7F1] text-[#1B3B2B] dark:border-[#2F5740] dark:bg-[#172B20] dark:text-[#96D9B4]';
  })();

  return (
    <div
      className={`group relative w-[264px] min-h-[138px] cursor-pointer overflow-hidden rounded-xl border transition-all duration-150 ${
        onPhoto ? 'text-white' : appearance.gradientClass
      } ${appearance.borderClass} ${
        isSelected
          ? 'ring-2 ring-[#1B3B2B] ring-offset-2 ring-offset-[#F8F6F1] shadow-md dark:ring-[#7AC49A] dark:ring-offset-[#0D1511]'
          : isHighlighted
          ? 'ring-2 ring-[#7A5C43]/65 shadow-sm dark:ring-[#D1AA89]/65'
          : 'shadow-xs hover:border-[#1B3B2B]/60 hover:shadow-sm dark:hover:border-[#7AC49A]/60'
      } ${isDimmed ? 'opacity-30' : 'opacity-100'}`}
    >
      {/* Automatic Member Profile Photo Background (cover + center) with Dark Contrast Gradient Overlay */}
      {onPhoto && appearance.backgroundPhotoUrl && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <img
            src={appearance.backgroundPhotoUrl}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setPhotoBroken(true)}
            className={`h-full w-full object-cover object-center ${
              !member.is_alive ? 'grayscale-[45%]' : ''
            }`}
          />
          <div className={`absolute inset-0 ${appearance.photoOverlayClass}`} />
        </div>
      )}

      <Handle
        id="top"
        type="target"
        position={Position.Top}
        className="!z-20 !h-2.5 !w-2.5 !border-white !bg-[#1B3B2B] dark:!border-[#16231C] dark:!bg-[#7AC49A]"
      />
      <Handle
        id="left"
        type="target"
        position={Position.Left}
        className="!z-20 !h-2.5 !w-2.5 !border-white !bg-[#7A5C43] dark:!border-[#16231C] dark:!bg-[#D1AA89]"
      />
      <Handle
        id="right"
        type="source"
        position={Position.Right}
        className="!z-20 !h-2.5 !w-2.5 !border-white !bg-[#7A5C43] dark:!border-[#16231C] dark:!bg-[#D1AA89]"
      />
      <Handle
        id="bottom"
        type="source"
        position={Position.Bottom}
        className="!z-20 !h-2.5 !w-2.5 !border-white !bg-[#1B3B2B] dark:!border-[#16231C] dark:!bg-[#7AC49A]"
      />

      <div className="relative z-10 flex h-full flex-col justify-between">
        <div>
          {/* Top Role / Gender Gradient Bar */}
          <div className={`h-1.5 w-full ${appearance.topAccentClass}`} />

          {/* Header Row: Metadata + Kepala Badge + Guardian Indicator + Collapse + Info Icon */}
          <div
            className={`flex items-center justify-between gap-1.5 border-b px-3 py-1.5 ${
              onPhoto ? 'border-white/15' : 'border-black/8 dark:border-white/10'
            }`}
          >
            <div className="flex min-w-0 items-center gap-1.5">
              <span
                className={`truncate text-[11px] font-medium tabular-nums ${
                  onPhoto ? 'text-[#E3ECE7]' : 'text-[#526058] dark:text-[#A5B8AD]'
                }`}
              >
                {generation ? `Gen ${generation}` : 'Gen -'} · {genderMarker}
              </span>
              {isFamilyHead && (
                <span
                  title="Kepala Keluarga"
                  className={`inline-flex shrink-0 items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                    onPhoto
                      ? 'border border-[#DFB05A]/45 bg-black/50 text-[#F8D994]'
                      : 'bg-[#FBF2E0]/95 text-[#8A5A12] dark:bg-[#332714]/90 dark:text-[#F0CB8B]'
                  }`}
                >
                  <Crown className="h-2.5 w-2.5" />
                  <span>Kepala</span>
                </span>
              )}
              {guardiansCount > 0 && (
                <span
                  title={`Memiliki ${guardiansCount} wali tercatat`}
                  className={`inline-flex shrink-0 items-center gap-0.5 rounded px-1 py-0.5 text-[9.5px] font-semibold tabular-nums ${
                    onPhoto
                      ? 'border border-[#93C5FD]/45 bg-[#1E3A8A]/65 text-[#DBEAFE]'
                      : 'border border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8] dark:border-[#2C4E73] dark:bg-[#142233] dark:text-[#93C5FD]'
                  }`}
                >
                  <Shield className="h-2.5 w-2.5" />
                </span>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {hasChildren && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleCollapse(member.id);
                  }}
                  title={isCollapsed ? 'Tampilkan cabang keturunan' : 'Lipat cabang keturunan'}
                  className={`nodrag nopan inline-flex h-6 items-center gap-0.5 rounded-md border px-1.5 text-[10.5px] font-semibold transition-colors tabular-nums ${
                    onPhoto
                      ? 'border-white/25 bg-black/45 text-white hover:bg-black/65 backdrop-blur-2xs'
                      : 'border-black/10 bg-white/85 text-[#1B3B2B] hover:bg-[#ECE7DD] dark:border-white/15 dark:bg-[#1D2D24]/90 dark:text-[#B9DEC9] dark:hover:bg-[#2A3F33]'
                  }`}
                >
                  {isCollapsed ? (
                    <ChevronRight className="h-3 w-3" />
                  ) : (
                    <ChevronDown className="h-3 w-3" />
                  )}
                  <span>{childrenCount}</span>
                </button>
              )}

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenInfo(member.id);
                }}
                title={`Lihat informasi lengkap ${member.full_name}`}
                aria-label={`Informasi lengkap ${member.full_name}`}
                className={`nodrag nopan inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors focus-visible:outline-2 ${
                  onPhoto
                    ? 'border-white/25 bg-black/45 text-white hover:border-white/60 hover:bg-black/70 focus-visible:outline-white backdrop-blur-2xs'
                    : 'border-[#DCD5C9] bg-white/95 text-[#1B3B2B] hover:border-[#1B3B2B] hover:bg-[#1B3B2B] hover:text-white focus-visible:outline-[#1B3B2B] dark:border-[#324A3C] dark:bg-[#1D2D24]/95 dark:text-[#9EDBBA] dark:hover:border-[#7AC49A] dark:hover:bg-[#2E5D46]'
                }`}
              >
                <Info className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Main Card Identity Row */}
          <div className="flex items-center gap-3 px-3 pt-2.5 pb-2">
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border shadow-2xs ${
                onPhoto ? 'border-white/30 ring-1 ring-black/25' : 'border-black/12 dark:border-white/15'
              } ${avatarTint} ${!member.is_alive ? 'grayscale-[40%]' : ''}`}
            >
              {!photoBroken && isSafeHttpUrl(member.photo_url) ? (
                <img
                  src={member.photo_url!}
                  alt={member.full_name}
                  referrerPolicy="no-referrer"
                  onError={() => setPhotoBroken(true)}
                  className="h-full w-full object-cover object-center"
                />
              ) : (
                <span className="font-serif text-sm font-semibold">{getInitials(member.full_name)}</span>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <p
                className={`truncate text-[13.5px] font-semibold leading-snug ${
                  onPhoto ? 'text-white drop-shadow-2xs' : 'text-[#152019] dark:text-[#F2F6F4]'
                }`}
              >
                {member.full_name}
              </p>
              <p
                className={`mt-0.5 truncate text-[11px] font-medium tabular-nums ${
                  onPhoto ? 'text-[#DCE5E0]' : 'text-[#526058] dark:text-[#A5B8AD]'
                }`}
              >
                {member.nickname ? `"${member.nickname}" · ` : ''}
                {yearRange}
              </p>
            </div>
          </div>

          {/* Compact Status Row */}
          <div className="flex items-center gap-1.5 px-3 pb-2.5">
            <LifeStatusBadge isAlive={member.is_alive} compact onDarkSurface={onPhoto} />
            <MaritalStatusBadge status={maritalStatus} compact onDarkSurface={onPhoto} />
          </div>
        </div>

        {/* Exact Kinship Label Relative to Currently Selected Member */}
        {relationToSelected && (
          <div className={`px-3 py-1.5 text-[10.5px] font-semibold leading-tight ${relationToneClass}`}>
            <span className="block truncate">Hubungan: {relationToSelected.label}</span>
          </div>
        )}
      </div>
    </div>
  );
}

function MarriageHubComponent({ data }: NodeProps<Node<MarriageHubNodeData>>) {
  const meta = getMaritalVisualMeta(data.status);
  const Icon = meta.Icon;

  return (
    <div
      title={`Ikatan Pasangan: ${data.statusLabel}`}
      className={`relative flex h-[22px] w-[22px] items-center justify-center rounded-full border shadow-xs transition-opacity ${
        meta.badgeClass
      } ${data.isHighlighted ? 'ring-2 ring-[#7A5C43]/50 scale-110' : ''} ${
        data.isDimmed ? 'opacity-30' : 'opacity-100'
      }`}
    >
      <Handle
        id="left"
        type="target"
        position={Position.Left}
        className="!h-1.5 !w-1.5 !border-0 !bg-transparent"
      />
      <Handle
        id="right"
        type="source"
        position={Position.Right}
        className="!h-1.5 !w-1.5 !border-0 !bg-transparent"
      />
      <Handle
        id="bottom"
        type="source"
        position={Position.Bottom}
        className="!h-1.5 !w-1.5 !border-0 !bg-transparent"
      />
      <Icon className={`h-3 w-3 ${meta.iconClass}`} />
      <span className="pointer-events-none absolute -top-5 whitespace-nowrap rounded border border-[#E2D8C8] bg-white/95 px-1.5 py-0.5 text-[9px] font-semibold text-[#5B4735] shadow-2xs dark:border-[#324A3C] dark:bg-[#18261F]/95 dark:text-[#DFC1A3]">
        {data.statusLabel}
      </span>
    </div>
  );
}

export const FamilyNode = memo(FamilyNodeComponent);
export const MarriageHubNode = memo(MarriageHubComponent);
