import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  CreditCard,
  Crown,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  GraduationCap,
  Link2,
  Lock,
  MapPin,
  Plus,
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
  getWorkshopsAccessSource,
} from '../../utils/workshopLogic';
import {
  formatPriceToman,
  toEnglishDigitsClient,
  toPersianDigits,
} from '../../utils/formatters';
import { Modal } from '../ui/Modal';
import {
  CheckoutItemPayload,
  EasyCheckoutModal,
} from '../ui/EasyCheckoutModal';
import { WorkshopAcademyManagerModal } from './WorkshopAcademyManagerModal';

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

const ADDON_COMPACT_FEATURES = [
  {
    icon: <Link2 className="w-4 h-4 text-[#0057FF]" />,
    title: 'لینک ثبت‌نام مستقیم برای بیو و استوری',
    desc: 'ثبت‌نام آنلاین هنرجو بدون نیاز به پاسخ‌گویی دستی در دایرکت.',
  },
  {
    icon: <CreditCard className="w-4 h-4 text-[#059669]" />,
    title: 'دریافت آنلاین شهریه کامل، بیعانه یا اقساطی',
    desc: 'پشتیبانی از پیش‌پرداخت رزرو صندلی، پرداخت کامل یا رایگان با کارمزد ۰٪.',
  },
  {
    icon: <Users className="w-4 h-4 text-[#7C3AED]" />,
    title: 'مدیریت ظرفیت صندلی و حضور و غیاب',
    desc: 'بستن خودکار ثبت‌نام پس از تکمیل ظرفیت و ثبت حضور روز برگزاری.',
  },
  {
    icon: <Award className="w-4 h-4 text-[#D97706]" />,
    title: 'نمایش در ویترین سالن و صدور گواهینامه',
    desc: 'انتشار در پروفایل عمومی تایم‌تو و صدور گواهی با کد تایید.',
  },
];

export const BusinessWorkshopsPage: React.FC = () => {
  const {
    currentBusiness,
    workshops,
    workshopRegistrations,
    paymentOrders,
    addBusinessWorkshop,
    updateBusinessWorkshop,
    deleteBusinessWorkshop,
    toggleWorkshopRegistrationAttended,
    issueWorkshopCertificate,
    updateWorkshopAcademyConfig,
    reviewWorkshopHomework,
    updateWorkshopRegistrationAdmin,
    sendWorkshopInstallmentReminderSms,
    refreshBusinessWorkshopsFromServer,
    showToast,
  } = usePrototypeData();

  const [activeTab, setActiveTab] = useState<'courses' | 'attendees'>('courses');
  const [checkoutItem, setCheckoutItem] = useState<CheckoutItemPayload | null>(
    null
  );
  const [showLockedFeatures, setShowLockedFeatures] = useState(false);
  const [expandedCourseIds, setExpandedCourseIds] = useState<
    Record<string, boolean>
  >({});

  const [editorOpen, setEditorOpen] = useState(false);
  const [showAdvancedModalFields, setShowAdvancedModalFields] = useState(false);
  const [editingWorkshopId, setEditingWorkshopId] = useState<string | null>(
    null
  );
  const [formState, setFormState] = useState<WorkshopFormState>(
    DEFAULT_WORKSHOP_FORM
  );
  const [selectedWorkshopFilterId, setSelectedWorkshopFilterId] =
    useState<string>('ALL');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [academyManagerWorkshopId, setAcademyManagerWorkshopId] = useState<
    string | null
  >(null);

  const biz = currentBusiness;
  useEffect(() => {
    if (biz?.id) {
      void refreshBusinessWorkshopsFromServer(biz.id);
    }
  }, [biz?.id]);
  const accessSource = useMemo(() => getWorkshopsAccessSource(biz), [biz]);
  const addonUnlocked = accessSource !== 'LOCKED';

  const bizWorkshopOrders = useMemo(() => {
    if (!biz) return [];
    return paymentOrders.filter(
      (o) => o.businessId === biz.id && o.itemType === 'WORKSHOPS_ADDON'
    );
  }, [paymentOrders, biz]);

  const pendingWorkshopsOrder = useMemo(
    () => bizWorkshopOrders.find((o) => o.status === 'PENDING'),
    [bizWorkshopOrders]
  );

  const latestRejectedOrder = useMemo(
    () =>
      pendingWorkshopsOrder
        ? undefined
        : bizWorkshopOrders.find((o) => o.status === 'REJECTED'),
    [bizWorkshopOrders, pendingWorkshopsOrder]
  );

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

  const toggleCourseExpanded = (courseId: string) => {
    setExpandedCourseIds((prev) => ({
      ...prev,
      [courseId]: !prev[courseId],
    }));
  };

  const openCreateModal = () => {
    setEditingWorkshopId(null);
    setShowAdvancedModalFields(false);
    setFormState({
      ...DEFAULT_WORKSHOP_FORM,
      instructorName: biz?.ownerName || biz?.name || '',
      locationText: biz
        ? `${biz.city}، ${biz.neighborhood || biz.address}`
        : '',
    });
    setEditorOpen(true);
  };

  const openEditModal = (workshop: BusinessWorkshopItem) => {
    setEditingWorkshopId(workshop.id);
    setShowAdvancedModalFields(
      Boolean(
        workshop.syllabus?.trim() ||
          (workshop.installmentCount && workshop.installmentCount > 1)
      )
    );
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
      'لینک ثبت‌نام دوره کپی شد؛ آماده درج در بیو یا استوری ✓',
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

  // حالت قفل‌شده: صفحه خرید فشرده، تک‌کارت و مینیمال با پرداخت آنی زیبال
  if (!addonUnlocked) {
    return (
      <div
        data-testid="workshops-locked-paywall"
        className="space-y-4 max-w-3xl mx-auto"
      >
        {/* سربرگ فشرده صفحه */}
        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4 sm:px-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-slate-100 text-[#061138] flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-black text-[#061138] truncate">
                دوره‌ها و ورکشاپ‌های آموزشی
              </h1>
              <p className="text-xs text-slate-500 truncate mt-0.5">
                فروش آنلاین دوره، لینک ثبت‌نام مستقل و مدیریت هنرجویان با کارمزد ۰٪
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-bold shrink-0">
            <Lock className="w-3.5 h-3.5" />
            <span>غیرفعال</span>
          </span>
        </div>

        {/* وضعیت سفارش معلق قدیمی یا ردشده در صورت وجود */}
        {pendingWorkshopsOrder ? (
          <section
            data-testid="workshops-pending-approval-banner"
            className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 min-w-0 text-xs text-amber-950">
              <Clock className="w-4 h-4 text-amber-600 shrink-0" />
              <p className="truncate">
                سفارش قبلی شما با کد رهگیری{' '}
                <strong dir="ltr" className="font-mono">
                  {pendingWorkshopsOrder.trackingCode}
                </strong>{' '}
                ثبت شده و در دست بررسی است.
              </p>
            </div>
          </section>
        ) : latestRejectedOrder ? (
          <section className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 flex items-center gap-2.5 text-xs text-rose-900">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>
              تراکنش قبلی (کد{' '}
              <span dir="ltr" className="font-mono font-bold">
                {latestRejectedOrder.trackingCode}
              </span>
              ) تایید نشد؛ می‌توانید مجدداً پرداخت را انجام دهید.
            </span>
          </section>
        ) : null}

        {/* کارت اصلی و تک‌ستونی خرید افزونه */}
        <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div className="space-y-1">
                <span className="text-[11px] font-bold text-[#0057FF]">
                  افزونه تخصصی آکادمی و آموزش
                </span>
                <h2 className="text-base sm:text-lg font-black text-[#061138]">
                  فعال‌سازی ماهانه بخش دوره‌ها و ورکشاپ‌ها
                </h2>
                <p className="text-xs text-slate-500">
                  بدون نیاز به تغییر پلن فعلی · تسویه ۱۰۰٪ مستقیم بدون کارمزد
                </p>
              </div>
              <div className="sm:text-left shrink-0">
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
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <button
                type="button"
                data-testid="unlock-workshops-addon-btn"
                disabled={Boolean(pendingWorkshopsOrder)}
                onClick={handleOpenUnlockCheckout}
                className="sm:flex-1 h-11 px-5 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] disabled:bg-amber-500 text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <CreditCard className="w-4 h-4 shrink-0" />
                <span>
                  {pendingWorkshopsOrder
                    ? 'در انتظار بررسی سفارش قبلی...'
                    : 'خرید و فعال‌سازی آنی با درگاه زیبال'}
                </span>
              </button>

              <Link
                to="/app/subscription"
                className="h-11 px-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[#061138] text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span>در پلن VIP رایگان است</span>
                <ArrowLeft className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </Link>
            </div>

            <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#059669] shrink-0" />
              <span>
                بلافاصله پس از تایید پرداخت در درگاه زیبال، قفل بخش باز شده و گزارش خرید به مدیر کل ارسال می‌شود.
              </span>
            </p>
          </div>

          {/* بخش کشویی امکانات (بسته به‌صورت پیش‌فرض) */}
          <div className="border-t border-slate-100 bg-slate-50/50">
            <button
              type="button"
              onClick={() => setShowLockedFeatures((prev) => !prev)}
              className="w-full px-5 py-3 flex items-center justify-between text-xs font-bold text-slate-600 hover:text-[#061138] cursor-pointer transition-colors"
            >
              <span>مشاهده امکانات افزونه ({toPersianDigits(ADDON_COMPACT_FEATURES.length)} مورد)</span>
              {showLockedFeatures ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </button>

            {showLockedFeatures ? (
              <div className="px-5 pb-5 grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-slate-100 pt-4">
                {ADDON_COMPACT_FEATURES.map((feat) => (
                  <div
                    key={feat.title}
                    className="rounded-xl border border-slate-200/80 bg-white p-3 flex items-start gap-2.5"
                  >
                    <div className="w-8 h-8 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-center shrink-0">
                      {feat.icon}
                    </div>
                    <div className="space-y-0.5 min-w-0">
                      <h3 className="text-xs font-extrabold text-[#061138]">
                        {feat.title}
                      </h3>
                      <p className="text-[11px] text-slate-500 leading-relaxed">
                        {feat.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </section>

        <EasyCheckoutModal
          isOpen={Boolean(checkoutItem)}
          onClose={() => setCheckoutItem(null)}
          item={checkoutItem}
          businessId={biz.id}
          businessName={biz.name}
          onPaymentSuccess={() => {
            setCheckoutItem(null);
          }}
        />
      </div>
    );
  }

  // حالت فعال: ظاهر ساده، خلوت و کاربردی با تب‌های خطی و کارت‌های جمع‌شونده
  return (
    <div
      data-testid="workshops-unlocked-workspace"
      className="space-y-4 max-w-5xl mx-auto"
    >
      {/* سربرگ فشرده + نوار آمار یک‌خطی */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-4 py-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#0057FF] flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base font-black text-[#061138]">
                  دوره‌ها و ورکشاپ‌های آموزشی
                </h1>
                {accessSource === 'VIP_PLAN' ? (
                  <span className="text-[11px] font-bold text-[#6D28D9] inline-flex items-center gap-1">
                    <Crown className="w-3.5 h-3.5 text-amber-500" />
                    <span>فعال روی پلن VIP</span>
                  </span>
                ) : accessSource === 'FREE_TRIAL' ? (
                  <span className="text-[11px] font-bold text-[#0057FF] inline-flex items-center gap-1">
                    <span>باز در دوره هدیه ۷ روزه · در پلن VIP رایگان</span>
                  </span>
                ) : (
                  <span className="text-[11px] font-bold text-[#059669] tabular-nums">
                    افزونه فعال
                    {biz.workshopsAddonExpiresAtMs
                      ? ` · تا ${formatAddonExpiryJalali(biz.workshopsAddonExpiresAtMs)}`
                      : ''}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5 truncate">
                ساخت دوره، اشتراک‌گذاری لینک ثبت‌نام در استوری و مدیریت هنرجویان
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="create-workshop-btn"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>دوره جدید</span>
          </button>
        </div>

        {/* نوار آمار فشرده */}
        <div className="grid grid-cols-3 divide-x divide-x-reverse divide-slate-100 border-t border-slate-100 bg-slate-50/50">
          <div className="px-4 py-2.5 flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-500">
              دوره منتشرشده
            </span>
            <span className="text-sm font-black text-[#061138] tabular-nums">
              {toPersianDigits(publishedCount)}
              <span className="text-[11px] font-normal text-slate-400 mr-1">
                / {toPersianDigits(bizWorkshops.length)}
              </span>
            </span>
          </div>
          <div className="px-4 py-2.5 flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-500">
              ثبت‌نام هنرجو
            </span>
            <span className="text-sm font-black text-[#0057FF] tabular-nums">
              {toPersianDigits(bizRegistrations.length)} نفر
            </span>
          </div>
          <div className="px-4 py-2.5 flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-500">
              درآمد ثبت‌شده
            </span>
            <span className="text-xs sm:text-sm font-black text-[#059669] tabular-nums truncate">
              {formatPriceToman(totalRevenueToman)}
            </span>
          </div>
        </div>
      </div>

      {/* نوار تب‌های خطی ساده */}
      <div className="flex items-center gap-1 border-b border-slate-200">
        <button
          type="button"
          data-testid="workshops-tab-courses"
          onClick={() => setActiveTab('courses')}
          className={`relative px-4 py-2.5 text-xs sm:text-sm font-extrabold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
            activeTab === 'courses'
              ? 'text-[#0057FF]'
              : 'text-slate-500 hover:text-[#061138]'
          }`}
        >
          <GraduationCap className="w-4 h-4" />
          <span>دوره‌های من ({toPersianDigits(bizWorkshops.length)})</span>
          {activeTab === 'courses' ? (
            <span className="absolute inset-x-2 bottom-0 h-0.5 bg-[#0057FF] rounded-t-full" />
          ) : null}
        </button>

        <button
          type="button"
          data-testid="workshops-tab-attendees"
          onClick={() => setActiveTab('attendees')}
          className={`relative px-4 py-2.5 text-xs sm:text-sm font-extrabold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
            activeTab === 'attendees'
              ? 'text-[#0057FF]'
              : 'text-slate-500 hover:text-[#061138]'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>
            هنرجویان ({toPersianDigits(bizRegistrations.length)})
          </span>
          {activeTab === 'attendees' ? (
            <span className="absolute inset-x-2 bottom-0 h-0.5 bg-[#0057FF] rounded-t-full" />
          ) : null}
        </button>
      </div>

      {activeTab === 'courses' ? (
        bizWorkshops.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-[#EFF6FF] text-[#0057FF] mx-auto flex items-center justify-center">
              <GraduationCap className="w-5 h-5" />
            </div>
            <h2 className="text-sm font-black text-[#061138]">
              هنوز دوره‌ای تعریف نکرده‌اید
            </h2>
            <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
              اولین دوره یا ورکشاپ را ثبت کنید تا لینک ثبت‌نام آن ساخته شود.
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-extrabold cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>ساخت اولین دوره</span>
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {bizWorkshops.map((w) => {
              const stats = computeWorkshopCapacityStats(w, bizRegistrations);
              const pricing = getWorkshopPricingSummary(w);
              const directPath = buildWorkshopDirectSharePath({
                businessSlug: biz.slug,
                businessType: biz.type,
                workshopId: w.id,
              });
              const isExpanded = Boolean(expandedCourseIds[w.id]);

              return (
                <article
                  key={w.id}
                  data-testid={`workshop-card-${w.id}`}
                  className="rounded-2xl border border-slate-200 bg-white overflow-hidden"
                >
                  <div className="p-4 sm:p-5 space-y-3">
                    {/* ردیف اصلی اطلاعات دوره */}
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`inline-flex items-center gap-1.5 text-[11px] font-bold ${
                              w.isPublished ? 'text-[#059669]' : 'text-slate-500'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                w.isPublished ? 'bg-[#059669]' : 'bg-slate-400'
                              }`}
                            />
                            <span>
                              {w.isPublished ? 'منتشرشده در ویترین' : 'پیش‌نویس'}
                            </span>
                          </span>
                          <span className="text-slate-300">·</span>
                          <span className="text-[11px] font-semibold text-slate-500">
                            {w.categoryLabel}
                          </span>
                        </div>

                        <h3 className="text-sm sm:text-base font-black text-[#061138] leading-snug">
                          {w.title}
                        </h3>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-[#0057FF]" />
                            <span>
                              {w.dateJalali} · {w.timeLabel}
                            </span>
                          </span>
                          <span
                            className={`font-bold ${
                              stats.isFull ? 'text-rose-600' : 'text-slate-600'
                            }`}
                          >
                            ظرفیت: {toPersianDigits(stats.registeredCount)} از{' '}
                            {toPersianDigits(w.capacity)} نفر (
                            {formatRemainingSeatsPersian(
                              stats.remainingSeats,
                              w.capacity
                            )}
                            )
                          </span>
                        </div>
                      </div>

                      <div className="sm:text-left shrink-0 space-y-0.5">
                        <p className="text-sm font-black text-[#061138] tabular-nums">
                          {pricing.primaryLabel}
                        </p>
                        {pricing.subLabel ? (
                          <p className="text-[11px] font-bold text-[#0057FF] tabular-nums">
                            {pricing.subLabel}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    {/* ردیف اکشن‌های اصلی + دکمه کشویی جزئیات */}
                    <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          data-testid={`copy-workshop-link-${w.id}`}
                          onClick={() => void handleCopyShareLink(w)}
                          className="h-8 px-3 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#0057FF] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          {copiedId === w.id ? (
                            <Check className="w-3.5 h-3.5 text-[#059669]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {copiedId === w.id ? 'کپی شد' : 'کپی لینک ثبت‌نام'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setAcademyManagerWorkshopId(w.id)}
                          data-testid={`manage-academy-btn-${w.id}`}
                          className="h-8 px-3 rounded-lg bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>محتوای دوره و کلاس</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => openEditModal(w)}
                          className="h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[#061138] text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-slate-500" />
                          <span>ویرایش</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedWorkshopFilterId(w.id);
                            setActiveTab('attendees');
                          }}
                          className="h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors tabular-nums"
                        >
                          <Users className="w-3.5 h-3.5 text-slate-400" />
                          <span>هنرجویان ({toPersianDigits(stats.registeredCount)})</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleCourseExpanded(w.id)}
                        className="h-8 px-2.5 rounded-lg text-xs font-bold text-slate-500 hover:text-[#061138] hover:bg-slate-50 inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <span>{isExpanded ? 'بستن جزئیات' : 'جزئیات و تنظیمات'}</span>
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* بخش کشویی جزئیات تکمیلی و عملیات فرعی */}
                  {isExpanded ? (
                    <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-3.5 sm:px-5 space-y-3 text-xs">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-slate-600">
                        <div className="flex items-center gap-1.5">
                          <UserCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>مدرس: {w.instructorName}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Video className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>
                            {getWorkshopModeLabel(w.mode)} · {w.durationLabel}
                            {w.level && w.level !== 'ALL'
                              ? ` · ${WORKSHOP_LEVEL_LABEL[w.level]}`
                              : ''}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{w.locationText}</span>
                        </div>
                      </div>

                      {w.installmentCount && w.installmentCount > 1 ? (
                        <p className="text-[11px] text-slate-600">
                          پرداخت اقساطی در {toPersianDigits(w.installmentCount)} مرحله
                          {w.secondInstallmentDateJalali
                            ? ` (قسط دوم: ${w.secondInstallmentDateJalali})`
                            : ''}
                          {w.thirdInstallmentDateJalali
                            ? ` · (قسط سوم: ${w.thirdInstallmentDateJalali})`
                            : ''}
                        </p>
                      ) : null}

                      {w.syllabus ? (
                        <p className="text-[11px] text-slate-600 leading-relaxed bg-white rounded-xl border border-slate-200/80 p-3">
                          {w.syllabus}
                        </p>
                      ) : null}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Link
                            to={directPath}
                            className="h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[#061138] text-[11px] font-bold inline-flex items-center gap-1"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>صفحه ثبت‌نام</span>
                          </Link>

                          <button
                            type="button"
                            onClick={() =>
                              updateBusinessWorkshop(w.id, {
                                isPublished: !w.isPublished,
                              })
                            }
                            className="h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            {w.isPublished ? (
                              <>
                                <EyeOff className="w-3.5 h-3.5" />
                                <span>تبدیل به پیش‌نویس</span>
                              </>
                            ) : (
                              <>
                                <Eye className="w-3.5 h-3.5" />
                                <span>انتشار در ویترین</span>
                              </>
                            )}
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => deleteBusinessWorkshop(w.id)}
                          className="h-8 px-3 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>حذف دوره</span>
                        </button>
                      </div>
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        )
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-xs sm:text-sm font-black text-[#061138]">
              ثبت‌نام‌ها و حضور هنرجویان ({toPersianDigits(filteredRegistrations.length)})
            </h2>
            <select
              value={selectedWorkshopFilterId}
              onChange={(e) => setSelectedWorkshopFilterId(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-[#061138] focus:border-[#0057FF] focus:outline-none"
            >
              <option value="ALL">همه دوره‌ها</option>
              {bizWorkshops.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.title}
                </option>
              ))}
            </select>
          </div>

          {filteredRegistrations.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              هنوز هنرجویی ثبت‌نام نکرده است. لینک ثبت‌نام دوره را کپی و منتشر کنید.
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
                        <span className="text-xs sm:text-sm font-black text-[#061138]">
                          {reg.attendeeName}
                        </span>
                        <span
                          dir="ltr"
                          className="text-xs font-semibold text-slate-500 tabular-nums"
                        >
                          {toPersianDigits(reg.attendeePhone)}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span
                          className={`text-[11px] font-bold tabular-nums ${
                            reg.paymentStatus === 'PAID'
                              ? 'text-[#059669]'
                              : reg.paymentStatus === 'DEPOSIT_PAID'
                                ? 'text-[#0057FF]'
                                : 'text-slate-500'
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
                        {workshop?.title || 'دوره'} · {reg.registeredAtJalali}
                        {reg.trackingCode ? ` · کد پیگیری: ${reg.trackingCode}` : ''}
                      </p>
                      {reg.notes ? (
                        <p className="text-[11px] text-slate-600 bg-slate-50 rounded-lg px-2.5 py-1 inline-block">
                          {reg.notes}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleWorkshopRegistrationAttended(reg.id)}
                        className={`h-8 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                          reg.attended
                            ? 'bg-[#059669] text-white hover:bg-[#047857]'
                            : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{reg.attended ? 'حاضر ✓' : 'ثبت حضور'}</span>
                      </button>

                      <button
                        type="button"
                        data-testid={`issue-certificate-btn-${reg.id}`}
                        onClick={() => issueWorkshopCertificate(reg.id)}
                        className={`h-8 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                          reg.certificateIssued
                            ? 'bg-amber-500 text-white hover:bg-amber-600'
                            : 'border border-slate-200 bg-white text-[#061138] hover:bg-slate-50'
                        }`}
                      >
                        <Award className="w-3.5 h-3.5" />
                        <span>
                          {reg.certificateIssued
                            ? `گواهی (${reg.certificateCode || 'صادرشده'})`
                            : 'صدور گواهی'}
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

      {/* مودال دو سطحی ساخت و ویرایش دوره */}
      <Modal
        isOpen={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editingWorkshopId ? 'ویرایش دوره آموزشی' : 'تعریف دوره یا ورکشاپ جدید'}
        size="lg"
      >
        <form
          onSubmit={handleSaveWorkshop}
          data-testid="workshop-editor-form"
          className="space-y-4"
        >
          {/* سطح ۱: فیلدهای ضروری */}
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
                placeholder="مثلاً ورکشاپ تخصصی بالیاژ و آمبره"
                data-testid="workshop-title-input"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-[#061138] focus:border-[#0057FF] focus:bg-white focus:outline-none"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                دسته‌بندی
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
                <option value="ONLINE">آنلاین</option>
                <option value="HYBRID">حضوری + آنلاین</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                تاریخ برگزاری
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

            <div className="space-y-1 sm:col-span-2">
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
          </div>

          {/* نوع و مبلغ شهریه */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
            <label className="block text-xs font-extrabold text-[#061138]">
              شیوه دریافت شهریه
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'PAID_DEPOSIT', label: 'پیش‌پرداخت' },
                  { id: 'PAID_FULL', label: 'پرداخت کامل' },
                  { id: 'FREE', label: 'رایگان' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    setFormState((p) => ({ ...p, pricingType: opt.id }))
                  }
                  className={`px-2.5 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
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
              </div>
            ) : null}
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={formState.isPublished}
              onChange={(e) =>
                setFormState((p) => ({ ...p, isPublished: e.target.checked }))
              }
              className="rounded border-slate-300 text-[#0057FF]"
            />
            <span>انتشار در ویترین عمومی پروفایل</span>
          </label>

          {/* سطح ۲: بخش کشویی تنظیمات تکمیلی */}
          <div className="rounded-xl border border-slate-200 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowAdvancedModalFields((prev) => !prev)}
              className="w-full px-3.5 py-2.5 bg-slate-50/70 flex items-center justify-between text-xs font-bold text-slate-700 hover:text-[#061138] cursor-pointer"
            >
              <span>تنظیمات تکمیلی (مدرس، اقساط، محل برگزاری، سرفصل و گواهی)</span>
              {showAdvancedModalFields ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </button>

            {showAdvancedModalFields ? (
              <div className="p-3.5 space-y-3 border-t border-slate-200 bg-white">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-700">
                      نام مدرس
                    </label>
                    <input
                      type="text"
                      value={formState.instructorName}
                      onChange={(e) =>
                        setFormState((p) => ({
                          ...p,
                          instructorName: e.target.value,
                        }))
                      }
                      placeholder="نام مدرس دوره"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-[#061138] focus:border-[#0057FF] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-700">
                      مدت زمان
                    </label>
                    <input
                      type="text"
                      value={formState.durationLabel}
                      onChange={(e) =>
                        setFormState((p) => ({
                          ...p,
                          durationLabel: e.target.value,
                        }))
                      }
                      placeholder="۱ روزه (۶ ساعت)"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-[#061138] focus:border-[#0057FF] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-700">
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
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-[#061138] focus:border-[#0057FF] focus:bg-white focus:outline-none"
                    >
                      <option value="ALL">همه سطوح</option>
                      <option value="BEGINNER">مقدماتی</option>
                      <option value="INTERMEDIATE">متوسط</option>
                      <option value="ADVANCED">پیشرفته</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-700">
                      نشانی یا بستر آنلاین
                    </label>
                    <input
                      type="text"
                      value={formState.locationText}
                      onChange={(e) =>
                        setFormState((p) => ({
                          ...p,
                          locationText: e.target.value,
                        }))
                      }
                      placeholder="نشانی سالن یا لینک کلاس"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-[#061138] focus:border-[#0057FF] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                {formState.pricingType === 'PAID_DEPOSIT' ? (
                  <div className="pt-2 border-t border-slate-100 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-[#061138]">
                        تقسیط مابقی شهریه
                      </span>
                      <div className="inline-flex items-center gap-1 bg-slate-50 p-0.5 rounded-lg border border-slate-200">
                        {([1, 2, 3] as const).map((cnt) => (
                          <button
                            key={cnt}
                            type="button"
                            onClick={() =>
                              setFormState((p) => ({
                                ...p,
                                installmentCount: cnt,
                              }))
                            }
                            className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer transition-colors ${
                              formState.installmentCount === cnt
                                ? 'bg-[#0057FF] text-white'
                                : 'text-slate-600 hover:text-[#061138]'
                            }`}
                          >
                            {cnt === 1 ? 'یکجا' : `${toPersianDigits(cnt)} مرحله`}
                          </button>
                        ))}
                      </div>
                    </div>

                    {formState.installmentCount >= 2 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          value={formState.secondInstallmentDateJalali}
                          onChange={(e) =>
                            setFormState((p) => ({
                              ...p,
                              secondInstallmentDateJalali: e.target.value,
                            }))
                          }
                          placeholder="سررسید قسط دوم (مثلاً ۱۴۰۵/۱۰/۰۱)"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-[#061138] focus:border-[#0057FF] focus:bg-white focus:outline-none"
                        />
                        {formState.installmentCount === 3 ? (
                          <input
                            type="text"
                            value={formState.thirdInstallmentDateJalali}
                            onChange={(e) =>
                              setFormState((p) => ({
                                ...p,
                                thirdInstallmentDateJalali: e.target.value,
                              }))
                            }
                            placeholder="سررسید قسط سوم (مثلاً ۱۴۰۵/۱۰/۲۰)"
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-[#061138] focus:border-[#0057FF] focus:bg-white focus:outline-none"
                          />
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                ) : null}

                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-700">
                    سرفصل‌ها و توضیحات دوره
                  </label>
                  <textarea
                    rows={2}
                    value={formState.syllabus}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, syllabus: e.target.value }))
                    }
                    placeholder="سرفصل‌های آموزشی، پیش‌نیازها و ابزار مورد نیاز..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-[#061138] focus:border-[#0057FF] focus:bg-white focus:outline-none"
                  />
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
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
              </div>
            ) : null}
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
              {editingWorkshopId ? 'ذخیره تغییرات' : 'ثبت دوره'}
            </button>
          </div>
        </form>
      </Modal>

      <WorkshopAcademyManagerModal
        isOpen={Boolean(academyManagerWorkshopId)}
        onClose={() => setAcademyManagerWorkshopId(null)}
        workshop={
          bizWorkshops.find((w) => w.id === academyManagerWorkshopId) || null
        }
        registrations={bizRegistrations}
        onSaveAcademyConfig={updateWorkshopAcademyConfig}
        onReviewHomework={reviewWorkshopHomework}
        onUpdateRegistrationAdmin={updateWorkshopRegistrationAdmin}
        onSendInstallmentReminderSms={sendWorkshopInstallmentReminderSms}
      />
    </div>
  );
};

export default BusinessWorkshopsPage;
