import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Award,
  Ban,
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
  getCurrentTehranMinutes,
  normalizeDashboardJalaliDate,
  sortPendingQueueForOwner,
  sortTodayAppointmentsForOwner,
} from '../../utils/panelBusinessLogic';
import { resolveBusinessSubscriptionQuotaStatus } from '../../utils/financialEngine';
import { Button } from '../ui/Button';
import { ClickPopover } from '../ui/ClickPopover';
import {
  DashboardProfileCompletionCard,
  type BusinessProfileCompletionSummary,
} from './BusinessProfileCompletionWidget';
import { BusinessStoriesBar } from './BusinessStoriesBar';

const INITIAL_PENDING_LIMIT = 5;
const INITIAL_SCHEDULE_LIMIT = 8;
const INLINE_URGENT_PREVIEW_LIMIT = 3;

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

type UnifiedScheduleTab = 'TODAY' | 'FUTURE' | 'PENDING' | 'DONE' | 'CANCELLED';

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
  const [nowTehranMinutes, setNowTehranMinutes] = useState<number>(() =>
    getCurrentTehranMinutes()
  );

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowTehranMinutes(getCurrentTehranMinutes());
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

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
    () => (currentBiz?.workingHours || []).filter((d) => d.isOpen).length,
    [currentBiz?.workingHours]
  );

  // کنترل‌های مرکز یکپارچه مدیریت نوبت‌ها
  const [activeTab, setActiveTab] = useState<UnifiedScheduleTab>('TODAY');
  const [selectedStaffFilter, setSelectedStaffFilter] = useState<string>('ALL');
  const [scheduleSearch, setScheduleSearch] = useState<string>('');
  const [showAllRows, setShowAllRows] = useState<boolean>(false);
  const [pendingUrgencyFilter, setPendingUrgencyFilter] = useState<
    'ALL' | 'OVERDUE'
  >('ALL');
  const [confirmingRow, setConfirmingRow] = useState<{
    appointmentId: string;
    nextStatus: AppointmentStatus;
  } | null>(null);

  // مرتب‌سازی هوشمند صف تایید: معتبر و فوری بالا، زمان‌گذشته پایین
  const sortedPending = useMemo(
    () =>
      sortPendingQueueForOwner(
        overview.pendingAppointments,
        overview.todayDateKey,
        nowTehranMinutes
      ),
    [overview.pendingAppointments, overview.todayDateKey, nowTehranMinutes]
  );

  // فیلتر نوبت‌های امروز (نوبت‌های در انتظار در نوار فوری بالا هستند تا ردیف تکراری نمایش داده نشود؛ اما اگر فیلتر متخصص یا جست‌وجو بود اعمال می‌شود)
  const todayConfirmedAndDone = useMemo(() => {
    const q = scheduleSearch.trim().toLowerCase();
    return overview.todayAppointments.filter((apt) => {
      // نوبت‌های PENDING در نوار اولویت‌دار بالا هستند تا صاحب سالن دو بار یک نوبت را نبیند
      if (apt.status === AppointmentStatus.Pending) return false;
      if (
        selectedStaffFilter !== 'ALL' &&
        apt.specialistName !== selectedStaffFilter
      ) {
        return false;
      }
      if (q) {
        const hay =
          `${apt.customerName} ${apt.serviceTitle} ${apt.specialistName} ${apt.dateJalali} ${apt.timeSlot}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [overview.todayAppointments, selectedStaffFilter, scheduleSearch]);

  // مرتب‌سازی هوشمند نوبت‌های امروز: پیش‌رو بالا (نزدیک‌ترین اول)، زمان‌گذشته و انجام‌شده پایین
  const sortedToday = useMemo(
    () => sortTodayAppointmentsForOwner(todayConfirmedAndDone, nowTehranMinutes),
    [todayConfirmedAndDone, nowTehranMinutes]
  );

  // اگر امروز هیچ نوبت تایید/انجام‌شده‌ای نیست اما روزهای آینده نوبت داریم، در تب پیش‌فرض به‌صورت هوشمند روزهای آینده را هم نشان می‌دهیم
  const autoShowFutureFallback =
    activeTab === 'TODAY' &&
    overview.todayAppointments.length === 0 &&
    overview.upcomingFutureAppointments.length > 0;

  const effectiveTab: UnifiedScheduleTab = autoShowFutureFallback
    ? 'FUTURE'
    : activeTab === 'PENDING' && overview.pendingCount === 0
      ? 'TODAY'
      : activeTab === 'CANCELLED' && overview.cancelledAppointments.length === 0
        ? 'TODAY'
        : activeTab;

  const filteredFutureAppointments = useMemo(() => {
    const q = scheduleSearch.trim().toLowerCase();
    return overview.upcomingFutureAppointments.filter((apt) => {
      if (
        selectedStaffFilter !== 'ALL' &&
        apt.specialistName !== selectedStaffFilter
      ) {
        return false;
      }
      if (q) {
        const hay =
          `${apt.customerName} ${apt.serviceTitle} ${apt.specialistName} ${apt.dateJalali} ${apt.timeSlot}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [overview.upcomingFutureAppointments, selectedStaffFilter, scheduleSearch]);

  const filteredDoneToday = useMemo(
    () =>
      sortedToday.passed.filter(
        (apt) =>
          apt.status === AppointmentStatus.Completed ||
          Boolean(apt.inPersonSettled)
      ),
    [sortedToday.passed]
  );

  const filteredPendingActionable = useMemo(() => {
    const q = scheduleSearch.trim().toLowerCase();
    return sortedPending.actionable.filter((apt) => {
      if (
        selectedStaffFilter !== 'ALL' &&
        apt.specialistName !== selectedStaffFilter
      ) {
        return false;
      }
      if (pendingUrgencyFilter === 'OVERDUE') {
        if (!getPendingSlaBadgeMeta(apt.createdAtMs).isOverdue) return false;
      }
      if (q) {
        const hay =
          `${apt.customerName} ${apt.serviceTitle} ${apt.specialistName} ${apt.dateJalali} ${apt.timeSlot}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    sortedPending.actionable,
    selectedStaffFilter,
    pendingUrgencyFilter,
    scheduleSearch,
  ]);

  const filteredPendingExpired = useMemo(() => {
    const q = scheduleSearch.trim().toLowerCase();
    return sortedPending.expired.filter((apt) => {
      if (
        selectedStaffFilter !== 'ALL' &&
        apt.specialistName !== selectedStaffFilter
      ) {
        return false;
      }
      if (q) {
        const hay =
          `${apt.customerName} ${apt.serviceTitle} ${apt.specialistName} ${apt.dateJalali} ${apt.timeSlot}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [sortedPending.expired, selectedStaffFilter, scheduleSearch]);

  const filteredCancelledAppointments = useMemo(() => {
    const q = scheduleSearch.trim().toLowerCase();
    return overview.cancelledAppointments.filter((apt) => {
      if (
        selectedStaffFilter !== 'ALL' &&
        apt.specialistName !== selectedStaffFilter
      ) {
        return false;
      }
      if (q) {
        const hay =
          `${apt.customerName} ${apt.serviceTitle} ${apt.specialistName} ${apt.dateJalali} ${apt.timeSlot}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [overview.cancelledAppointments, selectedStaffFilter, scheduleSearch]);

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

  const renderInlineConfirmBar = (apt: AppointmentItem) => {
    if (!confirmingRow || confirmingRow.appointmentId !== apt.id) return null;
    const isCancel = confirmingRow.nextStatus === AppointmentStatus.Cancelled;
    return (
      <div
        className={`mt-2 p-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-[11px] ${
          isCancel
            ? 'bg-[#FEF2F2] border-[#FCA5A5] text-[#991B1B]'
            : 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E3A8A]'
        }`}
      >
        <span className="font-extrabold">
          {isCancel
            ? 'این نوبت رد شود و بیعانه به کیف پول مشتری برگردد؟'
            : 'نوبت نهایی تایید و پیامک برای مشتری ارسال شود؟'}
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              onUpdateAppointmentStatus(
                confirmingRow.appointmentId,
                confirmingRow.nextStatus,
                isCancel ? 'BUSINESS_OWNER' : undefined
              );
              setConfirmingRow(null);
            }}
            className={`px-3 py-1 rounded-lg text-[11px] font-extrabold text-white cursor-pointer ${
              isCancel
                ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                : 'bg-[#0057FF] hover:bg-[#0044CC]'
            }`}
          >
            {isCancel ? 'بله، رد شود' : 'بله، تایید شود'}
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
    );
  };

  const renderPendingRow = (apt: AppointmentItem, isExpired: boolean) => {
    const sla = getPendingSlaBadgeMeta(apt.createdAtMs);
    const isThisRowConfirming = confirmingRow?.appointmentId === apt.id;
    const isTodayApt =
      normalizeDashboardJalaliDate(apt.dateJalali) === overview.todayDateKey;

    return (
      <div
        key={apt.id}
        className={`py-2.5 first:pt-0 last:pb-0 ${isExpired ? 'opacity-75' : ''}`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex flex-col items-center shrink-0 gap-0.5">
              <span
                className={`w-14 py-1.5 rounded-xl text-center text-xs font-black tabular-nums ${
                  isExpired
                    ? 'bg-[#F1F5F9] text-[#64748B] line-through'
                    : 'bg-[#FEF3C7] text-[#B45309]'
                }`}
              >
                {toPersianDigits(apt.timeSlot)}
              </span>
              <span className="text-[9px] font-extrabold text-[#475569] tabular-nums">
                {isTodayApt ? 'امروز' : toPersianDigits(apt.dateJalali)}
              </span>
            </div>

            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                <span className="text-xs sm:text-sm font-extrabold text-[#061138] truncate">
                  {apt.customerName}
                </span>
                {isExpired ? (
                  <span className="text-[10px] font-extrabold text-[#B91C1C] bg-[#FEE2E2] px-1.5 py-0.5 rounded-md whitespace-nowrap">
                    زمان گذشته
                  </span>
                ) : (
                  <span
                    className={`text-[10px] font-extrabold whitespace-nowrap tabular-nums ${
                      sla.isOverdue ? 'text-[#DC2626]' : 'text-[#B45309]'
                    }`}
                  >
                    · {sla.shortLabel}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#475569] truncate">
                {apt.serviceTitle}
                {activeSpecialists.length > 1 && apt.specialistName
                  ? ` · ${apt.specialistName}`
                  : ''}
              </p>
            </div>
          </div>

          {!isThisRowConfirming ? (
            <div className="flex items-center gap-1.5 w-full sm:w-auto sm:shrink-0">
              {!isExpired ? (
                <button
                  type="button"
                  aria-label={`تایید نوبت ${apt.customerName}`}
                  onClick={() =>
                    setConfirmingRow({
                      appointmentId: apt.id,
                      nextStatus: AppointmentStatus.Confirmed,
                    })
                  }
                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-[#0057FF] hover:bg-[#0044CC] text-white text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>تایید</span>
                </button>
              ) : null}
              <button
                type="button"
                aria-label={`رد نوبت ${apt.customerName}`}
                onClick={() =>
                  setConfirmingRow({
                    appointmentId: apt.id,
                    nextStatus: AppointmentStatus.Cancelled,
                  })
                }
                className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                  isExpired
                    ? 'border-[#FCA5A5] bg-[#FEF2F2] text-[#DC2626] hover:bg-[#FEE2E2]'
                    : 'border-[#E2E8F0] bg-white hover:border-[#FCA5A5] hover:bg-[#FEF2F2] text-[#DC2626]'
                }`}
              >
                <X className="w-3.5 h-3.5" />
                <span>{isExpired ? 'رد و بازگشت' : 'رد'}</span>
              </button>
            </div>
          ) : null}
        </div>
        {renderInlineConfirmBar(apt)}
      </div>
    );
  };

  const renderScheduleRow = (
    apt: AppointmentItem,
    options: {
      isPassed?: boolean;
      isNextUp?: boolean;
      showDate?: boolean;
    } = {}
  ) => {
    const isDone =
      apt.status === AppointmentStatus.Completed || Boolean(apt.inPersonSettled);
    const isPending = apt.status === AppointmentStatus.Pending;
    const isManual = apt.bookingSource === 'MANUAL';
    const isTimePassedUnsettled = Boolean(options.isPassed && !isDone);
    const isThisRowConfirming = confirmingRow?.appointmentId === apt.id;

    return (
      <div
        key={apt.id}
        className={`py-3 first:pt-0 last:pb-0 transition-opacity ${
          options.isPassed ? 'opacity-75 hover:opacity-100' : ''
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex flex-col items-center shrink-0 gap-0.5">
              <span
                className={`w-14 py-1.5 rounded-xl text-center text-xs font-black tabular-nums ${
                  isDone || isTimePassedUnsettled
                    ? 'bg-[#F1F5F9] text-[#64748B]'
                    : isPending
                      ? 'bg-[#FEF3C7] text-[#B45309]'
                      : 'bg-[#061138] text-[#00E5FF]'
                }`}
              >
                {toPersianDigits(apt.timeSlot)}
              </span>
              {options.showDate ? (
                <span className="text-[9px] font-extrabold text-[#475569] tabular-nums">
                  {toPersianDigits(apt.dateJalali)}
                </span>
              ) : null}
            </div>

            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-x-1.5 gap-y-0.5 min-w-0 flex-wrap">
                <p className="text-xs sm:text-sm font-extrabold text-[#061138] truncate">
                  {apt.customerName}
                </p>
                {options.isNextUp ? (
                  <span className="text-[10px] font-extrabold text-[#0057FF] bg-[#EFF6FF] border border-[#BFDBFE] px-1.5 py-0.5 rounded-md whitespace-nowrap">
                    نوبت بعدی
                  </span>
                ) : (
                  <span
                    aria-hidden="true"
                    className="hidden sm:inline text-[#CBD5E1] shrink-0"
                  >
                    ·
                  </span>
                )}
                <span
                  className={`text-[11px] font-bold whitespace-nowrap shrink-0 ${
                    isPending
                      ? 'text-[#B45309]'
                      : isDone
                        ? 'text-[#059669]'
                        : isTimePassedUnsettled
                          ? 'text-[#B45309]'
                          : 'text-[#0057FF]'
                  }`}
                >
                  {isPending
                    ? 'در انتظار تایید'
                    : isDone
                      ? 'انجام‌شده'
                      : isTimePassedUnsettled
                        ? 'زمان گذشته'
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
            {isPending ? (
              !isThisRowConfirming ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmingRow({
                        appointmentId: apt.id,
                        nextStatus: AppointmentStatus.Confirmed,
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0057FF] hover:bg-[#0044CC] text-white text-[11px] font-extrabold cursor-pointer whitespace-nowrap"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>تایید</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`رد نوبت ${apt.customerName}`}
                    onClick={() =>
                      setConfirmingRow({
                        appointmentId: apt.id,
                        nextStatus: AppointmentStatus.Cancelled,
                      })
                    }
                    className="inline-flex items-center justify-center p-1.5 rounded-lg border border-[#E2E8F0] hover:border-[#FCA5A5] hover:bg-[#FEF2F2] text-[#DC2626] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : null
            ) : apt.inPersonSettled ? (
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
        {isPending ? renderInlineConfirmBar(apt) : null}
      </div>
    );
  };

  const renderCancelledRow = (apt: AppointmentItem) => {
    const isRejectedBySalon = apt.cancelledByRole === 'BUSINESS_OWNER';
    const isTodayApt =
      normalizeDashboardJalaliDate(apt.dateJalali) === overview.todayDateKey;
    const refundedAmount =
      apt.refundedToWalletToman || apt.depositPaidToman || 0;

    return (
      <div
        key={apt.id}
        className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3 opacity-85"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex flex-col items-center shrink-0 gap-0.5">
            <span className="w-14 py-1.5 rounded-xl text-center text-xs font-bold tabular-nums bg-[#FEF2F2] text-[#94A3B8] line-through">
              {toPersianDigits(apt.timeSlot)}
            </span>
            <span className="text-[9px] font-bold text-[#64748B] tabular-nums">
              {isTodayApt ? 'امروز' : toPersianDigits(apt.dateJalali)}
            </span>
          </div>

          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              <p className="text-xs sm:text-sm font-bold text-[#475569] truncate">
                {apt.customerName}
              </p>
              <span className="text-[10px] font-extrabold text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-1.5 py-0.5 rounded-md whitespace-nowrap">
                {isRejectedBySalon ? 'ردشده توسط سالن' : 'لغو توسط مشتری'}
              </span>
            </div>
            <p className="text-[11px] text-[#64748B] truncate">
              {apt.serviceTitle}
              {refundedAmount > 0
                ? ` · بیعانه (${formatPriceToman(refundedAmount)}) عودت داده شد`
                : ''}
            </p>
          </div>
        </div>

        <Ban className="w-4 h-4 text-[#F87171] shrink-0" />
      </div>
    );
  };

  // محاسبه تعداد کل ردیف‌های تب فعال برای دکمه «نمایش همه» و نمایش کادر جست‌وجو
  const activeTabTotalCount =
    effectiveTab === 'TODAY'
      ? sortedToday.ordered.length
      : effectiveTab === 'FUTURE'
        ? filteredFutureAppointments.length
        : effectiveTab === 'PENDING'
          ? filteredPendingActionable.length + filteredPendingExpired.length
          : effectiveTab === 'DONE'
            ? filteredDoneToday.length
            : filteredCancelledAppointments.length;

  const urgentPreviewItems = useMemo(() => {
    const combined = [...sortedPending.actionable, ...sortedPending.expired];
    return combined.slice(0, INLINE_URGENT_PREVIEW_LIMIT);
  }, [sortedPending.actionable, sortedPending.expired]);

  const urgentExpiredIds = useMemo(
    () => new Set(sortedPending.expired.map((a) => a.id)),
    [sortedPending.expired]
  );

  // تعیین برش نمایشی برای تب امروز (اولویت حفظ نظم پیش‌رو بالا و گذشته پایین)
  const visibleTodayUpcoming = showAllRows
    ? sortedToday.upcoming
    : sortedToday.upcoming.slice(0, INITIAL_SCHEDULE_LIMIT);
  const remainingSlotsAfterUpcoming = Math.max(
    0,
    INITIAL_SCHEDULE_LIMIT - visibleTodayUpcoming.length
  );
  const visibleTodayPassed = showAllRows
    ? sortedToday.passed
    : sortedToday.passed.slice(0, remainingSlotsAfterUpcoming);
  const hiddenRowsCount = Math.max(
    0,
    activeTabTotalCount -
      (effectiveTab === 'PENDING'
        ? INITIAL_PENDING_LIMIT
        : INITIAL_SCHEDULE_LIMIT)
  );

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* ۱. نوار درصدی تکمیل پروفایل در بالاترین نقطه پیشخوان (فقط موارد باقی‌مانده؛ با ۱۰۰٪ شدن محو می‌شود) */}
      <DashboardProfileCompletionCard summary={profileCompletion} />
      <BusinessStoriesBar />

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
          onClick={() => {
            if (overview.pendingCount > 0) {
              setActiveTab('PENDING');
              setShowAllRows(false);
            }
            scrollToSection(
              overview.pendingCount > 0
                ? 'dashboard-pending-section'
                : 'dashboard-today-section'
            );
          }}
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
          onClick={() => {
            setActiveTab('TODAY');
            setShowAllRows(false);
            scrollToSection('dashboard-today-section');
          }}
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

      {/* ۴. نوار دسترسی فوری عملیات روزانه */}
      <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={onOpenManualBooking}
          className="justify-center whitespace-nowrap shrink-0 px-3 sm:px-4 text-xs"
        >
          <CalendarPlus className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span>ثبت نوبت</span>
        </Button>

        <Link
          to="/app/calendar"
          className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl bg-white border border-[#CBD5E1] hover:border-[#0057FF] text-xs font-extrabold text-[#061138] transition-colors whitespace-nowrap shrink-0 min-h-[38px]"
        >
          <Calendar className="w-3.5 h-3.5 text-[#0057FF] shrink-0" />
          <span>تقویم کامل</span>
        </Link>
      </div>

      {/* ۵. مرکز یکپارچه مدیریت نوبت‌ها (ادغام هوشمند برنامه امروز + صف در انتظار تایید + وضعیت رد/لغوشده) */}
      <section
        id="dashboard-today-section"
        data-testid="today-schedule-card"
        aria-label="مدیریت نوبت‌های سالن"
        className="rounded-2xl bg-white border border-[#E2E8F0] p-4 sm:p-5 space-y-4 scroll-mt-20"
      >
        {/* هدر یکپارچه با تنظیم تایید خودکار و فیلتر متخصص */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 pb-3 border-b border-[#E2E8F0]">
          <div className="flex items-start justify-between gap-2 min-w-0">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h2 className="text-sm sm:text-base font-extrabold text-[#061138]">
                  مدیریت نوبت‌های سالن
                </h2>
                <span className="text-xs font-bold text-[#64748B] tabular-nums">
                  ({toPersianDigits(overview.todayTotalCount)} امروز)
                </span>
              </div>
              <p className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                {todayInfo.fullLabel}
                {sortedToday.upcoming.length > 0 ? (
                  <> · {toPersianDigits(sortedToday.upcoming.length)} پیش‌رو</>
                ) : null}
                {sortedToday.passed.length > 0 ? (
                  <> · {toPersianDigits(sortedToday.passed.length)} گذشته</>
                ) : null}
                {overview.pendingCount > 0 ? (
                  <span className="text-[#B45309] font-extrabold">
                    {' '}
                    · {toPersianDigits(overview.pendingCount)} در انتظار تایید
                  </span>
                ) : null}
              </p>
            </div>

            <Link
              to="/app/appointments"
              data-testid="dashboard-all-appointments-mobile"
              className="lg:hidden text-xs font-extrabold text-[#0057FF] hover:underline whitespace-nowrap shrink-0 pt-0.5"
            >
              همه رزروها ←
            </Link>
          </div>

          <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2 w-full lg:w-auto min-w-0">
            {currentBiz ? (
              <div className="inline-flex items-center gap-1 shrink-0">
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
                <ClickPopover
                  iconOnly
                  title="تایید دستی یا خودکار نوبت‌های آنلاین"
                  tone="amber"
                >
                  <div className="space-y-1.5">
                    <p>
                      در حالت دستی، نوبت‌های جدید در بخش «نیاز به تایید شما» در بالای همین کارت قرار می‌گیرند تا تایید یا رد شوند.
                    </p>
                    <p>
                      با فعال کردن <strong>«تایید خودکار»</strong>، نوبت‌ها بلافاصله پس از رزرو تایید می‌شوند.
                    </p>
                  </div>
                </ClickPopover>
              </div>
            ) : null}

            {activeSpecialists.length > 1 ? (
              <select
                aria-label="فیلتر متخصص"
                value={selectedStaffFilter}
                onChange={(e) => {
                  setSelectedStaffFilter(e.target.value);
                  setShowAllRows(false);
                }}
                className="min-w-0 max-w-full flex-1 sm:flex-none sm:max-w-[210px] rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 text-[11px] font-bold text-[#061138] focus:outline-none focus:border-[#0057FF] cursor-pointer"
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
              to="/app/appointments"
              data-testid="dashboard-all-appointments-desktop"
              className="hidden lg:inline-flex text-xs font-extrabold text-[#0057FF] hover:underline whitespace-nowrap shrink-0"
            >
              همه رزروها ←
            </Link>
          </div>
        </div>

        {/* نوار فوری و اولویت‌دار نوبت‌های در انتظار تایید (فقط وقتی نوبت در انتظار وجود دارد و کاربر در تب در انتظار نیست) */}
        {overview.pendingCount > 0 && effectiveTab !== 'PENDING' ? (
          <div
            id="dashboard-pending-section"
            data-testid="pending-queue-card"
            aria-label="نوبت‌های در انتظار تایید شما"
            className="rounded-2xl bg-[#FFFBEB]/85 border border-[#FCD34D] p-3.5 sm:p-4 space-y-3 scroll-mt-20"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <AlertCircle className="w-4 h-4 text-[#D97706] shrink-0" />
                <h3 className="text-xs sm:text-sm font-extrabold text-[#92400E] truncate">
                  نیاز به تایید شما ({toPersianDigits(overview.pendingCount)})
                </h3>
                {overview.overduePendingCount > 0 ? (
                  <span className="text-[10px] font-extrabold text-[#DC2626] bg-white border border-[#FECACA] px-1.5 py-0.5 rounded-md whitespace-nowrap tabular-nums">
                    {toPersianDigits(overview.overduePendingCount)} فوری
                  </span>
                ) : null}
              </div>

              {overview.pendingCount > INLINE_URGENT_PREVIEW_LIMIT ? (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('PENDING');
                    setShowAllRows(false);
                  }}
                  className="text-[11px] font-extrabold text-[#B45309] hover:text-[#78350F] hover:underline cursor-pointer whitespace-nowrap"
                >
                  مشاهده همه ({toPersianDigits(overview.pendingCount)}) ←
                </button>
              ) : null}
            </div>

            <div className="divide-y divide-[#FDE68A]/80">
              {urgentPreviewItems.map((apt) =>
                renderPendingRow(apt, urgentExpiredIds.has(apt.id))
              )}
            </div>
          </div>
        ) : (
          <div id="dashboard-pending-section" className="sr-only" aria-hidden="true" />
        )}

        {/* تب‌های فیلتر هوشمند + جست‌وجو */}
        {overview.todayTotalCount > 0 ||
        overview.upcomingFutureDaysCount > 0 ||
        overview.pendingCount > 0 ||
        overview.cancelledAppointments.length > 0 ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div
              role="tablist"
              aria-label="فیلتر وضعیت نوبت‌های سالن"
              className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F1F5F9] self-start overflow-x-auto max-w-full no-scrollbar"
            >
              {(
                [
                  {
                    id: 'TODAY' as const,
                    label: `امروز (${toPersianDigits(todayConfirmedAndDone.length)})`,
                    visible: true,
                    tone: 'default' as const,
                  },
                  {
                    id: 'PENDING' as const,
                    label: `در انتظار تایید (${toPersianDigits(overview.pendingCount)})`,
                    visible: overview.pendingCount > 0,
                    tone: 'amber' as const,
                  },
                  {
                    id: 'FUTURE' as const,
                    label: `روزهای آینده (${toPersianDigits(overview.upcomingFutureDaysCount)})`,
                    visible: true,
                    tone: 'default' as const,
                  },
                  {
                    id: 'DONE' as const,
                    label: `انجام‌شده (${toPersianDigits(filteredDoneToday.length)})`,
                    visible: overview.todayCompletedCount > 0,
                    tone: 'default' as const,
                  },
                  {
                    id: 'CANCELLED' as const,
                    label: `لغو / ردشده (${toPersianDigits(overview.cancelledAppointments.length)})`,
                    visible: overview.cancelledAppointments.length > 0,
                    tone: 'rose' as const,
                  },
                ] as const
              )
                .filter((t) => t.visible)
                .map((tab) => {
                  const isSelected = effectiveTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => {
                        setActiveTab(tab.id);
                        setShowAllRows(false);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                        isSelected
                          ? tab.tone === 'amber'
                            ? 'bg-white text-[#B45309] shadow-2xs'
                            : tab.tone === 'rose'
                              ? 'bg-white text-[#DC2626] shadow-2xs'
                              : 'bg-white text-[#061138] shadow-2xs'
                          : 'text-[#64748B] hover:text-[#061138]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
            </div>

            {activeTabTotalCount > INITIAL_SCHEDULE_LIMIT || scheduleSearch ? (
              <div className="relative flex-1 sm:max-w-[220px]">
                <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={scheduleSearch}
                  onChange={(e) => setScheduleSearch(e.target.value)}
                  placeholder="جست‌وجو نام مشتری یا خدمت..."
                  aria-label="جست‌وجو در نوبت‌ها"
                  className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] pr-8 pl-3 py-1.5 text-xs text-[#061138] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#0057FF] focus:outline-none"
                />
              </div>
            ) : null}
          </div>
        ) : null}

        {/* محتوای تب فعال */}
        {effectiveTab === 'TODAY' ? (
          sortedToday.ordered.length === 0 ? (
            <div className="py-6 px-4 rounded-xl bg-[#F8FAFC] border border-dashed border-[#CBD5E1] text-center space-y-2">
              <p className="text-xs sm:text-sm font-extrabold text-[#061138]">
                {overview.todayPendingCount > 0
                  ? 'نوبت‌های امروز در صف تایید بالا منتظر تایید شما هستند'
                  : 'برای امروز نوبت تاییدشده‌ای ثبت نشده است'}
              </p>
              {overview.todayPendingCount === 0 ? (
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
                      <span>ثبت نوبت جدید</span>
                    </Button>
                  </div>
                </>
              ) : null}
            </div>
          ) : (
            <div className="space-y-3">
              {/* گروه ۱ (بالا): نوبت‌های پیش‌رو و در حال انجام امروز */}
              {visibleTodayUpcoming.length > 0 ? (
                <div className="divide-y divide-[#F1F5F9]">
                  {visibleTodayUpcoming.map((apt) =>
                    renderScheduleRow(apt, {
                      isPassed: false,
                      isNextUp: apt.id === sortedToday.nextUpId,
                    })
                  )}
                </div>
              ) : null}

              {/* گروه ۲ (پایین): نوبت‌های زمان‌گذشته و انجام‌شده امروز */}
              {visibleTodayPassed.length > 0 ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 pt-1">
                    <span className="text-[11px] font-extrabold text-[#64748B] whitespace-nowrap">
                      نوبت‌های گذشته امروز ({toPersianDigits(sortedToday.passed.length)})
                    </span>
                    <div className="h-px flex-1 bg-[#E2E8F0]" />
                  </div>
                  <div className="divide-y divide-[#F1F5F9]">
                    {visibleTodayPassed.map((apt) =>
                      renderScheduleRow(apt, { isPassed: true })
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          )
        ) : effectiveTab === 'PENDING' ? (
          <div className="space-y-3" data-testid="pending-queue-card">
            {overview.overduePendingCount > 0 ? (
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setPendingUrgencyFilter('ALL')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer tabular-nums ${
                    pendingUrgencyFilter === 'ALL'
                      ? 'bg-[#061138] text-white'
                      : 'text-[#64748B]'
                  }`}
                >
                  همه ({toPersianDigits(overview.pendingCount)})
                </button>
                <button
                  type="button"
                  onClick={() => setPendingUrgencyFilter('OVERDUE')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer tabular-nums ${
                    pendingUrgencyFilter === 'OVERDUE'
                      ? 'bg-[#DC2626] text-white'
                      : 'text-[#64748B]'
                  }`}
                >
                  فوری ({toPersianDigits(overview.overduePendingCount)})
                </button>
              </div>
            ) : null}

            {filteredPendingActionable.length === 0 &&
            filteredPendingExpired.length === 0 ? (
              <p className="text-xs text-[#64748B] text-center py-5">
                نوبتی در صف انتظار با این فیلتر یافت نشد.
              </p>
            ) : (
              <div className="space-y-3">
                {filteredPendingActionable.length > 0 ? (
                  <div className="divide-y divide-[#F1F5F9]">
                    {(showAllRows
                      ? filteredPendingActionable
                      : filteredPendingActionable.slice(0, INITIAL_PENDING_LIMIT)
                    ).map((apt) => renderPendingRow(apt, false))}
                  </div>
                ) : null}

                {filteredPendingExpired.length > 0 ? (
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-extrabold text-[#B91C1C] whitespace-nowrap">
                        نوبت‌های در انتظار با زمان گذشته (
                        {toPersianDigits(filteredPendingExpired.length)})
                      </span>
                      <div className="h-px flex-1 bg-[#FECACA]" />
                    </div>
                    <div className="divide-y divide-[#F1F5F9]">
                      {filteredPendingExpired.map((apt) =>
                        renderPendingRow(apt, true)
                      )}
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        ) : effectiveTab === 'FUTURE' ? (
          filteredFutureAppointments.length === 0 ? (
            <div className="py-6 px-4 rounded-xl bg-[#F8FAFC] border border-dashed border-[#CBD5E1] text-center space-y-2">
              <p className="text-xs sm:text-sm font-extrabold text-[#061138]">
                نوبتی برای روزهای آینده ثبت نشده است
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onOpenManualBooking}
              >
                <CalendarPlus className="w-3.5 h-3.5" />
                <span>ثبت نوبت جدید</span>
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              {autoShowFutureFallback ? (
                <div className="px-3 py-2 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[11px] font-bold text-[#1E3A8A] flex items-center justify-between gap-2">
                  <span>امروز نوبتی نیست — نمایش نوبت‌های پیش‌رو روزهای آینده</span>
                  <span className="tabular-nums font-extrabold">
                    {toPersianDigits(filteredFutureAppointments.length)} نوبت
                  </span>
                </div>
              ) : null}
              <div className="divide-y divide-[#F1F5F9]">
                {(showAllRows
                  ? filteredFutureAppointments
                  : filteredFutureAppointments.slice(0, INITIAL_SCHEDULE_LIMIT)
                ).map((apt) => renderScheduleRow(apt, { showDate: true }))}
              </div>
            </div>
          )
        ) : effectiveTab === 'DONE' ? (
          filteredDoneToday.length === 0 ? (
            <p className="text-xs text-[#64748B] text-center py-5">
              هنوز نوبت انجام‌شده‌ای برای امروز ثبت نشده است.
            </p>
          ) : (
            <div className="divide-y divide-[#F1F5F9]">
              {(showAllRows
                ? filteredDoneToday
                : filteredDoneToday.slice(0, INITIAL_SCHEDULE_LIMIT)
              ).map((apt) => renderScheduleRow(apt, { isPassed: true }))}
            </div>
          )
        ) : filteredCancelledAppointments.length === 0 ? (
          <p className="text-xs text-[#64748B] text-center py-5">
            نوبت لغوشده یا ردشده‌ای وجود ندارد.
          </p>
        ) : (
          <div className="divide-y divide-[#F1F5F9]">
            {(showAllRows
              ? filteredCancelledAppointments
              : filteredCancelledAppointments.slice(0, INITIAL_SCHEDULE_LIMIT)
            ).map((apt) => renderCancelledRow(apt))}
          </div>
        )}

        {/* دکمه باز و بسته کردن لیست‌های طولانی */}
        {activeTabTotalCount >
        (effectiveTab === 'PENDING'
          ? INITIAL_PENDING_LIMIT
          : INITIAL_SCHEDULE_LIMIT) ? (
          <div className="pt-2 border-t border-[#F1F5F9] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowAllRows((prev) => !prev)}
              className="inline-flex items-center gap-1 text-xs font-extrabold text-[#0057FF] hover:underline cursor-pointer tabular-nums"
            >
              {showAllRows ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span>نمایش کمتر</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span>
                    نمایش همه {toPersianDigits(activeTabTotalCount)} مورد (
                    {toPersianDigits(hiddenRowsCount)} مورد دیگر)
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
      </section>

      {/* ۶. خلاصه مالی جمع‌وجور + دسترسی سریع و مینیمال به تنظیمات پرکاربرد */}
      <section
        aria-label="خلاصه مالی و دسترسی سریع تنظیمات"
        className="space-y-3"
      >
        <Link
          to="/app/analytics"
          data-testid="dashboard-finance-summary"
          className="rounded-2xl bg-white border border-[#E2E8F0] hover:border-[#0057FF]/45 hover:bg-[#F8FAFC] px-4 py-3.5 flex flex-wrap items-center justify-between gap-4 transition-colors group"
        >
          <div className="flex flex-wrap items-center gap-3.5 sm:gap-6">
            <span className="w-9 h-9 rounded-xl bg-[#ECFDF5] text-[#059669] group-hover:bg-[#D1FAE5] flex items-center justify-center shrink-0 transition-colors">
              <Wallet className="w-4 h-4" />
            </span>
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

          <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#0057FF] group-hover:underline whitespace-nowrap">
            <span>گزارش مالی و دخل</span>
            <ChevronLeft className="w-3.5 h-3.5" />
          </span>
        </Link>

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
