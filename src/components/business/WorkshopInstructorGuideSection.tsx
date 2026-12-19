import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CreditCard,
  ExternalLink,
  Film,
  GraduationCap,
  HelpCircle,
  KeyRound,
  Link2,
  MessageCircle,
  PhoneCall,
  PlayCircle,
  ShieldCheck,
  Sparkles,
  Video,
} from 'lucide-react';
import {
  BusinessItem,
  BusinessWorkshopItem,
  WorkshopRegistrationItem,
  WorkshopVideoProvider,
} from '../../types';
import {
  getTodayJalaliString,
  resolveVideoEmbedInfo,
} from '../../utils/workshopLogic';
import { toPersianDigits } from '../../utils/formatters';

interface VideoGuideProviderSpec {
  id: WorkshopVideoProvider | 'DRIVE';
  title: string;
  subtitle: string;
  recommended?: boolean;
  signupUrl: string;
  signupLabel: string;
  steps: string[];
  exampleUrl: string;
}

const VIDEO_UPLOAD_PROVIDERS: VideoGuideProviderSpec[] = [
  {
    id: 'APARAT',
    title: 'آپارات (رایگان و آسان)',
    subtitle: 'بهترین گزینه برای شروع بدون هزینه سرور',
    recommended: true,
    signupUrl: 'https://www.aparat.com/login',
    signupLabel: 'ورود / ثبت‌نام در آپارات',
    steps: [
      'وارد سایت aparat.com شوید و ویدیوی آموزشی را بارگذاری کنید.',
      'در تنظیمات ویدیو، گزینه «عدم نمایش در لیست» (Unlisted) را بزنید تا فقط هنرجویان دوره آن را ببینند.',
      'آدرس صفحه ویدیو (مثلاً https://www.aparat.com/v/abc123) را کپی کرده و در کادر لینک جلسه بچسبانید.',
    ],
    exampleUrl: 'https://www.aparat.com/v/x9k2m1p',
  },
  {
    id: 'ARVAN',
    title: 'ابرآروان (پخش حرفه‌ای)',
    subtitle: 'سرعت بالا و پخش اختصاصی بدون تبلیغ',
    signupUrl: 'https://panel.arvancloud.ir/',
    signupLabel: 'ورود / ثبت‌نام در ابرآروان',
    steps: [
      'در پنل ویدیوی ابرآروان (ArvanCloud VOD)، فایل دوره را آپلود کنید.',
      'از بخش «لینک پخش»، آدرس Embed یا لینک مستقیم HLS (.m3u8) را کپی کنید.',
      'لینک کپی‌شده را در کادر آدرس ویدیو قرار دهید؛ پخش‌کننده خودکار تنظیم می‌شود.',
    ],
    exampleUrl: 'https://player.arvancloud.ir/index.html?config=...',
  },
  {
    id: 'SPOTPLAYER',
    title: 'اسپات‌پلیر (ضد ضبط)',
    subtitle: 'حفاظت سخت‌افزاری برای دوره‌های جامع و گران‌قیمت',
    signupUrl: 'https://app.spotplayer.ir/',
    signupLabel: 'ورود / ثبت‌نام در اسپات‌پلیر',
    steps: [
      'دوره خود را در پنل spotplayer.ir تعریف کنید و کد دوره را بردارید.',
      'در بخش «تنظیمات و امنیت» همین پنجره، گزینه اسپات‌پلیر را فعال کنید.',
      'هنگام ثبت‌نام هنرجو، کلید لایسنس او را در تب «هنرجویان» ثبت کنید تا در کلاس درس ببیند.',
    ],
    exampleUrl: 'https://app.spotplayer.ir/',
  },
  {
    id: 'DIRECT_HLS_MP4',
    title: 'لینک مستقیم / گوگل‌درایو',
    subtitle: 'پخش فایل MP4 یا لینک دانلود مستقیم',
    signupUrl: 'https://drive.google.com/',
    signupLabel: 'ورود به گوگل‌درایو',
    steps: [
      'فایل ویدیو را روی هاست دانلود خود یا فضای ابری (با دسترسی عمومی لینک) قرار دهید.',
      'در گوگل‌درایو، روی فایل راست‌کلیک کرده و Share ← Anyone with the link را انتخاب کنید.',
      'لینک اشتراک‌گذاری را اینجا بگذارید تا دکمه ورود یا پخش برای هنرجو نمایش داده شود.',
    ],
    exampleUrl: 'https://cdn.example.com/courses/session-1.mp4',
  },
];

interface WorkshopVideoUploadAssistantProps {
  selectedProvider: WorkshopVideoProvider;
  mediaUrl: string;
  onSelectProvider?: (provider: WorkshopVideoProvider) => void;
  defaultGuideOpen?: boolean;
}

export const WorkshopVideoUploadAssistant: React.FC<
  WorkshopVideoUploadAssistantProps
> = ({ selectedProvider, mediaUrl, onSelectProvider, defaultGuideOpen = false }) => {
  const [guideOpen, setGuideOpen] = useState(defaultGuideOpen);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [activeGuideTab, setActiveGuideTab] = useState<
    WorkshopVideoProvider | 'DRIVE'
  >(selectedProvider === 'OTHER' ? 'APARAT' : selectedProvider);

  const activeGuide =
    VIDEO_UPLOAD_PROVIDERS.find((p) => p.id === activeGuideTab) ||
    VIDEO_UPLOAD_PROVIDERS[0];
  const embedInfo = resolveVideoEmbedInfo(mediaUrl, selectedProvider);

  return (
    <div className="space-y-2.5">
      {/* نوار ابزار راهنمای سریع و تست پخش */}
      {!defaultGuideOpen || mediaUrl.trim() ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {!defaultGuideOpen ? (
            <button
              type="button"
              onClick={() => setGuideOpen((prev) => !prev)}
              data-testid="toggle-video-upload-guide-btn"
              className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[#0057FF] dark:text-[#38BDF8] hover:underline cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5 shrink-0" />
              <span>
                {guideOpen
                  ? 'بستن راهنمای آپلود ویدیو'
                  : 'راهنمای قدم‌به‌قدم آپلود ویدیو'}
              </span>
            </button>
          ) : (
            <span className="text-[11px] font-extrabold text-[#061138] dark:text-white">
              راهنمای سریع قرار دادن ویدیو
            </span>
          )}

          {mediaUrl.trim() ? (
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-[#059669] dark:text-emerald-400">
                تشخیص خودکار: {embedInfo.providerLabel}
              </span>
              <button
                type="button"
                onClick={() => setPreviewOpen((prev) => !prev)}
                data-testid="test-lesson-video-preview-btn"
                className="h-7 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[#061138] dark:text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700"
              >
                <PlayCircle className="w-3.5 h-3.5 text-[#0057FF]" />
                <span>{previewOpen ? 'بستن تست پخش' : 'تست پخش زنده'}</span>
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* راهنمای قدم‌به‌قدم بازشونده داخل فرم */}
      {guideOpen ? (
        <div
          data-testid="inline-video-upload-guide"
          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3.5 space-y-3 text-xs"
        >
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {VIDEO_UPLOAD_PROVIDERS.map((prov) => (
              <button
                key={prov.id}
                type="button"
                onClick={() => {
                  setActiveGuideTab(prov.id);
                  if (prov.id !== 'DRIVE' && onSelectProvider) {
                    onSelectProvider(prov.id);
                  }
                }}
                className={`px-2.5 py-2 rounded-lg text-[11px] font-bold text-right transition-colors cursor-pointer border ${
                  activeGuideTab === prov.id
                    ? 'border-[#0057FF] bg-[#EFF6FF] dark:bg-blue-950/50 text-[#0057FF] dark:text-[#38BDF8]'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                <span className="block truncate">{prov.title}</span>
              </button>
            ))}
          </div>

          <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="block font-black text-[#061138] dark:text-white text-[11.5px]">
                  {activeGuide.title}
                </span>
                <span className="block text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">
                  {activeGuide.subtitle}
                </span>
              </div>
              <a
                href={activeGuide.signupUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid={`provider-signup-link-${activeGuide.id}`}
                className="h-9 px-3 rounded-lg bg-[#0057FF] hover:bg-[#0044CC] text-white text-[11px] font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                <span>{activeGuide.signupLabel}</span>
              </a>
            </div>
            <ol className="space-y-1.5 text-[11px] text-slate-700 dark:text-slate-200 list-decimal list-inside">
              {activeGuide.steps.map((st, idx) => (
                <li key={idx} className="leading-relaxed">
                  {st}
                </li>
              ))}
            </ol>
            <p className="text-[10.5px] text-slate-500 dark:text-slate-400 pt-0.5">
              نمونه لینک صحیح:{' '}
              <code dir="ltr" className="font-mono text-[#0057FF] dark:text-[#38BDF8]">
                {activeGuide.exampleUrl}
              </code>
            </p>
          </div>

          <div className="rounded-lg border border-blue-200 dark:border-blue-900 bg-[#F0F7FF] dark:bg-blue-950/35 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] font-bold text-[#061138] dark:text-white">
              اگر برای بارگذاری ویدیو یا جزوه مشکلی داشتید تماس بگیرید:
            </p>
            <a
              href="tel:09138201042"
              data-testid="upload-support-call-link"
              className="h-9 px-3 rounded-lg bg-[#0057FF] hover:bg-[#0044CC] text-white text-[11px] font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 tabular-nums"
            >
              <PhoneCall className="w-3.5 h-3.5 shrink-0" />
              <span>تماس با پشتیبانی · ۰۹۱۳۸۲۰۱۰۴۲</span>
            </a>
          </div>
        </div>
      ) : null}

      {/* پنجره تست پخش زنده برای اطمینان مدرس */}
      {previewOpen && mediaUrl.trim() ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-950 overflow-hidden">
          {embedInfo.kind === 'IFRAME_EMBED' ? (
            <div className="aspect-video w-full">
              <iframe
                src={embedInfo.src}
                title="تست پخش ویدیوی جلسه"
                className="w-full h-full border-0"
                allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                allowFullScreen
              />
            </div>
          ) : embedInfo.kind === 'HTML5_VIDEO' ? (
            <div className="aspect-video w-full">
              <video
                src={embedInfo.src}
                controls
                playsInline
                className="w-full h-full object-contain bg-black"
              />
            </div>
          ) : embedInfo.kind === 'EXTERNAL_LINK' ? (
            <div className="p-4 text-center space-y-2 text-white text-xs">
              <p className="text-slate-300">
                این لینک برای هنرجو به عنوان دکمه پخش در پنجره ایمن باز می‌شود:
              </p>
              <a
                href={embedInfo.src}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0057FF] text-white font-bold"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>بررسی باز شدن لینک</span>
              </a>
            </div>
          ) : (
            <p className="p-4 text-center text-xs text-rose-400">
              فرمت لینک واردشده معتبر نیست؛ لطفاً آدرس کامل با https:// وارد کنید.
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
};

interface InstructorFaqItem {
  id: string;
  category: 'UPLOAD' | 'PAYMENT' | 'CLASSROOM' | 'MARKETING';
  question: string;
  answer: string;
}

const INSTRUCTOR_FAQS: InstructorFaqItem[] = [
  {
    id: 'faq-video-hosting',
    category: 'UPLOAD',
    question: 'چرا فیلم آموزشی مستقیم روی سرور آپلود نمی‌شود و باید لینک بگذارم؟',
    answer:
      'میزبانی فایل‌های ویدیویی حجیم روی سرور اصلی باعث کندی پنل، تاخیر در باز شدن کلاس هنرجویان روی موبایل و افزایش هزینه سرور می‌شود. با قرار دادن ویدیو در آپارات (حالت عدم نمایش در لیست) یا ابرآروان و درج لینک در فرم جلسه، ویدیو با سرعت بالا، کیفیت تطبیق‌شونده با اینترنت هنرجو و واترمارک اختصاصی اسم و موبایل هنرجو پخش می‌شود.',
  },
  {
    id: 'faq-aparat-private',
    category: 'UPLOAD',
    question: 'اگر ویدیو را در آپارات بگذارم، بقیه کاربران رایگان آن را نمی‌بینند؟',
    answer:
      'خیر. هنگام آپلود در آپارات یا ابرآروان، وضعیت انتشار ویدیو را روی «عدم نمایش در لیست» (Unlisted) قرار دهید. در این حالت ویدیو در سرچ آپارات و کانال عمومی شما دیده نمی‌شود و فقط از داخل کلاس درس همین دوره برای هنرجویان ثبت‌نامی پخش خواهد شد.',
  },
  {
    id: 'faq-pdf-image',
    category: 'UPLOAD',
    question: 'جزوه PDF و عکس مراحل کار را چطور آپلود کنم؟',
    answer:
      'در بخش «محتوای دوره»، هنگام افزودن یا ویرایش جلسه می‌توانید همزمان ویدیو، جزوه PDF، تصویر راهنما و متن تمرین اضافه کنید. فایل‌های PDF تا ۱۰ مگابایت و تصاویر با فشرده‌سازی خودکار مستقیم روی کلاس قرار می‌گیرند.',
  },
  {
    id: 'faq-installments',
    category: 'PAYMENT',
    question: 'مدل پیش‌پرداخت و اقساط ۲ یا ۳ مرحله‌ای چطور کار می‌کند؟',
    answer:
      'هنگام تعریف دوره، گزینه «پیش‌پرداخت و اقساط» را انتخاب کنید. هنرجو برای رزرو صندلی مبلغ پیش‌پرداخت را آنلاین می‌پردازد و جدول اقساط باقی‌مانده برایش ساخته می‌شود. اگر قسط بعدی در سررسید (به علاوه روزهای تنفس) پرداخت نشود، دسترسی کلاس به صورت خودکار تا لحظه تسویه قسط قفل می‌شود.',
  },
  {
    id: 'faq-zibal-payout',
    category: 'PAYMENT',
    question: 'شهریه دوره‌ها چطور با مدرس تسویه می‌شود؟',
    answer:
      'تمام پرداخت‌های هنرجویان از طریق درگاه امن زیبال ثبت شده و با کارمزد ۰٪ پلتفرم در حساب کسب‌وکار شما منظور می‌شود تا مطابق شماره شبای ثبت‌شده در بخش مالی تسویه گردد.',
  },
  {
    id: 'faq-qa-homework',
    category: 'CLASSROOM',
    question: 'سوالات هنرجویان درباره هر جلسه و تمرین‌ها کجا نمایش داده می‌شوند؟',
    answer:
      'زیر هر جلسه در کلاس درس هنرجو، بخش «پرسش و پاسخ این جلسه» قرار دارد. سوالات ثبت‌شده فوراً در تب «پرسش و پاسخ و تمرین‌ها» داخل پنجره مدیریت دوره شما نمایش داده می‌شوند تا پاسخ شما مستقیماً زیر همان جلسه برای هنرجویان ثبت شود.',
  },
  {
    id: 'faq-instagram-share',
    category: 'MARKETING',
    question: 'چطور دوره را در استوری یا بیو اینستاگرام تبلیغ کنم؟',
    answer:
      'روی کارت هر دوره دکمه «کپی لینک ثبت‌نام» وجود دارد. این لینک مستقیماً صفحه همان دوره را برای کاربر باز می‌کند تا بدون معطلی در دایرکت، شهریه یا بیعانه را بپردازد و وارد کلاس درس شود.',
  },
];

interface WorkshopInstructorGuideHubProps {
  onStartCreateCourse?: () => void;
  onEnableTestMode?: () => void;
  isTestMode?: boolean;
}

export const WorkshopInstructorGuideHub: React.FC<
  WorkshopInstructorGuideHubProps
> = ({ onStartCreateCourse, onEnableTestMode, isTestMode }) => {
  const [selectedVideoTab, setSelectedVideoTab] = useState<
    WorkshopVideoProvider | 'DRIVE'
  >('APARAT');
  const [faqFilter, setFaqFilter] = useState<
    'ALL' | InstructorFaqItem['category']
  >('ALL');
  const [openFaqId, setOpenFaqId] = useState<string>('faq-video-hosting');

  const activeProviderSpec =
    VIDEO_UPLOAD_PROVIDERS.find((p) => p.id === selectedVideoTab) ||
    VIDEO_UPLOAD_PROVIDERS[0];

  const filteredFaqs =
    faqFilter === 'ALL'
      ? INSTRUCTOR_FAQS
      : INSTRUCTOR_FAQS.filter((f) => f.category === faqFilter);

  return (
    <div
      data-testid="instructor-guide-and-faq-hub"
      className="space-y-4 text-right"
    >
      {/* نقشه راه ۴ مرحله‌ای راه‌اندازی دوره */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm sm:text-base font-black text-[#061138] dark:text-white">
              مسیر قدم‌به‌قدم برگزاری دوره برای مدرسان
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              بدون نیاز به دانش فنی در کمتر از ۵ دقیقه اولین دوره خود را بسازید و بفروشید.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onEnableTestMode && !isTestMode ? (
              <button
                type="button"
                onClick={onEnableTestMode}
                className="h-9 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[#061138] dark:text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#0057FF]" />
                <span>تجربه در حالت تست</span>
              </button>
            ) : null}
            {onStartCreateCourse ? (
              <button
                type="button"
                onClick={onStartCreateCourse}
                className="h-9 px-4 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <GraduationCap className="w-4 h-4" />
                <span>ساخت دوره جدید</span>
              </button>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            {
              step: '۱',
              icon: <GraduationCap className="w-4 h-4 text-[#0057FF]" />,
              title: 'اطلاعات پایه و شهریه (ویزارد ۴ مرحله‌ای)',
              desc: 'تاریخ تقویمی، ساعت یا ویدیو ضبط‌شده، ظرفیت و مدل پرداخت (رایگان، یکجا یا قسطی ۲ تا ۱۲ قسط با محاسبه خودکار سررسید) را تنظیم کنید.',
            },
            {
              step: '۲',
              icon: <Film className="w-4 h-4 text-[#0057FF]" />,
              title: 'محتوای ترکیبی در هر جلسه',
              desc: 'در صفحه اختصاصی هر جلسه می‌توانید همزمان ویدیو (آپارات/آروان)، جزوه PDF تا ۱۰ مگابایت، تصویر راهنما و متن تمرین بگذارید.',
            },
            {
              step: '۳',
              icon: <Link2 className="w-4 h-4 text-[#0057FF]" />,
              title: 'پیش‌نمایش هنرجو و انتشار لینک',
              desc: 'قبل از انتشار نهایی، کل کلاس را از دید هنرجو ببینید و سپس لینک ثبت‌نام را در استوری یا بیو اینستاگرام قرار دهید.',
            },
            {
              step: '۴',
              icon: <MessageCircle className="w-4 h-4 text-[#0057FF]" />,
              title: 'پاسخ‌گویی، تمرین و پشتیبانی',
              desc: 'سوالات هر جلسه را جواب دهید، تمرین‌ها را تأیید کنید و گواهی صادر کنید. راهنمایی بارگذاری: ۰۹۱۳۸۲۰۱۰۴۲',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 p-3.5 space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="w-7 h-7 rounded-lg bg-[#EFF6FF] dark:bg-blue-950/60 flex items-center justify-center">
                  {item.icon}
                </span>
                <span className="text-[11px] font-black text-slate-400 tabular-nums">
                  گام {item.step}
                </span>
              </div>
              <h3 className="text-xs font-black text-[#061138] dark:text-white">
                {item.title}
              </h3>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed tabular-nums">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* بخش آموزش تخصصی قرار دادن ویدیو بدون فشار بر سرور */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center gap-2">
          <Video className="w-4 h-4 text-[#0057FF]" />
          <h3 className="text-sm font-black text-[#061138] dark:text-white">
            آموزش تصویری قرار دادن ویدیوی دوره (ساده و بدون فشار بر سرور)
          </h3>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {VIDEO_UPLOAD_PROVIDERS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedVideoTab(p.id)}
              className={`p-2.5 rounded-xl border text-right transition-colors cursor-pointer ${
                selectedVideoTab === p.id
                  ? 'border-[#0057FF] bg-[#EFF6FF] dark:bg-blue-950/40 text-[#0057FF] dark:text-[#38BDF8]'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-[#061138] dark:text-slate-200'
              }`}
            >
              <p className="text-xs font-black truncate">{p.title}</p>
              <p className="text-[10.5px] opacity-80 truncate mt-0.5">
                {p.subtitle}
              </p>
            </button>
          ))}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs sm:text-sm font-black text-[#061138] dark:text-white">
              مراحل آپلود در {activeProviderSpec.title}
            </h4>
            {activeProviderSpec.recommended ? (
              <span className="text-[11px] font-extrabold text-[#059669] dark:text-emerald-400">
                پیشنهادی برای شروع سریع
              </span>
            ) : null}
          </div>
          <ol className="space-y-2 text-xs text-slate-700 dark:text-slate-200 list-decimal list-inside">
            {activeProviderSpec.steps.map((step, i) => (
              <li key={i} className="leading-relaxed">
                {step}
              </li>
            ))}
          </ol>
          <div className="pt-1 text-[11px] text-slate-500 dark:text-slate-400">
            فرمت لینک مورد قبول در سیستم:{' '}
            <code dir="ltr" className="font-mono text-[#0057FF] dark:text-[#38BDF8]">
              {activeProviderSpec.exampleUrl}
            </code>
          </div>
        </div>
      </section>

      {/* سوالات متداول مدرسان */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#0057FF]" />
            <h3 className="text-sm font-black text-[#061138] dark:text-white">
              سوالات متداول مدرسان ({toPersianDigits(filteredFaqs.length)})
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'ALL', label: 'همه' },
                { id: 'UPLOAD', label: 'ویدیو و جزوه' },
                { id: 'PAYMENT', label: 'پرداخت و اقساط' },
                { id: 'CLASSROOM', label: 'کلاس و پرسش‌ها' },
                { id: 'MARKETING', label: 'انتشار لینک' },
              ] as const
            ).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setFaqFilter(cat.id)}
                className={`h-8 px-3 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                  faqFilter === cat.id
                    ? 'bg-[#0057FF] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          {filteredFaqs.map((item) => {
            const isOpen = openFaqId === item.id;
            return (
              <div key={item.id} className="bg-white dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() =>
                    setOpenFaqId((prev) => (prev === item.id ? '' : item.id))
                  }
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-right hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                >
                  <span className="text-xs font-extrabold text-[#061138] dark:text-white leading-relaxed">
                    {item.question}
                  </span>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                  )}
                </button>
                {isOpen ? (
                  <div className="px-4 pb-4 text-xs text-slate-600 dark:text-slate-300 leading-7 border-t border-slate-100 dark:border-slate-800 pt-3 bg-slate-50/50 dark:bg-slate-800/30">
                    {item.answer}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
            <ShieldCheck className="w-4 h-4 text-[#059669] shrink-0" />
            <span>
              تمام پرداخت‌ها با درگاه زیبال محافظت می‌شوند و ویدیوها دارای واترمارک اسم و شماره موبایل هنرجو هستند.
            </span>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-bold text-[#0057FF] dark:text-[#38BDF8]">
            <span className="inline-flex items-center gap-1">
              <CreditCard className="w-3.5 h-3.5" />
              کارمزد ۰٪
            </span>
            <span className="inline-flex items-center gap-1">
              <KeyRound className="w-3.5 h-3.5" />
              قفل تک‌دستگاه
            </span>
            <span className="inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              گواهی معتبر
            </span>
          </div>
        </div>
      </section>
    </div>
  );
};

export function createDemoWorkshopScenario(biz: BusinessItem): {
  workshop: BusinessWorkshopItem;
  registrations: WorkshopRegistrationItem[];
} {
  const today = getTodayJalaliString();
  const demoWorkshopId = `demo-ws-${biz.id}`;
  const demoWorkshop: BusinessWorkshopItem = {
    id: demoWorkshopId,
    businessId: biz.id,
    businessSlug: biz.slug,
    businessName: biz.name,
    title: 'دوره تست: آموزش تخصصی بالیاژ و آمبره مدرن (محیط آزمایشی)',
    categoryLabel: 'رنگ و لایت و کراتین',
    instructorName: biz.ownerName || biz.name || 'مدرس نمونه',
    dateJalali: today,
    timeLabel: '۱۰:۰۰ تا ۱۴:۰۰',
    durationLabel: '۴ ساعت آموزشی',
    mode: 'HYBRID',
    locationText: `${biz.city || 'تهران'} · کلاس آنلاین + کارگاه عملی`,
    capacity: 20,
    pricingType: 'PAID_DEPOSIT',
    priceToman: 4200000,
    depositToman: 1500000,
    installmentCount: 2,
    secondInstallmentDateJalali: '۱۴۰۵/۱۰/۰۵',
    syllabus:
      'این دوره آزمایشی برای تست کامل مراحل ساخت، آپلود لینک ویدیو، پاسخ به سوالات جلسات و بررسی نمای هنرجو طراحی شده است.',
    certificateIncluded: true,
    isPublished: true,
    level: 'INTERMEDIATE',
    createdAtJalali: today,
    createdAtMs: Date.now() - 3600 * 1000,
    academyConfig: {
      singleDeviceLockEnabled: true,
      maxAllowedDevices: 1,
      autoLockOnOverdue: true,
      installmentGraceDays: 3,
      autoWelcomeSmsEnabled: true,
      liveClassUrl: 'https://meet.google.com/timeto-demo-workshop',
      supportGroupUrl: 'https://t.me/timeto_support_demo',
      modules: [
        {
          id: 'demo-mod-1',
          title: 'فصل اول: اصول پایه‌سازی و دکلره ایمن',
          orderIndex: 1,
          lessons: [
            {
              id: 'demo-les-1',
              title: 'جلسه ۱: تشخیص جنس مو و انتخاب اکسیدان مناسب',
              type: 'CLOUD_VIDEO',
              videoProvider: 'APARAT',
              mediaUrl: 'https://www.aparat.com/v/x9k2m1p',
              durationMinutes: 22,
              noteText:
                'در این جلسه تست کشسانی مو و فرمول دقیق ترکیب پودر دکلره برای موهای آسیب‌دیده بررسی می‌شود.',
              isFreePreview: true,
            },
            {
              id: 'demo-les-2',
              title: 'جلسه ۲: جزوه فرمول‌های ترکیبی رنگساژ',
              type: 'TEXT_NOTE',
              durationMinutes: 10,
              noteText:
                'نسبت ۱ به ۱.۵ رنگساژ مرواریدی + اکسیدان ۶ درصد به مدت ۱۵ دقیقه روی موی مرطوب.',
            },
          ],
        },
        {
          id: 'demo-mod-2',
          title: 'فصل دوم: اجرای تکنیک فویل‌پیچی بدون نشتی',
          orderIndex: 2,
          lessons: [
            {
              id: 'demo-les-3',
              title: 'جلسه ۳: ویو کردن تمیز و فید ریشه',
              type: 'CLOUD_VIDEO',
              videoProvider: 'ARVAN',
              mediaUrl: 'https://www.aparat.com/v/x9k2m1p',
              durationMinutes: 35,
              noteText: 'دقت کنید فاصله فویل تا ریشه کمتر از ۱ سانتی‌متر باشد.',
            },
          ],
        },
      ],
      requiredTools: [
        {
          id: 'demo-tool-1',
          title: 'شانه دم‌باریک فلزی و گیره تقسیم مو',
          note: 'مدل ضدالکتریسیته ساکن',
          isMandatory: true,
        },
        {
          id: 'demo-tool-2',
          title: 'پودر دکلره بدون آمونیاک + اولاپلکس پایه',
          isMandatory: true,
        },
      ],
      announcements: [
        {
          id: 'demo-ann-1',
          title: 'خوش‌آمدگویی به دوره آزمایشی',
          body: 'لطفاً پیش از جلسه رفع اشکال زنده، چک‌لیست ابزار را آماده کنید و سوالات خود را زیر همان جلسه بنویسید.',
          createdAtJalali: today,
          isPinned: true,
        },
      ],
      lessonQuestions: [
        {
          id: 'demo-q-1',
          lessonId: 'demo-les-1',
          lessonTitle: 'جلسه ۱: تشخیص جنس مو و انتخاب اکسیدان مناسب',
          registrationId: 'demo-reg-1',
          studentName: 'نیلوفر رضایی (نمونه)',
          studentPhoneMasked: '0912***4410',
          questionText:
            'سلام استاد، برای مویی که قبلاً کراتین شده بهتر است از اکسیدان ۶ درصد استفاده کنیم یا ۹ درصد؟',
          createdAtJalali: today,
          createdAtMs: Date.now() - 1800 * 1000,
        },
      ],
    },
  };

  const demoRegistrations: WorkshopRegistrationItem[] = [
    {
      id: 'demo-reg-1',
      workshopId: demoWorkshopId,
      businessId: biz.id,
      attendeeName: 'نیلوفر رضایی (نمونه)',
      attendeePhone: '۰۹۱۲۳۴۵۴۴۱۰',
      paymentStatus: 'DEPOSIT_PAID',
      amountPaidToman: 1500000,
      trackingCode: 'DEMO-84210',
      attended: true,
      registeredAtJalali: today,
      registeredAtMs: Date.now() - 7200 * 1000,
      completedLessonIds: ['demo-les-1'],
      checkedToolIds: ['demo-tool-1'],
      installments: [
        {
          installmentNumber: 1,
          title: 'قسط اول (پیش‌پرداخت ثبت‌نام)',
          amountToman: 1500000,
          dueDateJalali: today,
          status: 'PAID',
          paidAtMs: Date.now() - 7200 * 1000,
          trackingCode: 'DEMO-84210',
        },
        {
          installmentNumber: 2,
          title: 'قسط دوم (تسویه باقی‌مانده)',
          amountToman: 2700000,
          dueDateJalali: '۱۴۰۵/۱۰/۰۵',
          status: 'PENDING',
        },
      ],
      homeworkSubmissions: [
        {
          id: 'demo-hw-1',
          lessonId: 'demo-les-1',
          lessonTitle: 'جلسه ۱: تشخیص جنس مو و انتخاب اکسیدان مناسب',
          note: 'تمرین تست کشسانی و ترکیب مواد روی دسته موی آزمایشی انجام شد.',
          status: 'PENDING_REVIEW',
          submittedAtJalali: today,
          submittedAtMs: Date.now() - 900 * 1000,
        },
      ],
    },
  ];

  return { workshop: demoWorkshop, registrations: demoRegistrations };
}
