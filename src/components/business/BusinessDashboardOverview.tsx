import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  Users,
} from 'lucide-react';
import {
  AppointmentItem,
  BusinessItem,
  BusinessSpecialistAffiliation,
  BusinessType,
  CustomerRecord,
  DailyIncomeLogItem,
  DiscountCodeItem,
  GalleryItem,
  ServiceItem,
  SpecialistItem,
  SubscriptionPlanItem,
} from '../../types';
import { computeDiscountFinancialSummary } from '../../utils/discountCodeLogic';
import { getUpcomingJalaliDays, toPersianDigits } from '../../utils/formatters';
import { computeBusinessDashboardOverview } from '../../utils/panelBusinessLogic';
import { resolveBusinessSubscriptionQuotaStatus } from '../../utils/financialEngine';
import { BusinessStoriesBar } from './BusinessStoriesBar';
import { BusinessQuickAccessGrid } from './BusinessQuickAccessGrid';
import { computeBusinessProfileCompletion } from './BusinessProfileCompletionWidget';
import {
  AnimatedNumber,
  GpuProgressBar,
  StaggerItem,
} from '../ui/MotionPrimitives';

interface BusinessDashboardOverviewProps {
  currentBiz: BusinessItem | null | undefined;
  appointments: AppointmentItem[];
  services: ServiceItem[];
  specialists: SpecialistItem[];
  affiliations?: BusinessSpecialistAffiliation[];
  gallery?: GalleryItem[];
  plans?: SubscriptionPlanItem[];
  customers: CustomerRecord[];
  dailyIncomeLogs: DailyIncomeLogItem[];
  discountCodes?: DiscountCodeItem[];
  pendingWorkshopRegsCount?: number;
  pendingAffiliationCount?: number;
  activePlanId: string;
  onOpenManualBooking: () => void;
  onShowToast: (message: string) => void;
}

export const BusinessDashboardOverview: React.FC<
  BusinessDashboardOverviewProps
> = ({
  currentBiz,
  appointments,
  services,
  specialists,
  affiliations = [],
  gallery = [],
  plans = [],
  customers,
  dailyIncomeLogs,
  discountCodes = [],
  pendingWorkshopRegsCount = 0,
  pendingAffiliationCount = 0,
  activePlanId,
  onOpenManualBooking,
  onShowToast,
}) => {
  const todayInfo = useMemo(() => {
    const first = getUpcomingJalaliDays(1)[0];
    return {
      dateJalali: first?.dateJalali || '۱۴۰۵/۰۹/۱۱',
      fullLabel: first?.fullLabel || 'امروز',
    };
  }, []);

  const overview = useMemo(
    () =>
      computeBusinessDashboardOverview({
        business: currentBiz
          ? {
              id: currentBiz.id,
              slug: currentBiz.slug,
              name: currentBiz.name,
            }
          : null,
        appointments,
        customers,
        dailyIncomeLogs,
        todayJalali: todayInfo.dateJalali,
      }),
    [currentBiz, appointments, customers, dailyIncomeLogs, todayInfo.dateJalali]
  );

  const bizAppointments = useMemo(
    () =>
      currentBiz
        ? appointments.filter(
            (a) =>
              a.businessId === currentBiz.id ||
              a.businessSlug === currentBiz.slug ||
              (currentBiz.name && a.businessName === currentBiz.name)
          )
        : [],
    [currentBiz, appointments]
  );

  const activeSpecialists = useMemo(
    () =>
      currentBiz
        ? specialists.filter(
            (sp) =>
              (sp.businessId === currentBiz.id ||
                (Boolean(currentBiz.slug) && sp.businessId === currentBiz.slug)) &&
              sp.isActive !== false &&
              !(
                sp.id === `spec-ind-${currentBiz.id}` &&
                currentBiz.type !== BusinessType.IndependentSpecialist
              )
          )
        : [],
    [currentBiz, specialists]
  );

  const quotaStatus = useMemo(
    () =>
      resolveBusinessSubscriptionQuotaStatus({
        business: currentBiz,
        appointments: bizAppointments,
        activePlanId,
      }),
    [currentBiz, bizAppointments, activePlanId]
  );

  const discountOverview = useMemo(
    () =>
      currentBiz
        ? computeDiscountFinancialSummary({
            businessId: currentBiz.id,
            appointments: bizAppointments,
            discountCodes,
          })
        : null,
    [currentBiz?.id, bizAppointments, discountCodes]
  );

  const bizServicesCount = useMemo(
    () =>
      currentBiz
        ? services.filter(
            (s) =>
              (s.businessId === currentBiz.id ||
                (Boolean(currentBiz.slug) && s.businessId === currentBiz.slug)) &&
              s.isActive !== false
          ).length
        : 0,
    [currentBiz, services]
  );

  const profileCompletion = useMemo(
    () =>
      computeBusinessProfileCompletion({
        business: currentBiz,
        services,
        specialists,
        affiliations,
        gallery,
        plans,
      }),
    [currentBiz, services, specialists, affiliations, gallery, plans]
  );

  const incompleteStepIds = useMemo(
    () => new Set(profileCompletion.incompleteSteps.map((s) => s.id)),
    [profileCompletion.incompleteSteps]
  );

  const remainingPercent = Math.min(
    100,
    Math.max(
      0,
      Math.round(
        (quotaStatus.remainingBookingsCount /
          Math.max(1, quotaStatus.quotaLimit)) *
          100
      )
    )
  );
  const isQuotaLow = !quotaStatus.isQuotaExhausted && remainingPercent <= 20;

  return (
    <div className="space-y-4 sm:space-y-5">
      <BusinessStoriesBar />

      {currentBiz && profileCompletion.incompleteSteps.length > 0 ? (
        <section
          aria-label="موارد باقی‌مانده برای تکمیل پروفایل کسب‌وکار"
          data-testid="dashboard-incomplete-setup-alert"
          className="rounded-2xl border border-[#F59E0B]/70 bg-[#FFFBEB] dark:bg-amber-950/30 dark:border-amber-700/70 p-3.5 sm:p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="relative flex h-3 w-3 shrink-0" aria-hidden="true">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#F59E0B] opacity-75" />
                <span className="relative inline-flex rounded-full h-3 w-3 bg-[#D97706]" />
              </span>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-black text-[#92400E] dark:text-amber-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0" />
                  <span>
                    پروفایل شما هنوز برای مشتریان نمایش داده نمی‌شود ({toPersianDigits(profileCompletion.completedStepsCount)} از {toPersianDigits(profileCompletion.totalStepsCount)} تکمیل)
                  </span>
                </p>
                <p className="text-[11px] font-semibold text-[#B45309] dark:text-amber-400/90 mt-0.5">
                  هر یک از موارد دارای هشدار چشمک‌زن را همین‌جا در پیشخوان تکمیل کنید تا سالن شما فعال و قابل رزرو شود.
                </p>
              </div>
            </div>
            <span className="text-xs font-black text-[#92400E] dark:text-amber-300 tabular-nums shrink-0">
              {toPersianDigits(profileCompletion.totalPercent)}٪
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {profileCompletion.incompleteSteps.map((step) => (
              <Link
                key={step.id}
                to={step.routePath}
                data-testid={`dashboard-incomplete-step-${step.id}`}
                className="flex items-center justify-between gap-2 rounded-xl bg-white dark:bg-slate-900 border border-[#FCD34D] dark:border-amber-700/60 hover:border-[#D97706] hover:bg-[#FEF3C7]/40 px-3 py-2.5 min-h-[44px] transition-colors"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#EF4444] opacity-75" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#DC2626]" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-extrabold text-[#061138] dark:text-white truncate">
                      {step.cleanTitle}
                    </span>
                    {step.shortStatusNote ? (
                      <span className="block text-[10px] font-bold text-[#B45309] dark:text-amber-400 truncate">
                        {step.shortStatusNote}
                      </span>
                    ) : null}
                  </span>
                </span>
                <span className="inline-flex items-center gap-0.5 text-[11px] font-black text-[#B45309] dark:text-amber-400 shrink-0 whitespace-nowrap">
                  <span>تکمیل</span>
                  <ChevronLeft className="w-3.5 h-3.5" />
                </span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {currentBiz &&
      currentBiz.isSponsored &&
      currentBiz.sponsoredDaysRemaining &&
      currentBiz.sponsoredDaysRemaining > 0 ? (
        <div className="rounded-2xl bg-[#061138] text-white px-4 py-3 border border-[#1E3A8A] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-black text-[#00E5FF]">
              جایگاه تبلیغاتی ویژه فعال
            </span>
            <span aria-hidden="true" className="text-slate-500">
              ·
            </span>
            <span className="font-bold text-emerald-300 tabular-nums">
              {toPersianDigits(currentBiz.sponsoredDaysRemaining)} روز باقی‌مانده
            </span>
          </div>
          <Link
            to="/app/sponsored"
            className="text-xs font-extrabold text-[#00E5FF] hover:underline whitespace-nowrap"
          >
            مدیریت تبلیغات ←
          </Link>
        </div>
      ) : null}

      {/* کانتینر وضعیت نوبت‌های باقی‌مانده و مهلت ۷ روزه */}
      <section
        aria-label="نوبت‌های باقی‌مانده"
        className={`rounded-2xl p-3.5 sm:p-4 border text-white shadow-[0_12px_28px_-16px_rgba(6,17,56,0.5)] ${
          quotaStatus.isQuotaExhausted
            ? 'bg-gradient-to-l from-[#7F1D1D] to-[#991B1B] border-[#FCA5A5]/50'
            : 'bg-gradient-to-l from-[#061138] via-[#0B1E5B] to-[#0057FF] border-[#1E3A8A]'
        }`}
      >
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-sky-100">
              {quotaStatus.isQuotaExhausted
                ? quotaStatus.trialEndReason === 'TIME_EXPIRED'
                  ? 'مهلت ۷ روزه هدیه به پایان رسید — پذیرش نوبت متوقف شد'
                  : quotaStatus.trialEndReason === 'QUOTA_REACHED'
                    ? '۱۰ نوبت هدیه تکمیل شد — پذیرش نوبت متوقف شد'
                    : 'اشتراک دوره فعلی منقضی شد — پذیرش نوبت متوقف شد'
                : 'سهمیه هدیه و نوبت‌های باقی‌مانده'}
            </span>
            <div className="flex items-center gap-2 shrink-0 tabular-nums">
              <span className="font-black text-white">
                {toPersianDigits(quotaStatus.remainingBookingsCount)}{' '}
                <span className="font-normal text-sky-200/80">
                  از {toPersianDigits(quotaStatus.quotaLimit)} نوبت
                </span>
              </span>
              {quotaStatus.isFreeTrial ? (
                <>
                  <span aria-hidden="true" className="text-sky-200/60">
                    ·
                  </span>
                  <span className="font-extrabold text-[#00E5FF]">
                    {quotaStatus.isTrialStarted
                      ? `${toPersianDigits(quotaStatus.trialDaysRemaining)} از ${toPersianDigits(quotaStatus.freeTrialDaysLimit)} روز`
                      : '۷ روز از تکمیل پروفایل'}
                  </span>
                </>
              ) : null}
              {quotaStatus.isQuotaExhausted ||
              isQuotaLow ||
              quotaStatus.isFreeTrial ? (
                <Link
                  to="/app/subscription?tab=plans"
                  className="text-[11px] font-extrabold text-[#00E5FF] hover:underline whitespace-nowrap"
                >
                  {quotaStatus.isQuotaExhausted ? 'خرید پلن ←' : 'ارتقا پلن ←'}
                </Link>
              ) : null}
            </div>
          </div>

          <GpuProgressBar
            percent={remainingPercent}
            ariaLabel="نوبت‌های باقی‌مانده"
            valueNow={quotaStatus.remainingBookingsCount}
            valueMin={0}
            valueMax={quotaStatus.quotaLimit}
            trackClassName="h-1.5 rounded-full bg-white/15"
            fillClassName={
              quotaStatus.isQuotaExhausted
                ? 'bg-[#EF4444]'
                : isQuotaLow
                  ? 'bg-[#F59E0B]'
                  : 'bg-[#00E5FF]'
            }
          />
        </div>
      </section>

      {/* ۳ شاخص دقیق عملیاتی (در انتظار تایید، نوبت‌های امروز، مشتریان سالن) */}
      <section
        aria-label="خلاصه وضعیت امروز سالن"
        className="grid grid-cols-3 gap-2 sm:gap-3"
      >
        <StaggerItem index={0} className="min-w-0">
          <Link
            to="/app/appointments"
            data-testid="kpi-pending-count"
            className={`h-full text-right rounded-2xl bg-white border p-3 sm:p-4 flex flex-col justify-between gap-2 min-w-0 hover:-translate-y-0.5 timeto-press ${
              overview.pendingCount > 0
                ? 'border-[#FCD34D] hover:border-[#D97706] shadow-[0_6px_14px_-6px_rgba(217,119,6,0.18),0_2px_6px_-2px_rgba(180,83,9,0.06),inset_0_1px_0_rgba(255,255,255,0.95),inset_0_-2px_4px_rgba(217,119,6,0.08)] hover:shadow-[0_12px_22px_-8px_rgba(217,119,6,0.24),0_4px_10px_-3px_rgba(180,83,9,0.08),inset_0_1px_0_rgba(255,255,255,0.95),inset_0_-2px_4px_rgba(217,119,6,0.08)]'
                : 'border-[#E6EEF8] hover:border-[#0057FF]/45 shadow-[0_6px_14px_-6px_rgba(59,130,246,0.14),0_2px_6px_-2px_rgba(6,17,56,0.06),inset_0_1px_0_rgba(255,255,255,0.95),inset_0_-2px_4px_rgba(148,163,184,0.10)] hover:shadow-[0_12px_22px_-8px_rgba(0,87,255,0.20),0_4px_10px_-3px_rgba(6,17,56,0.08),inset_0_1px_0_rgba(255,255,255,0.95),inset_0_-2px_4px_rgba(148,163,184,0.10)]'
            }`}
          >
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] sm:text-xs font-bold text-[#64748B] leading-tight whitespace-nowrap">
                در انتظار تایید
              </span>
              {overview.pendingCount > 0 ? (
                <AlertCircle className="hidden sm:block w-4 h-4 text-[#D97706] shrink-0" />
              ) : (
                <CheckCircle2 className="hidden sm:block w-4 h-4 text-[#10B981] shrink-0" />
              )}
            </div>
            <div className="flex items-baseline gap-1 tabular-nums">
              <span
                className={`text-xl sm:text-2xl font-black ${
                  overview.pendingCount > 0 ? 'text-[#B45309]' : 'text-[#061138]'
                }`}
              >
                <AnimatedNumber value={overview.pendingCount} />
              </span>
              <span className="text-[11px] font-bold text-[#64748B]">نوبت</span>
            </div>
          </Link>
        </StaggerItem>

        <StaggerItem index={1} className="min-w-0">
          <Link
            to="/app/appointments"
            data-testid="kpi-today-count"
            className="h-full text-right rounded-2xl bg-white border border-[#E6EEF8] hover:border-[#0057FF]/45 shadow-[0_6px_14px_-6px_rgba(59,130,246,0.14),0_2px_6px_-2px_rgba(6,17,56,0.06),inset_0_1px_0_rgba(255,255,255,0.95),inset_0_-2px_4px_rgba(148,163,184,0.10)] hover:shadow-[0_12px_22px_-8px_rgba(0,87,255,0.20),0_4px_10px_-3px_rgba(6,17,56,0.08),inset_0_1px_0_rgba(255,255,255,0.95),inset_0_-2px_4px_rgba(148,163,184,0.10)] hover:-translate-y-0.5 p-3 sm:p-4 flex flex-col justify-between gap-2 min-w-0 timeto-press"
          >
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] sm:text-xs font-bold text-[#64748B] leading-tight whitespace-nowrap">
                نوبت‌های امروز
              </span>
              <Calendar className="hidden sm:block w-4 h-4 text-[#0057FF] shrink-0" />
            </div>
            <div className="flex items-baseline gap-1 tabular-nums">
              <span className="text-xl sm:text-2xl font-black text-[#061138]">
                <AnimatedNumber value={overview.todayTotalCount} />
              </span>
              <span className="text-[11px] font-bold text-[#64748B]">نوبت</span>
            </div>
          </Link>
        </StaggerItem>

        <StaggerItem index={2} className="min-w-0">
          <Link
            to="/app/customers"
            data-testid="kpi-customers-count"
            className="h-full text-right rounded-2xl bg-white border border-[#E6EEF8] hover:border-[#0057FF]/45 shadow-[0_6px_14px_-6px_rgba(59,130,246,0.14),0_2px_6px_-2px_rgba(6,17,56,0.06),inset_0_1px_0_rgba(255,255,255,0.95),inset_0_-2px_4px_rgba(148,163,184,0.10)] hover:shadow-[0_12px_22px_-8px_rgba(0,87,255,0.20),0_4px_10px_-3px_rgba(6,17,56,0.08),inset_0_1px_0_rgba(255,255,255,0.95),inset_0_-2px_4px_rgba(148,163,184,0.10)] hover:-translate-y-0.5 p-3 sm:p-4 flex flex-col justify-between gap-2 min-w-0 timeto-press"
          >
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] sm:text-xs font-bold text-[#64748B] leading-tight whitespace-nowrap">
                مشتریان سالن
              </span>
              <Users className="hidden sm:block w-4 h-4 text-[#475569] shrink-0" />
            </div>
            <div className="flex items-baseline gap-1 tabular-nums">
              <span className="text-xl sm:text-2xl font-black text-[#061138]">
                <AnimatedNumber value={overview.customersCount} />
              </span>
              <span className="text-[11px] font-bold text-[#64748B]">نفر</span>
            </div>
          </Link>
        </StaggerItem>
      </section>

      {/* جداکننده بصری بین شاخص‌های امروز و ابزارهای دسترسی سریع */}
      <div
        role="separator"
        aria-hidden="true"
        className="flex items-center gap-3 py-0.5"
      >
        <div className="h-px flex-1 bg-gradient-to-l from-transparent via-[#CBD5E1] to-[#CBD5E1]" />
        <span className="w-8 h-1 rounded-full bg-[#CBD5E1]/90 shrink-0" />
        <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[#CBD5E1] to-[#CBD5E1]" />
      </div>

      {/* شبکه دسترسی سریع کاشی‌ای با آیکون‌های ۳بعدی تایم‌تو */}
      <BusinessQuickAccessGrid
        currentBiz={currentBiz}
        pendingAppointmentsCount={overview.pendingCount}
        servicesCount={bizServicesCount}
        staffCount={activeSpecialists.length}
        customersCount={overview.customersCount}
        pendingWorkshopRegsCount={pendingWorkshopRegsCount}
        pendingAffiliationCount={pendingAffiliationCount}
        activeDiscountCount={discountOverview?.activeCodesCount ?? 0}
        incompleteStepIds={incompleteStepIds}
        onOpenManualBooking={onOpenManualBooking}
        onShowToast={onShowToast}
        variant="dashboard"
      />
    </div>
  );
};
