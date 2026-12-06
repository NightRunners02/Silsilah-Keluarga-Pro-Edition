import {
  CheckCircle2,
  Crown,
  Flower2,
  Heart,
  HeartHandshake,
  HeartOff,
  Unlink,
  UserMinus,
  type LucideIcon,
} from 'lucide-react';
import type { FamilyMarriage, FamilyMember, MarriageStatus } from '../../types/family';
import { marriageStatusLabel } from '../../utils/formatters';

export type ExtendedMaritalStatus = MarriageStatus | 'recorded_partner' | 'unmarried';

export interface StatusVisualMeta {
  key: ExtendedMaritalStatus;
  label: string;
  shortLabel: string;
  Icon: LucideIcon;
  badgeClass: string;
  iconClass: string;
}

const MARITAL_META: Record<ExtendedMaritalStatus, StatusVisualMeta> = {
  married: {
    key: 'married',
    label: 'Menikah',
    shortLabel: 'Menikah',
    Icon: Heart,
    badgeClass:
      'border-[#E7C6CC] bg-[#FDF2F4] text-[#8E2A3B] dark:border-[#60323C] dark:bg-[#2E191E] dark:text-[#F4B4BF]',
    iconClass: 'text-[#B4384D] dark:text-[#F49AA9]',
  },
  recorded_partner: {
    key: 'recorded_partner',
    label: 'Pasangan Tercatat',
    shortLabel: 'Pasangan Tercatat',
    Icon: HeartHandshake,
    badgeClass:
      'border-[#E2D1BC] bg-[#FAF3EA] text-[#7A532E] dark:border-[#4F3B28] dark:bg-[#291F16] dark:text-[#E5BE96]',
    iconClass: 'text-[#8F6036] dark:text-[#E5BE96]',
  },
  unmarried: {
    key: 'unmarried',
    label: 'Belum Menikah',
    shortLabel: 'Belum Menikah',
    Icon: UserMinus,
    badgeClass:
      'border-[#DEDAD1] bg-[#F5F3EE] text-[#58655E] dark:border-[#2F3E36] dark:bg-[#19231E] dark:text-[#98ABA0]',
    iconClass: 'text-[#6A7770] dark:text-[#8FA398]',
  },
  divorced: {
    key: 'divorced',
    label: 'Bercerai',
    shortLabel: 'Bercerai',
    Icon: HeartOff,
    badgeClass:
      'border-[#F0D5B2] bg-[#FEF6EB] text-[#925014] dark:border-[#5D3F1C] dark:bg-[#2B1E10] dark:text-[#F5C58A]',
    iconClass: 'text-[#B5651D] dark:text-[#F5C58A]',
  },
  widowed: {
    key: 'widowed',
    label: 'Cerai Mati',
    shortLabel: 'Cerai Mati',
    Icon: Flower2,
    badgeClass:
      'border-[#D3D7DF] bg-[#F3F5F8] text-[#455061] dark:border-[#394150] dark:bg-[#1D222B] dark:text-[#BAC4D4]',
    iconClass: 'text-[#5A6578] dark:text-[#A9B5C9]',
  },
  separated: {
    key: 'separated',
    label: 'Berpisah',
    shortLabel: 'Berpisah',
    Icon: Unlink,
    badgeClass:
      'border-[#E7D0C5] bg-[#FCF3EF] text-[#8B472B] dark:border-[#563529] dark:bg-[#291A15] dark:text-[#EBB39A]',
    iconClass: 'text-[#A35434] dark:text-[#EBB39A]',
  },
};

export function getMaritalVisualMeta(status: ExtendedMaritalStatus): StatusVisualMeta {
  return MARITAL_META[status] || MARITAL_META.unmarried;
}

export function resolvePairMaritalStatus(
  marriage: FamilyMarriage | null | undefined
): ExtendedMaritalStatus {
  if (!marriage) return 'recorded_partner';
  return marriage.marriage_status || 'married';
}

export function resolveMemberMaritalStatus(
  spouses: Array<{ member: FamilyMember; marriage: FamilyMarriage | null }>
): ExtendedMaritalStatus {
  if (spouses.length === 0) return 'unmarried';
  if (spouses.some((s) => s.marriage?.marriage_status === 'married')) return 'married';
  const withMarriage = spouses.find((s) => Boolean(s.marriage));
  if (withMarriage?.marriage) return withMarriage.marriage.marriage_status;
  return 'recorded_partner';
}

export function MaritalStatusBadge({
  status,
  compact = false,
  onDarkSurface = false,
  className = '',
}: {
  status: ExtendedMaritalStatus;
  compact?: boolean;
  onDarkSurface?: boolean;
  className?: string;
}) {
  const meta = getMaritalVisualMeta(status);
  const Icon = meta.Icon;
  const text = compact ? meta.shortLabel : marriageStatusLabel(status);
  const darkSurfaceStyle =
    status === 'married'
      ? 'border-[#F49AA9]/40 bg-black/50 text-[#FFD4DC]'
      : status === 'recorded_partner'
      ? 'border-[#E5BE96]/40 bg-black/50 text-[#F7DCBF]'
      : status === 'divorced'
      ? 'border-[#F5C58A]/40 bg-black/50 text-[#FDE0BA]'
      : status === 'widowed'
      ? 'border-[#BAC4D4]/35 bg-black/50 text-[#DCE3EF]'
      : status === 'separated'
      ? 'border-[#EBB39A]/40 bg-black/50 text-[#FAD6C5]'
      : 'border-white/25 bg-black/45 text-[#E3ECE7]';

  const darkIconStyle =
    status === 'married'
      ? 'text-[#FF9EB0]'
      : status === 'recorded_partner'
      ? 'text-[#F0C89E]'
      : status === 'divorced'
      ? 'text-[#FFCA85]'
      : status === 'widowed'
      ? 'text-[#C6D0E0]'
      : status === 'separated'
      ? 'text-[#F4B99E]'
      : 'text-[#C4D4CB]';

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border font-medium leading-none backdrop-blur-2xs ${
        compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-1 text-[11px]'
      } ${onDarkSurface ? darkSurfaceStyle : meta.badgeClass} ${className}`}
    >
      <Icon
        className={`${compact ? 'h-2.5 w-2.5' : 'h-3 w-3'} shrink-0 ${
          onDarkSurface ? darkIconStyle : meta.iconClass
        }`}
      />
      <span className="truncate">{text}</span>
    </span>
  );
}

export function LifeStatusBadge({
  isAlive,
  compact = false,
  onDarkSurface = false,
  className = '',
}: {
  isAlive: boolean;
  compact?: boolean;
  onDarkSurface?: boolean;
  className?: string;
}) {
  const Icon = isAlive ? CheckCircle2 : Flower2;
  const label = isAlive ? (compact ? 'Hidup' : 'Masih Hidup') : compact ? 'Wafat' : 'Telah Meninggal';
  const style = onDarkSurface
    ? isAlive
      ? 'border-[#7AC49A]/45 bg-black/50 text-[#CBF4DC] backdrop-blur-2xs'
      : 'border-white/25 bg-black/50 text-[#E4E1DA] backdrop-blur-2xs'
    : isAlive
    ? 'border-[#C8DFD1] bg-[#EFF7F2] text-[#1B5136] dark:border-[#2B4E3C] dark:bg-[#172B21] dark:text-[#96DAB5]'
    : 'border-[#D9D4CA] bg-[#F3F0EA] text-[#57544D] dark:border-[#3D3C38] dark:bg-[#222220] dark:text-[#C5C1B8]';
  const iconStyle = onDarkSurface
    ? isAlive
      ? 'text-[#7BE0A8]'
      : 'text-[#D3CFC6]'
    : isAlive
    ? 'text-[#1E6B45] dark:text-[#7AC49A]'
    : 'text-[#736E64] dark:text-[#ADA89D]';

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border font-medium leading-none ${
        compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-1 text-[11px]'
      } ${style} ${className}`}
    >
      <Icon className={`${compact ? 'h-2.5 w-2.5' : 'h-3 w-3'} shrink-0 ${iconStyle}`} />
      <span>{label}</span>
    </span>
  );
}

export function FamilyHeadBadge({
  compact = false,
  className = '',
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <span
      title="Kepala Keluarga"
      className={`inline-flex items-center gap-1 rounded-md border border-[#DFC79F] bg-[#FBF4E6] font-semibold leading-none text-[#7B5218] dark:border-[#624B27] dark:bg-[#2E2414] dark:text-[#F0CB8B] ${
        compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-1 text-[11px]'
      } ${className}`}
    >
      <Crown
        className={`${compact ? 'h-2.5 w-2.5' : 'h-3 w-3'} shrink-0 text-[#B07A22] dark:text-[#F0CB8B]`}
      />
      <span>{compact ? 'Kepala' : 'Kepala Keluarga'}</span>
    </span>
  );
}
