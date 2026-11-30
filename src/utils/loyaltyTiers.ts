export type LoyaltyTier = 'BRONZE' | 'SILVER' | 'GOLD';

export interface LoyaltyTierPreset {
  id: string;
  label: string;
  buildText: (businessName: string) => string;
}

export interface LoyaltyTierMeta {
  id: LoyaltyTier;
  emoji: string;
  shortLabel: string;
  fullLabel: string;
  visitRangeLabel: string;
  presets: LoyaltyTierPreset[];
}

export function getCustomerLoyaltyTier(totalVisits?: number): LoyaltyTier {
  const visits = Math.max(0, Number(totalVisits) || 0);
  if (visits >= 5) return 'GOLD';
  if (visits >= 3) return 'SILVER';
  return 'BRONZE';
}

export function filterCustomersByLoyaltyTier<
  T extends { totalVisits?: number },
>(customers: T[], tier: LoyaltyTier | null): T[] {
  if (!tier) return customers;
  return customers.filter((c) => getCustomerLoyaltyTier(c.totalVisits) === tier);
}

export function normalizeDigitsToEnglish(value: string): string {
  return value
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

export function extractValidRecipientPhones<
  T extends { phone?: string; phoneMasked?: string },
>(customers: T[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const customer of customers) {
    const raw = customer.phone || customer.phoneMasked || '';
    const digits = normalizeDigitsToEnglish(raw).replace(/\D/g, '');
    const normalized =
      digits.startsWith('98') && digits.length === 12
        ? `0${digits.slice(2)}`
        : digits.length === 10 && digits.startsWith('9')
          ? `0${digits}`
          : digits;

    if (/^09\d{9}$/.test(normalized) && !seen.has(normalized)) {
      seen.add(normalized);
      result.push(normalized);
    }
  }

  return result;
}

export const LOYALTY_TIER_META: Record<LoyaltyTier, LoyaltyTierMeta> = {
  BRONZE: {
    id: 'BRONZE',
    emoji: '🥉',
    shortLabel: 'برنزی',
    fullLabel: 'مشتریان برنزی',
    visitRangeLabel: '۱ تا ۲ مراجعه',
    presets: [
      {
        id: 'bronze-welcome',
        label: 'دعوت به مراجعه بعدی',
        buildText: (biz) =>
          `سلام همراه گرامی ${biz}، از اولین حضور شما خوشحالیم! برای نوبت بعدی شما یک پیشنهاد ویژه در نظر گرفته‌ایم. منتظر دیدارتان هستیم.`,
      },
      {
        id: 'bronze-discount',
        label: 'تخفیف آشنایی ۱۰٪',
        buildText: (biz) =>
          `سلام دوست عزیز، برای رزرو نوبت بعدی در ${biz} می‌توانید از ۱۰٪ تخفیف ویژه مشتریان جدید استفاده کنید.`,
      },
      {
        id: 'bronze-reminder',
        label: 'یادآوری رزرو آنلاین',
        buildText: (biz) =>
          `سلام همراه عزیز، برای رزرو سریع نوبت بعدی در ${biz} بدون معطلی می‌توانید از لینک رزرو آنلاین ما اقدام کنید.`,
      },
    ],
  },
  SILVER: {
    id: 'SILVER',
    emoji: '🥈',
    shortLabel: 'نقره‌ای',
    fullLabel: 'مشتریان نقره‌ای',
    visitRangeLabel: '۳ تا ۴ مراجعه',
    presets: [
      {
        id: 'silver-thanks',
        label: 'قدردانی وفاداری',
        buildText: (biz) =>
          `سلام همراه وفادار ${biz}، از اعتماد و همراهی همیشگی شما سپاسگزاریم. تنها یک قدم تا عضویت طلایی VIP و هدایای ویژه فاصله دارید!`,
      },
      {
        id: 'silver-discount',
        label: 'تخفیف ۱۵٪ نقره‌ای',
        buildText: (biz) =>
          `سلام همراه گرامی، به پاس همراهی شما در سطح نقره‌ای باشگاه مشتریان ${biz}، ۱۵٪ تخفیف ویژه برای نوبت بعدی شما فعال شده است.`,
      },
      {
        id: 'silver-reminder',
        label: 'یادآوری ترمیم',
        buildText: (biz) =>
          `سلام همراه عزیز ${biz}، وقت ترمیم و رسیدگی مجدد شما نزدیک است. برای انتخاب زمان دلخواه در خدمتتان هستیم.`,
      },
    ],
  },
  GOLD: {
    id: 'GOLD',
    emoji: '🥇',
    shortLabel: 'طلایی VIP',
    fullLabel: 'مشتریان طلایی VIP',
    visitRangeLabel: '۵ مراجعه و بیشتر',
    presets: [
      {
        id: 'gold-vip-gift',
        label: 'هدیه اختصاصی VIP',
        buildText: (biz) =>
          `سلام همراه ویژه و طلایی ${biz}، به پاس وفاداری ارزشمند شما یک هدیه و تخفیف اختصاصی ۲۰٪ VIP برای نوبت بعدی شما در نظر گرفته‌ایم.`,
      },
      {
        id: 'gold-priority',
        label: 'اولویت رزرو VIP',
        buildText: (biz) =>
          `سلام همراه طلایی ${biz}، نوبت‌های ویژه هفته پیش رو با اولویت رزرو برای اعضای VIP باز شده است. منتظر حضور گرمتان هستیم.`,
      },
      {
        id: 'gold-thanks',
        label: 'تشکر صمیمانه',
        buildText: (biz) =>
          `سلام همراه عزیز، حضور شما در جمع اعضای طلایی ${biz} افتخار ماست. هر زمان برای رزرو نوبت نیاز به هماهنگی داشتید در کنارتان هستیم.`,
      },
    ],
  },
};
