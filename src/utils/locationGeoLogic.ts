import {
  BusinessItem,
  BusinessWorkshopItem,
  WorkingHourItem,
} from '../types';
import { findIranCityEntry, IRAN_CITY_DIRECTORY } from '../data/iranGeo';
import { toPersianDigits } from './formatters';

export type UserGpsPermissionState =
  | 'idle'
  | 'loading'
  | 'granted'
  | 'denied'
  | 'unsupported';

export interface UserCoords {
  lat: number;
  lng: number;
}

export interface SavedUserLocationState {
  /** نام شهر انتخاب‌شده یا 'ALL' برای همه شهرها */
  selectedCity: string;
  /** نام محله انتخاب‌شده یا 'ALL' برای همه محله‌ها */
  selectedNeighborhood?: string;
  /** آیا کاربر خودش یا GPS این شهر را انتخاب کرده است */
  hasExplicitChoice: boolean;
  /** آیا بنر اولیه تشخیص موقعیت رد شده است */
  gpsPromptDismissed: boolean;
  /** آخرین مختصات تشخیص‌داده‌شده در مرورگر (هرگز به سرور ارسال نمی‌شود) */
  coords?: UserCoords | null;
}

export const USER_LOCATION_STORAGE_KEY = 'timeto_user_location_v1';
export const USER_LOCATION_CHANGE_EVENT = 'timeto:user-location-change';

export type WorkshopDeliveryFilter = 'ALL' | 'ONLINE' | 'IN_PERSON' | 'HYBRID';

const DEFAULT_FALLBACK_COORDS: UserCoords = { lat: 32.6546, lng: 51.668 };

/**
 * یکسان‌سازی متن فارسی برای جستجو و مقایسه نام شهرها و خدمات
 * (ی/ي، ک/ك، نیم‌فاصله، همزه، حرکات، اعداد فارسی/عربی به انگلیسی)
 */
export function normalizePersianSearchText(input?: string | null): string {
  if (!input) return '';
  return String(input)
    .toLowerCase()
    .replace(/\u200c/g, ' ')
    .replace(/\u064a/g, 'ی')
    .replace(/\u0649/g, 'ی')
    .replace(/\u0643/g, 'ک')
    .replace(/\u0622/g, 'آ')
    .replace(/[\u0623\u0625]/g, 'ا')
    .replace(/[\u064b-\u0652\u0670]/g, '')
    .replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/\s+/g, ' ')
    .trim();
}

const SEARCH_SYNONYM_GROUPS: string[][] = [
  ['فیشیال', 'فیشال', 'پاکسازی پوست', 'اسکین کر'],
  ['مژه', 'اکستنشن مژه', 'لیفت مژه', 'لمینت مژه'],
  ['ابرو', 'فیبروز', 'میکروبلیدینگ', 'هاشور', 'لیفت ابرو'],
  ['ناخن', 'کاشت ناخن', 'ژلیش', 'لمینت ناخن', 'مانیکور', 'پدیکور'],
  ['رنگ مو', 'بالیاژ', 'آمبره', 'مش', 'هایلایت', 'دکلره'],
  ['کراتین', 'پروتئین تراپی', 'بوتاکس مو', 'احیای مو'],
  ['آرایشگاه مردانه', 'پیرایش', 'باربر', 'اصلاح ریش', 'فید'],
  ['لیزر', 'لیزر موهای زائد', 'الکساندرایت', 'دایود'],
  ['ژل', 'فیلر', 'بوتاکس', 'تزریقات', 'مادلینگ'],
  ['میکاپ', 'آرایش', 'گریم', 'شینیون', 'عروس'],
  ['ورکشاپ', 'دوره', 'آموزش', 'مسترکلاس', 'آکادمی', 'کلاس'],
];

/**
 * بررسی هوشمند انطباق متن هدف با عبارت جستجو (همراه با یکسان‌سازی و مترادف‌ها)
 */
export function smartPersianTextMatches(
  haystack: string,
  rawQuery: string
): boolean {
  const q = normalizePersianSearchText(rawQuery);
  if (!q) return true;
  const target = normalizePersianSearchText(haystack);
  if (!target) return false;
  if (target.includes(q)) return true;

  // تطابق کلمه‌به‌کلمه برای جستجوهای چندکلمه‌ای مثل «کاشت ناخن سعادت»
  const tokens = q.split(' ').filter((t) => t.length >= 2);
  if (tokens.length > 1 && tokens.every((t) => target.includes(t))) {
    return true;
  }

  // تطابق مترادف‌های رایج حوزه زیبایی
  for (const group of SEARCH_SYNONYM_GROUPS) {
    const normalizedGroup = group.map(normalizePersianSearchText);
    if (normalizedGroup.some((term) => term === q || q.includes(term))) {
      if (normalizedGroup.some((syn) => target.includes(syn))) {
        return true;
      }
    }
  }
  return false;
}

/**
 * محاسبه فاصله هوایی دقیق دو نقطه جغرافیایی به کیلومتر (فرمول Haversine)
 */
export function calculateHaversineDistanceKm(
  a: UserCoords,
  b: UserCoords
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinDLng * sinDLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
  return R * c;
}

export function isValidIranCoords(
  lat?: number | null,
  lng?: number | null
): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= 24 &&
    lat <= 40.5 &&
    lng >= 43.5 &&
    lng <= 64
  );
}

/**
 * فرمت‌کردن فاصله به فارسی خوانا (زیر ۱ کیلومتر به متر، بالاتر به کیلومتر)
 */
export function formatDistancePersian(distanceKm: number): string {
  if (!Number.isFinite(distanceKm) || distanceKm < 0) return '';
  if (distanceKm < 0.95) {
    const meters = Math.max(50, Math.round((distanceKm * 1000) / 50) * 50);
    return `${toPersianDigits(meters)} متر`;
  }
  if (distanceKm < 10) {
    const rounded = (Math.round(distanceKm * 10) / 10).toFixed(1);
    return `${toPersianDigits(rounded).replace('.', '٫')} کیلومتر`;
  }
  return `${toPersianDigits(Math.round(distanceKm))} کیلومتر`;
}

/**
 * پیدا کردن نزدیک‌ترین شهر ایران به مختصات GPS کاربر.
 * علاوه بر فهرست شهرهای ایران، مختصات مراکز ثبت‌شده (حتی در شهرهای کوچک مثل درچه) را هم بررسی می‌کند.
 * در صورت خارج بودن از ایران (فاصله بیش از ۳۰۰ کیلومتر از همه شهرها) null برمی‌گرداند.
 */
export function resolveNearestIranCity(
  coords: UserCoords,
  businesses?: Array<Pick<BusinessItem, 'city' | 'mapLat' | 'mapLng'>>
): {
  city: string;
  province: string;
  distanceKm: number;
} | null {
  if (!Number.isFinite(coords.lat) || !Number.isFinite(coords.lng)) {
    return null;
  }
  let bestCity = IRAN_CITY_DIRECTORY[0].name;
  let bestProvince = IRAN_CITY_DIRECTORY[0].province;
  let bestDist = calculateHaversineDistanceKm(coords, {
    lat: IRAN_CITY_DIRECTORY[0].lat,
    lng: IRAN_CITY_DIRECTORY[0].lng,
  });

  for (let i = 1; i < IRAN_CITY_DIRECTORY.length; i++) {
    const candidate = IRAN_CITY_DIRECTORY[i];
    const d = calculateHaversineDistanceKm(coords, {
      lat: candidate.lat,
      lng: candidate.lng,
    });
    if (d < bestDist) {
      bestCity = candidate.name;
      bestProvince = candidate.province;
      bestDist = d;
    }
  }

  // اولویت با مراکز واقعی ثبت‌شده در نزدیکی کاربر (مثلاً شهرهای کوچک‌تر)
  if (Array.isArray(businesses) && businesses.length > 0) {
    for (const biz of businesses) {
      if (!isValidIranCoords(biz.mapLat, biz.mapLng)) continue;
      const bizCity = (biz.city || '').trim();
      if (!bizCity) continue;
      const d = calculateHaversineDistanceKm(coords, {
        lat: biz.mapLat as number,
        lng: biz.mapLng as number,
      });
      if (d < bestDist) {
        bestCity = bizCity;
        bestProvince = findIranCityEntry(bizCity)?.province || 'سایر استان‌ها';
        bestDist = d;
      }
    }
  }

  if (bestDist > 300) {
    return null;
  }
  return {
    city: bestCity,
    province: bestProvince,
    distanceKm: bestDist,
  };
}

/**
 * برگرداندن مختصات مرکزی هر شهر ایران برای جابه‌جایی خودکار نقشه ثبت موقعیت کسب‌وکار
 */
export function getCityCenterCoords(cityName?: string | null): UserCoords {
  const entry = findIranCityEntry(cityName);
  if (entry) {
    return { lat: entry.lat, lng: entry.lng };
  }
  return DEFAULT_FALLBACK_COORDS;
}

/**
 * بررسی دقیق تطابق شهر یک کسب‌وکار با شهر فعال کاربر
 */
export function matchesSelectedCity(
  entityCity: string | undefined | null,
  selectedCity: string | undefined | null
): boolean {
  const active = normalizePersianSearchText(selectedCity);
  if (!active || active === 'all' || active === 'همه') return true;
  const bizCity = normalizePersianSearchText(entityCity || 'اصفهان');
  return bizCity === active;
}

export function matchesSelectedNeighborhood(
  entityNeighborhood: string | undefined | null,
  selectedNeighborhood: string | undefined | null
): boolean {
  const active = normalizePersianSearchText(selectedNeighborhood);
  if (!active || active === 'all' || active === 'همه') return true;
  const bizNeighborhood = normalizePersianSearchText(entityNeighborhood || '');
  if (!bizNeighborhood) return false;
  return (
    bizNeighborhood === active ||
    bizNeighborhood.includes(active) ||
    active.includes(bizNeighborhood)
  );
}

/**
 * آیا این ورکشاپ برای کاربر ساکن شهر selectedCity قابل نمایش است؟
 * - ONLINE: در کل کشور قابل نمایش است
 * - HYBRID: در کل کشور قابل نمایش است (همراه با نشانگر شهر برگزاری حضوری)
 * - IN_PERSON: فقط در صورتی که شهر میزبان با شهر کاربر یکی باشد
 */
export function isWorkshopVisibleForCity(
  workshop: Pick<BusinessWorkshopItem, 'mode'>,
  hostBusinessCity: string | undefined | null,
  selectedCity: string | undefined | null,
  deliveryFilter: WorkshopDeliveryFilter = 'ALL'
): boolean {
  const mode = workshop.mode || 'IN_PERSON';
  if (deliveryFilter !== 'ALL' && mode !== deliveryFilter) {
    return false;
  }
  if (mode === 'ONLINE' || mode === 'HYBRID') {
    return true;
  }
  return matchesSelectedCity(hostBusinessCity, selectedCity);
}

/**
 * محاسبه فاصله یک کسب‌وکار تا موقعیت کاربر (در صورت وجود مختصات معتبر)
 */
export function resolveBusinessDistanceKm(
  business: Pick<BusinessItem, 'mapLat' | 'mapLng'>,
  userCoords?: UserCoords | null
): number | null {
  if (!userCoords) return null;
  if (!isValidIranCoords(userCoords.lat, userCoords.lng)) return null;
  if (!isValidIranCoords(business.mapLat, business.mapLng)) return null;
  return calculateHaversineDistanceKm(userCoords, {
    lat: business.mapLat as number,
    lng: business.mapLng as number,
  });
}

/**
 * مرتب‌سازی صعودی بر اساس فاصله GPS
 * کسب‌وکارهای بدون مختصات حذف نمی‌شوند بلکه در انتهای لیست قرار می‌گیرند.
 */
export function sortBusinessesByDistance(
  businesses: BusinessItem[],
  userCoords?: UserCoords | null
): BusinessItem[] {
  if (!userCoords) return [...businesses];
  return [...businesses].sort((a, b) => {
    const da = resolveBusinessDistanceKm(a, userCoords);
    const db = resolveBusinessDistanceKm(b, userCoords);
    if (da !== null && db !== null) {
      return da - db || (b.rating || 0) - (a.rating || 0);
    }
    if (da !== null) return -1;
    if (db !== null) return 1;
    return (b.rating || 0) - (a.rating || 0);
  });
}

/**
 * برگرداندن نام فارسی روز امروز در منطقه زمانی ایران (Asia/Tehran)
 */
export function getTodayPersianWeekdayName(now: Date = new Date()): string {
  try {
    const day = new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      timeZone: 'Asia/Tehran',
    }).format(now);
    const map: Record<string, string> = {
      Saturday: 'شنبه',
      Sunday: 'یکشنبه',
      Monday: 'دوشنبه',
      Tuesday: 'سه‌شنبه',
      Wednesday: 'چهارشنبه',
      Thursday: 'پنجشنبه',
      Friday: 'جمعه',
    };
    return map[day] || 'شنبه';
  } catch {
    return 'شنبه';
  }
}

/**
 * آیا این کسب‌وکار بر اساس برنامه کاری خود، امروز فعال/باز است؟
 */
export function isBusinessOpenToday(
  business: Pick<BusinessItem, 'workingHours' | 'workingHoursConfigured'>,
  now: Date = new Date()
): boolean {
  const hours: WorkingHourItem[] | undefined = business.workingHours;
  if (!Array.isArray(hours) || hours.length === 0) {
    return true;
  }
  const todayName = normalizePersianSearchText(getTodayPersianWeekdayName(now));
  const row = hours.find((h) => {
    const d = normalizePersianSearchText(h.dayName);
    return d === todayName || d.includes(todayName) || todayName.includes(d);
  });
  if (!row) return true;
  return Boolean(row.isOpen);
}

/**
 * آیا این کسب‌وکار بدون نیاز به پرداخت بیعانه آنلاین رزرو می‌شود؟
 */
export function businessRequiresNoDeposit(
  business: Pick<BusinessItem, 'depositEnabled' | 'depositPercent'>
): boolean {
  return !business.depositEnabled || Number(business.depositPercent || 0) <= 0;
}

/**
 * استخراج شهرهای دارای کسب‌وکار فعال همراه با تعداد مراکز هر شهر
 */
export function extractActiveCitiesWithCounts(
  businesses: BusinessItem[]
): Array<{ name: string; count: number; province: string }> {
  const counts = new Map<string, number>();
  for (const biz of businesses) {
    const cityName = (biz.city || 'اصفهان').trim();
    if (!cityName) continue;
    counts.set(cityName, (counts.get(cityName) || 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([name, count]) => ({
      name,
      count,
      province: findIranCityEntry(name)?.province || 'سایر استان‌ها',
    }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'fa'));
}

/**
 * استخراج محله‌های دارای سالن یا متخصص فعال همراه با نام شهر و تعداد مراکز
 * در صورت انتخاب یک شهر، فقط محله‌های همان شهر را برمی‌گرداند.
 */
export function extractActiveNeighborhoodsWithCounts(
  businesses: BusinessItem[],
  selectedCity?: string | null
): Array<{ name: string; city: string; count: number }> {
  const map = new Map<string, { name: string; city: string; count: number }>();
  for (const biz of businesses) {
    const cityName = (biz.city || 'اصفهان').trim();
    if (!matchesSelectedCity(cityName, selectedCity)) continue;
    const rawNeighborhood = (biz.neighborhood || '').trim();
    if (!rawNeighborhood) continue;
    const key = `${normalizePersianSearchText(cityName)}::${normalizePersianSearchText(rawNeighborhood)}`;
    const existing = map.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      map.set(key, { name: rawNeighborhood, city: cityName, count: 1 });
    }
  }
  return Array.from(map.values()).sort(
    (a, b) =>
      b.count - a.count ||
      a.city.localeCompare(b.city, 'fa') ||
      a.name.localeCompare(b.name, 'fa')
  );
}

export function readSavedUserLocation(): SavedUserLocationState {
  if (typeof window === 'undefined') {
    return {
      selectedCity: 'ALL',
      selectedNeighborhood: 'ALL',
      hasExplicitChoice: false,
      gpsPromptDismissed: false,
      coords: null,
    };
  }
  try {
    const raw = window.localStorage.getItem(USER_LOCATION_STORAGE_KEY);
    if (!raw) {
      return {
        selectedCity: 'ALL',
        selectedNeighborhood: 'ALL',
        hasExplicitChoice: false,
        gpsPromptDismissed: false,
        coords: null,
      };
    }
    const parsed = JSON.parse(raw) as Partial<SavedUserLocationState>;
    const validCoords =
      parsed.coords &&
      isValidIranCoords(parsed.coords.lat, parsed.coords.lng)
        ? { lat: parsed.coords.lat, lng: parsed.coords.lng }
        : null;
    return {
      selectedCity:
        typeof parsed.selectedCity === 'string' && parsed.selectedCity.trim()
          ? parsed.selectedCity.trim()
          : 'ALL',
      selectedNeighborhood:
        typeof parsed.selectedNeighborhood === 'string' &&
        parsed.selectedNeighborhood.trim()
          ? parsed.selectedNeighborhood.trim()
          : 'ALL',
      hasExplicitChoice: Boolean(parsed.hasExplicitChoice),
      gpsPromptDismissed: Boolean(parsed.gpsPromptDismissed),
      coords: validCoords,
    };
  } catch {
    return {
      selectedCity: 'ALL',
      selectedNeighborhood: 'ALL',
      hasExplicitChoice: false,
      gpsPromptDismissed: false,
      coords: null,
    };
  }
}

export function saveUserLocationState(
  next: SavedUserLocationState
): SavedUserLocationState {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        USER_LOCATION_STORAGE_KEY,
        JSON.stringify(next)
      );
      window.dispatchEvent(
        new CustomEvent(USER_LOCATION_CHANGE_EVENT, { detail: next })
      );
    } catch {
      // ignore quota errors
    }
  }
  return next;
}
