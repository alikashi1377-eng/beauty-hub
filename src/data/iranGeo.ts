export interface IranCityEntry {
  name: string;
  province: string;
  lat: number;
  lng: number;
  isMajor?: boolean;
  neighborhoods?: string[];
}

export interface IranProvinceGroup {
  province: string;
  cities: string[];
}

/**
 * مرجع سبک و کامل ۳۱ استان و شهرهای اصلی ایران همراه با مختصات مرکزی و محله‌های پرتکرار
 * برای انتخابگر شهر، جستجوی کشوری، جابه‌جایی خودکار نقشه ثبت موقعیت و تشخیص نزدیک‌ترین شهر با GPS.
 */
export const IRAN_CITY_DIRECTORY: IranCityEntry[] = [
  // استان تهران
  {
    name: 'تهران',
    province: 'تهران',
    lat: 35.6892,
    lng: 51.389,
    isMajor: true,
    neighborhoods: [
      'سعادت‌آباد',
      'شهرک غرب',
      'ونک',
      'نیاوران',
      'زعفرانیه',
      'فرمانیه',
      'الهیه',
      'پاسداران',
      'جردن',
      'یوسف‌آباد',
      'تهرانپارس',
      'پونک',
      'صادقیه',
      'اکباتان',
      'ولنجک',
    ],
  },
  { name: 'شهریار', province: 'تهران', lat: 35.6596, lng: 51.059 },
  { name: 'اسلامشهر', province: 'تهران', lat: 35.5522, lng: 51.235 },
  { name: 'پردیس', province: 'تهران', lat: 35.744, lng: 51.802 },
  { name: 'ورامین', province: 'تهران', lat: 35.325, lng: 51.646 },
  { name: 'دماوند', province: 'تهران', lat: 35.701, lng: 52.058 },
  { name: 'لواسان', province: 'تهران', lat: 35.818, lng: 51.629 },
  { name: 'رباط‌کریم', province: 'تهران', lat: 35.485, lng: 51.083 },
  { name: 'قرچک', province: 'تهران', lat: 35.439, lng: 51.569 },
  { name: 'پاکدشت', province: 'تهران', lat: 35.479, lng: 51.68 },
  { name: 'قدس', province: 'تهران', lat: 35.721, lng: 51.109 },
  { name: 'ملارد', province: 'تهران', lat: 35.666, lng: 50.977 },
  { name: 'اندیشه', province: 'تهران', lat: 35.687, lng: 51.023 },
  { name: 'نسیم‌شهر', province: 'تهران', lat: 35.565, lng: 51.165 },
  { name: 'بومهن', province: 'تهران', lat: 35.729, lng: 51.862 },
  { name: 'رودهن', province: 'تهران', lat: 35.734, lng: 51.908 },
  { name: 'فیروزکوه', province: 'تهران', lat: 35.756, lng: 52.771 },

  // استان اصفهان
  {
    name: 'اصفهان',
    province: 'اصفهان',
    lat: 32.6546,
    lng: 51.668,
    isMajor: true,
    neighborhoods: [
      'چهارباغ بالا',
      'مرداویج',
      'نظر شرقی',
      'شیخ صدوق جنوبی',
      'جلفا',
      'حکیم‌نظامی',
      'مشتاق',
      'سعادت‌آباد',
      'سپاهان‌شهر',
      'خانه اصفهان',
      'پروین',
      'ملک‌شهر',
      'دروازه شیراز',
      'کاوه',
    ],
  },
  { name: 'کاشان', province: 'اصفهان', lat: 33.985, lng: 51.41 },
  { name: 'نجف‌آباد', province: 'اصفهان', lat: 32.634, lng: 51.367 },
  { name: 'خمینی‌شهر', province: 'اصفهان', lat: 32.685, lng: 51.529 },
  { name: 'شاهین‌شهر', province: 'اصفهان', lat: 32.86, lng: 51.552 },
  { name: 'شهرضا', province: 'اصفهان', lat: 32.008, lng: 51.867 },
  { name: 'فولادشهر', province: 'اصفهان', lat: 32.492, lng: 51.42 },
  { name: 'درچه', province: 'اصفهان', lat: 32.615, lng: 51.556 },
  { name: 'فلاورجان', province: 'اصفهان', lat: 32.555, lng: 51.506 },
  { name: 'زرین‌شهر', province: 'اصفهان', lat: 32.389, lng: 51.377 },
  { name: 'مبارکه', province: 'اصفهان', lat: 32.346, lng: 51.505 },
  { name: 'دولت‌آباد', province: 'اصفهان', lat: 32.799, lng: 51.695 },
  { name: 'بهارستان', province: 'اصفهان', lat: 32.487, lng: 51.773 },
  { name: 'گزبرخوار', province: 'اصفهان', lat: 32.804, lng: 51.621 },
  { name: 'خورزوق', province: 'اصفهان', lat: 32.775, lng: 51.653 },
  { name: 'قهدریجان', province: 'اصفهان', lat: 32.577, lng: 51.454 },
  { name: 'ابریشم', province: 'اصفهان', lat: 32.557, lng: 51.568 },
  { name: 'اصغرآباد', province: 'اصفهان', lat: 32.681, lng: 51.471 },
  { name: 'پیربکران', province: 'اصفهان', lat: 32.467, lng: 51.559 },
  { name: 'تیران', province: 'اصفهان', lat: 32.702, lng: 51.154 },
  { name: 'آران و بیدگل', province: 'اصفهان', lat: 34.058, lng: 51.484 },
  { name: 'گلپایگان', province: 'اصفهان', lat: 33.454, lng: 50.288 },
  { name: 'خوانسار', province: 'اصفهان', lat: 33.22, lng: 50.315 },
  { name: 'نائین', province: 'اصفهان', lat: 32.86, lng: 53.087 },
  { name: 'نطنز', province: 'اصفهان', lat: 33.511, lng: 51.918 },
  { name: 'بادرود', province: 'اصفهان', lat: 33.688, lng: 52.012 },
  { name: 'اردستان', province: 'اصفهان', lat: 33.376, lng: 52.369 },
  { name: 'سمیرم', province: 'اصفهان', lat: 31.414, lng: 51.569 },
  { name: 'دهاقان', province: 'اصفهان', lat: 31.94, lng: 51.648 },
  { name: 'چمگردان', province: 'اصفهان', lat: 32.404, lng: 51.335 },
  { name: 'سده لنجان', province: 'اصفهان', lat: 32.374, lng: 51.318 },
  { name: 'کلیشاد و سودرجان', province: 'اصفهان', lat: 32.556, lng: 51.522 },
  { name: 'ورزنه', province: 'اصفهان', lat: 32.421, lng: 52.648 },
  { name: 'کوهپایه', province: 'اصفهان', lat: 32.712, lng: 52.435 },
  { name: 'چادگان', province: 'اصفهان', lat: 32.768, lng: 50.629 },

  // استان خراسان رضوی
  {
    name: 'مشهد',
    province: 'خراسان رضوی',
    lat: 36.2605,
    lng: 59.6168,
    isMajor: true,
    neighborhoods: [
      'احمدآباد',
      'سجاد',
      'وکیل‌آباد',
      'هاشمیه',
      'کوهسنگی',
      'فرامرز عباسی',
      'ملک‌آباد',
      'قاسم‌آباد',
      'پیروزی',
    ],
  },
  { name: 'نیشابور', province: 'خراسان رضوی', lat: 36.2133, lng: 58.7958 },
  { name: 'سبزوار', province: 'خراسان رضوی', lat: 36.2126, lng: 57.6819 },
  { name: 'تربت‌حیدریه', province: 'خراسان رضوی', lat: 35.274, lng: 59.219 },
  { name: 'طرقبه', province: 'خراسان رضوی', lat: 36.311, lng: 59.373 },
  { name: 'شاندیز', province: 'خراسان رضوی', lat: 36.395, lng: 59.295 },
  { name: 'چناران', province: 'خراسان رضوی', lat: 36.645, lng: 59.121 },
  { name: 'کاشمر', province: 'خراسان رضوی', lat: 35.238, lng: 58.466 },
  { name: 'قوچان', province: 'خراسان رضوی', lat: 37.106, lng: 58.509 },

  // استان فارس
  {
    name: 'شیراز',
    province: 'فارس',
    lat: 29.5918,
    lng: 52.5837,
    isMajor: true,
    neighborhoods: [
      'معالی‌آباد',
      'قدوسی غربی',
      'عفیف‌آباد',
      'ستارخان',
      'زرگری',
      'قصرالدشت',
      'صدرا',
      'فرهنگ‌شهر',
      'چمران',
    ],
  },
  { name: 'مرودشت', province: 'فارس', lat: 29.8742, lng: 52.8025 },
  { name: 'جهرم', province: 'فارس', lat: 28.5, lng: 53.5605 },
  { name: 'کازرون', province: 'فارس', lat: 29.6195, lng: 51.6541 },
  { name: 'فسا', province: 'فارس', lat: 28.9383, lng: 53.6482 },
  { name: 'زرقان', province: 'فارس', lat: 29.773, lng: 52.719 },
  { name: 'صدرا', province: 'فارس', lat: 29.811, lng: 52.501 },
  { name: 'لار', province: 'فارس', lat: 27.684, lng: 54.341 },
  { name: 'آباده', province: 'فارس', lat: 31.161, lng: 52.651 },
  { name: 'داراب', province: 'فارس', lat: 28.752, lng: 54.544 },
  { name: 'سپیدان', province: 'فارس', lat: 30.26, lng: 51.984 },

  // استان البرز
  {
    name: 'کرج',
    province: 'البرز',
    lat: 35.84,
    lng: 50.9391,
    isMajor: true,
    neighborhoods: [
      'گوهردشت',
      'مهرشهر',
      'عظیمیه',
      'جهانشهر',
      'دهقان‌ویلا',
      'گلشهر',
      'باغستان',
      'فردیس',
    ],
  },
  { name: 'فردیس', province: 'البرز', lat: 35.724, lng: 50.988 },
  { name: 'هشتگرد', province: 'البرز', lat: 35.962, lng: 50.68 },
  { name: 'نظرآباد', province: 'البرز', lat: 35.952, lng: 50.607 },
  { name: 'کمال‌شهر', province: 'البرز', lat: 35.862, lng: 50.87 },
  { name: 'ماهدشت', province: 'البرز', lat: 35.729, lng: 50.813 },
  { name: 'محمدشهر', province: 'البرز', lat: 35.764, lng: 50.916 },
  { name: 'اشتهارد', province: 'البرز', lat: 35.726, lng: 50.366 },

  // استان آذربایجان شرقی
  {
    name: 'تبریز',
    province: 'آذربایجان شرقی',
    lat: 38.0962,
    lng: 46.2738,
    isMajor: true,
    neighborhoods: ['ولیعصر', 'آبرسان', 'رشدیه', 'ائل‌گلی', 'نصف‌راه', 'زعفرانیه'],
  },
  { name: 'مراغه', province: 'آذربایجان شرقی', lat: 37.392, lng: 46.239 },
  { name: 'مرند', province: 'آذربایجان شرقی', lat: 38.433, lng: 45.775 },
  { name: 'میانه', province: 'آذربایجان شرقی', lat: 37.421, lng: 47.715 },

  // استان آذربایجان غربی
  {
    name: 'ارومیه',
    province: 'آذربایجان غربی',
    lat: 37.5527,
    lng: 45.0761,
    isMajor: true,
    neighborhoods: ['خیام', 'استادان', 'دانشکده', 'مولوی', 'گلسرخی'],
  },
  { name: 'خوی', province: 'آذربایجان غربی', lat: 38.5503, lng: 44.9521 },
  { name: 'مهاباد', province: 'آذربایجان غربی', lat: 36.7631, lng: 45.7222 },
  { name: 'میاندوآب', province: 'آذربایجان غربی', lat: 36.969, lng: 46.103 },

  // استان خوزستان
  {
    name: 'اهواز',
    province: 'خوزستان',
    lat: 31.3183,
    lng: 48.6706,
    isMajor: true,
    neighborhoods: ['کیانپارس', 'زیتون کارمندی', 'گلستان', 'پادادشهر', 'کوروش', 'امانیه'],
  },
  { name: 'آبادان', province: 'خوزستان', lat: 30.3392, lng: 48.3043 },
  { name: 'دزفول', province: 'خوزستان', lat: 32.383, lng: 48.401 },
  { name: 'خرمشهر', province: 'خوزستان', lat: 30.439, lng: 48.166 },
  { name: 'بندرماهشهر', province: 'خوزستان', lat: 30.558, lng: 49.198 },

  // استان قم
  {
    name: 'قم',
    province: 'قم',
    lat: 34.6416,
    lng: 50.8746,
    isMajor: true,
    neighborhoods: ['سالاریه', 'زنبیل‌آباد', 'صفاشهر', 'دور شهر', 'باجک', 'بنیاد'],
  },

  // استان گیلان
  {
    name: 'رشت',
    province: 'گیلان',
    lat: 37.2808,
    lng: 49.5832,
    isMajor: true,
    neighborhoods: ['گلسار', 'منظریه', 'مطهری', 'معلم', 'لاکانی', 'تختی'],
  },
  { name: 'لاهیجان', province: 'گیلان', lat: 37.2071, lng: 50.0038 },
  { name: 'بندرانزلی', province: 'گیلان', lat: 37.4727, lng: 49.4622 },
  { name: 'لنگرود', province: 'گیلان', lat: 37.197, lng: 50.153 },
  { name: 'تالش', province: 'گیلان', lat: 37.801, lng: 48.906 },
  { name: 'آستارا', province: 'گیلان', lat: 38.429, lng: 48.872 },
  { name: 'فومن', province: 'گیلان', lat: 37.224, lng: 49.313 },
  { name: 'صومعه‌سرا', province: 'گیلان', lat: 37.311, lng: 49.322 },
  { name: 'آستانه‌اشرفیه', province: 'گیلان', lat: 37.263, lng: 49.944 },

  // استان مازندران
  {
    name: 'ساری',
    province: 'مازندران',
    lat: 36.5633,
    lng: 53.0601,
    isMajor: true,
    neighborhoods: ['فرهنگ', 'قارن', 'بلوار خزر', 'امیرمازندرانی'],
  },
  { name: 'بابل', province: 'مازندران', lat: 36.5513, lng: 52.679 },
  { name: 'آمل', province: 'مازندران', lat: 36.4696, lng: 52.3507 },
  { name: 'قائم‌شهر', province: 'مازندران', lat: 36.4631, lng: 52.8601 },
  { name: 'بابلسر', province: 'مازندران', lat: 36.7025, lng: 52.6576 },
  { name: 'چالوس', province: 'مازندران', lat: 36.655, lng: 51.4204 },
  { name: 'نوشهر', province: 'مازندران', lat: 36.648, lng: 51.496 },
  { name: 'رامسر', province: 'مازندران', lat: 36.924, lng: 50.642 },

  // استان کرمان
  {
    name: 'کرمان',
    province: 'کرمان',
    lat: 30.2839,
    lng: 57.0834,
    isMajor: true,
    neighborhoods: ['جمهوری', 'هزارویکشب', 'آزادی', 'بلوار فردوسی', 'شفا'],
  },
  { name: 'سیرجان', province: 'کرمان', lat: 29.452, lng: 55.681 },
  { name: 'رفسنجان', province: 'کرمان', lat: 30.4067, lng: 55.9939 },
  { name: 'جیرفت', province: 'کرمان', lat: 28.678, lng: 57.74 },

  // استان یزد
  {
    name: 'یزد',
    province: 'یزد',
    lat: 31.8974,
    lng: 54.3569,
    isMajor: true,
    neighborhoods: ['صفائیه', 'آزادشهر', 'بلوار جمهوری', 'کاشانی', 'ملاصدرا'],
  },
  { name: 'میبد', province: 'یزد', lat: 32.25, lng: 54.017 },
  { name: 'اردکان', province: 'یزد', lat: 32.31, lng: 54.018 },

  // استان کرمانشاه
  {
    name: 'کرمانشاه',
    province: 'کرمانشاه',
    lat: 34.3142,
    lng: 47.065,
    isMajor: true,
    neighborhoods: ['نوبهار', 'گلستان', 'مسکن', '۲۲ بهمن', 'کسری'],
  },
  { name: 'اسلام‌آباد غرب', province: 'کرمانشاه', lat: 34.109, lng: 46.527 },

  // استان هرمزگان
  {
    name: 'بندرعباس',
    province: 'هرمزگان',
    lat: 27.1865,
    lng: 56.2808,
    isMajor: true,
    neighborhoods: ['گلشهر', 'رسالت', 'داماهی', 'نخل ناخدا', 'سیدجمال'],
  },
  { name: 'کیش', province: 'هرمزگان', lat: 26.5325, lng: 53.9868 },
  { name: 'قشم', province: 'هرمزگان', lat: 26.949, lng: 56.271 },
  { name: 'میناب', province: 'هرمزگان', lat: 27.131, lng: 57.087 },

  // استان گلستان
  {
    name: 'گرگان',
    province: 'گلستان',
    lat: 36.8427,
    lng: 54.4439,
    isMajor: true,
    neighborhoods: ['ناهارخوران', 'عدالت', 'ولیعصر', 'شالیکوبی', 'گلشهر'],
  },
  { name: 'گنبدکاووس', province: 'گلستان', lat: 37.25, lng: 55.167 },

  // استان همدان
  {
    name: 'همدان',
    province: 'همدان',
    lat: 34.7983,
    lng: 48.5146,
    isMajor: true,
    neighborhoods: ['سعیدیه', 'آرامگاه بوعلی', 'مهدیه', 'استادان', 'هنرستان'],
  },
  { name: 'ملایر', province: 'همدان', lat: 34.296, lng: 48.823 },
  { name: 'نهاوند', province: 'همدان', lat: 34.188, lng: 48.377 },

  // استان مرکزی
  {
    name: 'اراک',
    province: 'مرکزی',
    lat: 34.0917,
    lng: 49.6892,
    isMajor: true,
    neighborhoods: ['عباس‌آباد', 'ملک', 'خرم', 'جهان‌پناه', 'هپکو'],
  },
  { name: 'ساوه', province: 'مرکزی', lat: 35.0213, lng: 50.3566 },

  // استان قزوین
  {
    name: 'قزوین',
    province: 'قزوین',
    lat: 36.2797,
    lng: 50.0049,
    isMajor: true,
    neighborhoods: ['خیام', 'فردوسی', 'نوروزیان', 'دانشگاه', 'پونک'],
  },

  // استان زنجان
  {
    name: 'زنجان',
    province: 'زنجان',
    lat: 36.6736,
    lng: 48.4787,
    isMajor: true,
    neighborhoods: ['سعدی', 'اعتمادیه', 'انصاریه', 'گلشهر', 'کارمندان'],
  },
  { name: 'ابهر', province: 'زنجان', lat: 36.146, lng: 49.218 },

  // استان اردبیل
  {
    name: 'اردبیل',
    province: 'اردبیل',
    lat: 38.2498,
    lng: 48.2933,
    isMajor: true,
    neighborhoods: ['حافظ', 'کارشناسان', 'شریعتی', 'میدان سرعین'],
  },

  // استان بوشهر
  {
    name: 'بوشهر',
    province: 'بوشهر',
    lat: 28.9234,
    lng: 50.8203,
    isMajor: true,
    neighborhoods: ['سنگی', 'بهمنی', 'عاشوری', 'ساحلی'],
  },
  { name: 'برازجان', province: 'بوشهر', lat: 29.267, lng: 51.216 },

  // استان لرستان
  {
    name: 'خرم‌آباد',
    province: 'لرستان',
    lat: 33.4878,
    lng: 48.3558,
    isMajor: true,
    neighborhoods: ['انقلاب', 'کیو', 'شصت‌متری', 'علوی'],
  },
  { name: 'بروجرد', province: 'لرستان', lat: 33.8973, lng: 48.7516 },

  // استان کردستان
  {
    name: 'سنندج',
    province: 'کردستان',
    lat: 35.3119,
    lng: 46.996,
    isMajor: true,
    neighborhoods: ['پاسداران', 'مبارک‌آباد', 'آبیدر', 'بهاران', 'فردوسی'],
  },
  { name: 'سقز', province: 'کردستان', lat: 36.2499, lng: 46.2735 },

  // استان سیستان و بلوچستان
  {
    name: 'زاهدان',
    province: 'سیستان و بلوچستان',
    lat: 29.4963,
    lng: 60.8629,
    isMajor: true,
    neighborhoods: ['زیباشهر', 'دانشگاه', 'خیام', 'معلم'],
  },
  { name: 'چابهار', province: 'سیستان و بلوچستان', lat: 25.2919, lng: 60.643 },

  // استان چهارمحال و بختیاری
  {
    name: 'شهرکرد',
    province: 'چهارمحال و بختیاری',
    lat: 32.3256,
    lng: 50.8644,
    isMajor: true,
    neighborhoods: ['سعدی', 'کاشانی', 'میرآباد', 'ملت'],
  },

  // استان کهگیلویه و بویراحمد
  {
    name: 'یاسوج',
    province: 'کهگیلویه و بویراحمد',
    lat: 30.6682,
    lng: 51.588,
    isMajor: true,
    neighborhoods: ['گلستان', 'معلم', 'آزادگان', 'سردارجنگل'],
  },

  // استان سمنان
  {
    name: 'سمنان',
    province: 'سمنان',
    lat: 35.5769,
    lng: 53.392,
    isMajor: true,
    neighborhoods: ['باغ فردوس', 'قدس', 'گلستان', 'مولوی'],
  },
  { name: 'شاهرود', province: 'سمنان', lat: 36.4182, lng: 54.9763 },

  // استان خراسان شمالی
  {
    name: 'بجنورد',
    province: 'خراسان شمالی',
    lat: 37.4747,
    lng: 57.329,
    isMajor: true,
    neighborhoods: ['طالقانی', 'شریعتی', 'مطهری', 'شهرک گلستان'],
  },

  // استان خراسان جنوبی
  {
    name: 'بیرجند',
    province: 'خراسان جنوبی',
    lat: 32.8663,
    lng: 59.2211,
    isMajor: true,
    neighborhoods: ['معلم', 'غفاری', 'محلاتی', 'پاسداران'],
  },

  // استان ایلام
  {
    name: 'ایلام',
    province: 'ایلام',
    lat: 33.6374,
    lng: 46.4227,
    isMajor: true,
    neighborhoods: ['سعدی', 'پاسداران', 'رسالت', 'ولیعصر'],
  },
];

export const IRAN_ALL_CITY_NAMES: string[] = IRAN_CITY_DIRECTORY.map(
  (c) => c.name
);

export const IRAN_CITY_NEIGHBORHOOD_MAP: Record<string, string[]> =
  IRAN_CITY_DIRECTORY.reduce<Record<string, string[]>>((acc, entry) => {
    if (entry.neighborhoods && entry.neighborhoods.length > 0) {
      acc[entry.name] = entry.neighborhoods;
    }
    return acc;
  }, {});

export const IRAN_PROVINCES_GROUPED: IranProvinceGroup[] = (() => {
  const map = new Map<string, string[]>();
  for (const entry of IRAN_CITY_DIRECTORY) {
    const list = map.get(entry.province) || [];
    if (!list.includes(entry.name)) {
      list.push(entry.name);
    }
    map.set(entry.province, list);
  }
  return Array.from(map.entries()).map(([province, cities]) => ({
    province,
    cities,
  }));
})();

function normalizeCityLookupKey(value?: string | null): string {
  if (!value) return '';
  return String(value)
    .toLowerCase()
    .replace(/\u200c/g, ' ')
    .replace(/\u064a/g, 'ی')
    .replace(/\u0649/g, 'ی')
    .replace(/\u0643/g, 'ک')
    .replace(/\u0622/g, 'آ')
    .replace(/[\u0623\u0625]/g, 'ا')
    .replace(/[\u064b-\u0652\u0670]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function findIranCityEntry(cityName?: string | null): IranCityEntry | null {
  const target = normalizeCityLookupKey(cityName);
  if (!target) return null;
  return (
    IRAN_CITY_DIRECTORY.find((c) => normalizeCityLookupKey(c.name) === target) ||
    IRAN_CITY_DIRECTORY.find((c) =>
      target.includes(normalizeCityLookupKey(c.name))
    ) ||
    null
  );
}
