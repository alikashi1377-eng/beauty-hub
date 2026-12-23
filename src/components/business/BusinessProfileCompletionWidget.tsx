import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  MapPin,
  Scissors,
  Sparkles,
  Users,
  ChevronLeft,
} from 'lucide-react';
import {
  BusinessItem,
  BusinessSpecialistAffiliation,
  BusinessType,
  GalleryItem,
  ServiceItem,
  SpecialistItem,
  SubscriptionPlanItem,
} from '../../types';
import { toPersianDigits } from '../../utils/formatters';
import { isBusinessPubliclyVisible } from '../../utils/panelBusinessLogic';
import { hasValidIranianSheba } from '../../utils/clinicAffiliationLogic';
import { sanitizeBusinessAvatarUrlPure } from '../../utils/businessResolution';
import { GpuProgressBar } from '../ui/MotionPrimitives';

export interface ProfileCompletionStep {
  id:
    | 'basic_location'
    | 'services'
    | 'working_hours'
    | 'specialists'
    | 'financial_info'
    | 'media_bio';
  stepNumber: number;
  routePath: string;
  title: string;
  cleanTitle: string;
  shortLabel: string;
  weightPercent: number;
  completed: boolean;
  href: string;
  statusHint: string;
  shortStatusNote?: string;
}

export interface BusinessProfileCompletionSummary {
  totalPercent: number;
  completedStepsCount: number;
  totalStepsCount: number;
  isReadyForPublicShowcase: boolean;
  contractAccepted: boolean;
  hasBankInfo: boolean;
  planName: string;
  planStaffLimitCount: number;
  recommendedServicesMin: number;
  activeServicesCount: number;
  activeSpecialistsCount: number;
  activeAffiliatedCount: number;
  pendingInvitedAffiliatedCount: number;
  inactiveSpecialistsCount: number;
  openDaysCount: number;
  steps: ProfileCompletionStep[];
  completedSteps: ProfileCompletionStep[];
  incompleteSteps: ProfileCompletionStep[];
  nextIncompleteStep: ProfileCompletionStep | null;
}

/** مسیرهای پنل کسب‌وکار که در تکمیل پروفایل نقش دارند */
export const ONBOARDING_SETUP_ALLOWED_PATHS = [
  '/app',
  '/app/profile',
  '/app/services',
  '/app/working-hours',
  '/app/staff',
  '/app/subscription',
  '/app/settings',
];

export function isBusinessOnboardingRouteAllowed(_pathname: string): boolean {
  // پس از ثبت‌نام اولیه، همه بخش‌های پیشخوان کسب‌وکار بدون قفل در دسترس هستند
  return true;
}

export function computeBusinessProfileCompletion(params: {
  business: BusinessItem | null | undefined;
  services: ServiceItem[];
  specialists: SpecialistItem[];
  affiliations?: BusinessSpecialistAffiliation[];
  gallery?: GalleryItem[];
  plans?: SubscriptionPlanItem[];
}): BusinessProfileCompletionSummary {
  const { business, services, specialists, affiliations = [], plans = [] } = params;

  const planName = business?.subscriptionPlan || 'پلن جامع و رایگان (کارمزدی)';
  const matchedPlan = plans.find((p) => p.name === planName);

  const isVipPlan =
    planName.includes('ویژه') ||
    planName.toLowerCase().includes('vip') ||
    matchedPlan?.id.includes('vip');
  const isProPlan =
    !isVipPlan &&
    (planName.includes('حرفه‌ای') ||
      planName.includes('حرفه ای') ||
      matchedPlan?.id.includes('pro'));

  const planStaffLimitCount = isVipPlan ? 15 : isProPlan ? 8 : 10;
  const recommendedServicesMin = 1;

  if (!business) {
    return {
      totalPercent: 0,
      completedStepsCount: 0,
      totalStepsCount: 5,
      isReadyForPublicShowcase: false,
      contractAccepted: false,
      hasBankInfo: false,
      planName,
      planStaffLimitCount,
      recommendedServicesMin,
      activeServicesCount: 0,
      activeSpecialistsCount: 0,
      activeAffiliatedCount: 0,
      pendingInvitedAffiliatedCount: 0,
      inactiveSpecialistsCount: 0,
      openDaysCount: 0,
      steps: [],
      completedSteps: [],
      incompleteSteps: [],
      nextIncompleteStep: null,
    };
  }

  const bizServices = services.filter(
    (s) =>
      (s.businessId === business.id ||
        (Boolean(business.slug) && s.businessId === business.slug)) &&
      s.isActive !== false
  );
  const allBizSpecialists = specialists.filter(
    (sp) =>
      (sp.businessId === business.id ||
        (Boolean(business.slug) && sp.businessId === business.slug)) &&
      !(
        sp.id === `spec-ind-${business.id}` &&
        business.type !== BusinessType.IndependentSpecialist
      )
  );
  const bizSpecialists = allBizSpecialists.filter((sp) => sp.isActive !== false);
  const inactiveSpecialistsCount = allBizSpecialists.length - bizSpecialists.length;
  const openDays = (Array.isArray(business.workingHours) ? business.workingHours : []).filter((h) => h.isOpen);

  // ۱. مشخصات پایه، عکس پروفایل کسب‌وکار و نشانی دقیق (۲۰٪)
  const hasBusinessAvatar = Boolean(
    sanitizeBusinessAvatarUrlPure(business.avatarUrl)
  );
  const hasValidAddress = Boolean(
    business.address?.trim() && business.address.trim().length >= 4
  );
  const hasBasicAndLocation = Boolean(
    business.name?.trim() && hasValidAddress && hasBusinessAvatar
  );
  const basicLocationShortNote = !hasBasicAndLocation
    ? !hasBusinessAvatar && !hasValidAddress
      ? 'عکس پروفایل و نشانی ثبت نشده'
      : !hasBusinessAvatar
        ? 'عکس پروفایل کسب‌وکار ثبت نشده'
        : !hasValidAddress
          ? 'نشانی دقیق ثبت نشده'
          : 'نام کسب‌وکار ثبت نشده'
    : undefined;

  // ۲. تعریف خدمات قابل رزرو و تعرفه‌ها (۲۵٪)
  const hasServices = bizServices.length >= 1;

  // ۳. تنظیم دقیق روزها و ساعات کاری هفتگی (۲۰٪)
  const hasWorkingHours =
    openDays.length > 0 && Boolean(business.workingHoursConfigured);

  // ۴. معرفی متخصص سالن یا همکاری فعال با متخصص مستقل (۱۵٪)
  const matchesHostBusiness = (a: BusinessSpecialistAffiliation): boolean =>
    a.hostBusinessId === business.id ||
    (Boolean(business.slug) &&
      (a.hostBusinessId === business.slug ||
        a.hostBusinessSlug === business.slug));
  const activeAffiliatedCount = (affiliations || []).filter(
    (a) => matchesHostBusiness(a) && a.status === 'ACTIVE'
  ).length;
  const pendingInvitedAffiliatedCount = (affiliations || []).filter(
    (a) => matchesHostBusiness(a) && a.status === 'INVITED_BY_HOST'
  ).length;
  const hasSpecialists = bizSpecialists.length >= 1 || activeAffiliatedCount >= 1;

  // ۵. اطلاعات مالی: ثبت شماره شبا ۲۴ رقمی معتبر ایران (۲۰٪)
  const hasValidSheba = hasValidIranianSheba(business.bankShebaNumber);
  const hasBankInfo = hasValidSheba;
  const contractAccepted = Boolean(business.contractAccepted) && hasValidSheba;
  const hasFinancialInfo = hasValidSheba;

  const steps: ProfileCompletionStep[] = [
    {
      id: 'basic_location',
      stepNumber: 1,
      routePath: '/app/profile',
      title: 'مشخصات سالن، عکس پروفایل و نشانی دقیق',
      cleanTitle: 'مشخصات، عکس و نشانی',
      shortLabel: 'مشخصات، عکس و نشانی',
      weightPercent: 20,
      completed: hasBasicAndLocation,
      href: '/app/profile?from=setup',
      statusHint: !hasBusinessAvatar
        ? 'برای نمایش به مشتریان، عکس واقعی یا لوگوی کسب‌وکار خود را بارگذاری کنید'
        : 'نام مجموعه، نشانی دقیق و عکس پروفایل برای نمایش به مشتریان',
      shortStatusNote: basicLocationShortNote,
    },
    {
      id: 'services',
      stepNumber: 2,
      routePath: '/app/services',
      title: 'تعریف خدمات و تعرفه‌ها (حداقل ۱ خدمت فعال)',
      cleanTitle: 'خدمات و تعرفه‌ها',
      shortLabel: 'خدمات و تعرفه‌ها',
      weightPercent: 25,
      completed: hasServices,
      href: '/app/services?from=setup',
      statusHint: 'ثبت حداقل یک خدمت با قیمت و مدت زمان برای شروع رزرو آنلاین',
    },
    {
      id: 'working_hours',
      stepNumber: 3,
      routePath: '/app/working-hours',
      title: 'تنظیم روزها و ساعات کاری هفتگی',
      cleanTitle: 'ساعات کاری هفتگی',
      shortLabel: 'ساعات کاری',
      weightPercent: 20,
      completed: hasWorkingHours,
      href: '/app/working-hours?from=setup',
      statusHint: 'تعیین روزهای فعال و ساعات پذیرش تک‌شیفت یا دو شیفته',
    },
    {
      id: 'specialists',
      stepNumber: 4,
      routePath: '/app/staff',
      title: 'معرفی متخصص سالن (حداقل ۱ متخصص فعال)',
      cleanTitle: 'معرفی متخصصان',
      shortLabel: 'معرفی متخصص',
      weightPercent: 15,
      completed: hasSpecialists,
      href: '/app/staff?from=setup',
      statusHint: !hasSpecialists && pendingInvitedAffiliatedCount > 0
        ? 'دعوت‌نامه همکار در انتظار تایید است؛ تا تایید او می‌توانید خودتان یا پرسنل داخلی را ثبت کنید'
        : !hasSpecialists && inactiveSpecialistsCount > 0
          ? 'متخصص ثبت‌شده غیرفعال است؛ برای تکمیل این مرحله او را فعال کنید'
          : 'معرفی خودتان یا اعضای تیم برای انتخاب در زمان رزرو نوبت',
      shortStatusNote: !hasSpecialists && pendingInvitedAffiliatedCount > 0
        ? `${toPersianDigits(pendingInvitedAffiliatedCount)} دعوت در انتظار تایید`
        : !hasSpecialists && inactiveSpecialistsCount > 0
          ? `${toPersianDigits(inactiveSpecialistsCount)} متخصص غیرفعال`
          : undefined,
    },
    {
      id: 'financial_info',
      stepNumber: 5,
      routePath: '/app/subscription',
      title: 'ثبت شماره شبا و تعیین درصد بیعانه آنلاین',
      cleanTitle: 'شبا و درصد بیعانه',
      shortLabel: 'شبا و درصد بیعانه',
      weightPercent: 20,
      completed: hasFinancialInfo,
      href: '/app/subscription?from=setup',
      statusHint: 'ثبت شبا ۲۴ رقمی برای تسویه هفتگی و انتخاب درصد بیعانه',
    },
  ];

  const totalPercent = steps.reduce(
    (sum, step) => sum + (step.completed ? step.weightPercent : 0),
    0
  );
  const completedSteps = steps.filter((s) => s.completed);
  const incompleteSteps = steps.filter((s) => !s.completed);
  const completedStepsCount = completedSteps.length;
  const nextIncompleteStep = incompleteSteps[0] ?? null;
  const isReadyForPublicShowcase = incompleteSteps.length === 0;

  return {
    totalPercent,
    completedStepsCount,
    totalStepsCount: steps.length,
    isReadyForPublicShowcase,
    contractAccepted,
    hasBankInfo,
    planName,
    planStaffLimitCount,
    recommendedServicesMin,
    activeServicesCount: bizServices.length,
    activeSpecialistsCount: bizSpecialists.length + activeAffiliatedCount,
    activeAffiliatedCount,
    pendingInvitedAffiliatedCount,
    inactiveSpecialistsCount,
    openDaysCount: openDays.length,
    steps,
    completedSteps,
    incompleteSteps,
    nextIncompleteStep,
  };
}

/**
 * بررسی اینکه آیا کسب‌وکار شرایط نمایش عمومی در ویترین مشتریان را دارد یا خیر.
 */
export function isBusinessReadyForPublicDisplay(params: {
  business: BusinessItem;
  services: ServiceItem[];
  specialists?: SpecialistItem[];
  affiliations?: BusinessSpecialistAffiliation[];
}): boolean {
  const { business, services, specialists = [], affiliations = [] } = params;
  const summary = computeBusinessProfileCompletion({
    business,
    services,
    specialists,
    affiliations,
  });

  const bizServices = services.filter(
    (s) =>
      (s.businessId === business.id || s.businessId === business.slug) &&
      s.isActive !== false
  );

  return isBusinessPubliclyVisible({
    id: business.id,
    approvalStatus: business.approvalStatus,
    verifiedBadge: business.verifiedBadge,
    isSampleShowcase: business.isSampleShowcase,
    contractAccepted: business.contractAccepted,
    isProfileComplete: summary.isReadyForPublicShowcase,
    activeServicesCount: bizServices.length,
    hasAddress: Boolean(business.address?.trim()),
    isVipPartner: business.isVipPartner,
    isSponsored: business.isSponsored,
  });
}

const getStepIcon = (id: ProfileCompletionStep['id']) => {
  switch (id) {
    case 'basic_location':
      return <MapPin className="h-4 w-4" />;
    case 'services':
      return <Scissors className="h-4 w-4" />;
    case 'working_hours':
      return <Clock className="h-4 w-4" />;
    case 'specialists':
      return <Users className="h-4 w-4" />;
    case 'financial_info':
      return <CreditCard className="h-4 w-4" />;
    case 'media_bio':
      return <Sparkles className="h-4 w-4" />;
  }
};

/**
 * محاسبه مسیر بعدی پس از ذخیره هر بخش
 * اگر همه بخش‌ها تکمیل شده باشند به پیشخوان (/app) هدایت می‌شود.
 */
export function resolveNextOnboardingStepHref(params: {
  business: BusinessItem | null | undefined;
  services: ServiceItem[];
  specialists: SpecialistItem[];
  affiliations?: BusinessSpecialistAffiliation[];
  currentStepId?: ProfileCompletionStep['id'];
}): { nextHref: string; nextTitle: string; isAllCompleted: boolean } {
  const summary = computeBusinessProfileCompletion({
    business: params.business,
    services: params.services,
    specialists: params.specialists,
    affiliations: params.affiliations,
  });

  if (summary.incompleteSteps.length === 0) {
    return {
      nextHref: '/app',
      nextTitle: 'پیشخوان اصلی کسب‌وکار',
      isAllCompleted: true,
    };
  }

  if (params.currentStepId) {
    const currentIdx = summary.steps.findIndex(
      (s) => s.id === params.currentStepId
    );
    const nextAfterCurrent = summary.steps
      .slice(currentIdx + 1)
      .find((s) => !s.completed);
    if (nextAfterCurrent) {
      return {
        nextHref: nextAfterCurrent.href,
        nextTitle: nextAfterCurrent.cleanTitle,
        isAllCompleted: false,
      };
    }
  }

  const fallbackNext = summary.incompleteSteps[0];
  return {
    nextHref: fallbackNext.href,
    nextTitle: fallbackNext.cleanTitle,
    isAllCompleted: false,
  };
}

/**
 * ویجت درصدی تکمیل پروفایل در بالای پیشخوان اصلی (/app)
 * هر بخشی که تکمیل شود تیک می‌خورد و از لیست موارد باقی‌مانده کنار می‌رود تا فقط موارد ناقص باقی بمانند.
 * با رسیدن به ۱۰۰٪ به‌طور کامل محو می‌شود.
 */
export const DashboardProfileCompletionCard: React.FC<{
  summary: BusinessProfileCompletionSummary;
}> = ({ summary }) => {
  if (summary.totalPercent >= 100 || summary.incompleteSteps.length === 0) {
    return null;
  }

  const isNearComplete = summary.totalPercent >= 80;

  return (
    <section
      data-testid="dashboard-profile-completion-card"
      aria-label="پیشرفت تکمیل پروفایل کسب‌وکار"
      className="rounded-2xl bg-white border border-[#CBD5E1] p-4 sm:p-5 space-y-3.5"
    >
      {/* هدر درصدی و تعداد موارد باقی‌مانده */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h2 className="text-sm sm:text-base font-black text-[#061138]">
            تکمیل پروفایل و فعال‌سازی ویترین آنلاین
          </h2>
          <p className="text-xs text-[#64748B] tabular-nums">
            {toPersianDigits(summary.completedStepsCount)} از{' '}
            {toPersianDigits(summary.totalStepsCount)} مورد تکمیل شده
            <span aria-hidden="true" className="mx-1.5 text-[#CBD5E1]">
              ·
            </span>
            {toPersianDigits(summary.incompleteSteps.length)} مورد باقی‌مانده
          </p>
        </div>

        <div className="shrink-0 text-left">
          <span
            data-testid="dashboard-completion-percent"
            className={`text-xl sm:text-2xl font-black tabular-nums leading-none ${
              isNearComplete ? 'text-[#059669]' : 'text-[#0057FF]'
            }`}
          >
            {toPersianDigits(summary.totalPercent)}٪
          </span>
        </div>
      </div>

      {/* نوار پیشرفت درصدی */}
      <GpuProgressBar
        percent={Math.max(4, summary.totalPercent)}
        ariaLabel="درصد تکمیل پروفایل کسب‌وکار"
        valueNow={summary.totalPercent}
        valueMin={0}
        valueMax={100}
        trackClassName="h-2 rounded-full bg-[#EFF6FF]"
        fillClassName={isNearComplete ? 'bg-[#10B981]' : 'bg-[#0057FF]'}
      />

      {/* نمایش خلوت موارد تکمیل‌شده (تیک‌خورده و کنار رفته) */}
      {summary.completedSteps.length > 0 ? (
        <div
          data-testid="dashboard-completed-steps-strip"
          className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-bold text-[#059669]"
        >
          <span className="inline-flex items-center gap-1 text-[#047857] font-extrabold shrink-0">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>تکمیل‌شده:</span>
          </span>
          {summary.completedSteps.map((step, idx) => (
            <React.Fragment key={step.id}>
              {idx > 0 ? (
                <span aria-hidden="true" className="text-[#A7F3D0]">
                  ·
                </span>
              ) : null}
              <Link
                to={step.routePath}
                className="hover:underline text-[#047857]"
              >
                {step.cleanTitle}
              </Link>
            </React.Fragment>
          ))}
        </div>
      ) : null}

      {/* لیست فقط موارد باقی‌مانده برای تکمیل مرحله‌به‌مرحله از همین بالای پیشخوان */}
      <div
        data-testid="dashboard-remaining-steps-list"
        className="divide-y divide-[#F1F5F9] border-t border-[#F1F5F9]"
      >
        {summary.incompleteSteps.map((step) => (
          <Link
            key={step.id}
            to={step.href}
            data-testid={`dashboard-completion-step-${step.id}`}
            className="group flex items-center justify-between gap-3 py-3 first:pt-3 last:pb-0.5 hover:bg-[#F8FAFC] -mx-2 px-2 rounded-xl transition-colors min-h-[52px]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#0057FF] group-hover:bg-[#0057FF] group-hover:text-white transition-colors">
                {getStepIcon(step.id)}
              </span>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-extrabold text-[#061138] truncate">
                  {step.cleanTitle}
                </p>
                <p className="text-[11px] text-[#64748B] truncate mt-0.5">
                  {step.statusHint}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[11px] font-extrabold text-[#64748B] tabular-nums hidden sm:inline whitespace-nowrap">
                +{toPersianDigits(step.weightPercent)}٪
              </span>
              <span className="inline-flex items-center gap-1 rounded-xl bg-[#EFF6FF] group-hover:bg-[#0057FF] text-[#0057FF] group-hover:text-white px-3 py-1.5 text-xs font-extrabold transition-colors whitespace-nowrap">
                <span>تکمیل</span>
                <ChevronLeft className="h-3.5 w-3.5" />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
};

/**
 * ویجت دایره‌ای پیشرفت در بالای سایدبار پنل کسب‌وکار
 */
export const SidebarProfileCompletionRing: React.FC<{
  summary: BusinessProfileCompletionSummary;
}> = ({ summary }) => {
  if (summary.totalPercent >= 100 || summary.incompleteSteps.length === 0) {
    return null;
  }

  const size = 36;
  const strokeWidth = 3.5;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset =
    circumference - (summary.totalPercent / 100) * circumference;

  return (
    <div className="mt-2.5 rounded-xl border border-white/15 bg-white/10 p-2.5">
      <div className="flex items-center gap-2.5">
        <div className="relative flex h-9 w-9 shrink-0 items-center justify-center">
          <svg
            className="h-9 w-9 -rotate-90 transform"
            viewBox={`0 0 ${size} ${size}`}
          >
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="transparent"
              stroke="currentColor"
              strokeWidth={strokeWidth}
              className="text-white/20"
            />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="transparent"
              stroke="currentColor"
              strokeWidth={strokeWidth}
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              className="text-[#00E5FF] transition-all duration-300"
            />
          </svg>
          <span className="absolute text-[9px] font-black text-white tabular-nums">
            {toPersianDigits(summary.totalPercent)}٪
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1">
            <span className="truncate text-[11px] font-extrabold text-white">
              تکمیل پروفایل
            </span>
            <span className="shrink-0 text-[10px] font-bold text-[#00E5FF] tabular-nums">
              {toPersianDigits(summary.incompleteSteps.length)} باقی‌مانده
            </span>
          </div>

          <Link
            to={summary.nextIncompleteStep?.href || '/app'}
            className="mt-1 flex items-center justify-between text-[10px] font-bold text-slate-200 hover:text-[#00E5FF] transition-colors"
          >
            <span className="truncate">
              {summary.nextIncompleteStep
                ? `تکمیل: ${summary.nextIncompleteStep.cleanTitle}`
                : 'مشاهده در پیشخوان'}
            </span>
            <ChevronLeft className="h-3 w-3 shrink-0" />
          </Link>
        </div>
      </div>
    </div>
  );
};

/**
 * نوار راهنمای خلوت و غیرمسدودکننده در بالای زیرصفحه‌ها (/app/profile, /app/services, ...)
 * تا زمانی که پروفایل ۱۰۰٪ نشده، درصد پیشرفت و دکمه بازگشت سریع به پیشخوان را نمایش می‌دهد.
 */
export const BusinessProfileCompletionBanner: React.FC<{
  summary: BusinessProfileCompletionSummary;
}> = ({ summary }) => {
  const location = useLocation();
  const pathname = location.pathname;

  if (summary.totalPercent >= 100 || summary.incompleteSteps.length === 0) {
    return null;
  }

  // روی خود پیشخوان اصلی، کارت کامل درصدی نمایش داده می‌شود
  if (pathname === '/app') {
    return <DashboardProfileCompletionCard summary={summary} />;
  }

  const currentStepOnRoute =
    summary.steps.find((s) => s.routePath === pathname) ?? null;
  const isCurrentStepCompleted = Boolean(currentStepOnRoute?.completed);
  const nextStep = summary.nextIncompleteStep;

  return (
    <div
      data-testid="business-subpage-completion-bar"
      className={`rounded-2xl border px-3.5 py-2.5 sm:px-4 sm:py-3 flex flex-wrap items-center justify-between gap-2.5 ${
        isCurrentStepCompleted
          ? 'border-[#A7F3D0] bg-[#ECFDF5]'
          : 'border-[#CBD5E1] bg-white'
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        {isCurrentStepCompleted ? (
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#059669] text-white">
            <Check className="h-4 w-4 stroke-[3]" />
          </span>
        ) : (
          <span className="text-xs font-black text-[#0057FF] tabular-nums shrink-0">
            {toPersianDigits(summary.totalPercent)}٪
          </span>
        )}

        <div className="min-w-0 flex-1">
          <p
            className={`text-xs font-extrabold truncate ${
              isCurrentStepCompleted ? 'text-[#065F46]' : 'text-[#061138]'
            }`}
          >
            {isCurrentStepCompleted && currentStepOnRoute
              ? `بخش «${currentStepOnRoute.cleanTitle}» تکمیل شد · پیشرفت کل: ${toPersianDigits(summary.totalPercent)}٪`
              : currentStepOnRoute
                ? `تکمیل «${currentStepOnRoute.cleanTitle}» (+${toPersianDigits(currentStepOnRoute.weightPercent)}٪)`
                : `تکمیل پروفایل: ${toPersianDigits(summary.incompleteSteps.length)} مورد باقی‌مانده`}
          </p>
          {!isCurrentStepCompleted ? (
            <GpuProgressBar
              percent={Math.max(5, summary.totalPercent)}
              ariaLabel="پیشرفت تکمیل پروفایل"
              valueNow={summary.totalPercent}
              valueMin={0}
              valueMax={100}
              className="mt-1 max-w-[200px]"
              trackClassName="h-1.5 rounded-full bg-[#EFF6FF]"
              fillClassName="bg-[#0057FF]"
            />
          ) : null}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <Link
          to="/app"
          className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-extrabold transition-colors whitespace-nowrap ${
            isCurrentStepCompleted
              ? 'bg-[#059669] hover:bg-[#047857] text-white'
              : 'border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#EFF6FF] text-[#061138]'
          }`}
        >
          <ArrowRight className="h-3.5 w-3.5" />
          <span>بازگشت به پیشخوان</span>
        </Link>

        {isCurrentStepCompleted && nextStep ? (
          <Link
            to={nextStep.href}
            className="inline-flex items-center gap-1 rounded-xl bg-white border border-[#A7F3D0] hover:border-[#059669] px-3 py-1.5 text-xs font-extrabold text-[#065F46] transition-colors whitespace-nowrap"
          >
            <span>بعدی: {nextStep.cleanTitle}</span>
            <ChevronLeft className="h-3.5 w-3.5" />
          </Link>
        ) : null}
      </div>
    </div>
  );
};

/**
 * خروجی سازگار برای ایمپورت‌های قدیمی (بدون قفل کردن پیشخوان)
 */
export const BusinessOnboardingWizardWorkspace: React.FC<{
  summary: BusinessProfileCompletionSummary;
  businessName?: string;
  lockedFeatureTitle?: string;
}> = ({ summary }) => {
  return <DashboardProfileCompletionCard summary={summary} />;
};
