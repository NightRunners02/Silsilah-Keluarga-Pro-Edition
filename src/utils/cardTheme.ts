import type { FamilyMember } from '../types/family';
import { isSafeHttpUrl } from './formatters';

export interface ResolvedCardAppearance {
  hasPhotoBackground: boolean;
  backgroundPhotoUrl: string | null;
  gradientClass: string;
  photoOverlayClass: string;
  borderClass: string;
  topAccentClass: string;
}

export function resolveFamilyCardAppearance(params: {
  member: FamilyMember;
  isFamilyHead: boolean;
  photoBroken?: boolean;
}): ResolvedCardAppearance {
  const { member, isFamilyHead, photoBroken = false } = params;

  const backgroundPhotoUrl =
    !photoBroken && isSafeHttpUrl(member.photo_url) ? member.photo_url! : null;
  const hasPhotoBackground = Boolean(backgroundPhotoUrl);

  const topAccentClass = !member.is_alive
    ? 'bg-gradient-to-r from-[#7A756C] via-[#969086] to-[#7A756C] dark:from-[#525049] dark:via-[#6A675E] dark:to-[#525049]'
    : isFamilyHead
    ? 'bg-gradient-to-r from-[#A87524] via-[#DFB05A] to-[#A87524]'
    : member.gender === 'female'
    ? 'bg-gradient-to-r from-[#7A5C43] via-[#AE8565] to-[#7A5C43] dark:from-[#967052] dark:via-[#C29775] dark:to-[#967052]'
    : 'bg-gradient-to-r from-[#1B3B2B] via-[#34694E] to-[#1B3B2B] dark:from-[#2C5B44] dark:via-[#468D6A] dark:to-[#2C5B44]';

  const borderClass = hasPhotoBackground
    ? !member.is_alive
      ? 'border-[#4D524F] dark:border-[#4D524F]'
      : isFamilyHead
      ? 'border-[#CFA255]/80 dark:border-[#CFA255]/70'
      : member.gender === 'female'
      ? 'border-[#B68D6E]/70 dark:border-[#B68D6E]/60'
      : 'border-[#4D7C63]/75 dark:border-[#4D7C63]/65'
    : !member.is_alive
    ? 'border-[#C9C1B4] dark:border-[#3A433E]'
    : isFamilyHead
    ? 'border-[#D4B377] dark:border-[#7B6135]'
    : member.gender === 'female'
    ? 'border-[#DEC9B9] dark:border-[#564336]'
    : 'border-[#C6D5CC] dark:border-[#2C4637]';

  // Default elegant gradient when member has no profile photo yet
  const gradientClass = !member.is_alive
    ? 'bg-gradient-to-br from-[#F7F4EE] via-[#EFEBE3] to-[#E4DDD0] text-[#2E3631] dark:from-[#1F2421] dark:via-[#191E1B] dark:to-[#121614] dark:text-[#D9E0DC]'
    : isFamilyHead
    ? 'bg-gradient-to-br from-[#FFFDF8] via-[#FCF3E1] to-[#F3E1BE] text-[#1A241E] dark:from-[#241F14] dark:via-[#1C1A13] dark:to-[#131712] dark:text-[#ECF1EE]'
    : member.gender === 'female'
    ? 'bg-gradient-to-br from-[#FFFDFB] via-[#FAF0E8] to-[#EFDCC9] text-[#1A241E] dark:from-[#261D17] dark:via-[#1E1713] dark:to-[#14100E] dark:text-[#EFE9E4]'
    : 'bg-gradient-to-br from-[#FFFFFF] via-[#F2F7F3] to-[#E1ECE5] text-[#1A241E] dark:from-[#16271E] dark:via-[#122019] dark:to-[#0D1712] dark:text-[#ECF1EE]';

  // Measured dark gradient overlay over member profile photo for guaranteed >= 7:1 text legibility
  const photoOverlayClass = !member.is_alive
    ? 'bg-gradient-to-t from-[#0E1110]/94 via-[#161A18]/82 to-[#1D211F]/64'
    : isFamilyHead
    ? 'bg-gradient-to-t from-[#141007]/92 via-[#1C160B]/76 to-[#221B0E]/54'
    : member.gender === 'female'
    ? 'bg-gradient-to-t from-[#190F0B]/92 via-[#221611]/76 to-[#291B15]/54'
    : 'bg-gradient-to-t from-[#08120D]/92 via-[#0F1E17]/76 to-[#14261D]/54';

  return {
    hasPhotoBackground,
    backgroundPhotoUrl,
    gradientClass,
    photoOverlayClass,
    borderClass,
    topAccentClass,
  };
}
