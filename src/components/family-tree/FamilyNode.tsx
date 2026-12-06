import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { ChevronDown, ChevronRight, Crown, Info, Plus, UserRound } from 'lucide-react';
import { memo } from 'react';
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
    canEdit,
    onOpenInfo,
    onToggleCollapse,
    onQuickAddChild,
  } = data;

  const birthYear = getYearFromDate(member.birth_date);
  const deathYear = getYearFromDate(member.death_date);
  const yearRange = birthYear
    ? member.is_alive
      ? `Lahir ${birthYear}`
      : `${birthYear} - ${deathYear || '?'}`
    : member.is_alive
    ? 'Tahun lahir -'
    : `Wafat ${deathYear || '-'}`;

  const topAccent = !member.is_alive
    ? 'bg-[#7A756C] dark:bg-[#5E5B53]'
    : isFamilyHead
    ? 'bg-gradient-to-r from-[#9E6E22] via-[#C9963B] to-[#9E6E22]'
    : member.gender === 'female'
    ? 'bg-[#7A5C43] dark:bg-[#B98D68]'
    : 'bg-[#1B3B2B] dark:bg-[#3B8662]';

  const cardSurface = !member.is_alive
    ? 'bg-[#F4F1EC] border-[#C9C1B4] text-[#323A35] dark:bg-[#1D221F] dark:border-[#3A433E] dark:text-[#D5DDD8]'
    : isFamilyHead
    ? 'bg-[#FFFDF9] border-[#D7B984] text-[#1A241E] dark:bg-[#19231C] dark:border-[#7B6135] dark:text-[#ECF1EE]'
    : member.gender === 'female'
    ? 'bg-[#FFFDFB] border-[#DEC9B9] text-[#1A241E] dark:bg-[#211C18] dark:border-[#564336] dark:text-[#EFE9E4]'
    : 'bg-white border-[#C6D5CC] text-[#1A241E] dark:bg-[#15221B] dark:border-[#2C4637] dark:text-[#ECF1EE]';

  const avatarTint = !member.is_alive
    ? 'bg-[#6F6B64] text-[#F8F6F1]'
    : member.gender === 'female'
    ? 'bg-[#7A5C43] text-white'
    : 'bg-[#1B3B2B] text-white dark:bg-[#2E5D46]';

  const genderMarker =
    member.gender === 'female' ? 'Perempuan' : member.gender === 'male' ? 'Laki-laki' : 'Lainnya';

  return (
    <div
      className={`group relative w-[264px] overflow-hidden rounded-xl border transition-all duration-150 ${cardSurface} ${
        isSelected
          ? 'ring-2 ring-[#1B3B2B] ring-offset-2 ring-offset-[#F8F6F1] shadow-md dark:ring-[#7AC49A] dark:ring-offset-[#0D1511]'
          : isHighlighted
          ? 'ring-2 ring-[#7A5C43]/60 shadow-sm dark:ring-[#D1AA89]/60'
          : 'shadow-xs hover:border-[#1B3B2B]/60 hover:shadow-sm dark:hover:border-[#7AC49A]/60'
      } ${isDimmed ? 'opacity-35' : 'opacity-100'}`}
    >
      {/* Top Role / Gender Color Bar */}
      <div className={`h-1.5 w-full ${topAccent}`} />

      <Handle
        id="top"
        type="target"
        position={Position.Top}
        className="!h-2.5 !w-2.5 !border-white !bg-[#1B3B2B] dark:!border-[#16231C] dark:!bg-[#7AC49A]"
      />
      <Handle
        id="left"
        type="target"
        position={Position.Left}
        className="!h-2.5 !w-2.5 !border-white !bg-[#7A5C43] dark:!border-[#16231C] dark:!bg-[#D1AA89]"
      />
      <Handle
        id="right"
        type="source"
        position={Position.Right}
        className="!h-2.5 !w-2.5 !border-white !bg-[#7A5C43] dark:!border-[#16231C] dark:!bg-[#D1AA89]"
      />
      <Handle
        id="bottom"
        type="source"
        position={Position.Bottom}
        className="!h-2.5 !w-2.5 !border-white !bg-[#1B3B2B] dark:!border-[#16231C] dark:!bg-[#7AC49A]"
      />

      {/* Top Metadata Line + Kepala Keluarga Indicator + Info Icon */}
      <div className="flex items-center justify-between gap-1.5 border-b border-black/6 px-3 py-1.5 dark:border-white/10">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="truncate text-[11px] font-medium text-[#5D6B63] tabular-nums dark:text-[#9DB2A6]">
            {generation ? `Gen ${generation}` : 'Gen -'} · {genderMarker}
          </span>
          {isFamilyHead && (
            <span
              title="Kepala Keluarga"
              className="inline-flex shrink-0 items-center gap-0.5 rounded bg-[#FBF2E0] px-1.5 py-0.5 text-[10px] font-semibold text-[#8A5A12] dark:bg-[#332714] dark:text-[#F0CB8B]"
            >
              <Crown className="h-2.5 w-2.5" />
              <span>Kepala</span>
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenInfo(member.id);
          }}
          title={`Lihat informasi lengkap ${member.full_name}`}
          aria-label={`Informasi lengkap ${member.full_name}`}
          className="nodrag nopan inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[#DCD5C9] bg-white text-[#1B3B2B] transition-colors hover:border-[#1B3B2B] hover:bg-[#1B3B2B] hover:text-white focus-visible:outline-2 focus-visible:outline-[#1B3B2B] dark:border-[#324A3C] dark:bg-[#1D2D24] dark:text-[#9EDBBA] dark:hover:border-[#7AC49A] dark:hover:bg-[#2E5D46]"
        >
          <Info className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Main Card Content */}
      <div className="flex items-center gap-3 px-3 pt-2.5 pb-2">
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-black/10 dark:border-white/10 ${avatarTint} ${
            !member.is_alive ? 'grayscale-[40%]' : ''
          }`}
        >
          {isSafeHttpUrl(member.photo_url) ? (
            <img
              src={member.photo_url!}
              alt={member.full_name}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="font-serif text-sm font-semibold">{getInitials(member.full_name)}</span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className="truncate text-[13.5px] font-semibold leading-snug text-[#1A241E] dark:text-[#ECF1EE]">
            {member.full_name}
          </p>
          <p className="mt-0.5 truncate text-[11px] text-[#5D6B63] tabular-nums dark:text-[#9DB2A6]">
            {member.nickname ? `"${member.nickname}" · ` : ''}
            {yearRange}
          </p>
        </div>
      </div>

      {/* Unified Status Row: Life Status + Marital Status */}
      <div className="flex items-center gap-1.5 px-3 pb-2.5">
        <LifeStatusBadge isAlive={member.is_alive} compact />
        <MaritalStatusBadge status={maritalStatus} compact />
      </div>

      {/* Footer Micro-Actions */}
      <div className="flex items-center justify-between border-t border-black/6 px-3 py-1.5 text-[11px] text-[#5D6B63] dark:border-white/10 dark:text-[#9DB2A6]">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenInfo(member.id);
          }}
          className="nodrag nopan inline-flex items-center gap-1 font-medium text-[#1B3B2B] hover:underline dark:text-[#9EDBBA]"
        >
          <UserRound className="h-3 w-3" />
          <span>Detail</span>
        </button>

        <div className="flex items-center gap-1.5">
          {canEdit && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onQuickAddChild(member.id);
              }}
              title={`Tambah anak untuk ${member.full_name}`}
              className="nodrag nopan inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-medium text-[#7A5C43] hover:bg-[#7A5C43]/10 dark:text-[#D9B493] dark:hover:bg-[#7A5C43]/25"
            >
              <Plus className="h-3 w-3" />
              <span>Anak</span>
            </button>
          )}

          {hasChildren && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleCollapse(member.id);
              }}
              title={isCollapsed ? 'Tampilkan cabang keturunan' : 'Lipat cabang keturunan'}
              className="nodrag nopan inline-flex items-center gap-0.5 rounded bg-[#ECE7DD] px-1.5 py-0.5 font-medium text-[#1B3B2B] hover:bg-[#DFD8CA] tabular-nums dark:bg-[#23362C] dark:text-[#B9DEC9] dark:hover:bg-[#2D4539]"
            >
              {isCollapsed ? (
                <ChevronRight className="h-3 w-3" />
              ) : (
                <ChevronDown className="h-3 w-3" />
              )}
              <span>{childrenCount}</span>
            </button>
          )}
        </div>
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
