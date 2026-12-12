import React, { useMemo, useState } from 'react';
import {
  Award,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  GraduationCap,
  Link2,
  Lock,
  MapPin,
  Plus,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  Video,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import {
  BusinessWorkshopItem,
  WorkshopDeliveryMode,
  WorkshopLevel,
  WorkshopPricingType,
} from '../../types';
import {
  WORKSHOPS_ADDON_DURATION_DAYS,
  WORKSHOPS_ADDON_MONTHLY_PRICE_TOMAN,
  buildWorkshopDirectSharePath,
  computeWorkshopCapacityStats,
  formatRemainingSeatsPersian,
  getWorkshopModeLabel,
  getWorkshopPricingSummary,
  isWorkshopsAddonActive,
} from '../../utils/workshopLogic';
import {
  formatPriceToman,
  toEnglishDigitsClient,
  toPersianDigits,
} from '../../utils/formatters';

function formatAddonExpiryJalali(ms: number): string {
  try {
    return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(ms));
  } catch {
    return '۳۰ روز آینده';
  }
}
import { Modal } from '../ui/Modal';
import {
  CheckoutItemPayload,
  EasyCheckoutModal,
} from '../ui/EasyCheckoutModal';

interface WorkshopFormState {
  title: string;
  category: string;
  level: WorkshopLevel;
  instructorName: string;
  dateJalali: string;
  timeLabel: string;
  durationLabel: string;
  mode: WorkshopDeliveryMode;
  locationText: string;
  capacity: string;
  pricingType: WorkshopPricingType;
  priceToman: string;
  depositToman: string;
  installmentCount: 1 | 2 | 3;
  secondInstallmentDateJalali: string;
  thirdInstallmentDateJalali: string;
  syllabus: string;
  certificateIncluded: boolean;
  isPublished: boolean;
}

const DEFAULT_WORKSHOP_FORM: WorkshopFormState = {
  title: '',
  category: 'میکاپ و گریم تخصصی',
  level: 'ALL',
  instructorName: '',
  dateJalali: '۱۴۰۵/۰۹/۱۵',
  timeLabel: '۱۰:۰۰ تا ۱۶:۰۰',
  durationLabel: '۱ روزه (۶ ساعت)',
  mode: 'IN_PERSON',
  locationText: '',
  capacity: '12',
  pricingType: 'PAID_DEPOSIT',
  priceToman: '3500000',
  depositToman: '1000000',
  installmentCount: 1,
  secondInstallmentDateJalali: '',
  thirdInstallmentDateJalali: '',
  syllabus: '',
  certificateIncluded: true,
  isPublished: true,
};

const WORKSHOP_LEVEL_LABEL: Record<WorkshopLevel, string> = {
  ALL: 'همه سطوح',
  BEGINNER: 'مقدماتی',
  INTERMEDIATE: 'متوسط',
  ADVANCED: 'پیشرفته',
};

const WORKSHOP_CATEGORIES = [
  'میکاپ و گریم تخصصی',
  'رنگ و لایت و کراتین',
  'کاشت و طراحی ناخن',
  'اکستنشن و لیفت مژه',
  'فیشال و مراقبت پوست',
  'میکروبلیدینگ و آرایش دائم',
  'شینیون و کوتاهی ژورنالی',
  'مدیریت سالن و جذب مشتری',
  'سایر دوره‌های تخصصی',
];

const ADDON_FEATURES = [
  {
    icon: <Link2 className="w-4 h-4 text-[#0057FF]" />,
    title: 'لینک مستقیم ثبت‌نام برای بیو و استوری اینستاگرام',
    desc: 'برای هر دوره یا ورکشاپ یک لینک اختصاصی ساخته می‌شود تا هنرجو بدون سردرگمی در دایرکت، مستقیم وارد صفحه ثبت‌نام شود.',
  },
  {
    icon: <CreditCard className="w-4 h-4 text-[#059669]" />,
    title: 'دریافت آنلاین شهریه کامل، پیش‌پرداخت یا ثبت‌نام رایگان',
    desc: 'تعیین کنید هنرجو کل شهریه را بپردازد، صرفاً مبلغ پیش‌پرداخت رزرو صندلی را واریز کند، یا رایگان ثبت‌نام نماید.',
  },
  {
    icon: <Users className="w-4 h-4 text-[#7C3AED]" />,
    title: 'مدیریت ظرفیت صندلی و لیست هوشمند هنرجویان',
    desc: 'ظرفیت باقی‌مانده به‌صورت لحظه‌ای نمایش داده می‌شود و پس از تکمیل ظرفیت، ثبت‌نام جدید به‌طور خودکار متوقف می‌گردد.',
  },
  {
    icon: <UserCheck className="w-4 h-4 text-[#D97706]" />,
    title: 'ثبت حضور و غیاب و سابقه آموزشی هنرجویان',
    desc: 'فهرست ثبت‌نام‌کنندگان هر دوره را جداگانه ببینید، وضعیت پرداخت را بررسی کنید و حضور روز کلاس را با یک کلیک ثبت نمایید.',
  },
  {
    icon: <Award className="w-4 h-4 text-[#DB2777]" />,
    title: 'نمایش شیک و حرفه‌ای در ویترین عمومی پروفایل شما',
    desc: 'بخش «دوره‌ها و ورکشاپ‌ها» فقط زمانی که این افزونه را فعال کرده باشید در پروفایل عمومی شما نمایش داده می‌شود.',
  },
  {
    icon: <Video className="w-4 h-4 text-[#0284C7]" />,
    title: 'پشتیبانی از کلاس حضوری، آنلاین و ترکیبی',
    desc: 'سرفصل‌ها، مدت زمان، نام مدرس، ارائه گواهی‌نامه و محل برگزاری یا لینک کلاس آنلاین را یکجا مشخص کنید.',
  },
];

export const BusinessWorkshopsPage: React.FC = () => {
  const {
    currentBusiness,
    workshops,
    workshopRegistrations,
    unlockWorkshopsAddon,
    addBusinessWorkshop,
    updateBusinessWorkshop,
    deleteBusinessWorkshop,
    toggleWorkshopRegistrationAttended,
    issueWorkshopCertificate,
    showToast,
  } = usePrototypeData();

  const [activeTab, setActiveTab] = useState<'courses' | 'attendees'>('courses');
  const [checkoutItem, setCheckoutItem] = useState<CheckoutItemPayload | null>(
    null
  );
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingWorkshopId, setEditingWorkshopId] = useState<string | null>(
    null
  );
  const [formState, setFormState] = useState<WorkshopFormState>(
    DEFAULT_WORKSHOP_FORM
  );
  const [selectedWorkshopFilterId, setSelectedWorkshopFilterId] =
    useState<string>('ALL');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const biz = currentBusiness;
  const addonUnlocked = useMemo(() => isWorkshopsAddonActive(biz), [biz]);

  const bizWorkshops = useMemo(() => {
    if (!biz) return [];
    return workshops
      .filter((w) => w.businessId === biz.id)
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [workshops, biz]);

  const bizRegistrations = useMemo(() => {
    if (!biz) return [];
    return workshopRegistrations
      .filter((r) => r.businessId === biz.id)
      .sort((a, b) => b.registeredAtMs - a.registeredAtMs);
  }, [workshopRegistrations, biz]);

  const filteredRegistrations = useMemo(() => {
    if (selectedWorkshopFilterId === 'ALL') return bizRegistrations;
    return bizRegistrations.filter(
      (r) => r.workshopId === selectedWorkshopFilterId
    );
  }, [bizRegistrations, selectedWorkshopFilterId]);

  const totalRevenueToman = useMemo(
    () =>
      bizRegistrations.reduce(
        (sum, r) => sum + Math.max(0, Number(r.amountPaidToman) || 0),
        0
      ),
    [bizRegistrations]
  );

  const publishedCount = useMemo(
    () => bizWorkshops.filter((w) => w.isPublished).length,
    [bizWorkshops]
  );

  const openCreateModal = () => {
    setEditingWorkshopId(null);
    setFormState({
      ...DEFAULT_WORKSHOP_FORM,
      instructorName: biz?.ownerName || biz?.name || '',
      locationText: biz ? `${biz.city}، ${biz.neighborhood || biz.address}` : '',
    });
    setEditorOpen(true);
  };

  const openEditModal = (workshop: BusinessWorkshopItem) => {
    setEditingWorkshopId(workshop.id);
    setFormState({
      title: workshop.title,
      category: workshop.categoryLabel,
      level: workshop.level || 'ALL',
      instructorName: workshop.instructorName,
      dateJalali: workshop.dateJalali,
      timeLabel: workshop.timeLabel,
      durationLabel: workshop.durationLabel,
      mode: workshop.mode,
      locationText: workshop.locationText,
      capacity: String(workshop.capacity),
      pricingType: workshop.pricingType,
      priceToman: String(workshop.priceToman || 0),
      depositToman: String(workshop.depositToman || 0),
      installmentCount: workshop.installmentCount || 1,
      secondInstallmentDateJalali: workshop.secondInstallmentDateJalali || '',
      thirdInstallmentDateJalali: workshop.thirdInstallmentDateJalali || '',
      syllabus: workshop.syllabus,
      certificateIncluded: workshop.certificateIncluded,
      isPublished: workshop.isPublished,
    });
    setEditorOpen(true);
  };

  const handleSaveWorkshop = (e: React.FormEvent) => {
    e.preventDefault();
    if (!biz) return;
    const cleanTitle = formState.title.trim();
    if (cleanTitle.length < 3) {
      showToast('عنوان دوره یا ورکشاپ را کامل وارد کنید.', 'warning');
      return;
    }
    const capacityNum = Math.max(
      1,
      Math.min(
        500,
        Number(toEnglishDigitsClient(formState.capacity).replace(/\D/g, '')) ||
          10
      )
    );
    const priceNum =
      formState.pricingType === 'FREE'
        ? 0
        : Math.max(
            0,
            Number(
              toEnglishDigitsClient(formState.priceToman).replace(/\D/g, '')
            ) || 0
          );
    const depositNum =
      formState.pricingType === 'PAID_DEPOSIT'
        ? Math.max(
            0,
            Math.min(
              priceNum,
              Number(
                toEnglishDigitsClient(formState.depositToman).replace(/\D/g, '')
              ) || Math.round(priceNum * 0.3)
            )
          )
        : formState.pricingType === 'PAID_FULL'
          ? priceNum
          : 0;

    const payload = {
      businessId: biz.id,
      title: cleanTitle,
      categoryLabel: formState.category.trim() || 'دوره تخصصی زیبایی',
      level: formState.level,
      instructorName:
        formState.instructorName.trim() || biz.ownerName || biz.name,
      dateJalali: formState.dateJalali.trim() || 'به‌زودی',
      timeLabel: formState.timeLabel.trim() || '۱۰:۰۰ تا ۱۶:۰۰',
      durationLabel: formState.durationLabel.trim() || '۱ روزه',
      mode: formState.mode,
      locationText:
        formState.locationText.trim() ||
        (formState.mode === 'ONLINE'
          ? 'بستر وبینار آنلاین (ارسال لینک پس از ثبت‌نام)'
          : `${biz.city}، ${biz.neighborhood || biz.address}`),
      capacity: capacityNum,
      pricingType: formState.pricingType,
      priceToman: priceNum,
      depositToman: depositNum,
      installmentCount:
        formState.pricingType === 'PAID_DEPOSIT'
          ? formState.installmentCount
          : (1 as const),
      secondInstallmentDateJalali:
        formState.pricingType === 'PAID_DEPOSIT' &&
        formState.installmentCount >= 2
          ? formState.secondInstallmentDateJalali.trim() || undefined
          : undefined,
      thirdInstallmentDateJalali:
        formState.pricingType === 'PAID_DEPOSIT' &&
        formState.installmentCount === 3
          ? formState.thirdInstallmentDateJalali.trim() || undefined
          : undefined,
      syllabus: formState.syllabus.trim(),
      certificateIncluded: formState.certificateIncluded,
      isPublished: formState.isPublished,
    };

    if (editingWorkshopId) {
      updateBusinessWorkshop(editingWorkshopId, payload);
    } else {
      addBusinessWorkshop(payload);
    }
    setEditorOpen(false);
    setEditingWorkshopId(null);
  };

  const handleCopyShareLink = async (workshop: BusinessWorkshopItem) => {
    if (!biz) return;
    const path = buildWorkshopDirectSharePath({
      businessSlug: biz.slug,
      businessType: biz.type,
      workshopId: workshop.id,
    });
    const fullUrl =
      typeof window !== 'undefined' ? `${window.location.origin}${path}` : path;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(fullUrl);
      }
    } catch {
      // ignore clipboard errors
    }
    setCopiedId(workshop.id);
    showToast(
      'لینک مستقیم ثبت‌نام دوره کپی شد؛ می‌توانید در بیو یا استوری اینستاگرام قرار دهید ✓',
      'success'
    );
    window.setTimeout(() => setCopiedId(null), 2200);
  };

  const handleOpenUnlockCheckout = () => {
    if (!biz) return;
    setCheckoutItem({
      itemType: 'WORKSHOPS_ADDON',
      itemId: 'workshops-addon-monthly',
      itemTitle: 'افزونه تخصصی دوره‌ها و ورکشاپ‌های آموزشی (ماهانه)',
      baseAmountToman: WORKSHOPS_ADDON_MONTHLY_PRICE_TOMAN,
      defaultDurationDays: WORKSHOPS_ADDON_DURATION_DAYS,
    });
  };

  if (!biz) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
        ابتدا وارد پنل کسب‌وکار شوید.
      </div>
    );
  }

  // حالت قفل‌شده (برای سالن‌هایی که افزونه آموزشی را خریداری نکرده‌اند)
  if (!addonUnlocked) {
    return (
      <div
        data-testid="workshops-locked-paywall"
        className="space-y-5 max-w-4xl mx-auto"
      >
        <section className="rounded-3xl bg-[#061138] text-white p-6 sm:p-8 relative overflow-hidden border border-[#1E3A8A]">
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[#00E5FF] text-[11px] font-extrabold">
                <Lock className="w-3.5 h-3.5" />
                <span>افزونه تخصصی و اختیاری مدرسین و مسترها</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-black leading-snug">
                بخش دوره‌ها و ورکشاپ‌های آموزشی
              </h1>
              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                این بخش به‌طور پیش‌فرض برای سالن‌های عادی مخفی است تا پنل آن‌ها شلوغ نشود. اگر دوره، مسترکلاس یا ورکشاپ آموزشی برگزار می‌کنید، با فعال‌سازی این افزونه می‌توانید کل فرآیند معرفی دوره، ثبت‌نام آنلاین هنرجو، دریافت شهریه یا پیش‌پرداخت و مدیریت ظرفیت را حرفه‌ای و یکپارچه در تایم‌تو انجام دهید.
              </p>
            </div>

            <div className="rounded-2xl bg-white text-[#061138] p-5 w-full lg:w-[290px] shrink-0 shadow-lg space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-slate-500">
                  تعرفه فعال‌سازی افزونه
                </span>
                <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[10px] font-black border border-emerald-200">
                  ماهانه · بدون کمیسیون
                </span>
              </div>
              <div className="flex items-baseline gap-1.5 tabular-nums">
                <span className="text-2xl font-black text-[#061138]">
                  {toPersianDigits(
                    WORKSHOPS_ADDON_MONTHLY_PRICE_TOMAN.toLocaleString('en-US')
                  )}
                </span>
                <span className="text-xs font-bold text-slate-500">
                  تومان / ۳۰ روز
                </span>
              </div>
              <ul className="space-y-1.5 text-[11px] font-semibold text-slate-600">
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>تعریف نامحدود دوره و ورکشاپ</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>لینک مستقیم ثبت‌نام برای اینستاگرام</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>دریافت آنلاین شهریه کامل یا پیش‌پرداخت</span>
                </li>
              </ul>
              <button
                type="button"
                data-testid="unlock-workshops-addon-btn"
                onClick={handleOpenUnlockCheckout}
                className="w-full py-2.5 px-4 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-[0_8px_20px_-6px_rgba(0,87,255,0.45)]"
              >
                <Sparkles className="w-4 h-4" />
                <span>باز کردن قفل و فعال‌سازی افزونه</span>
              </button>
            </div>
          </div>
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2 px-1">
            <h2 className="text-sm font-black text-[#061138]">
              دقیقاً چه قابلیت‌ها و مزیت‌هایی با این افزونه فعال می‌شود؟
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {ADDON_FEATURES.map((feat) => (
              <div
                key={feat.title}
                className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2"
              >
                <div className="w-9 h-9 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center">
                  {feat.icon}
                </div>
                <h3 className="text-xs font-black text-[#061138] leading-snug">
                  {feat.title}
                </h3>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  {feat.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        <EasyCheckoutModal
          isOpen={Boolean(checkoutItem)}
          onClose={() => setCheckoutItem(null)}
          item={checkoutItem}
          businessId={biz.id}
          businessName={biz.name}
          onPaymentSuccess={() => {
            unlockWorkshopsAddon(biz.id, WORKSHOPS_ADDON_DURATION_DAYS);
            setCheckoutItem(null);
          }}
        />
      </div>
    );
  }

  // حالت فعال (پس از پرداخت و باز شدن قفل افزونه)
  return (
    <div
      data-testid="workshops-unlocked-workspace"
      className="space-y-5 max-w-5xl mx-auto"
    >
      {/* هدر فشرده و آمار کلیدی */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="w-9 h-9 rounded-xl bg-[#ECFDF5] text-[#059669] flex items-center justify-center shrink-0">
                <GraduationCap className="w-5 h-5" />
              </span>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-base sm:text-lg font-black text-[#061138]">
                    دوره‌ها و ورکشاپ‌های آموزشی
                  </h1>
                  <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-black">
                    افزونه فعال
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  دوره‌های منتشرشده هم در ویترین پروفایل شما نمایش داده می‌شوند و هم لینک مستقیم ثبت‌نام دارند.
                  {biz.workshopsAddonExpiresAtMs
                    ? ` · اعتبار تا ${formatAddonExpiryJalali(biz.workshopsAddonExpiresAtMs)}`
                    : ''}
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            data-testid="create-workshop-btn"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>افزودن دوره یا ورکشاپ جدید</span>
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2.5 sm:gap-3 pt-2 border-t border-slate-100">
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
            <p className="text-[11px] font-bold text-slate-500">
              دوره‌های منتشرشده
            </p>
            <p className="text-lg font-black text-[#061138] tabular-nums mt-0.5">
              {toPersianDigits(publishedCount)}
              <span className="text-[11px] font-semibold text-slate-400 mr-1">
                از {toPersianDigits(bizWorkshops.length)}
              </span>
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
            <p className="text-[11px] font-bold text-slate-500">
              هنرجویان ثبت‌نام‌شده
            </p>
            <p className="text-lg font-black text-[#0057FF] tabular-nums mt-0.5">
              {toPersianDigits(bizRegistrations.length)}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
            <p className="text-[11px] font-bold text-slate-500">
              مجموع شهریه ثبت‌شده
            </p>
            <p className="text-sm sm:text-base font-black text-emerald-700 tabular-nums mt-1 truncate">
              {formatPriceToman(totalRevenueToman)}
            </p>
          </div>
        </div>
      </div>

      {/* تب‌های بالای صفحه */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          data-testid="workshops-tab-courses"
          onClick={() => setActiveTab('courses')}
          className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
            activeTab === 'courses'
              ? 'bg-[#061138] text-white'
              : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          <GraduationCap className="w-4 h-4" />
          <span>دوره‌ها و ورکشاپ‌ها ({toPersianDigits(bizWorkshops.length)})</span>
        </button>
        <button
          type="button"
          data-testid="workshops-tab-attendees"
          onClick={() => setActiveTab('attendees')}
          className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
            activeTab === 'attendees'
              ? 'bg-[#061138] text-white'
              : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>
            هنرجویان و ثبت‌نام‌ها ({toPersianDigits(bizRegistrations.length)})
          </span>
        </button>
      </div>

      {activeTab === 'courses' ? (
        bizWorkshops.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#EFF6FF] text-[#0057FF] mx-auto flex items-center justify-center">
              <GraduationCap className="w-6 h-6" />
            </div>
            <h2 className="text-sm font-black text-[#061138]">
              هنوز دوره یا ورکشاپ آموزشی ثبت نکرده‌اید
            </h2>
            <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
              اولین ورکشاپ یا دوره خود را بسازید تا لینک اختصاصی ثبت‌نام ساخته شود و در ویترین پروفایل شما نیز به نمایش دربیاید.
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-extrabold cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>ساخت اولین دوره یا ورکشاپ</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {bizWorkshops.map((w) => {
              const stats = computeWorkshopCapacityStats(w, bizRegistrations);
              const pricing = getWorkshopPricingSummary(w);
              const directPath = buildWorkshopDirectSharePath({
                businessSlug: biz.slug,
                businessType: biz.type,
                workshopId: w.id,
              });
              return (
                <article
                  key={w.id}
                  data-testid={`workshop-card-${w.id}`}
                  className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-black border ${
                              w.isPublished
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-slate-100 text-slate-600 border-slate-200'
                            }`}
                          >
                            {w.isPublished ? 'منتشرشده در ویترین' : 'پیش‌نویس (مخفی)'}
                          </span>
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#EFF6FF] text-[#0057FF]">
                            {getWorkshopModeLabel(w.mode)}
                          </span>
                          {w.level && w.level !== 'ALL' ? (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                              سطح {WORKSHOP_LEVEL_LABEL[w.level]}
                            </span>
                          ) : null}
                          {w.installmentCount && w.installmentCount > 1 ? (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-violet-50 text-violet-700 border border-violet-200">
                              اقساطی {toPersianDigits(w.installmentCount)} مرحله
                            </span>
                          ) : null}
                          {w.certificateIncluded ? (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                              همراه با گواهی
                            </span>
                          ) : null}
                        </div>
                        <h3 className="text-sm font-black text-[#061138] leading-snug">
                          {w.title}
                        </h3>
                        <p className="text-[11px] font-semibold text-slate-500">
                          {w.categoryLabel} · مدرس: {w.instructorName}
                        </p>
                      </div>
                      <div className="text-left shrink-0">
                        <p className="text-xs font-black text-[#061138] tabular-nums">
                          {pricing.primaryLabel}
                        </p>
                        {pricing.subLabel ? (
                          <p className="text-[10px] font-bold text-[#0057FF] tabular-nums mt-0.5">
                            {pricing.subLabel}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600 bg-slate-50 rounded-xl p-2.5 border border-slate-100">
                      <div className="flex items-center gap-1.5 truncate">
                        <Calendar className="w-3.5 h-3.5 text-[#0057FF] shrink-0" />
                        <span className="truncate tabular-nums">
                          {w.dateJalali}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 truncate">
                        <Clock className="w-3.5 h-3.5 text-[#0057FF] shrink-0" />
                        <span className="truncate tabular-nums">
                          {w.timeLabel} ({w.durationLabel})
                        </span>
                      </div>
                      <div className="col-span-2 flex items-center gap-1.5 truncate">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{w.locationText}</span>
                      </div>
                    </div>

                    {/* ظرفیت */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-bold tabular-nums">
                        <span className="text-slate-600">
                          ثبت‌نام‌شده: {toPersianDigits(stats.registeredCount)} نفر
                        </span>
                        <span
                          className={
                            stats.isFull ? 'text-rose-600' : 'text-emerald-700'
                          }
                        >
                          {formatRemainingSeatsPersian(
                            stats.remainingSeats,
                            w.capacity
                          )}
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            stats.isFull ? 'bg-rose-500' : 'bg-[#0057FF]'
                          }`}
                          style={{ width: `${stats.fillPercent}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* اکشن‌ها */}
                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        data-testid={`copy-workshop-link-${w.id}`}
                        onClick={() => void handleCopyShareLink(w)}
                        className="px-3 py-1.5 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#0057FF] text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        {copiedId === w.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {copiedId === w.id ? 'کپی شد' : 'کپی لینک ثبت‌نام'}
                        </span>
                      </button>
                      <Link
                        to={directPath}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>مشاهده</span>
                      </Link>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          updateBusinessWorkshop(w.id, {
                            isPublished: !w.isPublished,
                          })
                        }
                        title={
                          w.isPublished ? 'تبدیل به پیش‌نویس' : 'انتشار در ویترین'
                        }
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                      >
                        {w.isPublished ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(w)}
                        title="ویرایش دوره"
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteBusinessWorkshop(w.id)}
                        title="حذف دوره"
                        className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-sm font-black text-[#061138]">
              لیست هنرجویان و وضعیت پرداخت ({toPersianDigits(filteredRegistrations.length)})
            </h2>
            <select
              value={selectedWorkshopFilterId}
              onChange={(e) => setSelectedWorkshopFilterId(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-[#061138] focus:border-[#0057FF] focus:outline-none"
            >
              <option value="ALL">همه دوره‌ها و ورکشاپ‌ها</option>
              {bizWorkshops.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.title}
                </option>
              ))}
            </select>
          </div>

          {filteredRegistrations.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              هنوز هنرجویی در این دوره ثبت‌نام نکرده است. لینک مستقیم ثبت‌نام دوره را کپی و در استوری یا بیو خود منتشر کنید.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredRegistrations.map((reg) => {
                const workshop = bizWorkshops.find(
                  (w) => w.id === reg.workshopId
                );
                return (
                  <div
                    key={reg.id}
                    data-testid={`workshop-registration-row-${reg.id}`}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-black text-[#061138]">
                          {reg.attendeeName}
                        </span>
                        <span
                          dir="ltr"
                          className="text-[11px] font-bold text-slate-500 tabular-nums"
                        >
                          {toPersianDigits(reg.attendeePhone)}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-black border ${
                            reg.paymentStatus === 'PAID'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : reg.paymentStatus === 'DEPOSIT_PAID'
                                ? 'bg-blue-50 text-[#0057FF] border-blue-200'
                                : 'bg-slate-100 text-slate-600 border-slate-200'
                          }`}
                        >
                          {reg.paymentStatus === 'PAID'
                            ? `پرداخت کامل · ${formatPriceToman(reg.amountPaidToman)}`
                            : reg.paymentStatus === 'DEPOSIT_PAID'
                              ? `پیش‌پرداخت · ${formatPriceToman(reg.amountPaidToman)}`
                              : 'ثبت‌نام رایگان'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 truncate">
                        دوره: {workshop?.title || 'دوره حذف‌شده'} · ثبت:{' '}
                        {reg.registeredAtJalali}
                        {reg.trackingCode ? ` · کد پیگیری: ${reg.trackingCode}` : ''}
                      </p>
                      {reg.notes ? (
                        <p className="text-[11px] text-slate-600 bg-slate-50 rounded-lg px-2.5 py-1 inline-block">
                          یادداشت هنرجو: {reg.notes}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleWorkshopRegistrationAttended(reg.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                          reg.attended
                            ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                            : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{reg.attended ? 'حاضر در کلاس ✓' : 'ثبت حضور'}</span>
                      </button>

                      <button
                        type="button"
                        data-testid={`issue-certificate-btn-${reg.id}`}
                        onClick={() => issueWorkshopCertificate(reg.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                          reg.certificateIssued
                            ? 'bg-amber-500 text-white hover:bg-amber-600'
                            : 'border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                        }`}
                      >
                        <Award className="w-3.5 h-3.5" />
                        <span>
                          {reg.certificateIssued
                            ? `گواهی صادر شد (${reg.certificateCode || 'تاییدشده'})`
                            : 'صدور گواهی پایان دوره'}
                        </span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* مودال ایجاد / ویرایش دوره و ورکشاپ */}
      <Modal
        isOpen={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={
          editingWorkshopId
            ? 'ویرایش دوره یا ورکشاپ آموزشی'
            : 'ایجاد دوره یا ورکشاپ آموزشی جدید'
        }
        size="lg"
      >
        <form
          onSubmit={handleSaveWorkshop}
          data-testid="workshop-editor-form"
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1 sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700">
                عنوان دوره یا ورکشاپ *
              </label>
              <input
                type="text"
                value={formState.title}
                onChange={(e) =>
                  setFormState((p) => ({ ...p, title: e.target.value }))
                }
                placeholder="مثلاً ورکشاپ تخصصی بالیاژ و آمبره روسی (آپدیت ۱۴۰۵)"
                data-testid="workshop-title-input"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-[#061138] focus:border-[#0057FF] focus:bg-white focus:outline-none"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                دسته‌بندی آموزشی
              </label>
              <select
                value={formState.category}
                onChange={(e) =>
                  setFormState((p) => ({ ...p, category: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-[#061138] focus:border-[#0057FF] focus:bg-white focus:outline-none"
              >
                {WORKSHOP_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                سطح دوره
              </label>
              <select
                value={formState.level}
                onChange={(e) =>
                  setFormState((p) => ({
                    ...p,
                    level: e.target.value as WorkshopLevel,
                  }))
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-[#061138] focus:border-[#0057FF] focus:bg-white focus:outline-none"
              >
                <option value="ALL">همه سطوح</option>
                <option value="BEGINNER">مقدماتی</option>
                <option value="INTERMEDIATE">متوسط</option>
                <option value="ADVANCED">پیشرفته (مسترکلاس)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                نام مدرس / مستر
              </label>
              <input
                type="text"
                value={formState.instructorName}
                onChange={(e) =>
                  setFormState((p) => ({ ...p, instructorName: e.target.value }))
                }
                placeholder="مثلاً استاد مریم نوری"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-[#061138] focus:border-[#0057FF] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                تاریخ برگزاری (شمسی)
              </label>
              <input
                type="text"
                value={formState.dateJalali}
                onChange={(e) =>
                  setFormState((p) => ({ ...p, dateJalali: e.target.value }))
                }
                placeholder="۱۴۰۵/۰۹/۱۵"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-[#061138] focus:border-[#0057FF] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                ساعت برگزاری
              </label>
              <input
                type="text"
                value={formState.timeLabel}
                onChange={(e) =>
                  setFormState((p) => ({ ...p, timeLabel: e.target.value }))
                }
                placeholder="۱۰:۰۰ تا ۱۶:۰۰"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-[#061138] focus:border-[#0057FF] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                مدت زمان دوره
              </label>
              <input
                type="text"
                value={formState.durationLabel}
                onChange={(e) =>
                  setFormState((p) => ({ ...p, durationLabel: e.target.value }))
                }
                placeholder="۲ روزه (۱۲ ساعت)"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-[#061138] focus:border-[#0057FF] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                شیوه برگزاری
              </label>
              <select
                value={formState.mode}
                onChange={(e) =>
                  setFormState((p) => ({
                    ...p,
                    mode: e.target.value as WorkshopDeliveryMode,
                  }))
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-[#061138] focus:border-[#0057FF] focus:bg-white focus:outline-none"
              >
                <option value="IN_PERSON">حضوری</option>
                <option value="ONLINE">آنلاین (وبینار زنده)</option>
                <option value="HYBRID">حضوری + آنلاین</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                ظرفیت کل (نفر)
              </label>
              <input
                type="number"
                min={1}
                max={500}
                value={formState.capacity}
                onChange={(e) =>
                  setFormState((p) => ({ ...p, capacity: e.target.value }))
                }
                data-testid="workshop-capacity-input"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-[#061138] tabular-nums focus:border-[#0057FF] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                نشانی محل برگزاری یا بستر آنلاین
              </label>
              <input
                type="text"
                value={formState.locationText}
                onChange={(e) =>
                  setFormState((p) => ({ ...p, locationText: e.target.value }))
                }
                placeholder="تهران، سعادت‌آباد یا اسکای‌روم"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-[#061138] focus:border-[#0057FF] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* نوع شهریه */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
            <label className="block text-xs font-extrabold text-[#061138]">
              شیوه دریافت شهریه در زمان ثبت‌نام آنلاین
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'PAID_DEPOSIT', label: 'پیش‌پرداخت رزرو صندلی' },
                  { id: 'PAID_FULL', label: 'پرداخت کامل آنلاین' },
                  { id: 'FREE', label: 'ثبت‌نام رایگان' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    setFormState((p) => ({ ...p, pricingType: opt.id }))
                  }
                  className={`px-2.5 py-2 rounded-xl border text-[11px] font-extrabold cursor-pointer transition-colors ${
                    formState.pricingType === opt.id
                      ? 'border-[#0057FF] bg-[#EFF6FF] text-[#0057FF]'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {formState.pricingType !== 'FREE' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-700">
                    شهریه کل دوره (تومان)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={50000}
                    value={formState.priceToman}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, priceToman: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-[#061138] tabular-nums focus:border-[#0057FF] focus:outline-none"
                  />
                </div>
                {formState.pricingType === 'PAID_DEPOSIT' ? (
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-700">
                      مبلغ پیش‌پرداخت آنلاین (تومان)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={50000}
                      value={formState.depositToman}
                      onChange={(e) =>
                        setFormState((p) => ({
                          ...p,
                          depositToman: e.target.value,
                        }))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-[#061138] tabular-nums focus:border-[#0057FF] focus:outline-none"
                    />
                  </div>
                ) : null}

                {formState.pricingType === 'PAID_DEPOSIT' ? (
                  <div className="sm:col-span-2 pt-2 border-t border-slate-200/80 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold text-[#061138]">
                        تقسیط مابقی شهریه (پرداخت چند مرحله‌ای)
                      </span>
                      <div className="inline-flex items-center gap-1 bg-white p-0.5 rounded-xl border border-slate-200">
                        {([1, 2, 3] as const).map((cnt) => (
                          <button
                            key={cnt}
                            type="button"
                            onClick={() =>
                              setFormState((p) => ({ ...p, installmentCount: cnt }))
                            }
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer transition-colors ${
                              formState.installmentCount === cnt
                                ? 'bg-[#0057FF] text-white'
                                : 'text-slate-600 hover:text-[#061138]'
                            }`}
                          >
                            {cnt === 1 ? 'یکجا روز کلاس' : `${toPersianDigits(cnt)} مرحله`}
                          </button>
                        ))}
                      </div>
                    </div>

                    {formState.installmentCount >= 2 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <label className="block text-[10px] font-bold text-slate-600">
                            سررسید قسط دوم (شمسی)
                          </label>
                          <input
                            type="text"
                            value={formState.secondInstallmentDateJalali}
                            onChange={(e) =>
                              setFormState((p) => ({
                                ...p,
                                secondInstallmentDateJalali: e.target.value,
                              }))
                            }
                            placeholder="مثلاً ۱۴۰۵/۱۰/۰۱"
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-[#061138] focus:border-[#0057FF] focus:outline-none"
                          />
                        </div>
                        {formState.installmentCount === 3 ? (
                          <div className="space-y-1">
                            <label className="block text-[10px] font-bold text-slate-600">
                              سررسید قسط سوم (شمسی)
                            </label>
                            <input
                              type="text"
                              value={formState.thirdInstallmentDateJalali}
                              onChange={(e) =>
                                setFormState((p) => ({
                                  ...p,
                                  thirdInstallmentDateJalali: e.target.value,
                                }))
                              }
                              placeholder="مثلاً ۱۴۰۵/۱۰/۲۰"
                              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-[#061138] focus:border-[#0057FF] focus:outline-none"
                            />
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold text-slate-700">
              سرفصل‌ها و توضیحات دوره
            </label>
            <textarea
              rows={3}
              value={formState.syllabus}
              onChange={(e) =>
                setFormState((p) => ({ ...p, syllabus: e.target.value }))
              }
              placeholder="موارد آموزشی، پیش‌نیازها، ابزار مورد نیاز و مزایای شرکت در کلاس..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-[#061138] focus:border-[#0057FF] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-slate-700">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formState.certificateIncluded}
                onChange={(e) =>
                  setFormState((p) => ({
                    ...p,
                    certificateIncluded: e.target.checked,
                  }))
                }
                className="rounded border-slate-300 text-[#0057FF]"
              />
              <span>ارائه گواهی‌نامه پایان دوره</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formState.isPublished}
                onChange={(e) =>
                  setFormState((p) => ({ ...p, isPublished: e.target.checked }))
                }
                className="rounded border-slate-300 text-[#0057FF]"
              />
              <span>انتشار فوری در ویترین عمومی پروفایل</span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setEditorOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-600 text-xs font-bold cursor-pointer hover:bg-slate-50"
            >
              انصراف
            </button>
            <button
              type="submit"
              data-testid="workshop-save-submit-btn"
              className="px-5 py-2.5 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-extrabold cursor-pointer transition-colors"
            >
              {editingWorkshopId ? 'ذخیره تغییرات دوره' : 'ثبت و انتشار دوره'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default BusinessWorkshopsPage;
