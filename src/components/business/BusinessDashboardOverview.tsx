import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Award,
  Calendar,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Clock,
  Scissors,
  Search,
  Tag,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  AppointmentItem,
  AppointmentStatus,
  BusinessItem,
  CustomerRecord,
  DailyIncomeLogItem,
  DiscountCodeItem,
  ServiceItem,
  SpecialistItem,
} from '../../types';
import { computeDiscountFinancialSummary } from '../../utils/discountCodeLogic';
import {
  formatPriceToman,
  getUpcomingJalaliDays,
  toPersianDigits,
} from '../../utils/formatters';
import {
  computeBusinessDashboardOverview,
  normalizeDashboardJalaliDate,
} from '../../utils/panelBusinessLogic';
import { resolveBusinessSubscriptionQuotaStatus } from '../../utils/financialEngine';
import { Button } from '../ui/Button';
import { ClickPopover } from '../ui/ClickPopover';
import {
  BusinessProfileCompletionBanner,
  type BusinessProfileCompletionSummary,
} from './BusinessProfileCompletionWidget';
import { BusinessStoriesBar } from './BusinessStoriesBar';

const INITIAL_PENDING_LIMIT = 5;
const INITIAL_TODAY_LIMIT = 6;

const getPendingSlaBadgeMeta = (createdAtMs?: number) => {
  const baseMs =
    createdAtMs && createdAtMs > 0 ? createdAtMs : Date.now() - 15 * 60 * 1000;
  const elapsedMinutes = Math.max(1, Math.round((Date.now() - baseMs) / 60000));
  const isOverdue = elapsedMinutes >= 30;
  return {
    elapsedMinutes,
    isOverdue,
    shortLabel: isOverdue
      ? `${toPersianDigits(elapsedMinutes)} دقیقه در انتظار (فوری)`
      : `${toPersianDigits(elapsedMinutes)} دقیقه پیش`,
  };
};

interface BusinessDashboardOverviewProps {
  currentBiz: BusinessItem | null | undefined;
  appointments: AppointmentItem[];
  services: ServiceItem[];
  specialists: SpecialistItem[];
  customers: CustomerRecord[];
  dailyIncomeLogs: DailyIncomeLogItem[];
  discountCodes?: DiscountCodeItem[];
  activePlanId: string;
  profileCompletion: BusinessProfileCompletionSummary;
  onUpdateBusinessProfile: (
    businessId: string,
    patch: Partial<BusinessItem>
  ) => void;
  onUpdateAppointmentStatus: (
    appointmentId: string,
    nextStatus: AppointmentStatus,
    cancelledByRole?: 'CUSTOMER' | 'BUSINESS_OWNER'
  ) => void;
  onOpenManualBooking: () => void;
  onOpenSettlementModal: (appointment: AppointmentItem) => void;
  onShowToast: (message: string) => void;
}

export const BusinessDashboardOverview: React.FC<
  BusinessDashboardOverviewProps
> = ({
  currentBiz,
  appointments,
  services,
  specialists,
  customers,
  dailyIncomeLogs,
  discountCodes = [],
  activePlanId,
  profileCompletion,
  onUpdateBusinessProfile,
  onUpdateAppointmentStatus,
  onOpenManualBooking,
  onOpenSettlementModal,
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
            (sp) => sp.businessId === currentBiz.id && sp.isActive !== false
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
        ? services.filter((s) => s.businessId === currentBiz.id).length
        : 0,
    [currentBiz, services]
  );

  const openDaysCount = useMemo(
    () =>
      (currentBiz?.workingHours || []).filter((d) => d.isOpen).length,
    [currentBiz?.workingHours]
  );

  // کنترل‌های اسکیل‌پذیری برنامه امروز و نوبت‌های پیش‌رو (برای مدیریت راحت ۱۰ تا ۳۰+ نوبت)
  const [todayFilterTab, setTodayFilterTab] = useState<
    'ALL' | 'UPCOMING' | 'FUTURE' | 'DONE'
  >('ALL');
  const [selectedStaffFilter, setSelectedStaffFilter] = useState<string>('ALL');
  const [todaySearch, setTodaySearch] = useState<string>('');
  const [showAllToday, setShowAllToday] = useState<boolean>(false);

  // کنترل‌های اسکیل‌پذیری صف در انتظار تایید
  const [pendingUrgencyFilter, setPendingUrgencyFilter] = useState<
    'ALL' | 'OVERDUE'
  >('ALL');
  const [pendingSearch, setPendingSearch] = useState<string>('');
  const [showAllPending, setShowAllPending] = useState<boolean>(false);
  const [confirmingRow, setConfirmingRow] = useState<{
    appointmentId: string;
    nextStatus: AppointmentStatus;
  } | null>(null);

  const effectiveScheduleSource = useMemo(() => {
    if (todayFilterTab === 'FUTURE') {
      return overview.upcomingFutureAppointments;
    }
    if (
      todayFilterTab === 'ALL' &&
      overview.todayAppointments.length === 0 &&
      overview.upcomingFutureAppointments.length > 0
    ) {
      return overview.upcomingFutureAppointments;
    }
    return overview.todayAppointments;
  }, [
    todayFilterTab,
    overview.todayAppointments,
    overview.upcomingFutureAppointments,
  ]);

  const isShowingFutureList =
    todayFilterTab === 'FUTURE' ||
    (todayFilterTab === 'ALL' &&
      overview.todayAppointments.length === 0 &&
      overview.upcomingFutureAppointments.length > 0);

  const filteredTodayAppointments = useMemo(() => {
    const q = todaySearch.trim().toLowerCase();
    return effectiveScheduleSource.filter((apt) => {
      if (
        selectedStaffFilter !== 'ALL' &&
        apt.specialistName !== selectedStaffFilter
      ) {
        return false;
      }
      const isDone =
        apt.status === AppointmentStatus.Completed || Boolean(apt.inPersonSettled);
      if (todayFilterTab === 'UPCOMING' && isDone) return false;
      if (todayFilterTab === 'DONE' && !isDone) return false;
      if (q) {
        const hay = `${apt.customerName} ${apt.serviceTitle} ${apt.specialistName} ${apt.dateJalali} ${apt.timeSlot}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    effectiveScheduleSource,
    selectedStaffFilter,
    todayFilterTab,
    todaySearch,
  ]);

  const visibleTodayAppointments = showAllToday
    ? filteredTodayAppointments
    : filteredTodayAppointments.slice(0, INITIAL_TODAY_LIMIT);
  const hiddenTodayCount = Math.max(
    0,
    filteredTodayAppointments.length - visibleTodayAppointments.length
  );

  const filteredPendingAppointments = useMemo(() => {
    const q = pendingSearch.trim().toLowerCase();
    return overview.pendingAppointments.filter((apt) => {
      if (pendingUrgencyFilter === 'OVERDUE') {
        const sla = getPendingSlaBadgeMeta(apt.createdAtMs);
        if (!sla.isOverdue) return false;
      }
      if (q) {
        const hay = `${apt.customerName} ${apt.serviceTitle} ${apt.specialistName} ${apt.dateJalali} ${apt.timeSlot}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [overview.pendingAppointments, pendingUrgencyFilter, pendingSearch]);

  const visiblePendingAppointments = showAllPending
    ? filteredPendingAppointments
    : filteredPendingAppointments.slice(0, INITIAL_PENDING_LIMIT);
  const hiddenPendingCount = Math.max(
    0,
    filteredPendingAppointments.length - visiblePendingAppointments.length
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

  const scrollToSection = (sectionId: string) => {
    if (typeof document === 'undefined') return;
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* ۱. اعلان‌های خوانده‌نشده و تکمیل پروفایل (فقط در صورت وجود) */}
      <BusinessStoriesBar />
      <BusinessProfileCompletionBanner summary={profileCompletion} />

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
            to="/app/marketing"
            className="text-xs font-extrabold text-[#00E5FF] hover:underline whitespace-nowrap"
          >
            مدیریت تبلیغات ←
          </Link>
        </div>
      ) : null}

      {/* ۲. نوار مینیمال تعداد نوبت‌های باقی‌مانده */}
      <div
        className={`rounded-2xl px-4 py-3 border transition-colors ${
          quotaStatus.isQuotaExhausted
            ? 'bg-[#FEF2F2] border-[#FCA5A5]'
            : 'bg-white border-[#E2E8F0]'
        }`}
      >
        <div className="flex items-center justify-between gap-3 mb-2">
          <span className="text-xs font-extrabold text-[#061138] truncate">
            {quotaStatus.isQuotaExhausted
              ? 'سقف نوبت‌ها تکمیل شده'
              : 'نوبت‌های باقی‌مانده'}
          </span>

          <div className="flex items-center gap-2.5 shrink-0">
            <span
              className={`text-xs font-black tabular-nums ${
                quotaStatus.isQuotaExhausted
                  ? 'text-[#DC2626]'
                  : 'text-[#061138]'
              }`}
            >
              {toPersianDigits(quotaStatus.remainingBookingsCount)}
              <span className="text-[#64748B] font-bold">
                {' '}
                از {toPersianDigits(quotaStatus.quotaLimit)}
              </span>
            </span>

            {quotaStatus.isQuotaExhausted ? (
              <Link
                to="/app/subscription?tab=plans"
                className="text-[11px] font-extrabold text-[#DC2626] hover:underline whitespace-nowrap"
              >
                ارتقا پلن ←
              </Link>
            ) : null}
          </div>
        </div>

        <div
          role="progressbar"
          aria-label="نوبت‌های باقی‌مانده"
          aria-valuenow={quotaStatus.remainingBookingsCount}
          aria-valuemin={0}
          aria-valuemax={quotaStatus.quotaLimit}
          className="w-full h-1.5 rounded-full bg-[#E2E8F0] overflow-hidden"
        >
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              quotaStatus.isQuotaExhausted
                ? 'bg-[#EF4444]'
                : isQuotaLow
                  ? 'bg-[#F59E0B]'
                  : quotaStatus.isFreeTrial
                    ? 'bg-[#10B981]'
                    : 'bg-[#0057FF]'
            }`}
            style={{ width: `${remainingPercent}%` }}
          />
        </div>
      </div>

      {/* ۳. اولویت بالا: ۳ شاخص دقیق عملیاتی (در انتظار تایید، نوبت‌های امروز، مشتریان سالن) */}
      <section
        aria-label="خلاصه وضعیت امروز سالن"
        className="grid grid-cols-3 gap-2 sm:gap-3"
      >
        <button
          type="button"
          onClick={() => scrollToSection('dashboard-pending-section')}
          data-testid="kpi-pending-count"
          className={`text-right rounded-2xl bg-white border p-3 sm:p-4 transition-colors cursor-pointer flex flex-col justify-between gap-2 min-w-0 ${
            overview.pendingCount > 0
              ? 'border-[#FCD34D] hover:border-[#D97706]'
              : 'border-[#E2E8F0] hover:border-[#0057FF]'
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
              {toPersianDigits(overview.pendingCount)}
            </span>
            <span className="text-[11px] font-bold text-[#64748B]">نوبت</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => scrollToSection('dashboard-today-section')}
          data-testid="kpi-today-count"
          className="text-right rounded-2xl bg-white border border-[#E2E8F0] hover:border-[#0057FF] p-3 sm:p-4 transition-colors cursor-pointer flex flex-col justify-between gap-2 min-w-0"
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] sm:text-xs font-bold text-[#64748B] leading-tight whitespace-nowrap">
              نوبت‌های امروز
            </span>
            <Calendar className="hidden sm:block w-4 h-4 text-[#0057FF] shrink-0" />
          </div>
          <div className="flex items-baseline gap-1 tabular-nums">
            <span className="text-xl sm:text-2xl font-black text-[#061138]">
              {toPersianDigits(overview.todayTotalCount)}
            </span>
            <span className="text-[11px] font-bold text-[#64748B]">نوبت</span>
          </div>
        </button>

        <Link
          to="/app/customers"
          data-testid="kpi-customers-count"
          className="text-right rounded-2xl bg-white border border-[#E2E8F0] hover:border-[#0057FF] p-3 sm:p-4 transition-colors flex flex-col justify-between gap-2 min-w-0"
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] sm:text-xs font-bold text-[#64748B] leading-tight whitespace-nowrap">
              مشتریان سالن
            </span>
            <Users className="hidden sm:block w-4 h-4 text-[#475569] shrink-0" />
          </div>
          <div className="flex items-baseline gap-1 tabular-nums">
            <span className="text-xl sm:text-2xl font-black text-[#061138]">
              {toPersianDigits(overview.customersCount)}
            </span>
            <span className="text-[11px] font-bold text-[#64748B]">نفر</span>
          </div>
        </Link>
      </section>

      {/* ۴. نوار دسترسی فوری عملیات روزانه (یک ردیف متعادل و بدون تکرار تب‌های پایین صفحه) */}
      <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={onOpenManualBooking}
          className="justify-center whitespace-nowrap shrink-0 px-2.5 sm:px-4 text-[11px] sm:text-xs"
        >
          <CalendarPlus className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span>ثبت نوبت</span>
        </Button>

        <Link
          to="/app/calendar"
          className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-xl bg-white border border-[#CBD5E1] hover:border-[#0057FF] text-[11px] sm:text-xs font-extrabold text-[#061138] transition-colors whitespace-nowrap shrink-0 min-h-[38px]"
        >
          <Calendar className="w-3.5 h-3.5 text-[#0057FF] shrink-0" />
          <span>تقویم کامل</span>
        </Link>

        <Link
          to="/app/analytics"
          className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-xl bg-white border border-[#CBD5E1] hover:border-[#0057FF] text-[11px] sm:text-xs font-extrabold text-[#061138] transition-colors whitespace-nowrap shrink-0 min-h-[38px]"
        >
          <Wallet className="w-3.5 h-3.5 text-[#059669] shrink-0" />
          <span>دخل و مالی</span>
        </Link>
      </div>

      {/* ۵. بخش اصلی عملیاتی: برنامه نوبت‌های امروز + صف تایید نوبت‌ها (بهینه برای ۱۰ تا ۳۰+ نوبت) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* ستون برنامه نوبت‌های امروز (اولویت اصلی روزانه) */}
        <section
          id="dashboard-today-section"
          data-testid="today-schedule-card"
          aria-label="برنامه نوبت‌های امروز"
          className="lg:col-span-7 rounded-2xl bg-white border border-[#E2E8F0] p-4 sm:p-5 space-y-3.5 scroll-mt-20"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0]">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-extrabold text-[#061138]">
                  برنامه نوبت‌های امروز
                </h2>
                <span className="text-xs font-bold text-[#64748B] tabular-nums">
                  ({toPersianDigits(overview.todayTotalCount)})
                </span>
              </div>
              <p className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                {todayInfo.fullLabel}
                {overview.todayTotalCount > 0 ? (
                  <>
                    {' '}
                    · {toPersianDigits(overview.todayConfirmedCount + overview.todayPendingCount)}{' '}
                    پیش‌رو · {toPersianDigits(overview.todayCompletedCount)} انجام‌شده
                  </>
                ) : null}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {activeSpecialists.length > 1 ? (
                <select
                  aria-label="فیلتر متخصص امروز"
                  value={selectedStaffFilter}
                  onChange={(e) => {
                    setSelectedStaffFilter(e.target.value);
                    setShowAllToday(false);
                  }}
                  className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 text-[11px] font-bold text-[#061138] focus:outline-none focus:border-[#0057FF] cursor-pointer"
                >
                  <option value="ALL">
                    همه متخصصان ({toPersianDigits(activeSpecialists.length)})
                  </option>
                  {activeSpecialists.map((sp) => (
                    <option key={sp.id} value={sp.fullName}>
                      {sp.fullName}
                    </option>
                  ))}
                </select>
              ) : null}

              <Link
                to="/app/calendar"
                className="text-xs font-extrabold text-[#0057FF] hover:underline whitespace-nowrap"
              >
                تقویم ←
              </Link>
            </div>
          </div>

          {/* کنترل‌های فیلتر و جست‌وجو برای امروز و نوبت‌های پیش‌رو */}
          {overview.todayTotalCount > 0 || overview.upcomingFutureDaysCount > 0 ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div
                role="tablist"
                aria-label="فیلتر وضعیت نوبت‌های امروز و پیش‌رو"
                className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F1F5F9] self-start overflow-x-auto max-w-full no-scrollbar"
              >
                {(
                  [
                    {
                      id: 'ALL',
                      label: `امروز (${toPersianDigits(overview.todayTotalCount)})`,
                    },
                    {
                      id: 'FUTURE',
                      label: `نوبت‌های پیش‌رو (${toPersianDigits(overview.upcomingFutureDaysCount)})`,
                    },
                    {
                      id: 'UPCOMING',
                      label: `باقی‌مانده امروز (${toPersianDigits(
                        overview.todayTotalCount - overview.todayCompletedCount
                      )})`,
                    },
                    {
                      id: 'DONE',
                      label: `انجام‌شده (${toPersianDigits(overview.todayCompletedCount)})`,
                    },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={
                      tab.id === 'FUTURE'
                        ? isShowingFutureList
                        : todayFilterTab === tab.id && !isShowingFutureList
                    }
                    onClick={() => {
                      setTodayFilterTab(tab.id);
                      setShowAllToday(false);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                      (tab.id === 'FUTURE'
                        ? isShowingFutureList
                        : todayFilterTab === tab.id && !isShowingFutureList)
                        ? 'bg-white text-[#061138] shadow-2xs'
                        : 'text-[#64748B] hover:text-[#061138]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {effectiveScheduleSource.length > INITIAL_TODAY_LIMIT ? (
                <div className="relative flex-1 sm:max-w-[220px]">
                  <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={todaySearch}
                    onChange={(e) => setTodaySearch(e.target.value)}
                    placeholder="جست‌وجو در نوبت‌ها..."
                    aria-label="جست‌وجو در نوبت‌ها"
                    className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] pr-8 pl-3 py-1.5 text-xs text-[#061138] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#0057FF] focus:outline-none"
                  />
                </div>
              ) : null}
            </div>
          ) : null}

          {filteredTodayAppointments.length === 0 ? (
            <div className="py-6 px-4 rounded-xl bg-[#F8FAFC] border border-dashed border-[#CBD5E1] text-center space-y-2">
              <p className="text-xs sm:text-sm font-extrabold text-[#061138]">
                {overview.todayTotalCount === 0 && overview.upcomingFutureDaysCount === 0
                  ? 'برای امروز و روزهای آینده نوبتی ثبت نشده است'
                  : 'نوبتی با این فیلتر یافت نشد'}
              </p>
              {overview.todayTotalCount === 0 &&
              overview.upcomingFutureDaysCount === 0 ? (
                <>
                  <p className="text-[11px] text-[#64748B]">
                    می‌توانید نوبت‌های تلفنی و حضوری را همین حالا ثبت کنید.
                  </p>
                  <div className="pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={onOpenManualBooking}
                    >
                      <CalendarPlus className="w-3.5 h-3.5" />
                      <span>ثبت اولین نوبت</span>
                    </Button>
                  </div>
                </>
              ) : null}
            </div>
          ) : (
            <div className="space-y-2.5">
              {isShowingFutureList && overview.todayTotalCount === 0 ? (
                <div className="px-3 py-2 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[11px] font-bold text-[#1E3A8A] flex items-center justify-between gap-2">
                  <span>نمایش نوبت‌های پیش‌رو در روزهای آینده</span>
                  <span className="tabular-nums font-extrabold">
                    {toPersianDigits(filteredTodayAppointments.length)} نوبت
                  </span>
                </div>
              ) : null}
              <div
                className={`divide-y divide-[#F1F5F9] ${
                  showAllToday && filteredTodayAppointments.length > INITIAL_TODAY_LIMIT
                    ? 'max-h-[440px] overflow-y-auto pl-1'
                    : ''
                }`}
              >
                {visibleTodayAppointments.map((apt) => {
                  const isDone =
                    apt.status === AppointmentStatus.Completed ||
                    Boolean(apt.inPersonSettled);
                  const isPending = apt.status === AppointmentStatus.Pending;
                  const isManual = apt.bookingSource === 'MANUAL';

                  return (
                    <div
                      key={apt.id}
                      className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex flex-col items-center shrink-0 gap-0.5">
                          <span
                            className={`w-14 py-1.5 rounded-xl text-center text-xs font-black tabular-nums ${
                              isDone
                                ? 'bg-[#F1F5F9] text-[#64748B]'
                                : isPending
                                  ? 'bg-[#FEF3C7] text-[#B45309]'
                                  : 'bg-[#061138] text-[#00E5FF]'
                            }`}
                          >
                            {toPersianDigits(apt.timeSlot)}
                          </span>
                          {isShowingFutureList ? (
                            <span className="text-[9px] font-extrabold text-[#475569] tabular-nums">
                              {toPersianDigits(apt.dateJalali)}
                            </span>
                          ) : null}
                        </div>

                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                            <p className="text-xs sm:text-sm font-extrabold text-[#061138] truncate">
                              {apt.customerName}
                            </p>
                            <span
                              aria-hidden="true"
                              className="text-[#CBD5E1] shrink-0"
                            >
                              ·
                            </span>
                            <span
                              className={`text-[11px] font-bold whitespace-nowrap shrink-0 ${
                                isPending
                                  ? 'text-[#B45309]'
                                  : isDone
                                    ? 'text-[#059669]'
                                    : 'text-[#0057FF]'
                              }`}
                            >
                              {isPending
                                ? 'در انتظار تایید'
                                : isDone
                                  ? 'انجام‌شده'
                                  : 'تاییدشده'}
                            </span>
                            {isManual ? (
                              <span className="text-[10px] font-extrabold text-[#7C3AED] bg-[#F5F3FF] border border-[#DDD6FE] px-1.5 py-0.5 rounded-md whitespace-nowrap">
                                ثبت دستی
                              </span>
                            ) : null}
                          </div>
                          <p className="text-[11px] text-[#64748B] truncate">
                            {apt.serviceTitle}
                            {activeSpecialists.length > 1 && apt.specialistName
                              ? ` · ${apt.specialistName}`
                              : ''}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0">
                        {apt.inPersonSettled ? (
                          <span className="text-[11px] font-extrabold text-[#059669] whitespace-nowrap">
                            تسویه‌شده ✓
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onOpenSettlementModal(apt)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#047857] text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap"
                          >
                            ثبت دریافتی
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {filteredTodayAppointments.length > INITIAL_TODAY_LIMIT ? (
                <div className="pt-2 border-t border-[#F1F5F9] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAllToday((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-xs font-extrabold text-[#0057FF] hover:underline cursor-pointer tabular-nums"
                  >
                    {showAllToday ? (
                      <>
                        <ChevronUp className="w-3.5 h-3.5" />
                        <span>نمایش خلاصه ({toPersianDigits(INITIAL_TODAY_LIMIT)} مورد اول)</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-3.5 h-3.5" />
                        <span>
                          نمایش همه {toPersianDigits(filteredTodayAppointments.length)} نوبت امروز (
                          {toPersianDigits(hiddenTodayCount)} مورد دیگر)
                        </span>
                      </>
                    )}
                  </button>
                  <Link
                    to="/app/calendar"
                    className="text-[11px] font-bold text-[#64748B] hover:text-[#061138] whitespace-nowrap"
                  >
                    تقویم کامل
                  </Link>
                </div>
              ) : null}
            </div>
          )}
        </section>

        {/* ستون صف تایید نوبت‌های جدید (در موبایل اگر نوبت در انتظار باشد، بالا می‌آید) */}
        <section
          id="dashboard-pending-section"
          data-testid="pending-queue-card"
          aria-label="صف نوبت‌های در انتظار تایید"
          className={`lg:col-span-5 rounded-2xl bg-white border p-4 sm:p-5 space-y-3.5 scroll-mt-20 ${
            overview.pendingCount > 0
              ? 'order-first lg:order-none border-[#FCD34D]'
              : 'border-[#E2E8F0]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0]">
            <div className="flex items-center gap-1.5 min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-[#061138] truncate">
                در انتظار تایید
              </h2>
              <span
                className={`text-xs font-black tabular-nums ${
                  overview.pendingCount > 0
                    ? 'text-[#B45309]'
                    : 'text-[#64748B]'
                }`}
              >
                ({toPersianDigits(overview.pendingCount)})
              </span>
              <ClickPopover
                iconOnly
                title="تایید دستی یا خودکار نوبت‌های آنلاین"
                tone="amber"
              >
                <div className="space-y-1.5">
                  <p>
                    در حالت پیش‌فرض، نوبت‌های جدید پس از رزرو برای تایید نهایی در این صف قرار می‌گیرند تا ظرف ۳۰ دقیقه تایید شوند.
                  </p>
                  <p>
                    با فعال کردن <strong>«تایید خودکار»</strong>، نوبت‌ها بلافاصله پس از پرداخت بیعانه تایید می‌شوند.
                  </p>
                </div>
              </ClickPopover>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {currentBiz ? (
                <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#334155] cursor-pointer select-none whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={Boolean(currentBiz.autoConfirmAppointments)}
                    onChange={(e) => {
                      const nextVal = e.target.checked;
                      onUpdateBusinessProfile(currentBiz.id, {
                        autoConfirmAppointments: nextVal,
                      });
                      onShowToast(
                        nextVal
                          ? 'تایید خودکار نوبت‌های آنلاین فعال شد ✓'
                          : 'تایید خودکار غیرفعال شد؛ نوبت‌های جدید منتظر تایید دستی شما خواهند ماند.'
                      );
                    }}
                    className="accent-[#0057FF] w-3.5 h-3.5 cursor-pointer"
                  />
                  <span>تایید خودکار</span>
                </label>
              ) : null}

              <Link
                to="/app/appointments"
                className="text-xs font-extrabold text-[#0057FF] hover:underline whitespace-nowrap"
              >
                همه رزروها ←
              </Link>
            </div>
          </div>

          {overview.pendingCount === 0 ? (
            <div className="flex items-center justify-between gap-3 py-1">
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-[#061138]">
                    همه نوبت‌ها بررسی شده‌اند
                  </p>
                  <p className="text-[11px] text-[#64748B] truncate">
                    {currentBiz?.autoConfirmAppointments
                      ? 'تایید خودکار فعال است.'
                      : 'در حال حاضر نوبت منتظر تاییدی وجود ندارد.'}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {/* فیلتر فوری و جست‌وجو وقتی صف شلوغ است */}
              {overview.pendingCount > 3 &&
              (overview.overduePendingCount > 0 ||
                overview.pendingCount > INITIAL_PENDING_LIMIT) ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {overview.overduePendingCount > 0 ? (
                    <div
                      role="tablist"
                      aria-label="فیلتر صف انتظار تایید"
                      className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F1F5F9]"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={pendingUrgencyFilter === 'ALL'}
                        onClick={() => {
                          setPendingUrgencyFilter('ALL');
                          setShowAllPending(false);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer whitespace-nowrap tabular-nums ${
                          pendingUrgencyFilter === 'ALL'
                            ? 'bg-white text-[#061138] shadow-2xs'
                            : 'text-[#64748B]'
                        }`}
                      >
                        همه ({toPersianDigits(overview.pendingCount)})
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={pendingUrgencyFilter === 'OVERDUE'}
                        onClick={() => {
                          setPendingUrgencyFilter('OVERDUE');
                          setShowAllPending(false);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer whitespace-nowrap tabular-nums ${
                          pendingUrgencyFilter === 'OVERDUE'
                            ? 'bg-white text-[#DC2626] shadow-2xs'
                            : 'text-[#64748B]'
                        }`}
                      >
                        فوری ({toPersianDigits(overview.overduePendingCount)})
                      </button>
                    </div>
                  ) : null}

                  {overview.pendingCount > INITIAL_PENDING_LIMIT ? (
                    <div className="relative flex-1 min-w-[160px]">
                      <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="search"
                        value={pendingSearch}
                        onChange={(e) => setPendingSearch(e.target.value)}
                        placeholder="جست‌وجو در صف تایید..."
                        aria-label="جست‌وجو در صف تایید"
                        className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] pr-8 pl-3 py-1.5 text-xs text-[#061138] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#0057FF] focus:outline-none"
                      />
                    </div>
                  ) : null}
                </div>
              ) : null}

              {filteredPendingAppointments.length === 0 ? (
                <p className="text-xs text-[#64748B] text-center py-4">
                  نوبتی با این جست‌وجو در صف انتظار نیست.
                </p>
              ) : (
                <div
                  className={`divide-y divide-[#F1F5F9] ${
                    showAllPending &&
                    filteredPendingAppointments.length > INITIAL_PENDING_LIMIT
                      ? 'max-h-[420px] overflow-y-auto pl-1'
                      : ''
                  }`}
                >
                  {visiblePendingAppointments.map((apt) => {
                    const sla = getPendingSlaBadgeMeta(apt.createdAtMs);
                    const isThisRowConfirming =
                      confirmingRow?.appointmentId === apt.id;
                    const isTodayApt =
                      normalizeDashboardJalaliDate(apt.dateJalali) ===
                      overview.todayDateKey;

                    return (
                      <div
                        key={apt.id}
                        className="py-3 first:pt-0 last:pb-0 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                              <span className="text-xs sm:text-sm font-extrabold text-[#061138] truncate">
                                {apt.customerName}
                              </span>
                              <span
                                aria-hidden="true"
                                className="text-[#CBD5E1]"
                              >
                                ·
                              </span>
                              <span className="text-[11px] font-black text-[#0057FF] tabular-nums whitespace-nowrap">
                                {isTodayApt ? 'امروز' : apt.dateJalali} ساعت{' '}
                                {toPersianDigits(apt.timeSlot)}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px]">
                              <span className="text-[#475569] truncate max-w-[200px] sm:max-w-[240px]">
                                {apt.serviceTitle}
                              </span>
                              <span
                                aria-hidden="true"
                                className="text-[#CBD5E1]"
                              >
                                ·
                              </span>
                              <span
                                className={`font-bold tabular-nums whitespace-nowrap ${
                                  sla.isOverdue
                                    ? 'text-[#DC2626]'
                                    : 'text-[#B45309]'
                                }`}
                              >
                                {sla.shortLabel}
                              </span>
                            </div>
                          </div>

                          {!isThisRowConfirming ? (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                aria-label={`تایید نوبت ${apt.customerName}`}
                                onClick={() =>
                                  setConfirmingRow({
                                    appointmentId: apt.id,
                                    nextStatus: AppointmentStatus.Confirmed,
                                  })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0057FF] hover:bg-[#0044CC] text-white text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>تایید</span>
                              </button>
                              <button
                                type="button"
                                aria-label={`لغو نوبت ${apt.customerName}`}
                                onClick={() =>
                                  setConfirmingRow({
                                    appointmentId: apt.id,
                                    nextStatus: AppointmentStatus.Cancelled,
                                  })
                                }
                                className="inline-flex items-center justify-center p-1.5 rounded-lg border border-[#E2E8F0] hover:border-[#FCA5A5] hover:bg-[#FEF2F2] text-[#DC2626] transition-colors cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : null}
                        </div>

                        {/* تایید inline دقیقاً روی همان ردیف برای جلوگیری از سردرگمی در لیست‌های شلوغ */}
                        {isThisRowConfirming && confirmingRow ? (
                          <div
                            className={`p-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-[11px] ${
                              confirmingRow.nextStatus ===
                              AppointmentStatus.Cancelled
                                ? 'bg-[#FEF2F2] border-[#FCA5A5] text-[#991B1B]'
                                : 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E3A8A]'
                            }`}
                          >
                            <span className="font-extrabold">
                              {confirmingRow.nextStatus ===
                              AppointmentStatus.Cancelled
                                ? 'نوبت لغو و بیعانه به کیف پول مشتری برگردد؟'
                                : 'نوبت نهایی تایید شود؟'}
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  onUpdateAppointmentStatus(
                                    confirmingRow.appointmentId,
                                    confirmingRow.nextStatus,
                                    confirmingRow.nextStatus ===
                                      AppointmentStatus.Cancelled
                                      ? 'BUSINESS_OWNER'
                                      : undefined
                                  );
                                  setConfirmingRow(null);
                                }}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold text-white cursor-pointer ${
                                  confirmingRow.nextStatus ===
                                  AppointmentStatus.Cancelled
                                    ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                                    : 'bg-[#0057FF] hover:bg-[#0044CC]'
                                }`}
                              >
                                بله
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmingRow(null)}
                                className="px-2.5 py-1 rounded-lg bg-white border border-[#CBD5E1] text-[#334155] text-[11px] font-bold cursor-pointer"
                              >
                                انصراف
                              </button>
                            </div>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}

              {filteredPendingAppointments.length > INITIAL_PENDING_LIMIT ? (
                <div className="pt-2 border-t border-[#F1F5F9] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAllPending((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-xs font-extrabold text-[#0057FF] hover:underline cursor-pointer tabular-nums"
                  >
                    {showAllPending ? (
                      <>
                        <ChevronUp className="w-3.5 h-3.5" />
                        <span>نمایش کمتر</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-3.5 h-3.5" />
                        <span>
                          نمایش همه {toPersianDigits(filteredPendingAppointments.length)} مورد (
                          {toPersianDigits(hiddenPendingCount)} مورد دیگر)
                        </span>
                      </>
                    )}
                  </button>
                  <Link
                    to="/app/appointments"
                    className="text-[11px] font-bold text-[#64748B] hover:text-[#061138] whitespace-nowrap"
                  >
                    مدیریت کامل
                  </Link>
                </div>
              ) : null}
            </div>
          )}
        </section>
      </div>

      {/* ۶. خلاصه مالی جمع‌وجور + دسترسی سریع و مینیمال به تنظیمات پرکاربرد */}
      <section
        aria-label="خلاصه مالی و دسترسی سریع تنظیمات"
        className="space-y-3"
      >
        <div
          data-testid="dashboard-finance-summary"
          className="rounded-2xl bg-white border border-[#E2E8F0] px-4 py-3.5 flex flex-wrap items-center justify-between gap-4"
        >
          <div className="flex flex-wrap items-center gap-5 sm:gap-8">
            <div className="space-y-0.5">
              <span className="text-[11px] font-bold text-[#64748B] block">
                درآمد امروز
              </span>
              <p className="text-sm sm:text-base font-black text-[#061138] tabular-nums">
                {formatPriceToman(overview.todayRevenueToman)}
              </p>
            </div>
            <div className="w-px h-8 bg-[#E2E8F0] hidden sm:block" />
            <div className="space-y-0.5">
              <span className="text-[11px] font-bold text-[#64748B] block">
                کل درآمد ثبت‌شده
              </span>
              <p className="text-sm sm:text-base font-black text-[#059669] tabular-nums">
                {formatPriceToman(overview.totalRevenueToman)}
              </p>
            </div>
          </div>

          <Link
            to="/app/analytics"
            className="inline-flex items-center gap-1 text-xs font-extrabold text-[#0057FF] hover:underline whitespace-nowrap"
          >
            <span>گزارش مالی و دخل</span>
            <ChevronLeft className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div
          data-testid="dashboard-quick-settings-grid"
          className="grid grid-cols-2 lg:grid-cols-4 gap-2.5"
        >
          <Link
            to="/app/customers"
            data-testid="dashboard-loyalty-summary"
            className="rounded-2xl bg-white border border-[#E2E8F0] hover:border-[#0057FF]/45 hover:bg-[#F8FAFC] p-3 sm:p-3.5 flex items-center justify-between gap-2 transition-colors group min-w-0"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-xl bg-[#F5F3FF] text-[#7C3AED] group-hover:bg-[#EDE9FE] flex items-center justify-center shrink-0 transition-colors">
                <Award className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[#061138] truncate">
                  باشگاه مشتریان
                </p>
                <p className="text-[11px] font-medium text-[#64748B] truncate tabular-nums">
                  {overview.loyaltyCounts.gold > 0
                    ? `${toPersianDigits(overview.loyaltyCounts.gold)} طلایی VIP`
                    : `${toPersianDigits(overview.customersCount)} عضو فعال`}
                </p>
              </div>
            </div>
            <ChevronLeft className="w-3.5 h-3.5 text-[#94A3B8] group-hover:text-[#0057FF] shrink-0 transition-colors" />
          </Link>

          <Link
            to="/app/marketing?tab=discounts"
            data-testid="dashboard-discount-promo-card"
            className="rounded-2xl bg-white border border-[#E2E8F0] hover:border-[#0057FF]/45 hover:bg-[#F8FAFC] p-3 sm:p-3.5 flex items-center justify-between gap-2 transition-colors group min-w-0"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-xl bg-[#EFF6FF] text-[#0057FF] group-hover:bg-[#DBEAFE] flex items-center justify-center shrink-0 transition-colors">
                <Tag className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[#061138] truncate">
                  کدهای تخفیف
                </p>
                <p className="text-[11px] font-medium text-[#64748B] truncate tabular-nums">
                  {discountOverview && discountOverview.activeCodesCount > 0
                    ? `${toPersianDigits(discountOverview.activeCodesCount)} کد فعال`
                    : 'ساخت و مدیریت کد'}
                </p>
              </div>
            </div>
            <ChevronLeft className="w-3.5 h-3.5 text-[#94A3B8] group-hover:text-[#0057FF] shrink-0 transition-colors" />
          </Link>

          <Link
            to="/app/services"
            data-testid="dashboard-services-shortcut"
            className="rounded-2xl bg-white border border-[#E2E8F0] hover:border-[#0057FF]/45 hover:bg-[#F8FAFC] p-3 sm:p-3.5 flex items-center justify-between gap-2 transition-colors group min-w-0"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-xl bg-[#ECFDF5] text-[#059669] group-hover:bg-[#D1FAE5] flex items-center justify-center shrink-0 transition-colors">
                <Scissors className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[#061138] truncate">
                  خدمات و تعرفه‌ها
                </p>
                <p className="text-[11px] font-medium text-[#64748B] truncate tabular-nums">
                  {bizServicesCount > 0
                    ? `${toPersianDigits(bizServicesCount)} خدمت ثبت‌شده`
                    : 'ثبت و ویرایش قیمت'}
                </p>
              </div>
            </div>
            <ChevronLeft className="w-3.5 h-3.5 text-[#94A3B8] group-hover:text-[#0057FF] shrink-0 transition-colors" />
          </Link>

          <Link
            to="/app/hours"
            data-testid="dashboard-hours-shortcut"
            className="rounded-2xl bg-white border border-[#E2E8F0] hover:border-[#0057FF]/45 hover:bg-[#F8FAFC] p-3 sm:p-3.5 flex items-center justify-between gap-2 transition-colors group min-w-0"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-xl bg-[#FFFBEB] text-[#D97706] group-hover:bg-[#FEF3C7] flex items-center justify-center shrink-0 transition-colors">
                <Clock className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[#061138] truncate">
                  ساعات کاری
                </p>
                <p className="text-[11px] font-medium text-[#64748B] truncate tabular-nums">
                  {openDaysCount > 0
                    ? `${toPersianDigits(openDaysCount)} روز فعال در هفته`
                    : 'تنظیم زمان حضور'}
                </p>
              </div>
            </div>
            <ChevronLeft className="w-3.5 h-3.5 text-[#94A3B8] group-hover:text-[#0057FF] shrink-0 transition-colors" />
          </Link>
        </div>
      </section>
    </div>
  );
};
