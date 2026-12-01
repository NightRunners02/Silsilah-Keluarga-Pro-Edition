import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { ChevronDown, ChevronRight, Info, Plus, UserRound } from 'lucide-react';
import { memo } from 'react';
import { getInitials, getYearFromDate, isSafeHttpUrl } from '../../utils/formatters';
import type { FamilyNodeData } from '../../utils/treeLayout';

function FamilyNodeComponent({ data }: NodeProps<Node<FamilyNodeData>>) {
  const {
    member,
    generation,
    isSelected,
    isHighlighted,
    isDimmed,
    isCollapsed,
    hasChildren,
    childrenCount,
    onOpenInfo,
    onToggleCollapse,
    onQuickAddChild,
  } = data;

  const birthYear = getYearFromDate(member.birth_date);
  const deathYear = getYearFromDate(member.death_date);
  const yearRange = birthYear
    ? member.is_alive
      ? `Lahir ${birthYear}`
      : `${birthYear} – ${deathYear || '?'}`
    : member.is_alive
    ? 'Tahun lahir —'
    : `Wafat ${deathYear || '—'}`;

  // Gender & living-status visual distinction (no thick border-l-4, subtle full hairline & header tint)
  const cardSurface = !member.is_alive
    ? 'bg-[#F2EFEA] border-[#C9C1B4] text-[#323A35]'
    : member.gender === 'female'
    ? 'bg-[#FFFDFB] border-[#D9C5B8] text-[#1A241E]'
    : 'bg-white border-[#C8D6CE] text-[#1A241E]';

  const avatarTint = !member.is_alive
    ? 'bg-[#6F6B64] text-[#F8F6F1]'
    : member.gender === 'female'
    ? 'bg-[#7A5C43] text-white'
    : 'bg-[#1B3B2B] text-white';

  const genderMarker =
    member.gender === 'female' ? 'Perempuan' : member.gender === 'male' ? 'Laki-laki' : 'Lainnya';

  return (
    <div
      className={`group relative w-[248px] rounded-xl border transition-all duration-150 ${cardSurface} ${
        isSelected
          ? 'ring-2 ring-[#1B3B2B] ring-offset-2 ring-offset-[#F8F6F1] shadow-md'
          : isHighlighted
          ? 'ring-2 ring-[#7A5C43]/60 shadow-sm'
          : 'shadow-xs hover:border-[#1B3B2B]/60 hover:shadow-sm'
      } ${isDimmed ? 'opacity-35' : 'opacity-100'}`}
    >
      {/* Connection Handles */}
      <Handle
        id="top"
        type="target"
        position={Position.Top}
        className="!h-2 !w-2 !border-white !bg-[#1B3B2B]"
      />
      <Handle
        id="left"
        type="target"
        position={Position.Left}
        className="!h-2 !w-2 !border-white !bg-[#7A5C43]"
      />
      <Handle
        id="right"
        type="source"
        position={Position.Right}
        className="!h-2 !w-2 !border-white !bg-[#7A5C43]"
      />
      <Handle
        id="bottom"
        type="source"
        position={Position.Bottom}
        className="!h-2 !w-2 !border-white !bg-[#1B3B2B]"
      />

      {/* Top Metadata Line + Mandatory Always-Visible Info Icon */}
      <div className="flex items-center justify-between gap-2 border-b border-black/6 px-3 py-2">
        <span className="truncate text-[11px] font-medium text-[#5D6B63] tabular-nums">
          {generation ? `Gen ${generation}` : 'Gen —'} · {genderMarker}
        </span>

        {/* MANDATORY INFO ICON ON EVERY MEMBER CARD */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenInfo(member.id);
          }}
          title={`Lihat informasi lengkap ${member.full_name}`}
          aria-label={`Informasi lengkap ${member.full_name}`}
          className="nodrag nopan inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#DCD5C9] bg-white text-[#1B3B2B] transition-colors hover:border-[#1B3B2B] hover:bg-[#1B3B2B] hover:text-white focus-visible:outline-2 focus-visible:outline-[#1B3B2B]"
        >
          <Info className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Main Card Content */}
      <div className="flex items-center gap-3 px-3 py-2.5">
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-black/10 ${avatarTint} ${
            !member.is_alive ? 'grayscale-[35%]' : ''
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
          <p className="truncate text-sm font-semibold leading-snug text-[#1A241E]">
            {member.full_name}
          </p>
          {member.nickname && (
            <p className="truncate text-xs text-[#64726A]">Panggilan: {member.nickname}</p>
          )}
          <p className="mt-0.5 truncate text-[11px] text-[#526058] tabular-nums">
            {yearRange} · {member.is_alive ? 'Hidup' : 'Meninggal'}
          </p>
        </div>
      </div>

      {/* Footer Micro-Actions: Quick Add Child & Collapse/Expand Branch */}
      <div className="flex items-center justify-between border-t border-black/6 px-3 py-1.5 text-[11px] text-[#5D6B63]">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenInfo(member.id);
          }}
          className="nodrag nopan inline-flex items-center gap-1 font-medium text-[#1B3B2B] hover:underline"
        >
          <UserRound className="h-3 w-3" />
          <span>Detail</span>
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onQuickAddChild(member.id);
            }}
            title={`Tambah anak untuk ${member.full_name}`}
            className="nodrag nopan inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-medium text-[#7A5C43] hover:bg-[#7A5C43]/10"
          >
            <Plus className="h-3 w-3" />
            <span>Anak</span>
          </button>

          {hasChildren && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleCollapse(member.id);
              }}
              title={isCollapsed ? 'Tampilkan cabang keturunan' : 'Lipat cabang keturunan'}
              className="nodrag nopan inline-flex items-center gap-0.5 rounded bg-[#ECE7DD] px-1.5 py-0.5 font-medium text-[#1B3B2B] hover:bg-[#DFD8CA] tabular-nums"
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

export const FamilyNode = memo(FamilyNodeComponent);
