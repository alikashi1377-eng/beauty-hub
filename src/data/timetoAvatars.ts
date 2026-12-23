import {
  registerCustomerPresetAvatarUrls,
  sanitizeBusinessAvatarUrlPure,
} from '../utils/businessResolution';
import avatarF1 from '../assets/images/timeto_avatar_f1_1796738948788.webp?inline';
import avatarF2 from '../assets/images/timeto_avatar_f2_1796738945196.webp?inline';
import avatarF3 from '../assets/images/timeto_avatar_f3_1796738950008.webp?inline';
import avatarF4 from '../assets/images/timeto_avatar_f4_1796738947004.webp?inline';

import avatarM1 from '../assets/images/timeto_avatar_m1_1796739143985.webp?inline';
import avatarM2 from '../assets/images/timeto_avatar_m2_1796739147142.webp?inline';
import avatarM3 from '../assets/images/timeto_avatar_m3_1796739158681.webp?inline';
import avatarM4 from '../assets/images/timeto_avatar_m4_1796739146509.webp?inline';

import customerHeroBanner from '../assets/images/timeto_customer_banner_1796738948484.webp';
import customerSloganBanner from '../assets/images/timeto_slogan_banner_1797072636086.webp';
import customerExperienceBanner from '../assets/images/timeto_booking_experience_banner_1797072634771.webp';

import iconHairBeauty from '../assets/images/timeto_hair_beauty_1796730695403.webp';
import iconNailsGlam from '../assets/images/timeto_nails_glam_1796730692983.webp';
import iconLaserSkincare from '../assets/images/timeto_laser_skincare_1796730689784.webp';
import iconBookingCalendar from '../assets/images/timeto_booking_calendar_1796730691657.webp';
import iconWalletPayment from '../assets/images/timeto_wallet_payment_1796730693886.webp';
import iconStoryStudio from '../assets/images/timeto_story_studio_1796730696504.webp';
import iconBarberGrooming from '../assets/images/timeto_barber_grooming_1796758640694.webp';
import iconBrowsLashes from '../assets/images/timeto_brows_lashes_1796758639302.webp';
import iconMakeupBeauty from '../assets/images/timeto_makeup_beauty_1796758639775.webp';
import iconMassageSpa from '../assets/images/timeto_massage_spa_1796758641651.webp';
import iconBridalVip from '../assets/images/timeto_bridal_vip_1796758641764.webp';
import iconAestheticClinic from '../assets/images/timeto_aesthetic_clinic_1796758646505.webp';
import iconWorkshopsAcademy from '../assets/images/timeto_workshops_academy_1796987894585.webp';

import onb3dStep1 from '../assets/images/onb_3d_step1_1796889765076.webp';
import onb3dStep2 from '../assets/images/onb_3d_step2_1796889763966.webp';
import onb3dTeam from '../assets/images/onb_3d_team_1796889765828.webp';
import onb3dStep4 from '../assets/images/onb_3d_step4_1796889765562.webp';
import onb3dStep5 from '../assets/images/onb_3d_step5_1796889766733.webp';
import onb3dStep6 from '../assets/images/onb_3d_step6_1796889770666.webp';

export interface TimetoCustomerAvatar {
  id: string;
  label: string;
  gender: 'FEMALE' | 'MALE';
  src: string;
  ringBg: string;
}

export const TIMETO_CUSTOMER_AVATARS: TimetoCustomerAvatar[] = [
  {
    id: 'timeto-f1',
    label: 'آواتار کلاسیک بانوان',
    gender: 'FEMALE',
    src: avatarF1,
    ringBg: '#E6F0FF',
  },
  {
    id: 'timeto-f2',
    label: 'آواتار شیک با شال کرم',
    gender: 'FEMALE',
    src: avatarF2,
    ringBg: '#EDE9FE',
  },
  {
    id: 'timeto-f3',
    label: 'آواتار عینکی مدرن',
    gender: 'FEMALE',
    src: avatarF3,
    ringBg: '#FFEFE6',
  },
  {
    id: 'timeto-f4',
    label: 'آواتار رسمی و مینیمال',
    gender: 'FEMALE',
    src: avatarF4,
    ringBg: '#E0F7FA',
  },
  {
    id: 'timeto-m1',
    label: 'آواتار کلاسیک آقایان',
    gender: 'MALE',
    src: avatarM1,
    ringBg: '#E0F2FE',
  },
  {
    id: 'timeto-m2',
    label: 'آواتار عینکی آقایان',
    gender: 'MALE',
    src: avatarM2,
    ringBg: '#EEF2FF',
  },
  {
    id: 'timeto-m3',
    label: 'آواتار اسپرت و مدرن',
    gender: 'MALE',
    src: avatarM3,
    ringBg: '#FEF3C7',
  },
  {
    id: 'timeto-m4',
    label: 'آواتار خلاقانه و آرام',
    gender: 'MALE',
    src: avatarM4,
    ringBg: '#DCFCE7',
  },
];

export function getAvatarsForGender(
  gender: 'FEMALE' | 'MALE'
): TimetoCustomerAvatar[] {
  return TIMETO_CUSTOMER_AVATARS.filter((a) => a.gender === gender);
}

export function getOrderedAvatarsForGender(
  gender: 'FEMALE' | 'MALE'
): TimetoCustomerAvatar[] {
  return getAvatarsForGender(gender);
}

let avatarPreloadStarted = false;

/**
 * پیش‌بارگذاری و رمزگشایی فوری آواتارها در حافظه مرورگر تا هنگام باز شدن مرحله انتخاب آواتار بدون مکث نمایش داده شوند.
 */
export function preloadCustomerAvatars(): void {
  if (avatarPreloadStarted || typeof window === 'undefined') return;
  avatarPreloadStarted = true;
  TIMETO_CUSTOMER_AVATARS.forEach((avatar) => {
    const img = new Image();
    img.decoding = 'sync';
    img.src = avatar.src;
    if (typeof img.decode === 'function') {
      img.decode().catch(() => {
        // ignore decode rejection on older browsers
      });
    }
  });
}

function extractTimetoAvatarId(value?: string | null): string | undefined {
  const clean = String(value || '').trim();
  if (!clean) return undefined;
  const direct = TIMETO_CUSTOMER_AVATARS.find(
    (a) => a.src === clean || a.id === clean
  );
  if (direct) return direct.id;
  const tokenMatch =
    clean.match(/timeto[_-]avatar[_-]([fm][1-4])/i) ||
    clean.match(/timeto-([fm][1-4])/i);
  if (tokenMatch?.[1]) {
    return `timeto-${tokenMatch[1].toLowerCase()}`;
  }
  return undefined;
}

export function findCustomerAvatarByUrlOrId(
  avatarUrl?: string | null,
  avatarId?: string | null
): TimetoCustomerAvatar | undefined {
  const idFromUrl = extractTimetoAvatarId(avatarUrl);
  if (idFromUrl) {
    const matched = TIMETO_CUSTOMER_AVATARS.find((a) => a.id === idFromUrl);
    if (matched) return matched;
  }
  const idFromParam = extractTimetoAvatarId(avatarId);
  if (idFromParam) {
    return TIMETO_CUSTOMER_AVATARS.find((a) => a.id === idFromParam);
  }
  return undefined;
}

registerCustomerPresetAvatarUrls(TIMETO_CUSTOMER_AVATARS.map((a) => a.src));

export function isCustomerPresetAvatarUrl(avatarUrl?: string | null): boolean {
  const clean = String(avatarUrl || '').trim();
  if (!clean) return false;
  return Boolean(findCustomerAvatarByUrlOrId(clean));
}

export function sanitizeBusinessAvatarUrl(
  avatarUrl?: string | null
): string | undefined {
  const clean = String(avatarUrl || '').trim();
  if (!clean) return undefined;
  if (findCustomerAvatarByUrlOrId(clean)) {
    return undefined;
  }
  return sanitizeBusinessAvatarUrlPure(clean);
}

export function resolveCustomerAvatarSrc(params: {
  avatarUrl?: string | null;
  fallbackAvatarUrl?: string | null;
  avatarId?: string | null;
  gender?: 'FEMALE' | 'MALE' | string | null;
}): string {
  const primaryMatched = findCustomerAvatarByUrlOrId(params.avatarUrl);
  if (primaryMatched) return primaryMatched.src;

  const cleanPrimary = String(params.avatarUrl || '').trim();
  if (cleanPrimary) return cleanPrimary;

  const fallbackMatched = findCustomerAvatarByUrlOrId(
    params.fallbackAvatarUrl,
    params.avatarId
  );
  if (fallbackMatched) return fallbackMatched.src;

  const cleanFallback = String(params.fallbackAvatarUrl || '').trim();
  if (cleanFallback) return cleanFallback;

  const normalizedGender: 'FEMALE' | 'MALE' =
    params.gender === 'MALE' ? 'MALE' : 'FEMALE';
  return (
    getAvatarsForGender(normalizedGender)[0]?.src ||
    TIMETO_CUSTOMER_AVATARS[0].src
  );
}

export const TIMETO_CUSTOMER_HERO_BANNER = customerHeroBanner;
export const TIMETO_CUSTOMER_SLOGAN_BANNER = customerSloganBanner;
export const TIMETO_CUSTOMER_EXPERIENCE_BANNER = customerExperienceBanner;

export const TIMETO_3D_CATEGORY_ICONS = {
  hairBeauty: iconHairBeauty,
  nailsGlam: iconNailsGlam,
  laserSkincare: iconLaserSkincare,
  barberGrooming: iconBarberGrooming,
  browsLashes: iconBrowsLashes,
  makeupBeauty: iconMakeupBeauty,
  massageSpa: iconMassageSpa,
  bridalVip: iconBridalVip,
  aestheticClinic: iconAestheticClinic,
  workshopsAcademy: iconWorkshopsAcademy,
  bookingCalendar: iconBookingCalendar,
  walletPayment: iconWalletPayment,
  storyStudio: iconStoryStudio,
} as const;

export const ONBOARDING_STAGE_3D_ICONS = {
  STEP_1_ENVIRONMENT: onb3dStep1,
  STEP_2_SERVICES: onb3dStep2,
  STEP_TEAM_STAFF: onb3dTeam,
  STEP_4_HOURS: onb3dStep4,
  STEP_5_RULES: onb3dStep5,
  STEP_6_PROFILE: onb3dStep6,
} as const;
