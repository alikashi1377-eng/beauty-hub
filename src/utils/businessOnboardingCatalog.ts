import type { BusinessType, ServiceAddonItem } from '../types/index.ts';
import { IRAN_CITY_NEIGHBORHOOD_MAP } from '../data/iranGeo';

export interface OnboardingSubServiceTemplate {
  id: string;
  title: string;
  categoryTitle: string;
  categorySlug: string;
  durationMinutes: number;
  priceToman: number;
  addons?: ServiceAddonItem[];
}

export interface OnboardingServiceCategoryGroup {
  id: string;
  title: string;
  categorySlug: string;
  items: OnboardingSubServiceTemplate[];
}

export interface OnboardingPresetKit {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  categorySlug: string;
  services: OnboardingSubServiceTemplate[];
}

export const ONBOARDING_BUSINESS_TYPE_PILLS: Array<{
  id: string;
  label: string;
  businessType: BusinessType;
  defaultCategorySlug: string;
  typeLabel: string;
}> = [
  {
    id: 'WOMEN_SALON',
    label: 'سالن زیبایی زنانه',
    businessType: 'WOMEN_SALON' as BusinessType,
    defaultCategorySlug: 'hair-color',
    typeLabel: 'سالن زیبایی زنانه',
  },
  {
    id: 'BEAUTY_CLINIC',
    label: 'کلینیک زیبایی',
    businessType: 'BEAUTY_CLINIC' as BusinessType,
    defaultCategorySlug: 'skin-facial',
    typeLabel: 'کلینیک زیبایی',
  },
  {
    id: 'LASER_CENTER',
    label: 'مرکز تخصصی لیزر',
    businessType: 'BEAUTY_CLINIC' as BusinessType,
    defaultCategorySlug: 'laser-hair-removal',
    typeLabel: 'مرکز تخصصی لیزر',
  },
  {
    id: 'INDEPENDENT_SPECIALIST',
    label: 'متخصص مستقل زیبایی',
    businessType: 'INDEPENDENT_SPECIALIST' as BusinessType,
    defaultCategorySlug: 'skin-facial',
    typeLabel: 'متخصص مستقل زیبایی',
  },
  {
    id: 'MEN_BARBERSHOP',
    label: 'آرایشگاه و پیرایش مردانه',
    businessType: 'MEN_BARBERSHOP' as BusinessType,
    defaultCategorySlug: 'men-barber',
    typeLabel: 'آرایشگاه مردانه',
  },
  {
    id: 'MASSAGE_SPA',
    label: 'مرکز ماساژ و اسپا',
    businessType: 'WOMEN_SALON' as BusinessType,
    defaultCategorySlug: 'massage-spa',
    typeLabel: 'مرکز ماساژ و اسپا',
  },
];

export const ONBOARDING_SERVICE_CATEGORIES: OnboardingServiceCategoryGroup[] = [
  {
    id: 'nails',
    title: 'ناخن',
    categorySlug: 'nails',
    items: [
      {
        id: 'sub-nail-1',
        title: 'کاشت ناخن',
        categoryTitle: 'ناخن',
        categorySlug: 'nails',
        durationMinutes: 90,
        priceToman: 650000,
        addons: [
          { id: 'ad-nail-design', title: 'طراحی و دیزاین ناخن (هر انگشت)', priceToman: 45000, durationMinutes: 15 },
          { id: 'ad-nail-chrome', title: 'لایه کروم یا داستر صدفی', priceToman: 90000, durationMinutes: 10 },
        ],
      },
      {
        id: 'sub-nail-2',
        title: 'ترمیم ناخن',
        categoryTitle: 'ناخن',
        categorySlug: 'nails',
        durationMinutes: 60,
        priceToman: 450000,
      },
      {
        id: 'sub-nail-3',
        title: 'لمینیت / استحکام‌بخشی ناخن',
        categoryTitle: 'ناخن',
        categorySlug: 'nails',
        durationMinutes: 60,
        priceToman: 480000,
      },
      {
        id: 'sub-nail-4',
        title: 'ژلیش ناخن طبیعی',
        categoryTitle: 'ناخن',
        categorySlug: 'nails',
        durationMinutes: 45,
        priceToman: 320000,
      },
      {
        id: 'sub-nail-5',
        title: 'مانیکور روسی',
        categoryTitle: 'ناخن',
        categorySlug: 'nails',
        durationMinutes: 40,
        priceToman: 250000,
      },
      {
        id: 'sub-nail-6',
        title: 'پدیکور و کف‌سابی VIP',
        categoryTitle: 'ناخن',
        categorySlug: 'nails',
        durationMinutes: 60,
        priceToman: 520000,
      },
      {
        id: 'sub-nail-7',
        title: 'طراحی ناخن',
        categoryTitle: 'ناخن',
        categorySlug: 'nails',
        durationMinutes: 30,
        priceToman: 180000,
      },
      {
        id: 'sub-nail-8',
        title: 'ریموو مواد ناخن',
        categoryTitle: 'ناخن',
        categorySlug: 'nails',
        durationMinutes: 30,
        priceToman: 200000,
      },
      {
        id: 'sub-nail-9',
        title: 'ترمیم تک ناخن',
        categoryTitle: 'ناخن',
        categorySlug: 'nails',
        durationMinutes: 20,
        priceToman: 95000,
      },
      {
        id: 'sub-nail-10',
        title: 'کاشت ژل و پلی‌ژل ناخن',
        categoryTitle: 'ناخن',
        categorySlug: 'nails',
        durationMinutes: 90,
        priceToman: 720000,
      },
      {
        id: 'sub-nail-11',
        title: 'ژلیش ناخن پا و پدیکور کلاسیک',
        categoryTitle: 'ناخن',
        categorySlug: 'nails',
        durationMinutes: 50,
        priceToman: 390000,
      },
      {
        id: 'sub-nail-12',
        title: 'پارافین‌تراپی دست و پا',
        categoryTitle: 'ناخن',
        categorySlug: 'nails',
        durationMinutes: 30,
        priceToman: 280000,
      },
    ],
  },
  {
    id: 'makeup',
    title: 'میکاپ',
    categorySlug: 'makeup-bridal',
    items: [
      {
        id: 'sub-mk-1',
        title: 'میکاپ محفلی و لایت',
        categoryTitle: 'میکاپ',
        categorySlug: 'makeup-bridal',
        durationMinutes: 75,
        priceToman: 1200000,
        addons: [
          { id: 'ad-mk-lash', title: 'مژه مصنوعی ابریشمی یک‌روزه', priceToman: 180000, durationMinutes: 10 },
          { id: 'ad-mk-fix', title: 'فیکس ضدآب ۲۴ ساعته', priceToman: 150000, durationMinutes: 5 },
        ],
      },
      {
        id: 'sub-mk-2',
        title: 'میکاپ VIP و گریم تخصصی',
        categoryTitle: 'میکاپ',
        categorySlug: 'makeup-bridal',
        durationMinutes: 90,
        priceToman: 1850000,
      },
      {
        id: 'sub-mk-3',
        title: 'پکیج میکاپ و شینیون عروس',
        categoryTitle: 'میکاپ',
        categorySlug: 'makeup-bridal',
        durationMinutes: 180,
        priceToman: 8500000,
      },
      {
        id: 'sub-mk-4',
        title: 'تست و مشاوره میکاپ',
        categoryTitle: 'میکاپ',
        categorySlug: 'makeup-bridal',
        durationMinutes: 45,
        priceToman: 450000,
      },
      {
        id: 'sub-mk-5',
        title: 'میکاپ نامزدی و عقد',
        categoryTitle: 'میکاپ',
        categorySlug: 'makeup-bridal',
        durationMinutes: 120,
        priceToman: 3500000,
      },
      {
        id: 'sub-mk-6',
        title: 'میکاپ ویژه همراه عروس',
        categoryTitle: 'میکاپ',
        categorySlug: 'makeup-bridal',
        durationMinutes: 90,
        priceToman: 2200000,
      },
      {
        id: 'sub-mk-7',
        title: 'میکاپ چشم و کانتورینگ تخصصی',
        categoryTitle: 'میکاپ',
        categorySlug: 'makeup-bridal',
        durationMinutes: 45,
        priceToman: 850000,
      },
      {
        id: 'sub-mk-8',
        title: 'میکاپ نچرال روزانه و عکاسی',
        categoryTitle: 'میکاپ',
        categorySlug: 'makeup-bridal',
        durationMinutes: 60,
        priceToman: 950000,
      },
    ],
  },
  {
    id: 'haircut',
    title: 'کوتاهی مو',
    categorySlug: 'hair-color',
    items: [
      {
        id: 'sub-hc-1',
        title: 'کوتاهی ژورنالی و لیرینگ',
        categoryTitle: 'کوتاهی مو',
        categorySlug: 'hair-color',
        durationMinutes: 45,
        priceToman: 420000,
        addons: [
          { id: 'ad-hc-wash', title: 'شست‌وشو با شامپو و ماسک کراتین', priceToman: 95000, durationMinutes: 15 },
          { id: 'ad-hc-blowdry', title: 'براشینگ و استایل نهایی', priceToman: 180000, durationMinutes: 20 },
        ],
      },
      {
        id: 'sub-hc-2',
        title: 'کوتاهی کلاسیک مو',
        categoryTitle: 'کوتاهی مو',
        categorySlug: 'hair-color',
        durationMinutes: 30,
        priceToman: 320000,
      },
      {
        id: 'sub-hc-3',
        title: 'موخوره‌گیری روسی بدون کوتاهی قد',
        categoryTitle: 'کوتاهی مو',
        categorySlug: 'hair-color',
        durationMinutes: 60,
        priceToman: 480000,
      },
      {
        id: 'sub-hc-4',
        title: 'کوتاهی مدل باب، پیکسی و کره‌ای',
        categoryTitle: 'کوتاهی مو',
        categorySlug: 'hair-color',
        durationMinutes: 45,
        priceToman: 490000,
      },
      {
        id: 'sub-hc-5',
        title: 'اصلاح چتری و فریم صورت',
        categoryTitle: 'کوتاهی مو',
        categorySlug: 'hair-color',
        durationMinutes: 20,
        priceToman: 150000,
      },
      {
        id: 'sub-hc-6',
        title: 'نوک‌گیری و مرتب‌سازی قد مو',
        categoryTitle: 'کوتاهی مو',
        categorySlug: 'hair-color',
        durationMinutes: 25,
        priceToman: 240000,
      },
      {
        id: 'sub-hc-7',
        title: 'کوتاهی مو کودک و نوجوان',
        categoryTitle: 'کوتاهی مو',
        categorySlug: 'hair-color',
        durationMinutes: 30,
        priceToman: 260000,
      },
      {
        id: 'sub-hc-8',
        title: 'پکیج کوتاهی، شست‌وشو و براشینگ کامل',
        categoryTitle: 'کوتاهی مو',
        categorySlug: 'hair-color',
        durationMinutes: 60,
        priceToman: 590000,
      },
    ],
  },
  {
    id: 'hair-style',
    title: 'استایل مو',
    categorySlug: 'hair-color',
    items: [
      {
        id: 'sub-hs-1',
        title: 'شینیون محفلی و اروپایی',
        categoryTitle: 'استایل مو',
        categorySlug: 'hair-color',
        durationMinutes: 60,
        priceToman: 850000,
      },
      {
        id: 'sub-hs-2',
        title: 'براشینگ حرفه‌ای و حجم‌دهی',
        categoryTitle: 'استایل مو',
        categorySlug: 'hair-color',
        durationMinutes: 40,
        priceToman: 380000,
      },
      {
        id: 'sub-hs-3',
        title: 'کرلی و ویو مو',
        categoryTitle: 'استایل مو',
        categorySlug: 'hair-color',
        durationMinutes: 45,
        priceToman: 450000,
      },
      {
        id: 'sub-hs-4',
        title: 'بافت ژورنالی مو',
        categoryTitle: 'استایل مو',
        categorySlug: 'hair-color',
        durationMinutes: 45,
        priceToman: 350000,
      },
      {
        id: 'sub-hs-5',
        title: 'شینیون کلاسیک و مجلسی VIP',
        categoryTitle: 'استایل مو',
        categorySlug: 'hair-color',
        durationMinutes: 75,
        priceToman: 1200000,
      },
      {
        id: 'sub-hs-6',
        title: 'شینیون تخصصی عروس و نامزدی',
        categoryTitle: 'استایل مو',
        categorySlug: 'hair-color',
        durationMinutes: 90,
        priceToman: 2500000,
      },
      {
        id: 'sub-hs-7',
        title: 'اتومو و صافی موقت مو',
        categoryTitle: 'استایل مو',
        categorySlug: 'hair-color',
        durationMinutes: 35,
        priceToman: 320000,
      },
      {
        id: 'sub-hs-8',
        title: 'بافت آفریقایی، مکزیکی و هلندی',
        categoryTitle: 'استایل مو',
        categorySlug: 'hair-color',
        durationMinutes: 90,
        priceToman: 780000,
      },
    ],
  },
  {
    id: 'hair-color',
    title: 'رنگ و لایت',
    categorySlug: 'hair-color',
    items: [
      {
        id: 'sub-col-1',
        title: 'آمبره، بالیاژ و ایرتاچ تخصصی',
        categoryTitle: 'رنگ و لایت',
        categorySlug: 'hair-color',
        durationMinutes: 180,
        priceToman: 2800000,
        addons: [
          { id: 'ad-col-olaplex', title: 'پلکس‌تراپی محافظ مو حین دکلره', priceToman: 450000, durationMinutes: 20 },
        ],
      },
      {
        id: 'sub-col-2',
        title: 'رنگ کامل مو',
        categoryTitle: 'رنگ و لایت',
        categorySlug: 'hair-color',
        durationMinutes: 90,
        priceToman: 950000,
      },
      {
        id: 'sub-col-3',
        title: 'ریشه‌گیری و رنگساژ',
        categoryTitle: 'رنگ و لایت',
        categorySlug: 'hair-color',
        durationMinutes: 60,
        priceToman: 650000,
      },
      {
        id: 'sub-col-4',
        title: 'مش و هایلایت فویلی',
        categoryTitle: 'رنگ و لایت',
        categorySlug: 'hair-color',
        durationMinutes: 150,
        priceToman: 2400000,
      },
      {
        id: 'sub-col-5',
        title: 'سامبره و لایت نچرال',
        categoryTitle: 'رنگ و لایت',
        categorySlug: 'hair-color',
        durationMinutes: 150,
        priceToman: 2200000,
      },
      {
        id: 'sub-col-6',
        title: 'فیس‌فریم و هیدن لایت',
        categoryTitle: 'رنگ و لایت',
        categorySlug: 'hair-color',
        durationMinutes: 90,
        priceToman: 1200000,
      },
      {
        id: 'sub-col-7',
        title: 'تمام دکلره یکدست',
        categoryTitle: 'رنگ و لایت',
        categorySlug: 'hair-color',
        durationMinutes: 150,
        priceToman: 2500000,
      },
      {
        id: 'sub-col-8',
        title: 'تصحیح رنگ و ریموو رنگ تیره یا حنا',
        categoryTitle: 'رنگ و لایت',
        categorySlug: 'hair-color',
        durationMinutes: 120,
        priceToman: 1800000,
      },
      {
        id: 'sub-col-9',
        title: 'تست تار مو و مشاوره رنگ',
        categoryTitle: 'رنگ و لایت',
        categorySlug: 'hair-color',
        durationMinutes: 30,
        priceToman: 200000,
      },
    ],
  },
  {
    id: 'hair-care',
    title: 'احیا و مراقبت مو',
    categorySlug: 'hair-color',
    items: [
      {
        id: 'sub-care-1',
        title: 'کراتین و صافی ابریشمی مو',
        categoryTitle: 'احیا و مراقبت مو',
        categorySlug: 'hair-color',
        durationMinutes: 150,
        priceToman: 2500000,
      },
      {
        id: 'sub-care-2',
        title: 'پروتئین‌تراپی و احیای سرد/گرم',
        categoryTitle: 'احیا و مراقبت مو',
        categorySlug: 'hair-color',
        durationMinutes: 120,
        priceToman: 1850000,
      },
      {
        id: 'sub-care-3',
        title: 'بوتاکس و آبرسانی عمیق مو',
        categoryTitle: 'احیا و مراقبت مو',
        categorySlug: 'hair-color',
        durationMinutes: 90,
        priceToman: 1600000,
      },
      {
        id: 'sub-care-4',
        title: 'نانوکراتین بدون بو و قرنطینه',
        categoryTitle: 'احیا و مراقبت مو',
        categorySlug: 'hair-color',
        durationMinutes: 150,
        priceToman: 2800000,
      },
      {
        id: 'sub-care-5',
        title: 'فیلرتراپی و پلکس‌تراپی موهای دکلره',
        categoryTitle: 'احیا و مراقبت مو',
        categorySlug: 'hair-color',
        durationMinutes: 75,
        priceToman: 1350000,
      },
      {
        id: 'sub-care-6',
        title: 'طلاتراپی و خاویارتراپی مو',
        categoryTitle: 'احیا و مراقبت مو',
        categorySlug: 'hair-color',
        durationMinutes: 90,
        priceToman: 1950000,
      },
      {
        id: 'sub-care-7',
        title: 'اسکراپ و پاکسازی تخصصی کف سر (اسکالپ)',
        categoryTitle: 'احیا و مراقبت مو',
        categorySlug: 'hair-color',
        durationMinutes: 50,
        priceToman: 780000,
      },
      {
        id: 'sub-care-8',
        title: 'اوزون‌تراپی و ماکرومیست احیای مو',
        categoryTitle: 'احیا و مراقبت مو',
        categorySlug: 'hair-color',
        durationMinutes: 45,
        priceToman: 650000,
      },
    ],
  },
  {
    id: 'hair-extension',
    title: 'اکستنشن مو',
    categorySlug: 'hair-color',
    items: [
      {
        id: 'sub-ext-1',
        title: 'نصب اکستنشن مو طبیعی (لیزری / کراتین)',
        categoryTitle: 'اکستنشن مو',
        categorySlug: 'hair-color',
        durationMinutes: 120,
        priceToman: 1900000,
      },
      {
        id: 'sub-ext-2',
        title: 'ترمیم و سرچسب اکستنشن مو',
        categoryTitle: 'اکستنشن مو',
        categorySlug: 'hair-color',
        durationMinutes: 90,
        priceToman: 980000,
      },
      {
        id: 'sub-ext-3',
        title: 'اکستنشن مو با رینگ و میکرورینگ',
        categoryTitle: 'اکستنشن مو',
        categorySlug: 'hair-color',
        durationMinutes: 100,
        priceToman: 1450000,
      },
      {
        id: 'sub-ext-4',
        title: 'اکستنشن تیپ و نواری (Tape-in)',
        categoryTitle: 'اکستنشن مو',
        categorySlug: 'hair-color',
        durationMinutes: 60,
        priceToman: 1250000,
      },
      {
        id: 'sub-ext-5',
        title: 'ریموو ایمن اکستنشن بدون آسیب',
        categoryTitle: 'اکستنشن مو',
        categorySlug: 'hair-color',
        durationMinutes: 45,
        priceToman: 450000,
      },
      {
        id: 'sub-ext-6',
        title: 'رنگ و هم‌رنگ‌سازی موی اکستنشن',
        categoryTitle: 'اکستنشن مو',
        categorySlug: 'hair-color',
        durationMinutes: 60,
        priceToman: 750000,
      },
    ],
  },
  {
    id: 'face-wax',
    title: 'اصلاح صورت',
    categorySlug: 'eyelash-brow',
    items: [
      {
        id: 'sub-fw-1',
        title: 'اصلاح صورت و ابرو با بند',
        categoryTitle: 'اصلاح صورت',
        categorySlug: 'eyelash-brow',
        durationMinutes: 30,
        priceToman: 220000,
      },
      {
        id: 'sub-fw-2',
        title: 'اصلاح صورت با شمع و وکس گیاهی',
        categoryTitle: 'اصلاح صورت',
        categorySlug: 'eyelash-brow',
        durationMinutes: 35,
        priceToman: 290000,
      },
      {
        id: 'sub-fw-3',
        title: 'اصلاح صورت با تیغ و درماپلنینگ ملایم',
        categoryTitle: 'اصلاح صورت',
        categorySlug: 'eyelash-brow',
        durationMinutes: 30,
        priceToman: 280000,
      },
      {
        id: 'sub-fw-4',
        title: 'اصلاح و تمیزکردن پشت لب و چانه',
        categoryTitle: 'اصلاح صورت',
        categorySlug: 'eyelash-brow',
        durationMinutes: 15,
        priceToman: 120000,
      },
      {
        id: 'sub-fw-5',
        title: 'اصلاح صورت همراه با ماسک آرام‌بخش و خنک‌کننده',
        categoryTitle: 'اصلاح صورت',
        categorySlug: 'eyelash-brow',
        durationMinutes: 40,
        priceToman: 340000,
      },
      {
        id: 'sub-fw-6',
        title: 'وکس و اپیلاسیون کامل دست و پا',
        categoryTitle: 'اصلاح صورت',
        categorySlug: 'eyelash-brow',
        durationMinutes: 45,
        priceToman: 420000,
      },
    ],
  },
  {
    id: 'brows',
    title: 'ابرو',
    categorySlug: 'eyelash-brow',
    items: [
      {
        id: 'sub-br-1',
        title: 'طراحی و قرینه‌سازی ابرو',
        categoryTitle: 'ابرو',
        categorySlug: 'eyelash-brow',
        durationMinutes: 25,
        priceToman: 180000,
      },
      {
        id: 'sub-br-2',
        title: 'لیفت و لمینیت ابرو با مواد اورجینال',
        categoryTitle: 'ابرو',
        categorySlug: 'eyelash-brow',
        durationMinutes: 45,
        priceToman: 480000,
      },
      {
        id: 'sub-br-3',
        title: 'رنگ و حنای ابرو',
        categoryTitle: 'ابرو',
        categorySlug: 'eyelash-brow',
        durationMinutes: 20,
        priceToman: 150000,
      },
      {
        id: 'sub-br-4',
        title: 'اصلاح تخصصی ابرو با بند و موچین',
        categoryTitle: 'ابرو',
        categorySlug: 'eyelash-brow',
        durationMinutes: 20,
        priceToman: 160000,
      },
      {
        id: 'sub-br-5',
        title: 'بوتاکس و تقویتی تار ابرو',
        categoryTitle: 'ابرو',
        categorySlug: 'eyelash-brow',
        durationMinutes: 30,
        priceToman: 320000,
      },
      {
        id: 'sub-br-6',
        title: 'اکستنشن و کاشت موقت ابرو',
        categoryTitle: 'ابرو',
        categorySlug: 'eyelash-brow',
        durationMinutes: 45,
        priceToman: 420000,
      },
      {
        id: 'sub-br-7',
        title: 'دکلره و روشن‌سازی ملایم ابرو',
        categoryTitle: 'ابرو',
        categorySlug: 'eyelash-brow',
        durationMinutes: 20,
        priceToman: 170000,
      },
    ],
  },
  {
    id: 'eyelash',
    title: 'مژه',
    categorySlug: 'eyelash-brow',
    items: [
      {
        id: 'sub-lsh-1',
        title: 'اکستنشن مژه والیوم و اسپایکی',
        categoryTitle: 'مژه',
        categorySlug: 'eyelash-brow',
        durationMinutes: 90,
        priceToman: 680000,
      },
      {
        id: 'sub-lsh-2',
        title: 'ترمیم اکستنشن مژه',
        categoryTitle: 'مژه',
        categorySlug: 'eyelash-brow',
        durationMinutes: 60,
        priceToman: 450000,
      },
      {
        id: 'sub-lsh-3',
        title: 'لیفت و لمینیت مژه',
        categoryTitle: 'مژه',
        categorySlug: 'eyelash-brow',
        durationMinutes: 50,
        priceToman: 490000,
      },
      {
        id: 'sub-lsh-4',
        title: 'کاشت موقت مژه (هیدن)',
        categoryTitle: 'مژه',
        categorySlug: 'eyelash-brow',
        durationMinutes: 35,
        priceToman: 340000,
      },
      {
        id: 'sub-lsh-5',
        title: 'اکستنشن مژه کلاسیک نچرال',
        categoryTitle: 'مژه',
        categorySlug: 'eyelash-brow',
        durationMinutes: 75,
        priceToman: 550000,
      },
      {
        id: 'sub-lsh-6',
        title: 'اکستنشن مژه مگاوالیوم و خط‌چشمی',
        categoryTitle: 'مژه',
        categorySlug: 'eyelash-brow',
        durationMinutes: 105,
        priceToman: 790000,
      },
      {
        id: 'sub-lsh-7',
        title: 'اکستنشن مژه هیبریدی و کیم کارداشیان',
        categoryTitle: 'مژه',
        categorySlug: 'eyelash-brow',
        durationMinutes: 90,
        priceToman: 690000,
      },
      {
        id: 'sub-lsh-8',
        title: 'ریموو تخصصی و ایمن مژه',
        categoryTitle: 'مژه',
        categorySlug: 'eyelash-brow',
        durationMinutes: 25,
        priceToman: 180000,
      },
    ],
  },
  {
    id: 'skin-facial',
    title: 'پوست و فیشیال',
    categorySlug: 'skin-facial',
    items: [
      {
        id: 'sub-sk-1',
        title: 'فیشیال کلاسیک و پاکسازی پوست',
        categoryTitle: 'پوست و فیشیال',
        categorySlug: 'skin-facial',
        durationMinutes: 60,
        priceToman: 650000,
        addons: [
          { id: 'ad-sk-mask', title: 'ماسک طلا و نوردرمانی LED', priceToman: 180000, durationMinutes: 15 },
          { id: 'ad-sk-eye', title: 'پکیج آبرسانی دور چشم', priceToman: 160000, durationMinutes: 10 },
        ],
      },
      {
        id: 'sub-sk-2',
        title: 'فیشیال VIP و هیدرافیشیال آبرسان',
        categoryTitle: 'پوست و فیشیال',
        categorySlug: 'skin-facial',
        durationMinutes: 75,
        priceToman: 980000,
      },
      {
        id: 'sub-sk-3',
        title: 'اسیدتراپی و درمان لک و جوش',
        categoryTitle: 'پوست و فیشیال',
        categorySlug: 'skin-facial',
        durationMinutes: 60,
        priceToman: 890000,
      },
      {
        id: 'sub-sk-4',
        title: 'کربوکسی‌تراپی و جوانسازی پوست',
        categoryTitle: 'پوست و فیشیال',
        categorySlug: 'skin-facial',
        durationMinutes: 60,
        priceToman: 950000,
      },
      {
        id: 'sub-sk-5',
        title: 'میکرودرم ابریژن و لایه‌برداری ملایم',
        categoryTitle: 'پوست و فیشیال',
        categorySlug: 'skin-facial',
        durationMinutes: 45,
        priceToman: 680000,
      },
      {
        id: 'sub-sk-6',
        title: 'آبرسانی عمیق و کلاژن‌تراپی پوست',
        categoryTitle: 'پوست و فیشیال',
        categorySlug: 'skin-facial',
        durationMinutes: 60,
        priceToman: 850000,
      },
      {
        id: 'sub-sk-7',
        title: 'درمان و بستن منافذ باز و کنترل چربی پوست',
        categoryTitle: 'پوست و فیشیال',
        categorySlug: 'skin-facial',
        durationMinutes: 60,
        priceToman: 820000,
      },
      {
        id: 'sub-sk-8',
        title: 'پکیج تخصصی روشن‌سازی و مراقبت دور چشم',
        categoryTitle: 'پوست و فیشیال',
        categorySlug: 'skin-facial',
        durationMinutes: 40,
        priceToman: 550000,
      },
      {
        id: 'sub-sk-9',
        title: 'آنالیز پوست با دستگاه و مشاوره روتین خانگی',
        categoryTitle: 'پوست و فیشیال',
        categorySlug: 'skin-facial',
        durationMinutes: 30,
        priceToman: 250000,
      },
    ],
  },
  {
    id: 'laser-hair-removal',
    title: 'لیزر موهای زائد',
    categorySlug: 'laser-hair-removal',
    items: [
      {
        id: 'sub-lsr-1',
        title: 'پکیج لیزر فول‌بادی بانوان',
        categoryTitle: 'لیزر موهای زائد',
        categorySlug: 'laser-hair-removal',
        durationMinutes: 45,
        priceToman: 790000,
        addons: [
          { id: 'ad-lsr-pack', title: 'پک سری شخصی و ژل خنک‌کننده اختصاصی', priceToman: 65000, durationMinutes: 0 },
        ],
      },
      {
        id: 'sub-lsr-2',
        title: 'پکیج لیزر کاربردی (دست، پا، زیربغل و بیکینی)',
        categoryTitle: 'لیزر موهای زائد',
        categorySlug: 'laser-hair-removal',
        durationMinutes: 35,
        priceToman: 590000,
      },
      {
        id: 'sub-lsr-3',
        title: 'پکیج لیزر فول‌بادی آقایان',
        categoryTitle: 'لیزر موهای زائد',
        categorySlug: 'laser-hair-removal',
        durationMinutes: 60,
        priceToman: 1150000,
      },
      {
        id: 'sub-lsr-4',
        title: 'لیزر ناحیه‌ای (صورت یا زیربغل و بیکینی)',
        categoryTitle: 'لیزر موهای زائد',
        categorySlug: 'laser-hair-removal',
        durationMinutes: 20,
        priceToman: 320000,
      },
      {
        id: 'sub-lsr-5',
        title: 'لیزر توتال‌بادی (کل بدن بانوان)',
        categoryTitle: 'لیزر موهای زائد',
        categorySlug: 'laser-hair-removal',
        durationMinutes: 60,
        priceToman: 980000,
      },
      {
        id: 'sub-lsr-6',
        title: 'لیزر دست کامل و پا کامل',
        categoryTitle: 'لیزر موهای زائد',
        categorySlug: 'laser-hair-removal',
        durationMinutes: 35,
        priceToman: 520000,
      },
      {
        id: 'sub-lsr-7',
        title: 'لیزر صورت و گردن بانوان',
        categoryTitle: 'لیزر موهای زائد',
        categorySlug: 'laser-hair-removal',
        durationMinutes: 20,
        priceToman: 260000,
      },
      {
        id: 'sub-lsr-8',
        title: 'لیزر خط ریش، گردن و سینه آقایان',
        categoryTitle: 'لیزر موهای زائد',
        categorySlug: 'laser-hair-removal',
        durationMinutes: 30,
        priceToman: 480000,
      },
    ],
  },
  {
    id: 'permanent-makeup',
    title: 'آرایش دائم',
    categorySlug: 'eyelash-brow',
    items: [
      {
        id: 'sub-pm-1',
        title: 'میکروبلیدینگ و فیبروز ابرو',
        categoryTitle: 'آرایش دائم',
        categorySlug: 'eyelash-brow',
        durationMinutes: 120,
        priceToman: 2200000,
      },
      {
        id: 'sub-pm-2',
        title: 'شیدینگ لب و رژلب دائم',
        categoryTitle: 'آرایش دائم',
        categorySlug: 'eyelash-brow',
        durationMinutes: 120,
        priceToman: 2100000,
      },
      {
        id: 'sub-pm-3',
        title: 'خط چشم و بن‌مژه دائم',
        categoryTitle: 'آرایش دائم',
        categorySlug: 'eyelash-brow',
        durationMinutes: 90,
        priceToman: 1650000,
      },
      {
        id: 'sub-pm-4',
        title: 'نانوبلیدینگ و بولدبروز طبیعی',
        categoryTitle: 'آرایش دائم',
        categorySlug: 'eyelash-brow',
        durationMinutes: 120,
        priceToman: 2450000,
      },
      {
        id: 'sub-pm-5',
        title: 'شیدینگ و سایه پودری ابرو',
        categoryTitle: 'آرایش دائم',
        categorySlug: 'eyelash-brow',
        durationMinutes: 110,
        priceToman: 1950000,
      },
      {
        id: 'sub-pm-6',
        title: 'ساکورا لیپس و کانتور لب نچرال',
        categoryTitle: 'آرایش دائم',
        categorySlug: 'eyelash-brow',
        durationMinutes: 120,
        priceToman: 2300000,
      },
      {
        id: 'sub-pm-7',
        title: 'بن‌مژه ظریف و مینیاتوری',
        categoryTitle: 'آرایش دائم',
        categorySlug: 'eyelash-brow',
        durationMinutes: 75,
        priceToman: 1350000,
      },
      {
        id: 'sub-pm-8',
        title: 'ترمیم و رفرش آرایش دائم',
        categoryTitle: 'آرایش دائم',
        categorySlug: 'eyelash-brow',
        durationMinutes: 60,
        priceToman: 850000,
      },
    ],
  },
  {
    id: 'men-barber',
    title: 'پیرایش و استایل مردانه',
    categorySlug: 'men-barber',
    items: [
      {
        id: 'sub-mb-1',
        title: 'اصلاح سر و فید تخصصی',
        categoryTitle: 'پیرایش و استایل مردانه',
        categorySlug: 'men-barber',
        durationMinutes: 40,
        priceToman: 320000,
        addons: [
          { id: 'ad-mb-wash', title: 'شست‌وشو و ماساژ سر با شامپو تخصصی', priceToman: 80000, durationMinutes: 10 },
          { id: 'ad-mb-beard', title: 'آنکادر و خط‌گیری ریش با تیغ و بخور', priceToman: 110000, durationMinutes: 15 },
          { id: 'ad-mb-mask', title: 'بلک‌ماسک و پاکسازی سریع صورت', priceToman: 120000, durationMinutes: 15 },
        ],
      },
      {
        id: 'sub-mb-2',
        title: 'اصلاح و استایل ریش و سبیل',
        categoryTitle: 'پیرایش و استایل مردانه',
        categorySlug: 'men-barber',
        durationMinutes: 25,
        priceToman: 180000,
      },
      {
        id: 'sub-mb-3',
        title: 'پکیج VIP اصلاح سر، ریش، شست‌وشو و وکس صورت',
        categoryTitle: 'پیرایش و استایل مردانه',
        categorySlug: 'men-barber',
        durationMinutes: 60,
        priceToman: 550000,
      },
      {
        id: 'sub-mb-4',
        title: 'پکیج گریم و استایل داماد',
        categoryTitle: 'پیرایش و استایل مردانه',
        categorySlug: 'men-barber',
        durationMinutes: 120,
        priceToman: 3500000,
      },
      {
        id: 'sub-mb-5',
        title: 'اصلاح کلاسیک سر با قیچی',
        categoryTitle: 'پیرایش و استایل مردانه',
        categorySlug: 'men-barber',
        durationMinutes: 35,
        priceToman: 290000,
      },
      {
        id: 'sub-mb-6',
        title: 'پاکسازی و فیشیال صورت آقایان',
        categoryTitle: 'پیرایش و استایل مردانه',
        categorySlug: 'men-barber',
        durationMinutes: 45,
        priceToman: 480000,
      },
      {
        id: 'sub-mb-7',
        title: 'حالت‌دهی، فر یا کراتین مو آقایان',
        categoryTitle: 'پیرایش و استایل مردانه',
        categorySlug: 'men-barber',
        durationMinutes: 75,
        priceToman: 950000,
      },
      {
        id: 'sub-mb-8',
        title: 'اصلاح کودک و نوجوان',
        categoryTitle: 'پیرایش و استایل مردانه',
        categorySlug: 'men-barber',
        durationMinutes: 30,
        priceToman: 220000,
      },
    ],
  },
  {
    id: 'massage-spa',
    title: 'ماساژ و اسپا',
    categorySlug: 'massage-spa',
    items: [
      {
        id: 'sub-msg-1',
        title: 'ماساژ ریلکسیشن و سوئدی (۶۰ دقیقه)',
        categoryTitle: 'ماساژ و اسپا',
        categorySlug: 'massage-spa',
        durationMinutes: 60,
        priceToman: 850000,
        addons: [
          { id: 'ad-msg-aroma', title: 'روغن آروماتراپی گرم و کمپرس گیاهی', priceToman: 140000, durationMinutes: 10 },
        ],
      },
      {
        id: 'sub-msg-2',
        title: 'ماساژ بافت عمیق و ریکاوری عضلات',
        categoryTitle: 'ماساژ و اسپا',
        categorySlug: 'massage-spa',
        durationMinutes: 60,
        priceToman: 980000,
      },
      {
        id: 'sub-msg-3',
        title: 'ماساژ سنگ داغ و اسپای بدن',
        categoryTitle: 'ماساژ و اسپا',
        categorySlug: 'massage-spa',
        durationMinutes: 75,
        priceToman: 1150000,
      },
      {
        id: 'sub-msg-4',
        title: 'ماساژ آروماتراپی با روغن‌های طبیعی',
        categoryTitle: 'ماساژ و اسپا',
        categorySlug: 'massage-spa',
        durationMinutes: 60,
        priceToman: 920000,
      },
      {
        id: 'sub-msg-5',
        title: 'ماساژ تایلندی و کششی بدن',
        categoryTitle: 'ماساژ و اسپا',
        categorySlug: 'massage-spa',
        durationMinutes: 75,
        priceToman: 1100000,
      },
      {
        id: 'sub-msg-6',
        title: 'ماساژ سر، گردن و شانه (رفع استرس و خستگی)',
        categoryTitle: 'ماساژ و اسپا',
        categorySlug: 'massage-spa',
        durationMinutes: 35,
        priceToman: 520000,
      },
      {
        id: 'sub-msg-7',
        title: 'ماساژ صورت و لیفتینگ طبیعی',
        categoryTitle: 'ماساژ و اسپا',
        categorySlug: 'massage-spa',
        durationMinutes: 45,
        priceToman: 650000,
      },
      {
        id: 'sub-msg-8',
        title: 'اسکراب بدن و اسپا حمام مراکشی VIP',
        categoryTitle: 'ماساژ و اسپا',
        categorySlug: 'massage-spa',
        durationMinutes: 90,
        priceToman: 1450000,
      },
    ],
  },
];

export const TIMETO_ONBOARDING_PRESET_KITS: OnboardingPresetKit[] = [
  {
    id: 'kit-laser',
    title: 'پکیج ۱-کلیکی مرکز لیزر',
    subtitle: 'فول‌بادی بانوان، کاربردی، فول‌بادی آقایان و ناحیه‌ای',
    badge: 'ویژه کلینیک و لیزر',
    categorySlug: 'laser-hair-removal',
    services: ONBOARDING_SERVICE_CATEGORIES.find((c) => c.id === 'laser-hair-removal')?.items || [],
  },
  {
    id: 'kit-facial',
    title: 'پکیج ۱-کلیکی فیشیال و پوست',
    subtitle: 'فیشیال کلاسیک، هیدرافیشیال VIP، اسیدتراپی و کربوکسی',
    badge: 'ویژه اسکین‌کر',
    categorySlug: 'skin-facial',
    services: ONBOARDING_SERVICE_CATEGORIES.find((c) => c.id === 'skin-facial')?.items || [],
  },
  {
    id: 'kit-salon-popular',
    title: 'پکیج ۱-کلیکی سالن زیبایی',
    subtitle: 'کاشت و ترمیم ناخن، میکاپ، کوتاهی، رنگ و اکستنشن مژه',
    badge: 'پرطرفدار سالن‌ها',
    categorySlug: 'hair-color',
    services: [
      ONBOARDING_SERVICE_CATEGORIES[0].items[0],
      ONBOARDING_SERVICE_CATEGORIES[0].items[1],
      ONBOARDING_SERVICE_CATEGORIES[1].items[0],
      ONBOARDING_SERVICE_CATEGORIES[2].items[0],
      ONBOARDING_SERVICE_CATEGORIES[4].items[0],
      ONBOARDING_SERVICE_CATEGORIES[9].items[0],
    ],
  },
  {
    id: 'kit-barber-men',
    title: 'پکیج ۱-کلیکی آرایشگاه مردانه',
    subtitle: 'اصلاح سر + آپشن شست‌وشو و ماسک، اصلاح ریش و پکیج VIP',
    badge: 'همراه با آپشن شست‌وشو',
    categorySlug: 'men-barber',
    services: ONBOARDING_SERVICE_CATEGORIES.find((c) => c.id === 'men-barber')?.items || [],
  },
];

export const MIN_ADVANCE_NOTICE_OPTIONS = [
  { value: 30, label: '۳۰ دقیقه' },
  { value: 60, label: '۱ ساعت' },
  { value: 120, label: '۲ ساعت' },
  { value: 1440, label: '۱ روز' },
];

export const MAX_FUTURE_BOOKING_DAYS_OPTIONS = [
  { value: 14, label: '۱۴ روز' },
  { value: 30, label: '۳۰ روز' },
  { value: 60, label: '۶۰ روز' },
  { value: 90, label: '۹۰ روز' },
];

export const CANCELLATION_DEADLINE_HOURS_OPTIONS = [
  { value: 2, label: '۲ ساعت' },
  { value: 12, label: '۱۲ ساعت' },
  { value: 24, label: '۲۴ ساعت' },
  { value: 48, label: '۴۸ ساعت' },
];

export const DEPOSIT_PERCENT_OPTIONS = [
  { value: 0, label: 'بدون بیعانه' },
  { value: 20, label: '۲۰٪' },
  { value: 30, label: '۳۰٪' },
  { value: 50, label: '۵۰٪' },
  { value: 100, label: '۱۰۰٪ (کامل)' },
];

export const LATE_CANCEL_PENALTY_OPTIONS = [
  {
    value: 0,
    label: 'بدون خسارت',
    summary: 'بازگشت ۱۰۰٪ بیعانه به کیف پول مشتری حتی در لغو دیرهنگام',
  },
  {
    value: 30,
    label: '۳۰٪ خسارت',
    summary: 'کسر ۳۰٪ خسارت برای شما و بازگشت ۷۰٪ بیعانه به کیف پول مشتری',
  },
  {
    value: 50,
    label: '۵۰٪ خسارت',
    summary: 'کسر ۵۰٪ خسارت برای شما و بازگشت ۵۰٪ بیعانه به کیف پول مشتری',
  },
  {
    value: 100,
    label: '۱۰۰٪ (کل بیعانه)',
    summary: 'عدم بازگشت بیعانه — کل مبلغ بیعانه در لغو دیرهنگام برای شما می‌ماند',
  },
];

export const ONBOARDING_COVER_PRESETS: Array<{
  id: string;
  title: string;
  url: string;
}> = [
  {
    id: 'cov-salon-luxury',
    title: 'سالن زیبایی مدرن',
    url: 'https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=1000&q=80',
  },
  {
    id: 'cov-clinic-laser',
    title: 'کلینیک زیبایی و لیزر',
    url: 'https://images.unsplash.com/photo-1629909613654-28e377c37b09?auto=format&fit=crop&w=1000&q=80',
  },
  {
    id: 'cov-facial-spa',
    title: 'فیشیال و اسپا',
    url: 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=1000&q=80',
  },
  {
    id: 'cov-barber-men',
    title: 'باربرشاپ و پیرایش مردانه',
    url: 'https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&w=1000&q=80',
  },
  {
    id: 'cov-nails-studio',
    title: 'استودیو ناخن و مژه',
    url: 'https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&w=1000&q=80',
  },
];

export const ONBOARDING_AVATAR_PRESETS: Array<{
  id: string;
  title: string;
  iconKey:
    | 'hairBeauty'
    | 'aestheticClinic'
    | 'laserSkincare'
    | 'nailsGlam'
    | 'makeupBeauty'
    | 'barberGrooming';
}> = [
  {
    id: 'av-hair',
    title: 'سالن زیبایی',
    iconKey: 'hairBeauty',
  },
  {
    id: 'av-clinic',
    title: 'کلینیک و لیزر',
    iconKey: 'aestheticClinic',
  },
  {
    id: 'av-facial',
    title: 'فیشیال و پوست',
    iconKey: 'laserSkincare',
  },
  {
    id: 'av-nail',
    title: 'ناخن و دیزاین',
    iconKey: 'nailsGlam',
  },
  {
    id: 'av-makeup',
    title: 'میکاپ و عروس',
    iconKey: 'makeupBeauty',
  },
  {
    id: 'av-barber',
    title: 'آرایشگاه مردانه',
    iconKey: 'barberGrooming',
  },
];

export const IRAN_CITY_NEIGHBORHOODS: Record<string, string[]> = {
  ...IRAN_CITY_NEIGHBORHOOD_MAP,
  اصفهان: [
    'چهارباغ بالا',
    'مرداویج',
    'نظر میانی',
    'شیخ صدوق',
    'توحید',
    'خاقانی',
    'سپاهان‌شهر',
    'ملک‌شهر',
    'بوستان سعدی',
    'پروین',
    'درچه',
  ],
  تهران: [
    'سعادت‌آباد',
    'شهرک غرب',
    'ونک',
    'جردن (نلسون ماندلا)',
    'پاسداران',
    'فرمانیه',
    'تهرانپارس',
    'مرزداران',
    'صادقیه',
    'اندرزگو',
  ],
  شیراز: ['معالی‌آباد', 'ستارخان', 'عفیف‌آباد', 'قصرالدشت', 'قدوسی غربی', 'زرگری'],
  مشهد: ['احمدآباد', 'سجاد', 'وکیل‌آباد', 'هاشمیه', 'کوثر', 'فرهاد'],
  کرج: ['گوهردشت', 'مهرشهر', 'جهانشهر', 'عظیمیه', 'گلشهر'],
};

/**
 * پاک‌سازی و استانداردسازی اسلاگ/آیدی اینستاگرام برای ساخت لینک اختصاصی timeto.ir/slug
 */
export function sanitizeBusinessSlugInput(raw: string): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/^@+/, '')
    .replace(/^https?:\/\/(www\.)?(instagram\.com|timeto\.ir)\//i, '')
    .toLowerCase()
    .replace(/[._\s]+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned.slice(0, 32);
}

/**
 * بررسی آزاد بودن اسلاگ و پیشنهاد جایگزین در صورت تکراری بودن
 */
export function checkBusinessSlugAvailability(
  slug: string,
  existingSlugs: string[],
  currentOwnedSlug?: string
): {
  normalizedSlug: string;
  isValidFormat: boolean;
  isAvailable: boolean;
  suggestion?: string;
} {
  const normalizedSlug = sanitizeBusinessSlugInput(slug);
  if (normalizedSlug.length < 3) {
    return {
      normalizedSlug,
      isValidFormat: false,
      isAvailable: false,
    };
  }

  const lowerExisting = new Set(
    existingSlugs
      .map((s) => String(s || '').trim().toLowerCase())
      .filter((s) => s && s !== String(currentOwnedSlug || '').trim().toLowerCase())
  );

  const reserved = new Set([
    'app',
    'admin',
    'login',
    'me',
    'search',
    'categories',
    'pricing',
    'about',
    'help',
    'guides',
    'business',
    'booking',
    'salon',
    'pro',
  ]);

  const isTaken =
    reserved.has(normalizedSlug) || lowerExisting.has(normalizedSlug);

  if (!isTaken) {
    return {
      normalizedSlug,
      isValidFormat: true,
      isAvailable: true,
    };
  }

  let suffix = 2;
  let candidate = `${normalizedSlug}-${suffix}`;
  while (lowerExisting.has(candidate) || reserved.has(candidate)) {
    suffix += 1;
    candidate = `${normalizedSlug}-${suffix}`;
  }

  return {
    normalizedSlug,
    isValidFormat: true,
    isAvailable: false,
    suggestion: candidate,
  };
}

export type RegisterStepId = 'PHONE' | 'OTP' | 'INTRO';
export type WizardStageId =
  | 'WELCOME'
  | 'STEP_1_ENVIRONMENT'
  | 'STEP_2_SERVICES'
  | 'STEP_TEAM_STAFF'
  | 'STEP_4_HOURS'
  | 'STEP_5_RULES'
  | 'STEP_6_PROFILE'
  | 'CELEBRATION';

export interface OnboardingProgressState {
  phase: 'REGISTER' | 'ONBOARDING' | 'COMPLETED';
  registerStep: RegisterStepId;
  wizardStage: WizardStageId;
  selectedPillId?: string;
  phone?: string;
  updatedAtMs: number;
}

export const ONBOARDING_DRAFT_STORAGE_KEY = 'timeto_onboarding_draft_v2';
export const ONBOARDING_PROGRESS_STORAGE_KEY = 'timeto_onboarding_progress_v1';

const VALID_REGISTER_STEPS = new Set<RegisterStepId>(['PHONE', 'OTP', 'INTRO']);
const VALID_WIZARD_STAGES = new Set<WizardStageId>([
  'WELCOME',
  'STEP_1_ENVIRONMENT',
  'STEP_2_SERVICES',
  'STEP_TEAM_STAFF',
  'STEP_4_HOURS',
  'STEP_5_RULES',
  'STEP_6_PROFILE',
  'CELEBRATION',
]);

export function queryParamToWizardStage(param: string | null | undefined): WizardStageId | null {
  const normalized = String(param || '').trim().toLowerCase();
  if (normalized === 'welcome') return 'WELCOME';
  if (normalized === 'step1') return 'STEP_1_ENVIRONMENT';
  if (normalized === 'step2') return 'STEP_2_SERVICES';
  if (normalized === 'stepteam' || normalized === 'team') return 'STEP_TEAM_STAFF';
  if (normalized === 'step3' || normalized === 'step4') return 'STEP_4_HOURS';
  if (normalized === 'step5') return 'STEP_5_RULES';
  if (normalized === 'step6') return 'STEP_6_PROFILE';
  if (normalized === 'celebration') return 'CELEBRATION';
  return null;
}

export function wizardStageToQueryParam(stage: WizardStageId): string | null {
  switch (stage) {
    case 'WELCOME':
      return null;
    case 'STEP_1_ENVIRONMENT':
      return 'step1';
    case 'STEP_2_SERVICES':
      return 'step2';
    case 'STEP_TEAM_STAFF':
      return 'stepteam';
    case 'STEP_4_HOURS':
      return 'step4';
    case 'STEP_5_RULES':
      return 'step5';
    case 'STEP_6_PROFILE':
      return 'step6';
    case 'CELEBRATION':
      return 'celebration';
  }
}

export function queryParamToRegisterStep(
  param: string | null | undefined
): RegisterStepId | null {
  const normalized = String(param || '').trim().toLowerCase();
  if (normalized === 'phone') return 'PHONE';
  if (normalized === 'otp') return 'OTP';
  if (normalized === 'intro') return 'INTRO';
  return null;
}

export function registerStepToQueryParam(step: RegisterStepId): string | null {
  if (step === 'OTP') return 'otp';
  if (step === 'INTRO') return 'intro';
  return null;
}

export function computeOnboardingHistoryBackDelta<T extends string>(
  pushedStack: T[],
  targetStep: T
): number | null {
  if (pushedStack.length <= 1) return null;
  for (let i = pushedStack.length - 2; i >= 0; i -= 1) {
    if (pushedStack[i] === targetStep) {
      return i - (pushedStack.length - 1);
    }
  }
  return null;
}

export function reconcileOnboardingHistoryStack<T extends string>(
  currentStack: T[],
  resolvedStep: T
): T[] {
  const existingIdx = currentStack.lastIndexOf(resolvedStep);
  if (existingIdx >= 0) {
    return currentStack.slice(0, existingIdx + 1);
  }
  return [...currentStack, resolvedStep];
}

export function readOnboardingProgressFromStorage(
  storage?: Pick<Storage, 'getItem'> | null
): OnboardingProgressState | null {
  try {
    const store =
      storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    if (!store) return null;
    const raw = store.getItem(ONBOARDING_PROGRESS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<OnboardingProgressState>;
    if (!parsed || typeof parsed !== 'object') return null;

    const phase =
      parsed.phase === 'REGISTER' ||
      parsed.phase === 'ONBOARDING' ||
      parsed.phase === 'COMPLETED'
        ? parsed.phase
        : 'REGISTER';

    const registerStep: RegisterStepId =
      parsed.registerStep && VALID_REGISTER_STEPS.has(parsed.registerStep)
        ? parsed.registerStep
        : 'PHONE';

    const wizardStage: WizardStageId =
      parsed.wizardStage && VALID_WIZARD_STAGES.has(parsed.wizardStage)
        ? parsed.wizardStage
        : 'WELCOME';

    return {
      phase,
      registerStep,
      wizardStage,
      selectedPillId:
        typeof parsed.selectedPillId === 'string'
          ? parsed.selectedPillId
          : undefined,
      phone: typeof parsed.phone === 'string' ? parsed.phone : undefined,
      updatedAtMs:
        typeof parsed.updatedAtMs === 'number'
          ? parsed.updatedAtMs
          : Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveOnboardingProgressToStorage(
  patch: Partial<OnboardingProgressState>,
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null
): OnboardingProgressState {
  const store =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  const existing = readOnboardingProgressFromStorage(store);
  const next: OnboardingProgressState = {
    phase: existing?.phase ?? 'REGISTER',
    registerStep: existing?.registerStep ?? 'PHONE',
    wizardStage: existing?.wizardStage ?? 'WELCOME',
    selectedPillId: existing?.selectedPillId,
    phone: existing?.phone,
    ...patch,
    updatedAtMs: Date.now(),
  };
  try {
    store?.setItem(ONBOARDING_PROGRESS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function clearOnboardingProgressStorage(
  storage?: Pick<Storage, 'removeItem'> | null
): void {
  try {
    const store =
      storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    store?.removeItem(ONBOARDING_PROGRESS_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function normalizeFullName(rawName: string): string {
  return String(rawName || '')
    .trim()
    .replace(/\s+/g, ' ');
}

/**
 * بررسی اینکه کاربر حتماً هم نام و هم نام خانوادگی را وارد کرده باشد
 */
export function isValidFullName(rawName: string): boolean {
  const normalized = normalizeFullName(rawName);
  if (!normalized) return false;
  const parts = normalized.split(' ').filter(Boolean);
  if (parts.length < 2) return false;
  const meaningfulParts = parts.filter(
    (part) => (part.match(/\p{L}/gu) || []).length >= 2
  );
  return meaningfulParts.length >= 2;
}

