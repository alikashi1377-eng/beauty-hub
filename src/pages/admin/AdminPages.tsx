import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Plus,
  Check,
  X,
  Building2,
  CreditCard,
  Layers,
  MessageSquare,
  Send,
  Copy,
  CheckCircle2,
  AlertCircle,
  Bell,
  BellRing,
  Smartphone,
  Sparkles,
  Edit3,
  Megaphone,
  Eye,
  ChevronDown,
  ChevronUp,
  ArrowUp,
  ArrowDown,
  Trash2,
  Gem,
  Scissors,
  Droplets,
  UserCheck,
  Award,
  HeartHandshake,
  MapPin,
  Clock,
  Users,
  Phone,
  Instagram,
  Headphones,
  Wallet,
  FileText,
  Crown,
  RefreshCw,
  Search,
  ArrowUpLeft,
  CalendarPlus,
  ExternalLink,
  Gift,
  GraduationCap,
  RotateCcw,
} from 'lucide-react';
import {
  AnimatedNumber,
  SlidingIndicatorPill,
} from '../../components/ui/MotionPrimitives';
import {
  AdPackageItem,
  AppointmentStatus,
  ApprovalStatus,
  BusinessItem,
  BusinessType,
  CategoryItem,
  PlatformBusinessNoticeItem,
  SubscriptionPlanItem,
  SubscriptionStatus,
  SponsoredPlacementSlot,
} from '../../types';
import {
  formatPriceToman,
  normalizeIranMobileInput,
  resolveAdjacentTabBySwipe,
  toPersianDigits,
} from '../../utils/formatters';
import {
  FREE_TRIAL_BOOKING_QUOTA,
  FREE_TRIAL_DAYS_QUOTA,
  TIMETO_MONTHLY_PACKAGES,
  computeBusinessFinancialDossier,
  computePlatformAdminSummary,
  dedupeAppointmentsCanonical,
  doesAppointmentBelongToBusiness,
  normalizeDepositPercent,
  resolveAppointmentFinancialBreakdown,
  resolveBusinessSubscriptionQuotaStatus,
  resolveCancelledAppointmentDepositSplit,
} from '../../utils/financialEngine';
import { extractActiveCitiesWithCounts } from '../../utils/locationGeoLogic';
import { isBusinessReadyForPublicDisplay } from '../../components/business/BusinessProfileCompletionWidget';
import {
  AdminAnalyticsMetric,
  AdminBusinessDirectoryFilter,
  AdminExecutiveTab,
  buildAdminBusinessesOverview,
  buildAdminExecutiveMetrics,
  filterAndSortAdminBookings,
  filterAndSortAdminBusinesses,
  normalizeAdminSearchText,
  rankAdminDossiersByMetric,
} from '../../utils/panelBusinessLogic';
import { getSavedSessionToken } from '../../services/apiClient';
import {
  disableAdminWebPush,
  enableAdminWebPush,
  getAdminWebPushStatus,
  sendAdminTestPush,
  type AdminWebPushStatus,
} from '../../utils/adminWebPush';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ClickPopover } from '../../components/ui/ClickPopover';
import { FormField } from '../../components/ui/FormField';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Modal } from '../../components/ui/Modal';
import { PageHeader } from '../../components/ui/PageHeader';
import { ResponsiveTable } from '../../components/ui/ResponsiveTable';
import { StatusBadge } from '../../components/ui/StatusBadge';
import {
  ConfirmationDialog,
  Pagination,
} from '../../components/ui/MarketplaceComponents';

/** نقشه آیکون‌های دسته‌بندی خدمات (هماهنگ با صفحه اول) */
const CATEGORY_ICON_COMPONENTS: Record<string, React.ComponentType<{ className?: string }>> = {
  Sparkles,
  Gem,
  Scissors,
  Droplets,
  Eye,
  UserCheck,
  Award,
  HeartHandshake,
};

type FinancialDossierFilter = 'ALL' | 'PAYABLE' | 'QUOTA_EXHAUSTED' | 'MISSING_BANK';
export type BusinessInspectTab = 'overview' | 'finance' | 'bookings';

/** جدول جامع پرونده مالی و کارکرد هر کسب‌وکار + وضعیت اشتراک/سهمیه نوبت + دکمه تسویه هفتگی شبا */
export const BusinessFinancialDossierTable: React.FC<{
  businesses: BusinessItem[];
  onInspectBusiness?: (biz: BusinessItem, initialTab?: BusinessInspectTab) => void;
  initialFilter?: FinancialDossierFilter;
  embedded?: boolean;
}> = ({ businesses, onInspectBusiness, initialFilter = 'ALL', embedded = false }) => {
  const {
    appointments,
    services,
    specialists,
    paymentConfig,
    paymentOrders,
    settlementRequests,
    settleBusinessDossierByAdmin,
    syncAdminLiveNow,
    lastSyncedAtIso,
    isLoadingInitialData,
    dataMode,
    showToast,
  } = usePrototypeData();
  const [isManualSyncing, setIsManualSyncing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [quickFilter, setQuickFilter] = useState<FinancialDossierFilter>(initialFilter);

  useEffect(() => {
    setQuickFilter(initialFilter);
  }, [initialFilter]);

  const platformSummary = computePlatformAdminSummary({
    businesses,
    appointments,
    services,
    settlementRequests,
    paymentOrders,
    commissionConfig: paymentConfig,
  });

  const allRows = platformSummary.businessDossiers.map((dossier) => {
    const biz = dossier.business;
    const quotaStatus = resolveBusinessSubscriptionQuotaStatus({
      business: biz,
      appointments: dossier.bookings,
    });
    const bizServices = services.filter((s) => s.businessId === biz.id);
    const bizSpecialists = specialists.filter((sp) => sp.businessId === biz.id);
    const isPublicReady = isBusinessReadyForPublicDisplay({
      business: biz,
      services: bizServices,
      specialists: bizSpecialists,
    });
    const hasBankAccount = Boolean(
      String(biz.bankShebaNumber || '').trim() ||
        String(biz.bankCardNumber || '').trim()
    );

    return {
      biz,
      dossier,
      quotaStatus,
      latestAppointment: dossier.bookings[0] || null,
      isPublicReady,
      hasBankAccount,
    };
  });

  const normQuery = normalizeAdminSearchText(searchQuery);
  const filteredRows = allRows.filter((row) => {
    if (quickFilter === 'PAYABLE' && row.dossier.netPayableToman <= 0) return false;
    if (quickFilter === 'QUOTA_EXHAUSTED' && !row.quotaStatus.isQuotaExhausted) return false;
    if (quickFilter === 'MISSING_BANK' && row.hasBankAccount) return false;
    if (!normQuery) return true;
    const hay = normalizeAdminSearchText(
      [
        row.biz.name,
        row.biz.ownerName,
        row.biz.ownerPhone,
        row.biz.phoneDisplay,
        row.biz.city,
        row.biz.neighborhood,
      ].join(' ')
    );
    return hay.includes(normQuery);
  });

  const payableCount = allRows.filter((r) => r.dossier.netPayableToman > 0).length;
  const exhaustedCount = allRows.filter((r) => r.quotaStatus.isQuotaExhausted).length;
  const missingBankCount = allRows.filter((r) => !r.hasBankAccount).length;

  const lastSyncTimeLabel = lastSyncedAtIso
    ? new Date(lastSyncedAtIso).toLocaleTimeString('fa-IR', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : null;

  const handleInstantSync = async () => {
    setIsManualSyncing(true);
    try {
      let recoveredCount = 0;
      let sessionUnauthorized = false;
      const token = getSavedSessionToken();
      if (dataMode === 'real') {
        try {
          const recRes = await fetch('/api/v1/payments/zibal/reconcile-pending', {
            method: 'POST',
            credentials: 'include',
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({}),
          });
          if (recRes.status === 401) {
            sessionUnauthorized = true;
          } else if (recRes.ok) {
            const recData = (await recRes.json()) as { recoveredCount?: number };
            recoveredCount = Number(recData?.recoveredCount || 0);
          }
        } catch {
          // ignore transient Zibal reconcile network issue and proceed with DB sync
        }
      }
      await syncAdminLiveNow();
      if (sessionUnauthorized) {
        showToast(
          'برای دریافت داده‌های زنده و بازیابی تراکنش‌های زیبال، لطفاً مجدداً وارد حساب مدیریت شوید.',
          'warning'
        );
      } else {
        showToast(
          recoveredCount > 0
            ? `${toPersianDigits(recoveredCount)} تراکنش معلق زیبال بازیابی و تمامی آمار مالی همگام‌سازی شد.`
            : 'تمامی آمار رزروها، بیعانه‌ها و تسویه‌ها به‌روزرسانی شد.'
        );
      }
    } finally {
      setIsManualSyncing(false);
    }
  };

  const innerContent = (
    <div className="space-y-4">
      {/* نوار ابزار بالا: عنوان (در حالت مستقل) + فیلتر سریع + جست‌وجو */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        {!embedded ? (
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-extrabold text-[#061138]">
              پرونده مالی و تسویه شبا کسب‌وکارها
            </h2>
            <ClickPopover
              iconOnly
              tone="blue"
              align="right"
              wide
              title="فرمول تراز مالی و تسویه شبا"
            >
              <p>
                در مدل اشتراکی تایم‌تو، کارمزد نوبت‌ها <strong>۰٪</strong> است و <strong>۱۰۰٪ بیعانه آنلاین دریافتی</strong> (به‌علاوه جریمه لغو دیرهنگام در صورت وجود) منهای واریزی‌های قبلی به شبا/کارت سالن تسویه می‌شود.
              </p>
              <p className="text-[11px] text-[#0057FF] font-bold pt-1">
                جمع ردیف‌های زیر دقیقاً با شاخص‌های بالای داشبورد یکسان است.
              </p>
            </ClickPopover>
            {lastSyncTimeLabel ? (
              <span className="text-xs text-slate-500 tabular-nums">
                · آخرین همگام‌سازی {lastSyncTimeLabel}
              </span>
            ) : null}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="فیلتر پرونده‌های مالی">
            {[
              { id: 'ALL' as const, label: 'همه', count: allRows.length },
              { id: 'PAYABLE' as const, label: 'دارای مانده شبا', count: payableCount },
              { id: 'QUOTA_EXHAUSTED' as const, label: 'سهمیه تکمیل', count: exhaustedCount },
              { id: 'MISSING_BANK' as const, label: 'بدون حساب بانکی', count: missingBankCount },
            ].map((item) => {
              const active = quickFilter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setQuickFilter(item.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                    active
                      ? 'bg-[#061138] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-[#061138]'
                  }`}
                >
                  {item.label} ({toPersianDigits(item.count)})
                </button>
              );
            })}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:flex-initial sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جست‌وجوی سالن، مالک یا موبایل..."
              aria-label="جست‌وجوی کسب‌وکار در پرونده مالی"
              className="w-full h-9 pr-8 pl-3 rounded-lg border border-slate-200 bg-white text-xs text-[#061138] placeholder:text-slate-400 focus:outline-none focus:border-[#0057FF]"
            />
          </div>
          {!embedded ? (
            <>
              <button
                type="button"
                onClick={() => void handleInstantSync()}
                disabled={isManualSyncing || isLoadingInitialData}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-white text-[#0057FF] border border-slate-200 text-xs font-bold hover:border-[#0057FF]/40 hover:bg-slate-50 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isManualSyncing || isLoadingInitialData ? 'animate-spin' : ''}`} />
                <span>{isManualSyncing ? 'همگام‌سازی...' : 'بروزرسانی آنی'}</span>
              </button>
              <Link
                to="/admin/payments"
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#061138] text-white text-xs font-bold hover:bg-[#0057FF] transition-colors whitespace-nowrap shrink-0"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>تسویه پایا</span>
              </Link>
            </>
          ) : null}
        </div>
      </div>

      {!embedded ? (
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="فیلتر پرونده‌های مالی">
          {[
            { id: 'ALL' as const, label: 'همه', count: allRows.length },
            { id: 'PAYABLE' as const, label: 'دارای مانده شبا', count: payableCount },
            { id: 'QUOTA_EXHAUSTED' as const, label: 'سهمیه تکمیل', count: exhaustedCount },
            { id: 'MISSING_BANK' as const, label: 'بدون حساب بانکی', count: missingBankCount },
          ].map((item) => {
            const active = quickFilter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setQuickFilter(item.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                  active
                    ? 'bg-[#061138] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-[#061138]'
                }`}
              >
                {item.label} ({toPersianDigits(item.count)})
              </button>
            );
          })}
        </div>
      ) : null}

      {filteredRows.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-8 text-center text-xs font-semibold text-slate-500">
          {allRows.length === 0
            ? 'هنوز کسب‌وکار واقعی ثبت‌نام نکرده است.'
            : 'کسب‌وکاری با فیلتر یا عبارت جست‌وجوی انتخابی یافت نشد.'}
        </div>
      ) : (
        <>
          {/* جدول دسکتاپ تمیز با دسترسی مستقیم به نوبت‌ها، گزارش مالی و ثبت واریز */}
          <div className="hidden md:block overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="w-full text-right border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-500 text-[11.5px] font-bold">
                  <th className="py-3 px-4 whitespace-nowrap">کسب‌وکار و مالک</th>
                  <th className="py-3 px-3 whitespace-nowrap">اشتراک و سهمیه</th>
                  <th className="py-3 px-3 whitespace-nowrap">نوبت و درآمد خدمات</th>
                  <th className="py-3 px-3 whitespace-nowrap">بیعانه، واریزی و مانده شبا</th>
                  <th className="py-3 px-4 text-left whitespace-nowrap">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRows.map(({ biz, dossier, quotaStatus: q, isPublicReady, hasBankAccount }) => {
                  const accountStr = biz.bankShebaNumber || biz.bankCardNumber || '';
                  const shortAccount =
                    accountStr.length > 14
                      ? `${accountStr.slice(0, 6)}…${accountStr.slice(-5)}`
                      : accountStr;
                  return (
                    <tr
                      key={biz.id}
                      className="hover:bg-slate-50/70 transition-colors align-top"
                    >
                      <td className="py-3.5 px-4 max-w-[230px]">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onInspectBusiness?.(biz, 'overview')}
                              className="font-extrabold text-[13px] text-[#061138] hover:text-[#0057FF] transition-colors text-right cursor-pointer leading-snug"
                            >
                              {biz.name}
                            </button>
                            {biz.isVipPartner ? (
                              <span className="text-[10px] font-bold text-amber-700">· VIP</span>
                            ) : null}
                          </div>
                          <div className="flex flex-wrap items-center gap-1 text-[11px] text-slate-500">
                            <span className="truncate max-w-[110px]">{biz.ownerName || 'صاحب کسب‌وکار'}</span>
                            <span aria-hidden="true">·</span>
                            <a
                              href={`tel:${biz.ownerPhone || biz.phoneDisplay}`}
                              dir="ltr"
                              className="font-mono font-semibold text-slate-700 hover:text-[#0057FF] tabular-nums"
                            >
                              {biz.ownerPhone || biz.phoneDisplay}
                            </a>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
                            <span className={isPublicReady ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
                              {isPublicReady ? 'ویترین فعال' : 'پروفایل ناقص'}
                            </span>
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <span className={hasBankAccount ? 'text-slate-500' : 'text-rose-700 font-semibold'}>
                              {hasBankAccount ? 'شبا ثبت‌شده' : 'بدون شبا'}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 min-w-[160px] max-w-[180px] tabular-nums">
                        <div className="space-y-1.5">
                          <div className="font-bold text-[#061138] truncate" title={q.planTitle}>
                            {q.isFreeTrial
                              ? `هدیه (${toPersianDigits(q.quotaLimit)} نوبت · ${toPersianDigits(q.freeTrialDaysLimit)} روز)`
                              : q.planTitle.replace(/[⭐👑💎🎁]/g, '').trim()}
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                q.isQuotaExhausted
                                  ? 'bg-rose-500'
                                  : q.usagePercent >= 80
                                    ? 'bg-amber-500'
                                    : 'bg-[#0057FF]'
                              }`}
                              style={{ width: `${Math.min(100, q.usagePercent)}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between gap-1.5 text-[10.5px]">
                            <span className="text-slate-600 whitespace-nowrap">
                              {toPersianDigits(q.usedBookingsCount)}/{toPersianDigits(q.quotaLimit)} نوبت
                            </span>
                            <span className={`whitespace-nowrap ${q.isQuotaExhausted ? 'text-rose-700 font-bold' : 'text-emerald-700 font-semibold'}`}>
                              {q.isQuotaExhausted ? 'تمدید لازم' : `${toPersianDigits(q.remainingBookingsCount)} مانده`}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 tabular-nums whitespace-nowrap">
                        <div className="space-y-1">
                          <div className="font-extrabold text-[#061138]">
                            {toPersianDigits(dossier.bookingsCount)} نوبت فعال
                            {dossier.cancelledBookingsCount > 0 ? (
                              <span className="text-[10.5px] font-medium text-slate-400 mr-1">
                                · {toPersianDigits(dossier.cancelledBookingsCount)} لغو
                              </span>
                            ) : null}
                          </div>
                          <div className="text-[11px] text-slate-600">
                            درآمد خدمات: <strong className="text-[#061138]">{formatPriceToman(dossier.totalServiceToman)}</strong>
                          </div>
                          <div className="text-[10.5px] text-slate-500">
                            حضوری ({toPersianDigits(100 - dossier.depositPercent)}٪): {formatPriceToman(dossier.totalRemainingInSalonToman)}
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 tabular-nums min-w-[205px]">
                        <div className="space-y-1">
                          <div className="flex items-baseline justify-between gap-3 whitespace-nowrap">
                            <span className="text-[11px] text-slate-500">
                              بیعانه ({toPersianDigits(dossier.depositPercent)}٪):
                            </span>
                            <span className="font-bold text-[#0057FF]">
                              {formatPriceToman(dossier.totalDepositCollectedToman)}
                            </span>
                          </div>
                          <div className="flex items-baseline justify-between gap-3 whitespace-nowrap">
                            <span className="text-[11px] text-slate-500">واریزشده قبلی:</span>
                            <span className="font-semibold text-slate-700">
                              {formatPriceToman(dossier.totalAlreadySettledToman)}
                            </span>
                          </div>
                          <div className="flex items-baseline justify-between gap-3 whitespace-nowrap pt-0.5 border-t border-slate-100">
                            <span className="text-[11px] font-bold text-slate-600">مانده شبا:</span>
                            <span className={`font-extrabold ${dossier.netPayableToman > 0 ? 'text-emerald-700' : 'text-slate-400'}`}>
                              {formatPriceToman(dossier.netPayableToman)}
                            </span>
                          </div>
                          {dossier.cancelledDepositsCollectedToman > 0 ? (
                            <div className="text-[10px] text-amber-800 whitespace-nowrap">
                              لغو: {formatPriceToman(dossier.cancelledRefundedToWalletToman)} کیف پول
                              {dossier.cancelledPenaltyForSalonToman > 0
                                ? ` · ${formatPriceToman(dossier.cancelledPenaltyForSalonToman)} جریمه`
                                : ''}
                            </div>
                          ) : null}
                          {accountStr ? (
                            <div className="flex items-center gap-1.5 pt-0.5">
                              <span dir="ltr" title={accountStr} className="font-mono text-[10px] text-slate-500">
                                {shortAccount}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard?.writeText(accountStr);
                                  showToast(`شماره شبا/کارت «${biz.name}» کپی شد.`);
                                }}
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-slate-200 bg-slate-50 text-slate-700 text-[10px] font-bold hover:border-[#0057FF] hover:text-[#0057FF] cursor-pointer shrink-0"
                                aria-label={`کپی حساب بانکی ${biz.name}`}
                              >
                                <Copy className="w-2.5 h-2.5" />
                                <span>کپی</span>
                              </button>
                            </div>
                          ) : null}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 w-[158px]">
                        <div className="flex flex-col gap-1.5">
                          <Button
                            type="button"
                            variant={dossier.netPayableToman > 0 ? 'primary' : 'outline'}
                            size="sm"
                            disabled={dossier.netPayableToman <= 0}
                            onClick={() => settleBusinessDossierByAdmin(biz.id)}
                            className="whitespace-nowrap px-2.5 text-[11px] w-full justify-center"
                          >
                            <Check className="w-3 h-3 shrink-0" />
                            <span>{dossier.netPayableToman > 0 ? 'ثبت واریز شبا' : 'تسویه‌شده'}</span>
                          </Button>
                          {onInspectBusiness ? (
                            <div className="grid grid-cols-2 gap-1">
                              <button
                                type="button"
                                onClick={() => onInspectBusiness(biz, 'bookings')}
                                className="inline-flex items-center justify-center gap-1 h-7 px-2 rounded-lg border border-slate-200 bg-white text-[10.5px] font-bold text-slate-700 hover:border-[#0057FF] hover:text-[#0057FF] transition-colors cursor-pointer whitespace-nowrap"
                              >
                                <Layers className="w-3 h-3 shrink-0" />
                                <span>نوبت‌ها</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onInspectBusiness(biz, 'finance')}
                                className="inline-flex items-center justify-center gap-1 h-7 px-2 rounded-lg border border-slate-200 bg-white text-[10.5px] font-bold text-slate-700 hover:border-[#0057FF] hover:text-[#0057FF] transition-colors cursor-pointer whitespace-nowrap"
                              >
                                <FileText className="w-3 h-3 shrink-0" />
                                <span>گزارش مالی</span>
                              </button>
                            </div>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* کارت‌های بهینه موبایل با چیدمان مالی شفاف و دسترسی سریع به نوبت‌ها و گزارش مالی */}
          <div className="md:hidden space-y-3">
            {filteredRows.map(({ biz, dossier, quotaStatus: q, isPublicReady, hasBankAccount }) => {
              const accountStr = biz.bankShebaNumber || biz.bankCardNumber || '';
              const shortAccount =
                accountStr.length > 16
                  ? `${accountStr.slice(0, 8)}…${accountStr.slice(-5)}`
                  : accountStr;
              return (
                <article
                  key={biz.id}
                  className="rounded-2xl border border-slate-200 bg-white overflow-hidden"
                >
                  {/* سرکارت: نام سالن، مالک، تماس و وضعیت */}
                  <div className="p-3.5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onInspectBusiness?.(biz, 'overview')}
                            className="font-extrabold text-sm text-[#061138] hover:text-[#0057FF] text-right leading-snug cursor-pointer"
                          >
                            {biz.name}
                          </button>
                          {biz.isVipPartner ? (
                            <span className="text-[10px] font-extrabold text-amber-700">· VIP</span>
                          ) : null}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                          <span>{biz.ownerName || 'صاحب کسب‌وکار'}</span>
                          <span aria-hidden="true">·</span>
                          <a
                            href={`tel:${biz.ownerPhone || biz.phoneDisplay}`}
                            dir="ltr"
                            className="font-mono font-bold text-[#0057FF] tabular-nums"
                          >
                            {biz.ownerPhone || biz.phoneDisplay}
                          </a>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0 text-[10.5px] font-bold">
                        <span className={isPublicReady ? 'text-emerald-700' : 'text-amber-700'}>
                          {isPublicReady ? 'ویترین فعال' : 'ناقص'}
                        </span>
                        <span className={hasBankAccount ? 'text-slate-500' : 'text-rose-700'}>
                          {hasBankAccount ? 'شبا ثبت‌شده' : 'بدون شبا'}
                        </span>
                      </div>
                    </div>

                    {/* نوار فشرده اشتراک و سهمیه */}
                    <div className="rounded-xl bg-slate-50 border border-slate-100 p-2.5 space-y-1.5 tabular-nums">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-bold text-[#061138] truncate">
                          {q.isFreeTrial
                            ? `هدیه شروع (${toPersianDigits(q.quotaLimit)} نوبت · ${toPersianDigits(q.freeTrialDaysLimit)} روز)`
                            : q.planTitle.replace(/[⭐👑💎🎁]/g, '').trim()}
                        </span>
                        <span className={`font-bold whitespace-nowrap ${q.isQuotaExhausted ? 'text-rose-700' : 'text-emerald-700'}`}>
                          {toPersianDigits(q.usedBookingsCount)}/{toPersianDigits(q.quotaLimit)} ({q.isQuotaExhausted ? 'تکمیل' : `${toPersianDigits(q.remainingBookingsCount)} مانده`})
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-200/80 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            q.isQuotaExhausted
                              ? 'bg-rose-500'
                              : q.usagePercent >= 80
                                ? 'bg-amber-500'
                                : 'bg-[#0057FF]'
                          }`}
                          style={{ width: `${Math.min(100, q.usagePercent)}%` }}
                        />
                      </div>
                    </div>

                    {/* شبکه ۲×۲ شاخص‌های مالی شفاف */}
                    <div className="grid grid-cols-2 gap-px bg-slate-200 rounded-xl border border-slate-200 overflow-hidden tabular-nums">
                      <div className="bg-white p-2.5 space-y-0.5">
                        <span className="text-[10.5px] text-slate-500 block">نوبت و درآمد خدمات</span>
                        <strong className="text-xs font-extrabold text-[#061138] block">
                          {formatPriceToman(dossier.totalServiceToman)}
                        </strong>
                        <span className="text-[10px] text-slate-500 block">
                          {toPersianDigits(dossier.bookingsCount)} فعال
                          {dossier.cancelledBookingsCount > 0
                            ? ` · ${toPersianDigits(dossier.cancelledBookingsCount)} لغو`
                            : ''}
                        </span>
                      </div>

                      <div className="bg-white p-2.5 space-y-0.5">
                        <span className="text-[10.5px] text-slate-500 block">
                          بیعانه آنلاین ({toPersianDigits(dossier.depositPercent)}٪)
                        </span>
                        <strong className="text-xs font-extrabold text-[#0057FF] block">
                          {formatPriceToman(dossier.totalDepositCollectedToman)}
                        </strong>
                        <span className="text-[10px] text-slate-500 block">
                          کارمزد ۰٪ · {formatPriceToman(dossier.totalRemainingInSalonToman)} حضوری
                        </span>
                      </div>

                      <div className="bg-white p-2.5 space-y-0.5">
                        <span className="text-[10.5px] text-slate-500 block">واریزشده قبلی (شبا)</span>
                        <strong className="text-xs font-extrabold text-slate-700 block">
                          {formatPriceToman(dossier.totalAlreadySettledToman)}
                        </strong>
                        <span className="text-[10px] text-slate-500 block">
                          {dossier.latestPaidSettlement?.paidAtJalali ||
                            dossier.latestPaidSettlement?.createdAtJalali ||
                            'بدون واریزی قبلی'}
                        </span>
                      </div>

                      <div className={`p-2.5 space-y-0.5 ${dossier.netPayableToman > 0 ? 'bg-emerald-50/75' : 'bg-slate-50/70'}`}>
                        <span className={`text-[10.5px] font-semibold block ${dossier.netPayableToman > 0 ? 'text-emerald-800' : 'text-slate-500'}`}>
                          مانده قابل تسویه شبا
                        </span>
                        <strong className={`text-xs font-black block ${dossier.netPayableToman > 0 ? 'text-emerald-700' : 'text-slate-500'}`}>
                          {formatPriceToman(dossier.netPayableToman)}
                        </strong>
                        <span className="text-[10px] text-slate-500 block">
                          {dossier.netPayableToman > 0 ? 'آماده واریز' : 'تسویه‌شده'}
                        </span>
                      </div>
                    </div>

                    {dossier.cancelledDepositsCollectedToman > 0 ? (
                      <div className="rounded-lg bg-amber-50 border border-amber-200/80 px-2.5 py-1.5 text-[10.5px] text-amber-900 tabular-nums">
                        نوبت لغوشده: {formatPriceToman(dossier.cancelledRefundedToWalletToman)} بازگشت به کیف پول
                        {dossier.cancelledPenaltyForSalonToman > 0
                          ? ` · ${formatPriceToman(dossier.cancelledPenaltyForSalonToman)} جریمه سهم سالن`
                          : ''}
                      </div>
                    ) : null}

                    {accountStr ? (
                      <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-100 text-[10.5px]">
                        <span dir="ltr" className="font-mono text-slate-600 truncate">
                          {shortAccount}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(accountStr);
                            showToast(`شماره شبا/کارت «${biz.name}» کپی شد.`);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-slate-200 bg-white text-slate-700 font-bold shrink-0 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          <span>کپی شبا</span>
                        </button>
                      </div>
                    ) : null}
                  </div>

                  {/* نوار اقدام سه‌دکمه‌ای موبایل */}
                  <div className="px-3.5 py-2.5 bg-slate-50/80 border-t border-slate-100 grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      disabled={dossier.netPayableToman <= 0}
                      onClick={() => settleBusinessDossierByAdmin(biz.id)}
                      className={`inline-flex items-center justify-center gap-1 h-9 rounded-xl text-[11px] font-bold transition-colors whitespace-nowrap ${
                        dossier.netPayableToman > 0
                          ? 'bg-[#0057FF] text-white cursor-pointer'
                          : 'bg-slate-200/70 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5 shrink-0" />
                      <span>{dossier.netPayableToman > 0 ? 'ثبت واریز' : 'تسویه'}</span>
                    </button>
                    {onInspectBusiness ? (
                      <>
                        <button
                          type="button"
                          onClick={() => onInspectBusiness(biz, 'bookings')}
                          className="inline-flex items-center justify-center gap-1 h-9 rounded-xl bg-white border border-slate-200 text-[#061138] text-[11px] font-bold cursor-pointer whitespace-nowrap"
                        >
                          <Layers className="w-3.5 h-3.5 shrink-0 text-[#0057FF]" />
                          <span>نوبت‌ها</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onInspectBusiness(biz, 'finance')}
                          className="inline-flex items-center justify-center gap-1 h-9 rounded-xl bg-white border border-slate-200 text-[#061138] text-[11px] font-bold cursor-pointer whitespace-nowrap"
                        >
                          <FileText className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
                          <span>گزارش مالی</span>
                        </button>
                      </>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      {/* نوار جمع کل تراز‌شده (۱۰۰٪ برابر با مجموع کل مراکز واقعی و کارت‌های بالای داشبورد) */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 p-3.5 rounded-xl bg-slate-50/80 border border-slate-200 text-xs tabular-nums">
        <div className="space-y-0.5">
          <span className="text-[11px] text-slate-500 block">کل نوبت‌ها</span>
          <strong className="text-sm font-extrabold text-[#061138] block">
            {toPersianDigits(platformSummary.totalBookings)} فعال
            {platformSummary.cancelledBookings > 0
              ? ` · ${toPersianDigits(platformSummary.cancelledBookings)} لغو`
              : ''}
          </strong>
        </div>
        <div className="space-y-0.5">
          <span className="text-[11px] text-slate-500 block">کل بیعانه ورودی درگاه</span>
          <strong className="text-sm font-extrabold text-[#0057FF] block">
            {formatPriceToman(platformSummary.totalGatewayDepositsReceivedToman)}
          </strong>
        </div>
        <div className="space-y-0.5">
          <span className="text-[11px] text-slate-500 block">بازگشتی کیف پول (لغو)</span>
          <strong className="text-sm font-extrabold text-amber-800 block">
            {formatPriceToman(platformSummary.cancelledRefundedToWalletToman)}
          </strong>
        </div>
        <div className="space-y-0.5">
          <span className="text-[11px] text-slate-500 block">واریزشده به سالن‌ها</span>
          <strong className="text-sm font-extrabold text-slate-700 block">
            {formatPriceToman(platformSummary.totalPaidSettlementsToman)}
          </strong>
        </div>
        <div className="space-y-0.5 col-span-2 sm:col-span-1">
          <span className="text-[11px] text-slate-500 block">مانده قابل تسویه شبا</span>
          <strong className="text-sm font-extrabold text-emerald-700 block">
            {formatPriceToman(platformSummary.totalPendingPayableToman)}
          </strong>
        </div>
      </div>
    </div>
  );

  if (embedded) {
    return innerContent;
  }

  return (
    <Card className="rounded-2xl p-5 sm:p-6 border border-slate-200 bg-white">
      {innerContent}
    </Card>
  );
};

/** مودال بررسی کامل پنل ایجادشده توسط صاحب کسب‌وکار (نمایش تمام جزئیات، خدمات، متخصصان، ساعات کاری، اشتراک و پرونده مالی) */
export const BusinessFullInspectModal: React.FC<{
  business: BusinessItem | null;
  onClose: () => void;
  onApprove: (businessId: string) => void;
  onReject: (businessId: string) => void;
  initialTab?: BusinessInspectTab;
}> = ({ business: businessProp, onClose, onApprove, onReject, initialTab = 'overview' }) => {
  const {
    businesses,
    services,
    specialists,
    appointments,
    paymentConfig,
    paymentOrders,
    settlementRequests,
    updateBusinessProfile,
    grantBusinessPlanOrAdByAdmin,
    settleBusinessDossierByAdmin,
    showToast,
  } = usePrototypeData();
  const [activeTab, setActiveTab] = useState<BusinessInspectTab>(initialTab);
  const [bookingSearch, setBookingSearch] = useState('');
  const [bookingStatusFilter, setBookingStatusFilter] = useState<'ALL' | AppointmentStatus>('ALL');

  useEffect(() => {
    setActiveTab(initialTab);
    setBookingSearch('');
    setBookingStatusFilter('ALL');
  }, [businessProp?.id, initialTab]);

  if (!businessProp) return null;

  const business =
    businesses.find((b) => b.id === businessProp.id) || businessProp;

  const bizServices = services.filter((s) => s.businessId === business.id);
  const bizSpecialists = specialists.filter((sp) => sp.businessId === business.id);
  const bizHours = business.workingHours || [];
  const dossier = computeBusinessFinancialDossier({
    business,
    appointments,
    services,
    settlementRequests,
    paymentOrders,
    commissionConfig: paymentConfig,
  });
  const netPayableToman = dossier.netPayableToman;
  const q = resolveBusinessSubscriptionQuotaStatus({
    business,
    appointments: dossier.bookings,
  });
  const dayMs = 24 * 60 * 60 * 1000;
  const publicBookingPath = `/me/book/${business.slug || business.id}`;
  const serviceById = new Map(services.map((s) => [s.id, s]));
  const allBizBookings = [...dossier.bookings, ...dossier.cancelledBookings].sort(
    (a, b) => (Number(b.createdAtMs) || 0) - (Number(a.createdAtMs) || 0)
  );
  const bizSettlements = settlementRequests
    .filter(
      (sr) =>
        sr.businessId === business.id ||
        (business.name && sr.businessName === business.name)
    )
    .slice()
    .reverse();
  const bizOrders = paymentOrders
    .filter(
      (o) =>
        o.businessId === business.id ||
        (business.name && o.businessName === business.name)
    )
    .slice()
    .reverse();
  const filteredBizBookings = filterAndSortAdminBookings(
    allBizBookings.map((apt) => ({
      apt,
      biz: business,
      breakdown: resolveAppointmentFinancialBreakdown({
        appointment: apt,
        business,
        service: apt.serviceId ? serviceById.get(apt.serviceId) : undefined,
        commissionConfig: paymentConfig,
      }),
    })),
    {
      query: bookingSearch,
      status: bookingStatusFilter,
    }
  );
  const inspectStatusMeta: Record<
    AppointmentStatus,
    { label: string; className: string }
  > = {
    [AppointmentStatus.Pending]: {
      label: 'در انتظار تایید',
      className: 'bg-amber-50 text-amber-800 border-amber-200',
    },
    [AppointmentStatus.Confirmed]: {
      label: 'تاییدشده',
      className: 'bg-blue-50 text-[#0057FF] border-blue-200',
    },
    [AppointmentStatus.Completed]: {
      label: 'انجام‌شده',
      className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    },
    [AppointmentStatus.Cancelled]: {
      label: 'لغوشده',
      className: 'bg-rose-50 text-rose-700 border-rose-200',
    },
    [AppointmentStatus.NoShow]: {
      label: 'عدم حضور',
      className: 'bg-slate-100 text-slate-600 border-slate-200',
    },
  };

  const handleExtendTrialDays = (addDays: number) => {
    const nowMs = Date.now();
    const currentStart = q.trialStartedAtMs || nowMs;
    const currentExpiry = currentStart + q.freeTrialDaysLimit * dayMs;
    const isExpiredOrMissing =
      business.subscriptionStatus === SubscriptionStatus.Expired ||
      !q.trialStartedAtMs ||
      currentExpiry <= nowMs;
    updateBusinessProfile(
      business.id,
      {
        subscriptionStatus: SubscriptionStatus.Trial,
        freeTrialStartedAtMs: isExpiredOrMissing ? nowMs : currentStart,
        freeTrialDurationDays: isExpiredOrMissing
          ? addDays
          : q.freeTrialDaysLimit + addDays,
        trialDaysRemaining: isExpiredOrMissing
          ? addDays
          : Math.max(addDays, q.trialDaysRemaining + addDays),
      },
      { silentToast: true }
    );
    showToast(
      `مهلت هدیه شروع «${business.name}» +${toPersianDigits(addDays)} روز تمدید شد.`
    );
  };

  const handleExtendTrialBookings = (addBookings: number) => {
    const currentBonus = Math.max(
      0,
      Math.round(Number(business.freeTrialBonusBookings) || 0)
    );
    const nextBonus = currentBonus + addBookings;
    updateBusinessProfile(
      business.id,
      {
        freeTrialBonusBookings: nextBonus,
        subscriptionStatus:
          business.subscriptionStatus === SubscriptionStatus.Expired
            ? SubscriptionStatus.Trial
            : business.subscriptionStatus,
      },
      { silentToast: true }
    );
    showToast(
      `+${toPersianDigits(addBookings)} نوبت رایگان به «${business.name}» اضافه شد (سقف جدید: ${toPersianDigits(FREE_TRIAL_BOOKING_QUOTA + nextBonus)} نوبت).`
    );
  };

  const handleExtendPaidPlanDays = (addDays: number) => {
    const nowMs = Date.now();
    const baseExpiry =
      typeof business.planExpiresAtMs === 'number' &&
      business.planExpiresAtMs > nowMs
        ? business.planExpiresAtMs
        : nowMs;
    const nextExpiry = baseExpiry + addDays * dayMs;
    updateBusinessProfile(
      business.id,
      {
        subscriptionStatus: SubscriptionStatus.Active,
        planCycleStartedAtMs:
          business.planExpiresAtMs && business.planExpiresAtMs > nowMs
            ? business.planCycleStartedAtMs || nowMs
            : nowMs,
        planExpiresAtMs: nextExpiry,
        trialDaysRemaining: Math.ceil((nextExpiry - nowMs) / dayMs),
      },
      { silentToast: true }
    );
    showToast(
      `اعتبار اشتراک «${business.name}» به مدت +${toPersianDigits(addDays)} روز تمدید شد.`
    );
  };

  const handleResetTrialGift = () => {
    updateBusinessProfile(
      business.id,
      {
        subscriptionPlan: '۱۰ نوبت رایگان هدیه شروع طی ۷ روز (کارمزد ۰٪)',
        subscriptionStatus: SubscriptionStatus.Trial,
        trialDaysRemaining: FREE_TRIAL_DAYS_QUOTA,
        freeTrialDurationDays: FREE_TRIAL_DAYS_QUOTA,
        freeTrialBonusBookings: 0,
        freeTrialStartedAtMs: Date.now(),
      },
      { silentToast: true }
    );
    showToast(
      `هدیه شروع «${business.name}» روی ۷ روز و ۱۰ نوبت تازه تنظیم شد.`
    );
  };

  return (
    <Modal
      isOpen={Boolean(business)}
      onClose={onClose}
      title={`بررسی کامل پنل و پرونده مالی سالن: ${business.name}`}
      description={`زمان ثبت درخواست: ${business.createdAtJalali || 'ثبت‌شده در سامانه'} · وضعیت فعلی: ${
        business.approvalStatus === 'APPROVED'
          ? 'تاییدشده'
          : business.approvalStatus === 'PENDING_REVIEW'
          ? 'در انتظار بررسی مدیر'
          : 'ردشده'
      }`}
      size="lg"
    >
      <div className="space-y-4 text-xs">
        {/* نوار ۳ تبه بررسی کسب‌وکار: پروفایل | گزارش مالی و واریزی‌ها | نوبت‌ها */}
        <div
          role="tablist"
          aria-label="بخش‌های بررسی کسب‌وکار"
          className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 overflow-x-auto"
        >
          {(
            [
              { id: 'overview', label: 'پروفایل و خدمات', count: null },
              { id: 'finance', label: 'گزارش مالی و واریزی‌ها', count: bizSettlements.length },
              { id: 'bookings', label: 'نوبت‌های کسب‌وکار', count: allBizBookings.length },
            ] as Array<{ id: BusinessInspectTab; label: string; count: number | null }>
          ).map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(t.id)}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer tabular-nums ${
                  active
                    ? 'bg-white text-[#061138] shadow-2xs ring-1 ring-slate-200/80'
                    : 'text-slate-600 hover:text-[#061138]'
                }`}
              >
                <span>{t.label}</span>
                {t.count !== null ? (
                  <span className={active ? 'text-[#0057FF]' : 'text-slate-400'}>
                    ({toPersianDigits(t.count)})
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {/* تب گزارش مالی و تاریخچه واریزی‌های شبا این کسب‌وکار */}
        {activeTab === 'finance' ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 tabular-nums">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-0.5">
                <span className="text-[11px] text-slate-500 block">درآمد کل خدمات (فعال)</span>
                <strong className="text-sm font-black text-[#061138] block">
                  {formatPriceToman(dossier.totalServiceToman)}
                </strong>
                <span className="text-[10px] text-slate-500 block">
                  {toPersianDigits(dossier.completedBookingsCount)} انجام‌شده · {toPersianDigits(dossier.confirmedBookingsCount)} تایید · {toPersianDigits(dossier.pendingBookingsCount)} منتظر
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-0.5">
                <span className="text-[11px] text-slate-500 block">دریافتی حضوری سالن</span>
                <strong className="text-sm font-black text-slate-700 block">
                  {formatPriceToman(dossier.totalRemainingInSalonToman)}
                </strong>
                <span className="text-[10px] text-slate-500 block">
                  {toPersianDigits(100 - dossier.depositPercent)}٪ پرداخت مستقیم در محل
                </span>
              </div>
              <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 space-y-0.5">
                <span className="text-[11px] text-[#0057FF] font-semibold block">کل بیعانه آنلاین ورودی</span>
                <strong className="text-sm font-black text-[#0057FF] block">
                  {formatPriceToman(dossier.totalGatewayDepositsReceivedToman)}
                </strong>
                <span className="text-[10px] text-slate-600 block">
                  {formatPriceToman(dossier.totalDepositCollectedToman)} فعال · کارمزد ۰٪
                </span>
              </div>
              <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-0.5">
                <span className="text-[11px] text-slate-500 block">کل واریزشده تا امروز (شبا)</span>
                <strong className="text-sm font-black text-[#061138] block">
                  {formatPriceToman(dossier.totalAlreadySettledToman)}
                </strong>
                <span className="text-[10px] text-slate-500 block">
                  {bizSettlements.filter((s) => s.status === 'PAID').length > 0
                    ? `${toPersianDigits(bizSettlements.filter((s) => s.status === 'PAID').length)} تراکنش واریزی`
                    : 'هنوز واریزی ثبت نشده'}
                </span>
              </div>
              <div className={`p-3 rounded-xl border space-y-0.5 ${netPayableToman > 0 ? 'bg-emerald-50 border-emerald-200' : 'bg-slate-50 border-slate-200'}`}>
                <span className={`text-[11px] font-semibold block ${netPayableToman > 0 ? 'text-emerald-800' : 'text-slate-500'}`}>
                  مانده قابل تسویه شبا
                </span>
                <strong className={`text-sm font-black block ${netPayableToman > 0 ? 'text-emerald-700' : 'text-slate-500'}`}>
                  {formatPriceToman(netPayableToman)}
                </strong>
                <span className="text-[10px] text-slate-600 block">
                  (بیعانه فعال + جریمه لغو) − واریزشده
                </span>
              </div>
              <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-0.5">
                <span className="text-[11px] text-slate-500 block">درآمد اشتراک / تبلیغ پلتفرم</span>
                <strong className="text-sm font-black text-[#061138] block">
                  {formatPriceToman(dossier.approvedSubscriptionToman)}
                </strong>
                <span className="text-[10px] text-slate-500 block">
                  {dossier.pendingSubscriptionToman > 0
                    ? `+ ${formatPriceToman(dossier.pendingSubscriptionToman)} در انتظار تایید`
                    : `${toPersianDigits(bizOrders.length)} سفارش ثبت‌شده`}
                </span>
              </div>
            </div>

            {dossier.cancelledDepositsCollectedToman > 0 ? (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-[11px] tabular-nums">
                از <strong>{formatPriceToman(dossier.cancelledDepositsCollectedToman)}</strong> بیعانه نوبت‌های لغوشده: <strong>{formatPriceToman(dossier.cancelledRefundedToWalletToman)}</strong> به کیف پول مشتریان بازگشت داده شده و <strong>{formatPriceToman(dossier.cancelledPenaltyForSalonToman)}</strong> سهم جریمه سالن بوده است.
              </div>
            ) : null}

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="text-slate-500 font-semibold">حساب بانکی:</span>
                <strong dir="ltr" className="font-mono text-[#061138]">
                  {business.bankShebaNumber || business.bankCardNumber || 'ثبت نشده'}
                </strong>
                {business.bankShebaNumber || business.bankCardNumber ? (
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(
                        business.bankShebaNumber || business.bankCardNumber || ''
                      );
                      showToast('شماره شبا/کارت کپی شد.');
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold hover:border-[#0057FF] cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    <span>کپی</span>
                  </button>
                ) : null}
              </div>
              <Button
                type="button"
                variant={netPayableToman > 0 ? 'primary' : 'outline'}
                size="sm"
                disabled={netPayableToman <= 0}
                onClick={() => settleBusinessDossierByAdmin(business.id)}
              >
                <Check className="w-3.5 h-3.5" />
                <span>{netPayableToman > 0 ? 'ثبت واریز شبا' : 'تسویه‌شده'}</span>
              </Button>
            </div>

            <div className="space-y-2">
              <h4 className="font-extrabold text-[#061138] text-xs">
                تاریخچه واریزی‌ها و تسویه‌های شبا ({toPersianDigits(bizSettlements.length)})
              </h4>
              {bizSettlements.length === 0 ? (
                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 text-center text-[11px] text-slate-500">
                  هنوز هیچ واریزی یا درخواست تسویه‌ای برای این کسب‌وکار ثبت نشده است.
                </div>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto pr-0.5">
                  {bizSettlements.map((sr) => (
                    <div
                      key={sr.id}
                      className="p-3 rounded-xl border border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2 tabular-nums"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <strong className="text-xs font-extrabold text-[#061138]">
                            {formatPriceToman(sr.netPayoutToman || sr.amountToman)}
                          </strong>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                              sr.status === 'PAID'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            {sr.status === 'PAID' ? 'واریزشده' : 'در انتظار واریز'}
                          </span>
                        </div>
                        <p className="text-[10.5px] text-slate-500">
                          {sr.paidAtJalali || sr.createdAtJalali}
                          {sr.bookingsCount ? ` · بابت ${toPersianDigits(sr.bookingsCount)} نوبت` : ''}
                        </p>
                      </div>
                      {sr.paidTrackingCode ? (
                        <span dir="ltr" className="font-mono text-[10.5px] text-slate-600 bg-slate-50 px-2 py-1 rounded-lg border border-slate-100">
                          کد پیگیری: {sr.paidTrackingCode}
                        </span>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {bizOrders.length > 0 ? (
              <div className="space-y-2">
                <h4 className="font-extrabold text-[#061138] text-xs">
                  سفارش‌های اشتراک، تبلیغ و پیامک ({toPersianDigits(bizOrders.length)})
                </h4>
                <div className="space-y-2 max-h-44 overflow-y-auto pr-0.5">
                  {bizOrders.map((ord) => (
                    <div
                      key={ord.id}
                      className="p-2.5 rounded-xl border border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2 tabular-nums"
                    >
                      <div className="space-y-0.5">
                        <strong className="text-xs font-bold text-[#061138] block">{ord.itemTitle}</strong>
                        <span className="text-[10.5px] text-slate-500">
                          {ord.createdAtJalali} · کد {ord.trackingCode}
                        </span>
                      </div>
                      <div className="text-left space-y-0.5">
                        <strong className="text-xs font-extrabold text-[#061138] block">
                          {formatPriceToman(ord.amountToman)}
                        </strong>
                        <span
                          className={`text-[10px] font-bold ${
                            ord.status === 'APPROVED'
                              ? 'text-emerald-700'
                              : ord.status === 'REJECTED'
                                ? 'text-rose-700'
                                : 'text-amber-700'
                          }`}
                        >
                          {ord.status === 'APPROVED'
                            ? 'تاییدشده'
                            : ord.status === 'REJECTED'
                              ? 'ردشده'
                              : 'در انتظار تایید'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* تب نوبت‌های مربوط به همین کسب‌وکار */}
        {activeTab === 'bookings' ? (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                {[
                  { id: 'ALL' as const, label: 'همه', count: allBizBookings.length },
                  { id: AppointmentStatus.Pending, label: 'منتظر', count: dossier.pendingBookingsCount },
                  { id: AppointmentStatus.Confirmed, label: 'تاییدشده', count: dossier.confirmedBookingsCount },
                  { id: AppointmentStatus.Completed, label: 'انجام‌شده', count: dossier.completedBookingsCount },
                  { id: AppointmentStatus.Cancelled, label: 'لغو', count: dossier.cancelledBookingsCount },
                ].map((chip) => {
                  const selected = bookingStatusFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setBookingStatusFilter(chip.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap tabular-nums ${
                        selected
                          ? 'bg-[#061138] text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                      }`}
                    >
                      {chip.label} ({toPersianDigits(chip.count)})
                    </button>
                  );
                })}
              </div>
              <input
                type="text"
                value={bookingSearch}
                onChange={(e) => setBookingSearch(e.target.value)}
                placeholder="نام مشتری، موبایل، خدمت..."
                className="h-8 px-3 rounded-lg border border-slate-200 text-xs text-[#061138] placeholder:text-slate-400 focus:outline-none focus:border-[#0057FF] w-full sm:w-52"
              />
            </div>

            {filteredBizBookings.length === 0 ? (
              <div className="p-6 rounded-xl border border-slate-200 bg-slate-50/70 text-center text-xs text-slate-500">
                نوبتی با این فیلتر برای «{business.name}» یافت نشد.
              </div>
            ) : (
              <div className="space-y-2 max-h-[52vh] overflow-y-auto pr-0.5">
                {filteredBizBookings.map(({ apt, breakdown }) => {
                  const st = inspectStatusMeta[apt.status] || {
                    label: apt.status,
                    className: 'bg-slate-100 text-slate-700 border-slate-200',
                  };
                  const isCancelled = apt.status === AppointmentStatus.Cancelled;
                  const cancelSplit = isCancelled
                    ? resolveCancelledAppointmentDepositSplit({
                        appointment: apt,
                        business,
                        service: serviceById.get(apt.serviceId),
                        commissionConfig: paymentConfig,
                      })
                    : null;
                  return (
                    <div
                      key={apt.id}
                      className="p-3 rounded-xl border border-slate-200 bg-white space-y-2 tabular-nums"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <strong className="text-xs font-extrabold text-[#061138]">
                              {apt.customerName}
                            </strong>
                            <a
                              href={`tel:${apt.customerPhone || apt.customerPhoneMasked}`}
                              dir="ltr"
                              className="font-mono text-[10.5px] font-semibold text-[#0057FF]"
                            >
                              {apt.customerPhone || apt.customerPhoneMasked}
                            </a>
                            <span className="text-[10px] font-mono text-slate-400">
                              #{apt.referenceCode}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-600">
                            {apt.serviceTitle}
                            {apt.specialistName ? ` · متخصص: ${apt.specialistName}` : ''}
                          </p>
                          <p className="text-[10.5px] text-slate-500">
                            {toPersianDigits(apt.dateJalali)} · ساعت {toPersianDigits(apt.timeSlot)}
                            {apt.bookingSource === 'MANUAL' ? ' · ثبت دستی' : ' · رزرو آنلاین'}
                          </p>
                        </div>
                        <span className={`px-2 py-0.5 rounded-md border text-[10.5px] font-bold shrink-0 ${st.className}`}>
                          {st.label}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-2 border-t border-slate-100 text-[11px]">
                        <span>
                          مبلغ خدمت: <strong className="text-[#061138]">{formatPriceToman(breakdown.totalServicePriceToman)}</strong>
                        </span>
                        <span>
                          بیعانه آنلاین: <strong className="text-[#0057FF]">{formatPriceToman(breakdown.baseDepositToman)}</strong>
                        </span>
                        {isCancelled && cancelSplit ? (
                          <span className="text-amber-800 font-semibold">
                            بازگشت کیف پول: {formatPriceToman(cancelSplit.refundedToWalletToman)}
                            {cancelSplit.penaltyForSalonToman > 0
                              ? ` · جریمه سالن: ${formatPriceToman(cancelSplit.penaltyForSalonToman)}`
                              : ''}
                          </span>
                        ) : (
                          <span className="text-slate-500">
                            حضوری: {formatPriceToman(breakdown.remainingInSalonToman)}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : null}

        {/* تب پروفایل، هدیه شروع، خدمات و ساعات کاری */}
        {activeTab === 'overview' ? (
          <>
        {/* پرونده مالی، اشتراک و کارکرد اختصاصی این کسب‌وکار */}
        <div className="p-4 rounded-2xl bg-gradient-to-br from-[#EFF6FF] to-[#F8FAFC] border-2 border-[#0057FF]/25 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-extrabold text-[#061138] text-sm flex items-center gap-1.5">
              <Wallet className="w-4 h-4 text-[#0057FF]" />
              <span>پرونده مالی، اشتراک و تسویه شبا برای «{business.name}» (کارمزد ۰٪)</span>
            </h4>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => settleBusinessDossierByAdmin(business.id)}
            >
              <Check className="w-3.5 h-3.5" />
              <span>ثبت واریز هفتگی شبا و ارسال صورتحساب</span>
            </Button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 tabular-nums">
            <div className="p-2.5 rounded-xl bg-white border border-[#CBD5E1]">
              <span className="text-[11px] text-[#64748B] block">۱. اشتراک و سهمیه نوبت:</span>
              <strong className="text-xs font-black text-[#061138] block truncate">
                {q.isFreeTrial
                  ? `${toPersianDigits(q.quotaLimit)} نوبت هدیه (${toPersianDigits(q.freeTrialDaysLimit)} روز)`
                  : q.planTitle}
              </strong>
              <span className="text-[10px] text-[#0057FF] font-bold block">
                {toPersianDigits(q.usedBookingsCount)} از {toPersianDigits(q.quotaLimit)} نوبت ({toPersianDigits(q.remainingBookingsCount)} مانده)
                {q.isTrialStarted
                  ? ` · ${toPersianDigits(q.trialDaysRemaining)} روز`
                  : ''}
              </span>
              {business.referredByName || business.referredByCode ? (
                <span className="text-[10px] text-[#059669] font-bold block truncate">
                  معرف: {business.referredByName || business.referredByCode}
                </span>
              ) : null}
            </div>
            <div className="p-2.5 rounded-xl bg-white border border-[#CBD5E1]">
              <span className="text-[11px] text-[#64748B] block">۲. جمع کل خدمات:</span>
              <strong className="text-sm font-black text-[#061138] block">
                {formatPriceToman(dossier.totalServiceToman)}
              </strong>
              <span className="text-[10px] text-[#475569] block">
                از {toPersianDigits(dossier.bookingsCount)} نوبت ثبت‌شده
              </span>
            </div>
            <div className="p-2.5 rounded-xl bg-white border border-[#CBD5E1]">
              <span className="text-[11px] text-[#64748B] block">
                ۳. دریافتی حضوری سالن ({toPersianDigits(100 - dossier.depositPercent)}٪):
              </span>
              <strong className="text-sm font-black text-[#334155] block">
                {formatPriceToman(dossier.totalRemainingInSalonToman)}
              </strong>
              <span className="text-[10px] text-[#64748B] block">
                پرداخت مستقیم مشتری در سالن
              </span>
            </div>
            <div className="p-2.5 rounded-xl bg-white border border-[#CBD5E1]">
              <span className="text-[11px] text-[#64748B] block">
                ۴. بیعانه آنلاین ({toPersianDigits(dossier.depositPercent)}٪):
              </span>
              <strong className="text-sm font-black text-[#0057FF] block">
                {formatPriceToman(dossier.totalDepositCollectedToman)}
              </strong>
              <span className="text-[10px] text-emerald-700 font-bold block">
                کارمزد ۰٪ (۱۰۰٪ سهم سالن)
              </span>
            </div>
            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
              <span className="text-[11px] text-emerald-800 block">
                ۵. قابل تسویه به شبای سالن:
              </span>
              <strong className="text-sm font-black text-emerald-700 block">
                {formatPriceToman(netPayableToman)}
              </strong>
              <span className="text-[10px] text-emerald-800 block">
                ۱۰۰٪ بیعانه منهای تسویه قبلی
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#334155] pt-1 border-t border-[#CBD5E1]/70">
            <div className="flex flex-wrap items-center gap-2">
              <span>
                شماره شبا / کارت سالن:{' '}
                <strong dir="ltr" className="font-mono text-[#0057FF]">
                  {business.bankShebaNumber || business.bankCardNumber || 'ثبت نشده'}
                </strong>
              </span>
              {(business.bankShebaNumber || business.bankCardNumber) && (
                <button
                  type="button"
                  onClick={() => {
                    const acc = business.bankShebaNumber || business.bankCardNumber || '';
                    navigator.clipboard?.writeText(acc);
                    showToast('شماره شبا/کارت صاحب کسب‌وکار کپی شد.');
                  }}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#061138] text-white text-[10px] font-bold hover:bg-[#0057FF] cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  <span>کپی شبا/کارت</span>
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const nextVip = !business.isVipPartner;
                  updateBusinessProfile(
                    business.id,
                    {
                      isVipPartner: nextVip,
                      vipCommissionPercent: 0,
                    },
                    { silentToast: true }
                  );
                  showToast(
                    nextVip
                      ? `نشان سفیر برند VIP برای «${business.name}» فعال شد.`
                      : `نشان سفیر برند VIP از «${business.name}» برداشته شد.`
                  );
                }}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-extrabold border cursor-pointer transition-colors ${
                  business.isVipPartner
                    ? 'bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-200'
                    : 'bg-white text-[#061138] border-[#CBD5E1] hover:border-[#0057FF]'
                }`}
              >
                {business.isVipPartner
                  ? '✓ نشان سفیر VIP فعال (لغو)'
                  : '👑 اعطای نشان سفیر برند VIP'}
              </button>
            </div>
          </div>
        </div>

        {/* مدیریت سریع هدیه شروع (۷ روز / ۱۰ نوبت) و پلن‌های اشتراک */}
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-extrabold text-[#061138] flex items-center gap-1.5 text-xs">
              <Gift className="w-4 h-4 text-emerald-600" />
              <span>مدیریت سریع هدیه شروع و اشتراک پولی</span>
            </h4>
            <Link
              to="/admin/subscriptions"
              onClick={onClose}
              className="text-[11px] font-bold text-[#0057FF] hover:underline inline-flex items-center gap-0.5"
            >
              <span>تنظیمات کامل تبلیغات و پلن</span>
              <ArrowUpLeft className="w-3 h-3" />
            </Link>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {q.isFreeTrial ? (
              <>
                <button
                  type="button"
                  onClick={() => handleExtendTrialDays(7)}
                  className="inline-flex items-center gap-1 h-8 px-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold hover:bg-emerald-600 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  <CalendarPlus className="w-3.5 h-3.5" />
                  <span>+۷ روز هدیه</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExtendTrialBookings(10)}
                  className="inline-flex items-center gap-1 h-8 px-2.5 rounded-xl bg-blue-50 border border-blue-200 text-[#0057FF] text-[11px] font-bold hover:bg-[#0057FF] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Gift className="w-3.5 h-3.5" />
                  <span>+۱۰ نوبت رایگان</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetTrialGift}
                  className="inline-flex items-center gap-1 h-8 px-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 text-[11px] font-bold hover:border-slate-300 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>بازنشانی ۷ روز</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => handleExtendPaidPlanDays(30)}
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-xl bg-blue-50 border border-blue-200 text-[#0057FF] text-[11px] font-bold hover:bg-[#0057FF] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <CalendarPlus className="w-3.5 h-3.5" />
                <span>تمدید اشتراک +۳۰ روز</span>
              </button>
            )}
            <span className="hidden sm:inline text-slate-300">|</span>
            {TIMETO_MONTHLY_PACKAGES.map((pkg) => {
              const selected = q.activePackage?.id === pkg.id;
              const shortLabel =
                pkg.id === 'plan-independent'
                  ? 'پایه'
                  : pkg.id === 'plan-professional'
                    ? 'حرفه‌ای'
                    : 'VIP';
              return (
                <button
                  key={pkg.id}
                  type="button"
                  onClick={() =>
                    grantBusinessPlanOrAdByAdmin({
                      businessId: business.id,
                      grantType:
                        pkg.id === 'plan-vip-brand' ? 'VIP_AMBASSADOR' : 'PLAN',
                      planId: pkg.id,
                      durationDays: 30,
                      bonusSmsCount: pkg.freeMarketingSmsMonthly,
                      isTrialGift: false,
                      isVipPartner: pkg.id === 'plan-vip-brand',
                      vipCommissionPercent: 0,
                    })
                  }
                  className={`h-8 px-2.5 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                    selected
                      ? 'bg-[#0057FF] text-white border-[#0057FF]'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-[#0057FF] hover:text-[#0057FF]'
                  }`}
                >
                  {selected ? `✓ ${shortLabel}` : `فعال‌سازی ${shortLabel}`}
                </button>
              );
            })}
          </div>
        </div>

        {/* ۱. خلاصه اطلاعات مالک، تماس، موقعیت و اشتراک */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1]">
          <div className="space-y-1.5">
            <p className="text-[#64748B] font-bold">نام سالن و تخصص اصلی:</p>
            <p className="text-sm font-extrabold text-[#061138]">
              {business.name} ({business.typeLabel})
            </p>
            <p className="text-[#334155]">
              نام مالک / مدیر:{' '}
              <strong className="text-[#061138]">
                {business.ownerName || 'صاحب کسب‌وکار'}
              </strong>
            </p>
            <p className="text-[#334155] flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-[#0057FF]" />
              <span>شماره تماس مالک:</span>
              <a
                href={`tel:${business.ownerPhone || business.phoneDisplay}`}
                dir="ltr"
                className="font-mono font-extrabold text-[#0057FF] underline"
              >
                {business.ownerPhone || business.phoneDisplay}
              </a>
            </p>
            {business.instagramHandle ? (
              <p className="text-[#334155] flex items-center gap-1.5">
                <Instagram className="w-3.5 h-3.5 text-[#E1306C]" />
                <span>اینستاگرام:</span>
                <span dir="ltr" className="font-mono font-bold text-[#061138]">
                  {business.instagramHandle}
                </span>
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <p className="text-[#64748B] font-bold">موقعیت مکانی و وضعیت اشتراک:</p>
            <p className="font-extrabold text-[#061138]">
              {business.city} · محله {business.neighborhood}
            </p>
            <p className="text-[#334155] leading-relaxed">{business.address}</p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="px-2.5 py-1 rounded-lg bg-[#E0ECFF] text-[#0057FF] font-extrabold">
                مدل همکاری: اشتراکی (کارمزد ۰٪ · {q.isFreeTrial ? `${toPersianDigits(q.quotaLimit)} نوبت هدیه` : q.planTitle})
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-[#FEF3C7] text-[#92400E] font-bold">
                تاریخ عضویت: {business.createdAtJalali || 'ثبت‌شده در سامانه'}
              </span>
            </div>
            {business.mapLat && business.mapLng ? (
              <a
                href={`https://www.google.com/maps?q=${business.mapLat},${business.mapLng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#0057FF] font-extrabold hover:underline pt-1"
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>مشاهده لوکیشن دقیق روی گوگل‌مپ</span>
              </a>
            ) : null}
          </div>
        </div>

        {/* بیوگرافی و معرفی سالن */}
        {business.aboutText || business.shortDescription ? (
          <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] space-y-1">
            <p className="font-extrabold text-[#061138]">معرفی و توضیحات ثبت‌شده توسط سالن:</p>
            <p className="text-[#334155] leading-relaxed">
              {business.aboutText || business.shortDescription}
            </p>
          </div>
        ) : null}

        {/* ۲. خدمات تعریف‌شده توسط سالن */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h4 className="font-extrabold text-[#061138] flex items-center gap-1.5 text-sm">
              <Scissors className="w-4 h-4 text-[#0057FF]" />
              <span>
                خدمات تعریف‌شده در پنل سالن ({toPersianDigits(bizServices.length)} خدمت)
              </span>
            </h4>
          </div>
          {bizServices.length === 0 ? (
            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#64748B]">
              هنوز خدمتی توسط این سالن ثبت نشده است.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-48 overflow-y-auto p-1">
              {bizServices.map((srv) => (
                <div
                  key={srv.id}
                  className="p-3 rounded-xl bg-white border border-[#CBD5E1] flex items-center justify-between gap-2"
                >
                  <div>
                    <p className="font-extrabold text-[#061138]">{srv.title}</p>
                    <p className="text-[11px] text-[#64748B]">
                      دسته: {srv.category} · زمان:{' '}
                      {toPersianDigits(srv.durationMinutes)} دقیقه
                    </p>
                  </div>
                  <span className="font-extrabold text-[#0057FF] tabular-nums shrink-0">
                    {formatPriceToman(srv.priceToman)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ۳. متخصصان و پرسنل تعریف‌شده */}
        <div className="space-y-2">
          <h4 className="font-extrabold text-[#061138] flex items-center gap-1.5 text-sm">
            <Users className="w-4 h-4 text-[#0057FF]" />
            <span>
              متخصصان و پرسنل سالن ({toPersianDigits(bizSpecialists.length)} نفر)
            </span>
          </h4>
          {bizSpecialists.length === 0 ? (
            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#64748B]">
              هنوز متخصصی برای این سالن ثبت نشده است.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {bizSpecialists.map((sp) => (
                <div
                  key={sp.id}
                  className="p-3 rounded-xl bg-white border border-[#CBD5E1] flex items-center justify-between gap-2"
                >
                  <div>
                    <p className="font-extrabold text-[#061138]">{sp.fullName}</p>
                    <p className="text-[11px] text-[#64748B]">{sp.roleTitle}</p>
                  </div>
                  <StatusBadge
                    label={sp.isActive ? 'فعال' : 'غیرفعال'}
                    tone={sp.isActive ? 'success' : 'neutral'}
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ۴. برنامه ساعات کاری */}
        {bizHours.length > 0 ? (
          <div className="space-y-2">
            <h4 className="font-extrabold text-[#061138] flex items-center gap-1.5 text-sm">
              <Clock className="w-4 h-4 text-[#0057FF]" />
              <span>برنامه ساعات کاری سالن</span>
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {bizHours.map((wh) => (
                <div
                  key={wh.dayName}
                  className={`p-2.5 rounded-xl border text-center ${
                    !wh.isOpen
                      ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                      : 'bg-[#F8FAFC] border-[#CBD5E1] text-[#061138]'
                  }`}
                >
                  <p className="font-extrabold">{wh.dayName}</p>
                  <p className="text-[11px] mt-0.5 tabular-nums">
                    {!wh.isOpen
                      ? 'تعطیل'
                      : `${toPersianDigits(wh.openTime)} تا ${toPersianDigits(wh.closeTime)}`}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : null}
          </>
        ) : null}

        {/* دکمه‌های اقدام مستقیم مدیر کل */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E2E8F0]">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={publicBookingPath}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl bg-[#061138] text-white text-xs font-bold hover:bg-[#0057FF] transition-colors whitespace-nowrap"
            >
              <span>مشاهده پروفایل و صفحه رزرو</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
            <button
              type="button"
              onClick={() => {
                const fullUrl =
                  typeof window !== 'undefined'
                    ? `${window.location.origin}${publicBookingPath}`
                    : publicBookingPath;
                if (navigator.clipboard?.writeText) {
                  void navigator.clipboard.writeText(fullUrl);
                }
                showToast('لینک صفحه رزرو سالن کپی شد.');
              }}
              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold hover:border-[#0057FF] hover:text-[#0057FF] cursor-pointer whitespace-nowrap"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>کپی لینک</span>
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={onClose}>
              بستن پنجره
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                onReject(business.id);
                onClose();
              }}
              className="text-[#EF4444] border-[#FECACA] hover:bg-[#FEF2F2]"
            >
              <X className="w-3.5 h-3.5" />
              <span>رد صلاحیت سالن</span>
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                onApprove(business.id);
                onClose();
              }}
            >
              <Check className="w-3.5 h-3.5" />
              <span>تایید و انتشار سالن</span>
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
};

/** ۱. داشبورد مدیریت کلان (/admin) — مرکز فرماندهی یکپارچه با آمار ۱۰۰٪ تراز و ساختار تب‌بندی‌شده بدون شلوغی */
export const AdminDashboardPage: React.FC = () => {
  const location = useLocation();
  const {
    businesses,
    appointments,
    services,
    specialists,
    workshops,
    paymentOrders,
    paymentConfig,
    settlementRequests,
    supportTickets,
    updateBusinessApproval,
    adminNotifications,
    markAdminNotificationRead,
    clearAllAdminNotifications,
    syncAdminLiveNow,
    lastSyncedAtIso,
    isLoadingInitialData,
    dataMode,
    showToast,
  } = usePrototypeData();

  const [analyticsMetric, setAnalyticsMetric] =
    useState<AdminAnalyticsMetric>('bookings');
  const [isNotifExpanded, setIsNotifExpanded] = useState(() =>
    adminNotifications.some(
      (n) => !n.isRead && (n.type === 'NEW_BUSINESS' || n.type === 'NEW_BOOKING')
    )
  );
  const [pushStatus, setPushStatus] = useState<AdminWebPushStatus | null>(null);
  const [isPushBusy, setIsPushBusy] = useState(false);
  const [bookingSearch, setBookingSearch] = useState('');
  const [bookingStatusFilter, setBookingStatusFilter] = useState<
    'ALL' | AppointmentStatus
  >('ALL');
  const [bookingsPage, setBookingsPage] = useState(1);
  const [financialFilter, setFinancialFilter] =
    useState<FinancialDossierFilter>('ALL');
  const [isManualSyncing, setIsManualSyncing] = useState(false);
  const [inspectingBusiness, setInspectingBusiness] =
    useState<BusinessItem | null>(null);
  const [inspectingTab, setInspectingTab] =
    useState<BusinessInspectTab>('overview');

  useEffect(() => {
    void syncAdminLiveNow();
    void getAdminWebPushStatus(dataMode).then(setPushStatus);
  }, []);

  // منبع واحد و قطعی تمامی شاخص‌های کلان و پرونده مالی کسب‌وکارها
  const platformSummary = computePlatformAdminSummary({
    businesses,
    appointments,
    services,
    settlementRequests,
    paymentOrders,
    commissionConfig: paymentConfig,
  });

  const realBusinesses = platformSummary.realBusinesses;
  const relevantNotifications = adminNotifications.filter(
    (n) => n.type === 'NEW_BUSINESS' || n.type === 'NEW_BOOKING'
  );
  const unreadNotifications = relevantNotifications.filter((n) => !n.isRead);
  const visibleNotifications =
    unreadNotifications.length > 0
      ? unreadNotifications
      : relevantNotifications.slice(0, 8);

  // تجمیع دقیق شاخص‌های مدیریتی و رادار اقدامات فوری
  const dossierInputs = platformSummary.businessDossiers.map((d) => {
    const q = resolveBusinessSubscriptionQuotaStatus({
      business: d.business,
      appointments: d.bookings,
    });
    return {
      business: d.business,
      bookingsCount: d.bookingsCount,
      cancelledBookingsCount: d.cancelledBookingsCount,
      totalServiceToman: d.totalServiceToman,
      totalDepositCollectedToman: d.totalDepositCollectedToman,
      netPayableToman: d.netPayableToman,
      isQuotaExhausted: q.isQuotaExhausted,
    };
  });

  const executiveMetrics = buildAdminExecutiveMetrics({
    dossiers: dossierInputs,
    supportTickets,
    pendingOrdersCount: platformSummary.pendingOrdersCount,
    unreadNotificationsCount: unreadNotifications.length,
  });

  const resolveInitialTab = (): Exclude<AdminExecutiveTab, 'approval'> => {
    const params = new URLSearchParams(location.search);
    const qTab = params.get('tab');
    if (qTab === 'bookings' || qTab === 'analytics' || qTab === 'financial') {
      return qTab;
    }
    return 'financial';
  };

  const [activeTab, setActiveTab] = useState<Exclude<AdminExecutiveTab, 'approval'>>(
    resolveInitialTab
  );

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const qTab = params.get('tab');
    if (qTab === 'bookings' || qTab === 'analytics' || qTab === 'financial') {
      setActiveTab(qTab);
    }
  }, [location.search]);

  // بازگردانی صفحه دفتر نوبت‌ها به ۱ هنگام تغییر فیلتر یا جست‌وجو
  useEffect(() => {
    setBookingsPage(1);
  }, [bookingSearch, bookingStatusFilter]);

  const handleSelectTab = (tab: Exclude<AdminExecutiveTab, 'approval'>) => {
    setActiveTab(tab);
  };

  const handleEnablePhonePush = async () => {
    setIsPushBusy(true);
    try {
      const res = await enableAdminWebPush(dataMode);
      setPushStatus(res.status);
      showToast(res.message, res.ok ? 'success' : 'warning');
    } finally {
      setIsPushBusy(false);
    }
  };

  const handleDisablePhonePush = async () => {
    setIsPushBusy(true);
    try {
      const res = await disableAdminWebPush(dataMode);
      setPushStatus(res.status);
      showToast(res.message, 'info');
    } finally {
      setIsPushBusy(false);
    }
  };

  const handleSendTestPush = async () => {
    setIsPushBusy(true);
    try {
      const res = await sendAdminTestPush(dataMode);
      showToast(res.message, res.ok ? 'success' : 'warning');
    } finally {
      setIsPushBusy(false);
    }
  };

  const handleHeaderInstantSync = async () => {
    setIsManualSyncing(true);
    try {
      let recoveredCount = 0;
      let sessionUnauthorized = false;
      const token = getSavedSessionToken();
      if (dataMode === 'real') {
        try {
          const recRes = await fetch('/api/v1/payments/zibal/reconcile-pending', {
            method: 'POST',
            credentials: 'include',
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({}),
          });
          if (recRes.status === 401) {
            sessionUnauthorized = true;
          } else if (recRes.ok) {
            const recData = (await recRes.json()) as { recoveredCount?: number };
            recoveredCount = Number(recData?.recoveredCount || 0);
          }
        } catch {
          // ignore transient reconcile network issue and proceed with live DB sync
        }
      }
      await syncAdminLiveNow();
      if (sessionUnauthorized) {
        showToast(
          'برای دریافت داده‌های زنده و بازیابی تراکنش‌های زیبال، لطفاً مجدداً وارد حساب مدیریت شوید.',
          'warning'
        );
      } else {
        showToast(
          recoveredCount > 0
            ? `${toPersianDigits(recoveredCount)} تراکنش معلق زیبال بازیابی و تمامی آمار سامانه همگام‌سازی شد.`
            : 'تمامی آمار کسب‌وکارها، نوبت‌ها، بیعانه‌ها و تسویه‌ها به‌روزرسانی شد.'
        );
      }
    } finally {
      setIsManualSyncing(false);
    }
  };

  const lastSyncTimeLabel = lastSyncedAtIso
    ? new Date(lastSyncedAtIso).toLocaleTimeString('fa-IR', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : null;

  // دفتر زنده نوبت‌ها: مستقیماً از نوبت‌های تراز‌شده platformSummary (بدون هیچ اختلاف عددی با KPIها)
  const serviceById = new Map(services.map((s) => [s.id, s]));
  const canonicalBookingRows = platformSummary.businessDossiers.flatMap((d) =>
    [...d.bookings, ...d.cancelledBookings].map((apt) => ({
      apt,
      biz: d.business,
      breakdown: resolveAppointmentFinancialBreakdown({
        appointment: apt,
        business: d.business,
        service: apt.serviceId ? serviceById.get(apt.serviceId) : undefined,
        commissionConfig: paymentConfig,
      }),
    }))
  );

  const filteredBookingRows = filterAndSortAdminBookings(canonicalBookingRows, {
    query: bookingSearch,
    status: bookingStatusFilter,
  });

  const BOOKINGS_PAGE_SIZE = 15;
  const totalBookingsPages = Math.max(
    1,
    Math.ceil(filteredBookingRows.length / BOOKINGS_PAGE_SIZE)
  );
  const paginatedBookingRows = filteredBookingRows.slice(
    (bookingsPage - 1) * BOOKINGS_PAGE_SIZE,
    bookingsPage * BOOKINGS_PAGE_SIZE
  );

  const rankedAnalytics = rankAdminDossiersByMetric(
    platformSummary.businessDossiers,
    analyticsMetric,
    8
  );

  // تفکیک نوع کسب‌وکارها، شهرها، وضعیت اشتراک و ورکشاپ‌ها برای نمای به‌روز
  const salonsCount = realBusinesses.filter(
    (b) => b.type !== BusinessType.IndependentSpecialist
  ).length;
  const specialistsCount = realBusinesses.filter(
    (b) => b.type === BusinessType.IndependentSpecialist
  ).length;
  const activeCitiesBreakdown = extractActiveCitiesWithCounts(realBusinesses);
  const topCities = activeCitiesBreakdown.slice(0, 6);
  const paidPlansCount = platformSummary.businessDossiers.filter((d) => {
    const q = resolveBusinessSubscriptionQuotaStatus({
      business: d.business,
      appointments: d.bookings,
    });
    return Boolean(q.activePackage);
  }).length;
  const freeTrialCount = Math.max(0, realBusinesses.length - paidPlansCount);
  const realBizIdSet = new Set(realBusinesses.map((b) => b.id));
  const realWorkshops = workshops.filter((w) => realBizIdSet.has(w.businessId));
  const onlineWorkshopsCount = realWorkshops.filter((w) => w.mode === 'ONLINE').length;
  const inPersonWorkshopsCount = realWorkshops.filter((w) => w.mode === 'IN_PERSON').length;
  const hybridWorkshopsCount = realWorkshops.filter((w) => w.mode === 'HYBRID').length;

  const statusBadgeMap: Record<
    AppointmentStatus,
    { label: string; tone: 'warning' | 'success' | 'primary' | 'danger' | 'neutral' }
  > = {
    [AppointmentStatus.Pending]: { label: 'در انتظار تایید', tone: 'warning' },
    [AppointmentStatus.Confirmed]: { label: 'تاییدشده', tone: 'primary' },
    [AppointmentStatus.Completed]: { label: 'انجام‌شده', tone: 'success' },
    [AppointmentStatus.Cancelled]: { label: 'لغوشده', tone: 'danger' },
    [AppointmentStatus.NoShow]: { label: 'عدم حضور', tone: 'neutral' },
  };

  return (
    <div className="space-y-5">
      {/* ۱. نوار عنوان و کنترل‌های همگام‌سازی زنده */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-slate-200">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>مدیریت کلان پلتفرم</span>
            {lastSyncTimeLabel ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  آخرین به‌روزرسانی {lastSyncTimeLabel}
                </span>
              </>
            ) : null}
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#061138] tracking-tight">
            نمای کلی و مدیریت عملیات
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleHeaderInstantSync()}
            disabled={isManualSyncing || isLoadingInitialData}
            className="inline-flex items-center justify-center gap-1.5 h-10 px-3.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-[#061138] hover:border-[#0057FF] hover:text-[#0057FF] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${
                isManualSyncing || isLoadingInitialData ? 'animate-spin' : ''
              }`}
            />
            <span>{isManualSyncing ? 'در حال همگام‌سازی...' : 'بروزرسانی زنده'}</span>
          </button>
          <Link
            to="/admin/payments"
            className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-[#0057FF] text-white text-xs font-bold hover:bg-[#0046CC] transition-colors whitespace-nowrap shrink-0"
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>تسویه پایا</span>
          </Link>
        </div>
      </div>

      {/* ۲. نوار اعلان‌های ثبت کسب‌وکار و رزروها + اتصال اعلان مستقیم گوشی */}
      <div
        className={`rounded-2xl border p-3.5 sm:px-4 sm:py-3 space-y-3 transition-colors ${
          unreadNotifications.length > 0
            ? 'border-amber-200 bg-amber-50/70'
            : 'border-slate-200 bg-white'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-2.5">
          <div className="flex items-start sm:items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2.5 sm:gap-2 min-w-0">
              <span
                className={`w-8 h-8 sm:w-auto sm:h-auto rounded-xl sm:rounded-none flex items-center justify-center shrink-0 ${
                  unreadNotifications.length > 0
                    ? 'bg-amber-100 text-amber-600 sm:bg-transparent'
                    : 'bg-[#EFF6FF] text-[#0057FF] sm:bg-transparent'
                }`}
              >
                {unreadNotifications.length > 0 ? (
                  <BellRing className="w-4 h-4 shrink-0" />
                ) : (
                  <Bell className="w-4 h-4 shrink-0" />
                )}
              </span>
              <span className="text-xs sm:text-sm font-extrabold sm:font-bold text-[#061138] leading-snug tabular-nums">
                {unreadNotifications.length > 0
                  ? `${toPersianDigits(unreadNotifications.length)} اعلان جدید (ثبت کسب‌وکار و رزرو)`
                  : 'اعلان‌های ثبت کسب‌وکار و رزروها'}
              </span>
            </div>

            {pushStatus?.isSubscribedOnDevice ? (
              <span className="inline-flex items-center gap-1 px-2 py-1 sm:py-0.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-700 shrink-0 whitespace-nowrap">
                <Smartphone className="w-3 h-3 shrink-0" />
                <span>اعلان گوشی فعال</span>
              </span>
            ) : null}
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2 w-full sm:w-auto">
            {pushStatus?.isSubscribedOnDevice ? (
              <>
                <button
                  type="button"
                  disabled={isPushBusy}
                  onClick={() => void handleSendTestPush()}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[38px] sm:min-h-0 px-2.5 py-1.5 rounded-xl sm:rounded-lg bg-white border border-emerald-200 text-[11px] sm:text-xs font-bold text-emerald-700 hover:bg-emerald-50 transition-colors disabled:opacity-60 whitespace-nowrap cursor-pointer"
                >
                  <BellRing className="w-3.5 h-3.5 shrink-0" />
                  <span>تست اعلان گوشی</span>
                </button>
                <button
                  type="button"
                  disabled={isPushBusy}
                  onClick={() => void handleDisablePhonePush()}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[38px] sm:min-h-0 px-2.5 py-1.5 rounded-xl sm:rounded-lg border border-slate-200 bg-white text-[11px] sm:text-xs font-semibold text-slate-600 hover:text-rose-600 hover:border-rose-200 transition-colors disabled:opacity-60 whitespace-nowrap cursor-pointer"
                >
                  <span>قطع اعلان گوشی</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={isPushBusy}
                onClick={() => void handleEnablePhonePush()}
                className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 min-h-[38px] sm:min-h-0 px-3 py-1.5 rounded-xl sm:rounded-lg bg-[#0057FF] text-white text-xs font-bold hover:bg-[#0046CC] transition-colors disabled:opacity-60 whitespace-nowrap cursor-pointer"
              >
                <Smartphone className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isPushBusy ? 'در حال فعال‌سازی...' : 'دریافت اعلان روی گوشی'}
                </span>
              </button>
            )}

            {visibleNotifications.length > 0 ? (
              <button
                type="button"
                onClick={() => setIsNotifExpanded((prev) => !prev)}
                className={`${
                  unreadNotifications.length === 0 ? 'col-span-2 sm:col-span-1' : ''
                } inline-flex items-center justify-center gap-1 min-h-[38px] sm:min-h-0 px-2.5 py-1.5 rounded-xl sm:rounded-lg bg-white border border-slate-200 text-[11px] sm:text-xs font-bold text-[#061138] hover:border-[#0057FF] transition-colors whitespace-nowrap cursor-pointer`}
              >
                {isNotifExpanded ? (
                  <>
                    <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                    <span>بستن فهرست</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {unreadNotifications.length > 0
                        ? 'مشاهده اعلان‌ها'
                        : `تاریخچه اخیر (${toPersianDigits(visibleNotifications.length)})`}
                    </span>
                  </>
                )}
              </button>
            ) : null}

            {unreadNotifications.length > 0 ? (
              <button
                type="button"
                onClick={clearAllAdminNotifications}
                className="inline-flex items-center justify-center gap-1 min-h-[38px] sm:min-h-0 px-2.5 py-1.5 rounded-xl sm:rounded-lg border border-amber-200/80 sm:border-transparent bg-amber-100/70 sm:bg-transparent text-[11px] sm:text-xs font-bold text-amber-900 hover:bg-amber-200/50 transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>خواندن همه</span>
              </button>
            ) : null}
          </div>
        </div>

        {pushStatus?.isIosBrowserNeedingInstall ? (
          <p className="text-[11px] leading-relaxed text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
            برای دریافت اعلان پس‌زمینه روی آیفون، از دکمه Share مرورگر Safari گزینه{' '}
            <strong className="text-[#061138]">Add to Home Screen</strong> را بزنید و سپس از آیکون صفحه اصلی «دریافت اعلان روی گوشی» را فعال کنید.
          </p>
        ) : null}

        {isNotifExpanded && visibleNotifications.length > 0 ? (
          <div
            className={`divide-y border-t pt-2.5 sm:pt-2 max-h-[60vh] sm:max-h-72 overflow-y-auto ${
              unreadNotifications.length > 0
                ? 'divide-amber-200/70 border-amber-200/70'
                : 'divide-slate-100 border-slate-200'
            }`}
          >
            {visibleNotifications.map((notif) => {
              const targetBiz = notif.businessId
                ? businesses.find((b) => b.id === notif.businessId) || null
                : null;
              const isBookingNotif = notif.type === 'NEW_BOOKING';

              return (
                <div
                  key={notif.id}
                  className={`py-3 sm:py-2.5 first:pt-1 last:pb-0.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 text-xs ${
                    notif.isRead ? 'opacity-75' : ''
                  }`}
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex items-center justify-between sm:justify-start gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold ${
                            isBookingNotif
                              ? 'bg-blue-50 text-[#0057FF]'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {isBookingNotif ? 'رزرو جدید' : 'ثبت کسب‌وکار'}
                        </span>
                        <span className="text-[11px] text-slate-500 tabular-nums">
                          {notif.createdAtJalali}
                        </span>
                      </div>

                      {!notif.isRead ? (
                        <button
                          type="button"
                          onClick={() => markAdminNotificationRead(notif.id)}
                          aria-label="بستن اعلان"
                          className="sm:hidden p-1.5 -m-1 rounded-lg text-slate-500 hover:text-[#061138] hover:bg-amber-200/50 cursor-pointer shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      ) : null}
                    </div>

                    <p className="text-[13px] sm:text-xs font-extrabold text-[#061138] leading-snug">
                      {notif.title}
                    </p>
                    <p className="text-[11px] sm:text-xs text-slate-600 leading-relaxed break-words">
                      {notif.message || `${notif.ownerName} · ${notif.ownerPhone}`}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 w-full sm:w-auto sm:shrink-0">
                    {isBookingNotif ? (
                      <button
                        type="button"
                        onClick={() => {
                          handleSelectTab('bookings');
                          if (!notif.isRead) {
                            markAdminNotificationRead(notif.id);
                          }
                        }}
                        className="w-full sm:w-auto inline-flex items-center justify-center min-h-[36px] sm:min-h-0 px-3 py-1.5 rounded-xl sm:rounded-lg border border-slate-300 bg-white text-[#061138] font-bold hover:border-[#0057FF] hover:text-[#0057FF] transition-colors whitespace-nowrap cursor-pointer"
                      >
                        مشاهده در دفتر نوبت‌ها
                      </button>
                    ) : (
                      <>
                        {targetBiz ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setInspectingBusiness(targetBiz)}
                            className="flex-1 sm:flex-none justify-center min-h-[36px] sm:min-h-0"
                          >
                            پرونده
                          </Button>
                        ) : null}
                        <Link
                          to="/admin/businesses"
                          onClick={() => {
                            if (!notif.isRead) {
                              markAdminNotificationRead(notif.id);
                            }
                          }}
                          className="flex-1 sm:flex-none inline-flex items-center justify-center min-h-[36px] sm:min-h-0 px-3 py-1.5 rounded-xl sm:rounded-lg bg-[#061138] text-white font-bold hover:bg-[#0057FF] transition-colors whitespace-nowrap"
                        >
                          عملیات در کسب‌وکارها
                        </Link>
                      </>
                    )}

                    {!notif.isRead ? (
                      <button
                        type="button"
                        onClick={() => markAdminNotificationRead(notif.id)}
                        aria-label="بستن اعلان"
                        className="hidden sm:inline-flex p-1.5 rounded-lg text-slate-500 hover:text-[#061138] hover:bg-amber-200/50 cursor-pointer shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}
      </div>

      {/* ۳. نوار شاخص‌های کلیدی ۴ ستونی (به‌روزشده و تعاملی با پرش مستقیم به بخش مرتبط) */}
      <div className="rounded-2xl bg-slate-200 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-px overflow-hidden">
        {/* شاخص ۱: کسب‌وکارهای ثبت‌شده و فعال */}
        <Link
          to="/admin/businesses"
          className="group bg-white p-4 sm:p-5 space-y-2 hover:bg-slate-50/80 transition-colors flex flex-col justify-between"
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500 group-hover:text-[#061138] transition-colors">
                کسب‌وکارهای فعال
              </span>
              <Building2 className="w-4 h-4 text-slate-400 group-hover:text-[#0057FF] transition-colors shrink-0" />
            </div>
            <p className="text-xl xl:text-[22px] font-extrabold text-[#061138] tabular-nums whitespace-nowrap">
              <AnimatedNumber value={executiveMetrics.totalBusinessesCount} />{' '}
              <span className="text-xs font-semibold text-slate-500">
                در {toPersianDigits(activeCitiesBreakdown.length)} شهر
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-slate-500 tabular-nums pt-1 border-t border-slate-100">
            <span>{toPersianDigits(salonsCount)} سالن و کلینیک</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>{toPersianDigits(specialistsCount)} متخصص</span>
          </div>
        </Link>

        {/* شاخص ۲: نوبت‌های واقعی سامانه */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => handleSelectTab('bookings')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleSelectTab('bookings');
            }
          }}
          className="group bg-white p-4 sm:p-5 space-y-2 hover:bg-blue-50/35 transition-colors cursor-pointer flex flex-col justify-between text-right"
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <span className="text-xs font-semibold text-slate-500 group-hover:text-[#0057FF] transition-colors">
                  نوبت‌های فعال سامانه
                </span>
                <div
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(e) => e.stopPropagation()}
                >
                  <ClickPopover
                    iconOnly
                    tone="slate"
                    align="right"
                    title="تفکیک وضعیت نوبت‌های واقعی"
                  >
                    <p>در انتظار تایید سالن: <strong>{toPersianDigits(platformSummary.pendingBookings)} نوبت</strong></p>
                    <p>تاییدشده: <strong>{toPersianDigits(platformSummary.confirmedBookings)} نوبت</strong></p>
                    <p>انجام‌شده: <strong>{toPersianDigits(platformSummary.completedBookings)} نوبت</strong></p>
                    <p className="text-slate-500">لغوشده: <strong>{toPersianDigits(platformSummary.cancelledBookings)} نوبت</strong></p>
                  </ClickPopover>
                </div>
              </div>
              <span className="w-7 h-7 rounded-lg bg-slate-100 group-hover:bg-[#0057FF]/10 flex items-center justify-center shrink-0 transition-colors">
                <Layers className="w-3.5 h-3.5 text-slate-500 group-hover:text-[#0057FF] transition-colors" />
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-xl xl:text-[22px] font-extrabold text-[#061138] tabular-nums whitespace-nowrap">
                <AnimatedNumber value={platformSummary.totalBookings} />{' '}
                <span className="text-xs font-semibold text-slate-500">نوبت</span>
              </p>
              <span className="text-[11px] font-bold text-[#0057FF] opacity-85 group-hover:opacity-100 inline-flex items-center gap-0.5 whitespace-nowrap">
                <span>دفتر نوبت</span>
                <ArrowUpLeft className="w-3 h-3" />
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-slate-500 tabular-nums pt-1 border-t border-slate-100">
            <span>حجم: <strong className="text-slate-700">{formatPriceToman(platformSummary.totalServiceVolumeToman)}</strong></span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className={platformSummary.pendingBookings > 0 ? 'font-bold text-amber-700' : ''}>
              {toPersianDigits(platformSummary.pendingBookings)} منتظر
            </span>
            {platformSummary.cancelledBookings > 0 ? (
              <>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span>{toPersianDigits(platformSummary.cancelledBookings)} لغو</span>
              </>
            ) : null}
          </div>
        </div>

        {/* شاخص ۳: مانده تسویه شبا با کسب‌وکارها */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => {
            setFinancialFilter(
              executiveMetrics.payableBusinessesCount > 0 ? 'PAYABLE' : 'ALL'
            );
            handleSelectTab('financial');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setFinancialFilter(
                executiveMetrics.payableBusinessesCount > 0 ? 'PAYABLE' : 'ALL'
              );
              handleSelectTab('financial');
            }
          }}
          className="group bg-white p-4 sm:p-5 space-y-2 hover:bg-emerald-50/35 transition-colors cursor-pointer flex flex-col justify-between text-right"
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <span className="text-xs font-semibold text-slate-500 group-hover:text-emerald-700 transition-colors">
                  مانده تسویه شبا (کارمزد ۰٪)
                </span>
                <div
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(e) => e.stopPropagation()}
                >
                  <ClickPopover
                    iconOnly
                    tone="emerald"
                    align="left"
                    wide
                    title="تراز دقیق بیعانه‌ها و تسویه شبا"
                  >
                    <p>
                      <strong>کل بیعانه ورودی درگاه (فعال + لغو):</strong>{' '}
                      {formatPriceToman(platformSummary.totalGatewayDepositsReceivedToman)}
                    </p>
                    <p>
                      <strong>بیعانه نوبت‌های فعال:</strong>{' '}
                      {formatPriceToman(platformSummary.totalOnlineDepositsToman)}
                    </p>
                    {platformSummary.cancelledDepositsCollectedToman > 0 ? (
                      <p className="text-amber-800">
                        <strong>بازگشت به کیف پول مشتریان (لغو):</strong>{' '}
                        {formatPriceToman(platformSummary.cancelledRefundedToWalletToman)}
                        {platformSummary.cancelledPenaltyForSalonToman > 0
                          ? ` · جریمه سالن: ${formatPriceToman(platformSummary.cancelledPenaltyForSalonToman)}`
                          : ''}
                      </p>
                    ) : null}
                    <p>
                      <strong>واریزشده قبلی به سالن‌ها:</strong>{' '}
                      {formatPriceToman(platformSummary.totalPaidSettlementsToman)}
                    </p>
                    <p className="pt-1 border-t border-slate-200 font-bold text-emerald-700">
                      مانده قابل تسویه: {formatPriceToman(platformSummary.totalPendingPayableToman)}
                    </p>
                  </ClickPopover>
                </div>
              </div>
              <Wallet className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 transition-colors shrink-0" />
            </div>
            <p className="text-xl xl:text-[22px] font-extrabold text-emerald-700 tabular-nums whitespace-nowrap">
              {toPersianDigits(platformSummary.totalPendingPayableToman.toLocaleString('en-US'))}{' '}
              <span className="text-xs font-semibold text-slate-500">تومان</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-slate-500 tabular-nums pt-1 border-t border-slate-100">
            <span className={executiveMetrics.payableBusinessesCount > 0 ? 'font-semibold text-slate-700' : ''}>
              {toPersianDigits(executiveMetrics.payableBusinessesCount)} مرکز آماده تسویه
            </span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>واریز: {formatPriceToman(platformSummary.totalPaidSettlementsToman)}</span>
          </div>
        </div>

        {/* شاخص ۴: درآمد خالص پلتفرم و گردش کل آنلاین */}
        <Link
          to="/admin/subscriptions"
          className="group bg-white p-4 sm:p-5 space-y-2 hover:bg-blue-50/35 transition-colors flex flex-col justify-between"
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500 group-hover:text-[#0057FF] transition-colors">
                درآمد خالص پلتفرم
              </span>
              <CreditCard className="w-4 h-4 text-slate-400 group-hover:text-[#0057FF] transition-colors shrink-0" />
            </div>
            <p className="text-xl xl:text-[22px] font-extrabold text-[#0057FF] tabular-nums whitespace-nowrap">
              {toPersianDigits(platformSummary.platformNetRevenueToman.toLocaleString('en-US'))}{' '}
              <span className="text-xs font-semibold text-slate-500">تومان</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-slate-500 tabular-nums pt-1 border-t border-slate-100">
            <span>{toPersianDigits(paidPlansCount)} پولی</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>{toPersianDigits(freeTrialCount)} هدیه</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>{toPersianDigits(realWorkshops.length)} دوره</span>
          </div>
        </Link>
      </div>

      {/* ۴. رادار اولویت‌های فوری مدیر کل — دسترسی یک‌کلیکی به بخش‌های عملیاتی */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Link
          to="/admin/businesses"
          className="text-right p-3.5 rounded-xl border bg-white border-slate-200 hover:border-[#0057FF] transition-colors flex items-center justify-between gap-2"
        >
          <div className="space-y-0.5 min-w-0">
            <span className="text-[11px] font-semibold text-slate-500 block truncate">
              مدیریت کسب‌وکارها و پروفایل
            </span>
            <strong className="text-sm font-extrabold text-[#061138] tabular-nums block">
              {toPersianDigits(executiveMetrics.totalBusinessesCount)} مرکز در {toPersianDigits(activeCitiesBreakdown.length)} شهر
            </strong>
          </div>
          <ArrowUpLeft className="w-4 h-4 text-slate-400 shrink-0" />
        </Link>

        <Link
          to={
            executiveMetrics.pendingOrdersCount > 0
              ? '/admin/payments?tab=orders'
              : '/admin/payments'
          }
          className={`text-right p-3.5 rounded-xl border transition-colors flex items-center justify-between gap-2 ${
            executiveMetrics.pendingOrdersCount > 0
              ? 'bg-blue-50/50 border-blue-200 hover:border-[#0057FF]'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="space-y-0.5 min-w-0">
            <span className="text-[11px] font-semibold text-slate-500 block truncate">
              سفارش‌های مالی معلق
            </span>
            <strong
              className={`text-sm font-extrabold tabular-nums block ${
                executiveMetrics.pendingOrdersCount > 0
                  ? 'text-[#0057FF]'
                  : 'text-[#061138]'
              }`}
            >
              {toPersianDigits(executiveMetrics.pendingOrdersCount)} فیش / اشتراک
            </strong>
          </div>
          <ArrowUpLeft className="w-4 h-4 text-slate-400 shrink-0" />
        </Link>

        <Link
          to="/admin/support"
          className={`text-right p-3.5 rounded-xl border transition-colors flex items-center justify-between gap-2 ${
            executiveMetrics.openSupportTicketsCount > 0
              ? 'bg-rose-50/50 border-rose-200 hover:border-rose-400'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="space-y-0.5 min-w-0">
            <span className="text-[11px] font-semibold text-slate-500 block truncate">
              تیکت‌های باز پشتیبانی
            </span>
            <strong
              className={`text-sm font-extrabold tabular-nums block ${
                executiveMetrics.openSupportTicketsCount > 0
                  ? 'text-rose-700'
                  : 'text-[#061138]'
              }`}
            >
              {toPersianDigits(executiveMetrics.openSupportTicketsCount)} تیکت باز
            </strong>
          </div>
          <ArrowUpLeft className="w-4 h-4 text-slate-400 shrink-0" />
        </Link>

        <Link
          to="/admin/subscriptions"
          className={`text-right p-3.5 rounded-xl border transition-colors flex items-center justify-between gap-2 ${
            executiveMetrics.quotaExhaustedBusinessesCount > 0
              ? 'bg-amber-50/60 border-amber-200 hover:border-amber-400'
              : 'bg-white border-slate-200 hover:border-[#0057FF]'
          }`}
        >
          <div className="space-y-0.5 min-w-0">
            <span className="text-[11px] font-semibold text-slate-500 block truncate">
              اشتراک‌ها و هدیه شروع
            </span>
            <strong className="text-sm font-extrabold text-[#061138] tabular-nums block truncate">
              {toPersianDigits(paidPlansCount)} پولی · {toPersianDigits(freeTrialCount)} هدیه
              {executiveMetrics.quotaExhaustedBusinessesCount > 0
                ? ` (${toPersianDigits(executiveMetrics.quotaExhaustedBusinessesCount)} تکمیل)`
                : ''}
            </strong>
          </div>
          <ArrowUpLeft className="w-4 h-4 text-slate-400 shrink-0" />
        </Link>
      </div>

      {/* ۵. فضای کاری یکپارچه با ۳ تب متمرکز (حذف صف تایید کسب‌وکار و تمرکز بر امور مالی، نوبت‌ها و تحلیل) */}
      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div
          role="tablist"
          aria-label="بخش‌های مدیریت کلان"
          className="flex items-center gap-1 p-2 border-b border-slate-200 bg-slate-50/70 overflow-x-auto"
        >
          {[
            {
              id: 'financial' as const,
              label: 'پرونده مالی و تسویه شبا',
              count: executiveMetrics.totalBusinessesCount,
            },
            {
              id: 'bookings' as const,
              label: 'دفتر زنده نوبت‌ها',
              count: canonicalBookingRows.length,
            },
            {
              id: 'analytics' as const,
              label: 'تحلیل و مقایسه عملکرد',
              count: null as number | null,
            },
          ].map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => handleSelectTab(tab.id)}
                className={`relative inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums timeto-press ${
                  isSelected
                    ? 'text-[#061138]'
                    : 'text-slate-600 hover:text-[#061138] hover:bg-white/60'
                }`}
              >
                {isSelected ? (
                  <SlidingIndicatorPill
                    layoutGroupId="admin-exec-tabs"
                    className="bg-white shadow-2xs ring-1 ring-slate-200 z-0"
                  />
                ) : null}
                <span className="relative z-10">{tab.label}</span>
                {tab.count !== null ? (
                  <span
                    className={`relative z-10 text-[11px] font-extrabold transition-colors duration-200 ${
                      isSelected ? 'text-[#0057FF]' : 'text-slate-400'
                    }`}
                  >
                    ({toPersianDigits(tab.count)})
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="p-4 sm:p-6">

          {/* تب ۲: پرونده مالی و تسویه شبا با فیلترهای دقیق */}
          {activeTab === 'financial' ? (
            <BusinessFinancialDossierTable
              businesses={realBusinesses}
              onInspectBusiness={(biz, tab) => {
                setInspectingTab(tab || 'overview');
                setInspectingBusiness(biz);
              }}
              initialFilter={financialFilter}
              embedded
            />
          ) : null}

          {/* تب ۳: دفتر زنده نوبت‌های سامانه (جست‌وجوی فارسی/انگلیسی + صفحه‌بندی کامل) */}
          {activeTab === 'bookings' ? (
            <div className="space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-200">
                <div className="space-y-0.5">
                  <h2 className="text-base font-extrabold text-[#061138] tabular-nums">
                    دفتر زنده نوبت‌های سامانه ({toPersianDigits(filteredBookingRows.length)} نوبت)
                  </h2>
                  <p className="text-xs text-slate-500">
                    مرتب‌شده بر اساس جدیدترین ثبت؛ جست‌وجو با ارقام فارسی یا انگلیسی پشتیبانی می‌شود.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-[minmax(220px,1fr)_160px] gap-2 w-full md:w-auto">
                  <Input
                    value={bookingSearch}
                    onChange={(e) => setBookingSearch(e.target.value)}
                    placeholder="نام مشتری، موبایل، سالن یا کد رهگیری..."
                    className="text-xs"
                  />
                  <Select
                    value={bookingStatusFilter}
                    onChange={(e) =>
                      setBookingStatusFilter(e.target.value as 'ALL' | AppointmentStatus)
                    }
                    options={[
                      { value: 'ALL', label: 'همه وضعیت‌ها' },
                      { value: AppointmentStatus.Pending, label: 'در انتظار تایید' },
                      { value: AppointmentStatus.Confirmed, label: 'تاییدشده' },
                      { value: AppointmentStatus.Completed, label: 'انجام‌شده' },
                      { value: AppointmentStatus.Cancelled, label: 'لغوشده' },
                    ]}
                    className="text-xs"
                  />
                </div>
              </div>

              <ResponsiveTable
                keyExtractor={(row) => row.apt.id}
                data={paginatedBookingRows}
                emptyMessage="هیچ نوبتی با این فیلتر یافت نشد."
                columns={[
                  {
                    key: 'customer',
                    header: 'مشتری و کد رهگیری',
                    render: ({ apt }) => (
                      <div className="space-y-0.5 text-xs">
                        <span className="font-extrabold text-[#061138] block">
                          {apt.customerName || 'مشتری تایم تو'}
                        </span>
                        <span
                          dir="ltr"
                          className="font-mono font-semibold text-[#0057FF] tabular-nums block"
                        >
                          {apt.customerPhone || 'ثبت‌نشده'}
                        </span>
                        <span dir="ltr" className="text-[11px] font-mono text-slate-400 block">
                          {apt.referenceCode}
                        </span>
                      </div>
                    ),
                  },
                  {
                    key: 'business',
                    header: 'کسب‌وکار و خدمت',
                    render: ({ biz, apt }) => (
                      <div className="space-y-0.5 text-xs">
                        <button
                          type="button"
                          onClick={() => setInspectingBusiness(biz)}
                          className="font-extrabold text-[#061138] hover:text-[#0057FF] text-right cursor-pointer"
                        >
                          {biz.name}
                        </button>
                        <span className="text-[11px] text-slate-500 block">
                          {apt.serviceTitle} · {apt.specialistName || 'متخصص مجموعه'}
                        </span>
                      </div>
                    ),
                  },
                  {
                    key: 'schedule',
                    header: 'تاریخ و ساعت',
                    render: ({ apt }) => (
                      <div className="space-y-0.5 text-xs tabular-nums">
                        <span className="font-bold text-[#061138] block">
                          {toPersianDigits(apt.dateJalali)}
                        </span>
                        <span className="text-slate-500 block">
                          ساعت {toPersianDigits(apt.timeSlot)}
                        </span>
                      </div>
                    ),
                  },
                  {
                    key: 'finance',
                    header: 'مبلغ و بیعانه',
                    render: ({ apt, biz, breakdown }) => {
                      if (apt.status === AppointmentStatus.Cancelled) {
                        const split = resolveCancelledAppointmentDepositSplit({
                          appointment: apt,
                          business: biz,
                          commissionConfig: paymentConfig,
                        });
                        return (
                          <div className="space-y-0.5 text-xs tabular-nums">
                            <span className="text-slate-400 line-through block">
                              {formatPriceToman(split.servicePriceToman)}
                            </span>
                            <span className="text-amber-800 font-bold block">
                              بیعانه: {formatPriceToman(split.depositPaidToman)}
                            </span>
                            <span className="text-[11px] text-slate-500 block">
                              {split.refundedToWalletToman > 0
                                ? `کیف پول: ${formatPriceToman(split.refundedToWalletToman)}`
                                : 'بدون بازگشت'}
                              {split.penaltyForSalonToman > 0
                                ? ` · جریمه: ${formatPriceToman(split.penaltyForSalonToman)}`
                                : ''}
                            </span>
                          </div>
                        );
                      }
                      return (
                        <div className="space-y-0.5 text-xs tabular-nums">
                          <span className="font-bold text-[#061138] block">
                            کل: {formatPriceToman(breakdown.totalServicePriceToman)}
                          </span>
                          <span className="text-[#0057FF] font-semibold block">
                            بیعانه: {formatPriceToman(breakdown.baseDepositToman)}
                          </span>
                          <span className="text-[11px] text-slate-500 block">
                            حضوری: {formatPriceToman(breakdown.remainingInSalonToman)}
                          </span>
                        </div>
                      );
                    },
                  },
                  {
                    key: 'status',
                    header: 'وضعیت',
                    render: ({ apt }) => {
                      const badge = statusBadgeMap[apt.status] || {
                        label: apt.status,
                        tone: 'neutral' as const,
                      };
                      return <StatusBadge label={badge.label} tone={badge.tone} />;
                    },
                  },
                ]}
              />

              {totalBookingsPages > 1 ? (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <span className="text-xs text-slate-500 tabular-nums">
                    نمایش صفحه {toPersianDigits(bookingsPage)} از {toPersianDigits(totalBookingsPages)}
                  </span>
                  <Pagination
                    currentPage={bookingsPage}
                    totalPages={totalBookingsPages}
                    onPageChange={setBookingsPage}
                  />
                </div>
              ) : null}
            </div>
          ) : null}

          {/* تب ۴: تحلیل و مقایسه رتبه‌بندی‌شده عملکرد کسب‌وکارها */}
          {activeTab === 'analytics' ? (
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-6 items-start">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
                  <div className="space-y-0.5">
                    <h2 className="text-base font-extrabold text-[#061138]">
                      رتبه‌بندی زنده کسب‌وکارها
                    </h2>
                    <p className="text-xs text-slate-500">
                      مرتب‌سازی خودکار بر اساس شاخص انتخابی از داده‌های واقعی سامانه
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100">
                    {[
                      { id: 'bookings' as const, label: 'تعداد رزرو' },
                      { id: 'volume' as const, label: 'حجم خدمات' },
                      { id: 'deposits' as const, label: 'بیعانه آنلاین' },
                      { id: 'payable' as const, label: 'مانده شبا' },
                    ].map((metric) => (
                      <button
                        key={metric.id}
                        type="button"
                        onClick={() => setAnalyticsMetric(metric.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                          analyticsMetric === metric.id
                            ? 'bg-white text-[#061138] shadow-2xs'
                            : 'text-slate-600 hover:text-[#061138]'
                        }`}
                      >
                        {metric.label}
                      </button>
                    ))}
                  </div>
                </div>

                {rankedAnalytics.length === 0 ? (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
                    هنوز کسب‌وکار واقعی برای تحلیل عملکرد ثبت نشده است.
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    {rankedAnalytics.map(({ dossier, value, barPercent }, idx) => (
                      <div key={dossier.business.id} className="space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <button
                            type="button"
                            onClick={() => setInspectingBusiness(dossier.business)}
                            className="font-bold text-[#061138] hover:text-[#0057FF] transition-colors cursor-pointer text-right"
                          >
                            <span className="text-slate-400 font-mono ml-1.5 tabular-nums">
                              {toPersianDigits(idx + 1)}.
                            </span>
                            {dossier.business.name}
                            <span className="text-[11px] font-normal text-slate-500 mr-1.5">
                              · {dossier.business.neighborhood || dossier.business.city}
                            </span>
                          </button>
                          <div className="flex items-center gap-2 tabular-nums">
                            <span className="font-extrabold text-[#061138]">
                              {analyticsMetric === 'bookings'
                                ? `${toPersianDigits(value)} رزرو`
                                : formatPriceToman(value)}
                            </span>
                          </div>
                        </div>
                        <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-200 ${
                              analyticsMetric === 'bookings'
                                ? 'bg-[#061138]'
                                : analyticsMetric === 'volume'
                                  ? 'bg-[#0057FF]'
                                  : analyticsMetric === 'deposits'
                                    ? 'bg-emerald-600'
                                    : 'bg-amber-500'
                            }`}
                            style={{ width: `${barPercent}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* ستون خلاصه ساختاری پلتفرم */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-4 text-xs tabular-nums">
                <h3 className="font-extrabold text-[#061138] text-sm border-b border-slate-200 pb-2">
                  خلاصه ترکیب پلتفرم
                </h3>
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">سالن‌ها و کلینیک‌ها</span>
                    <strong className="text-[#061138]">{toPersianDigits(salonsCount)} مرکز</strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">متخصصان مستقل</span>
                    <strong className="text-[#061138]">{toPersianDigits(specialistsCount)} متخصص</strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">سهمیه تکمیل‌شده (نیاز به تمدید)</span>
                    <strong className={executiveMetrics.quotaExhaustedBusinessesCount > 0 ? 'text-rose-700' : 'text-[#061138]'}>
                      {toPersianDigits(executiveMetrics.quotaExhaustedBusinessesCount)} مرکز
                    </strong>
                  </div>
                </div>

                <div className="space-y-2.5 pt-3 border-t border-slate-200">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">اشتراک پولی فعال</span>
                    <strong className="text-[#0057FF]">{toPersianDigits(paidPlansCount)} مرکز</strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">دوره هدیه شروع</span>
                    <strong className="text-emerald-700">{toPersianDigits(freeTrialCount)} مرکز</strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">در انتظار تایید سالن</span>
                    <strong className="text-amber-700">{toPersianDigits(platformSummary.pendingBookings)} نوبت</strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">تاییدشده</span>
                    <strong className="text-[#0057FF]">{toPersianDigits(platformSummary.confirmedBookings)} نوبت</strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">انجام‌شده</span>
                    <strong className="text-emerald-700">{toPersianDigits(platformSummary.completedBookings)} نوبت</strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">لغوشده</span>
                    <strong className="text-slate-600">{toPersianDigits(platformSummary.cancelledBookings)} نوبت</strong>
                  </div>
                </div>

                {topCities.length > 0 ? (
                  <div className="space-y-2 pt-3 border-t border-slate-200">
                    <h4 className="font-extrabold text-[#061138] flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#0057FF]" />
                      <span>پراکندگی شهرهای فعال ({toPersianDigits(activeCitiesBreakdown.length)} شهر)</span>
                    </h4>
                    <div className="space-y-1.5">
                      {topCities.map((c) => (
                        <div key={c.name} className="flex items-center justify-between">
                          <span className="text-slate-600">{c.name}</span>
                          <strong className="text-[#061138]">{toPersianDigits(c.count)} مرکز</strong>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                <div className="space-y-2 pt-3 border-t border-slate-200">
                  <h4 className="font-extrabold text-[#061138] flex items-center gap-1.5">
                    <GraduationCap className="w-3.5 h-3.5 text-[#0057FF]" />
                    <span>دوره‌ها و ورکشاپ‌ها ({toPersianDigits(realWorkshops.length)})</span>
                  </h4>
                  <div className="grid grid-cols-3 gap-1.5 text-center">
                    <div className="rounded-lg bg-white border border-slate-200 py-1.5">
                      <strong className="block text-[#061138]">{toPersianDigits(onlineWorkshopsCount)}</strong>
                      <span className="text-[10px] text-slate-500">آنلاین</span>
                    </div>
                    <div className="rounded-lg bg-white border border-slate-200 py-1.5">
                      <strong className="block text-[#061138]">{toPersianDigits(inPersonWorkshopsCount)}</strong>
                      <span className="text-[10px] text-slate-500">حضوری</span>
                    </div>
                    <div className="rounded-lg bg-white border border-slate-200 py-1.5">
                      <strong className="block text-[#061138]">{toPersianDigits(hybridWorkshopsCount)}</strong>
                      <span className="text-[10px] text-slate-500">ترکیبی</span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200 space-y-2">
                  <Link
                    to="/admin/subscriptions"
                    className="inline-flex items-center justify-between w-full font-bold text-[#061138] hover:text-[#0057FF]"
                  >
                    <span>مدیریت هدیه شروع و اشتراک‌ها</span>
                    <ArrowUpLeft className="w-3.5 h-3.5" />
                  </Link>
                  <Link
                    to="/admin/reports"
                    className="inline-flex items-center justify-between w-full font-bold text-[#0057FF] hover:underline"
                  >
                    <span>مشاهده گزارش‌های تفصیلی</span>
                    <ArrowUpLeft className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <BusinessFullInspectModal
        business={inspectingBusiness}
        initialTab={inspectingTab}
        onClose={() => setInspectingBusiness(null)}
        onApprove={(id) => updateBusinessApproval(id, 'APPROVED')}
        onReject={(id) => updateBusinessApproval(id, 'REJECTED')}
      />
    </div>
  );
};

/** ۲. مدیریت کسب‌وکارها، زباله‌دان، پیام‌های ارسالی و اشتراک‌ها (/admin/businesses) */
export const AdminBusinessesPage: React.FC = () => {
  const {
    businesses,
    appointments,
    services,
    settlementRequests,
    paymentOrders,
    paymentConfig,
    lastSyncedAtIso,
    isLoadingInitialData,
    updateBusinessApproval,
    permanentlyDeleteBusiness,
    updateBusinessProfile,
    grantBusinessPlanOrAdByAdmin,
    platformBusinessNotices,
    sendPlatformBusinessNotice,
    deletePlatformBusinessNotice,
    syncAdminLiveNow,
    showToast,
  } = usePrototypeData();

  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState<
    'businesses' | 'notices'
  >('businesses');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSyncingBusinesses, setIsSyncingBusinesses] = useState(false);
  const [statusFilter, setStatusFilter] =
    useState<AdminBusinessDirectoryFilter>('ALL');
  const [currentPage, setCurrentPage] = useState(1);

  const [rejectTargetId, setRejectTargetId] = useState<string | null>(null);
  const [permDeleteTargetId, setPermDeleteTargetId] = useState<string | null>(
    null
  );
  // ذخیره صرفاً شناسه برای نمایش همواره به‌روز داده‌های کسب‌وکار داخل مودال بررسی پرونده
  const [inspectingBusinessId, setInspectingBusinessId] = useState<
    string | null
  >(null);

  const [noticeTypeFilter, setNoticeTypeFilter] = useState<
    'ALL' | 'BROADCAST' | 'DIRECT'
  >('ALL');
  const [viewingNotice, setViewingNotice] =
    useState<PlatformBusinessNoticeItem | null>(null);

  // مودال فعال‌سازی اشتراک ۱ ماهه، جایگاه تبلیغاتی یا سفیر برند VIP
  const [grantModalBizId, setGrantModalBizId] = useState<string | null>(null);
  const [grantTargetType, setGrantTargetType] = useState<
    'PLAN' | 'SPONSORED_AD' | 'BOTH' | 'VIP_AMBASSADOR'
  >('PLAN');
  const [grantPlanId, setGrantPlanId] = useState<
    'plan-independent' | 'plan-professional' | 'plan-vip-brand'
  >('plan-professional');
  const [grantPlacement, setGrantPlacement] = useState<
    'SEARCH_TOP' | 'HOME_BANNER' | 'HERO_SPOTLIGHT'
  >('SEARCH_TOP');
  const [grantLabel, setGrantLabel] = useState('پیشنهاد ویژه · رزرو آنلاین');
  const [grantDurationDays, setGrantDurationDays] = useState<number>(30);
  const [grantExtraSms, setGrantExtraSms] = useState<number>(100);
  const [grantIsTrial, setGrantIsTrial] = useState<boolean>(false);
  const [grantSendNotice, setGrantSendNotice] = useState<boolean>(true);

  // مودال ارسال پیام یا اطلاعیه از طرف مدیر کل
  const [noticeModalOpen, setNoticeModalOpen] = useState(false);
  const [noticeTargetBizId, setNoticeTargetBizId] = useState<'ALL' | string>(
    'ALL'
  );
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeMessage, setNoticeMessage] = useState('');

  useEffect(() => {
    void syncAdminLiveNow();
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter]);

  // منبع واحد آمار مالی و نوبت‌ها (۱۰۰٪ تراز با صفحه داشبورد مدیریت کلان)
  const platformSummary = computePlatformAdminSummary({
    businesses,
    appointments,
    services,
    settlementRequests,
    paymentOrders,
    commissionConfig: paymentConfig,
  });

  const dossierByBizId = new Map(
    platformSummary.businessDossiers.map((d) => [d.business.id, d])
  );

  // کسب‌وکارهای واقعی (شامل تاییدشده، در انتظار بررسی و زباله‌دان؛ بدون نمونه‌های نمایشی)
  const realBusinessesAll = businesses.filter(
    (b) =>
      !b.isSampleShowcase &&
      !/^biz-[1-8]$/.test(b.id) &&
      b.slug !== 'royal-golzar'
  );

  const directoryRows = realBusinessesAll.map((b) => {
    const dossier = dossierByBizId.get(b.id);
    const quota = resolveBusinessSubscriptionQuotaStatus({
      business: b,
      appointments: dossier ? dossier.bookings : appointments,
    });
    return {
      business: b,
      dossier,
      quota,
      bookingsCount: dossier?.bookingsCount ?? 0,
      netPayableToman: dossier?.netPayableToman ?? 0,
      isQuotaExhausted: quota.isQuotaExhausted,
    };
  });

  const overview = buildAdminBusinessesOverview(directoryRows);
  const filteredRows = filterAndSortAdminBusinesses(directoryRows, {
    statusFilter,
    query: searchQuery,
  });

  const PAGE_SIZE = 10;
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRows = filteredRows.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const inspectingBusiness = inspectingBusinessId
    ? businesses.find((b) => b.id === inspectingBusinessId) ?? null
    : null;
  const grantModalBiz = grantModalBizId
    ? businesses.find((b) => b.id === grantModalBizId) ?? null
    : null;
  const rejectTargetBiz = rejectTargetId
    ? businesses.find((b) => b.id === rejectTargetId) ?? null
    : null;
  const permDeleteTargetBiz = permDeleteTargetId
    ? businesses.find((b) => b.id === permDeleteTargetId) ?? null
    : null;

  const openGrantModal = (
    biz: BusinessItem,
    defaultMode: 'PLAN' | 'SPONSORED_AD' | 'BOTH' | 'VIP_AMBASSADOR' = 'PLAN'
  ) => {
    const dossier = dossierByBizId.get(biz.id);
    const quota = resolveBusinessSubscriptionQuotaStatus({
      business: biz,
      appointments: dossier ? dossier.bookings : appointments,
    });
    const nextPlanId =
      defaultMode === 'VIP_AMBASSADOR'
        ? 'plan-vip-brand'
        : quota.activePackage?.id || 'plan-professional';
    setGrantModalBizId(biz.id);
    setGrantTargetType(defaultMode);
    setGrantPlanId(nextPlanId);
    setGrantPlacement(
      defaultMode === 'VIP_AMBASSADOR'
        ? 'HERO_SPOTLIGHT'
        : biz.sponsoredPlacement || 'SEARCH_TOP'
    );
    setGrantLabel(
      defaultMode === 'VIP_AMBASSADOR'
        ? 'سالن منتخب و سفیر برند تایم‌تو'
        : biz.sponsoredLabel || 'پیشنهاد ویژه · رزرو آنلاین'
    );
    setGrantDurationDays(defaultMode === 'SPONSORED_AD' ? 14 : 30);
    const matchedPkg = TIMETO_MONTHLY_PACKAGES.find((p) => p.id === nextPlanId);
    setGrantExtraSms(
      defaultMode === 'SPONSORED_AD'
        ? 0
        : matchedPkg?.freeMarketingSmsMonthly ?? 100
    );
    setGrantIsTrial(false);
    setGrantSendNotice(true);
  };

  const handleGrantSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!grantModalBiz) return;
    const isVipSelection =
      grantTargetType === 'VIP_AMBASSADOR' ||
      ((grantTargetType === 'PLAN' || grantTargetType === 'BOTH') &&
        grantPlanId === 'plan-vip-brand');

    grantBusinessPlanOrAdByAdmin({
      businessId: grantModalBiz.id,
      grantType: grantTargetType,
      planId:
        grantTargetType === 'VIP_AMBASSADOR' ? 'plan-vip-brand' : grantPlanId,
      sponsoredPlacement: grantPlacement,
      sponsoredLabel: grantLabel,
      durationDays: Math.max(1, Number(grantDurationDays) || 14),
      bonusSmsCount: Math.max(0, Number(grantExtraSms) || 0),
      isTrialGift: grantIsTrial,
      sendNotice: grantSendNotice,
      isVipPartner: isVipSelection ? true : undefined,
      vipCommissionPercent: isVipSelection ? 0 : undefined,
    });
    setGrantModalBizId(null);
  };

  const openSendNoticeModal = (
    targetId: 'ALL' | string = 'ALL',
    prefillTitle?: string,
    prefillMessage?: string
  ) => {
    setNoticeTargetBizId(targetId);
    const foundBiz = realBusinessesAll.find((b) => b.id === targetId);
    setNoticeTitle(
      prefillTitle ??
        (targetId === 'ALL'
          ? 'اطلاعیه مدیریت پلتفرم تایم‌تو'
          : `پیام مدیریتی ویژه «${foundBiz?.name || 'سالن شما'}»`)
    );
    setNoticeMessage(prefillMessage ?? '');
    setNoticeModalOpen(true);
  };

  const handleSendNoticeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noticeMessage.trim()) {
      showToast('لطفاً متن پیام یا اطلاعیه را وارد کنید.', 'warning');
      return;
    }
    const foundBiz = realBusinessesAll.find((b) => b.id === noticeTargetBizId);
    sendPlatformBusinessNotice({
      targetBusinessId: noticeTargetBizId,
      targetBusinessName: foundBiz?.name,
      title: noticeTitle,
      message: noticeMessage,
    });
    setNoticeModalOpen(false);
    setNoticeMessage('');
  };

  const handleQuickSmsTopUp = (biz: BusinessItem) => {
    const nextSms = (biz.extraSmsBalance ?? 0) + 200;
    updateBusinessProfile(
      biz.id,
      { extraSmsBalance: nextSms },
      { silentToast: true }
    );
    showToast(
      `۲۰۰ پیامک اضافه برای «${biz.name}» شارژ شد (موجودی اضافه: ${toPersianDigits(
        nextSms
      )}).`
    );
  };

  const adminManualNotices = platformBusinessNotices.filter(
    (n) => !String(n.id || '').startsWith('booking-notice-')
  );
  const filteredNotices = adminManualNotices.filter((n) => {
    if (noticeTypeFilter === 'BROADCAST') return n.targetBusinessId === 'ALL';
    if (noticeTypeFilter === 'DIRECT') return n.targetBusinessId !== 'ALL';
    return true;
  });

  const lastSyncTimeLabel = lastSyncedAtIso
    ? new Date(lastSyncedAtIso).toLocaleTimeString('fa-IR', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : null;

  const filterChips: Array<{
    id: AdminBusinessDirectoryFilter;
    label: string;
    count: number;
    tone?: 'default' | 'warning' | 'danger';
  }> = [
    { id: 'ALL', label: 'همه فعال', count: overview.activeDirectoryCount },
    {
      id: 'PENDING_REVIEW',
      label: 'در انتظار تایید',
      count: overview.pendingCount,
      tone: overview.pendingCount > 0 ? 'warning' : 'default',
    },
    { id: 'APPROVED', label: 'تاییدشده', count: overview.approvedCount },
    { id: 'VIP', label: 'سفیران VIP', count: overview.vipCount },
    {
      id: 'MISSING_BANK',
      label: 'بدون شبا',
      count: overview.missingBankCount,
    },
    {
      id: 'REJECTED',
      label: 'زباله‌دان',
      count: overview.rejectedCount,
      tone: 'danger',
    },
  ];

  const getApprovalLabel = (status: ApprovalStatus) => {
    if (status === 'APPROVED') return 'تاییدشده';
    if (status === 'PENDING_REVIEW') return 'در انتظار بررسی';
    return 'رد صلاحیت‌شده';
  };

  return (
    <div className="space-y-5">
      {/* ۱. نوار عنوان یکپارچه (هم‌راستا با داشبورد مدیریت کلان) */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-slate-200">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <Link
              to="/admin"
              className="hover:text-[#0057FF] transition-colors"
            >
              مدیریت کلان پلتفرم
            </Link>
            <span aria-hidden="true">/</span>
            <span className="text-slate-700 font-medium">
              بررسی کسب‌وکارها و پیام‌ها
            </span>
            {lastSyncTimeLabel ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  آخرین به‌روزرسانی {lastSyncTimeLabel}
                </span>
              </>
            ) : null}
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#061138] tracking-tight">
            بررسی کسب‌وکارها و پیام‌های مدیریتی
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={isSyncingBusinesses || isLoadingInitialData}
            onClick={async () => {
              setIsSyncingBusinesses(true);
              try {
                await syncAdminLiveNow();
                showToast('فهرست کسب‌وکارها و آمار زنده همگام‌سازی شد.');
              } finally {
                setIsSyncingBusinesses(false);
              }
            }}
            className="inline-flex items-center justify-center gap-1.5 h-10 px-3.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-[#061138] hover:border-[#0057FF] hover:text-[#0057FF] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${
                isSyncingBusinesses || isLoadingInitialData ? 'animate-spin' : ''
              }`}
            />
            <span>
              {isSyncingBusinesses ? 'در حال دریافت...' : 'بروزرسانی زنده'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => openSendNoticeModal('ALL')}
            className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-[#0057FF] text-white text-xs font-bold hover:bg-[#0046CC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Megaphone className="w-3.5 h-3.5" />
            <span>ارسال پیام / اطلاعیه</span>
          </button>
        </div>
      </div>

      {/* ۲. نوار ۴ شاخص کلیدی یکپارچه (دقیقاً هم‌تراز با KPIهای داشبورد) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 border border-slate-200 rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => {
            setActiveWorkspaceTab('businesses');
            setStatusFilter(
              overview.pendingCount > 0 ? 'PENDING_REVIEW' : 'APPROVED'
            );
          }}
          className="bg-white p-4 sm:p-5 text-right space-y-1.5 hover:bg-slate-50/80 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
            <span>کسب‌وکارهای تاییدشده</span>
            <Building2 className="w-4 h-4 text-slate-400 shrink-0" />
          </div>
          <div className="flex items-baseline gap-1.5 whitespace-nowrap">
            <span className="text-xl xl:text-[22px] font-extrabold text-[#061138] tabular-nums">
              {toPersianDigits(overview.approvedCount)}
            </span>
            <span className="text-xs font-semibold text-slate-500">
              تاییدشده
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums">
            <span
              className={
                overview.pendingCount > 0
                  ? 'font-bold text-amber-700'
                  : 'font-semibold text-emerald-700'
              }
            >
              {overview.pendingCount > 0
                ? `${toPersianDigits(overview.pendingCount)} در انتظار بررسی`
                : 'صف بررسی خالی'}
            </span>
            <span className="text-slate-300">·</span>
            <span className="text-slate-500">
              از {toPersianDigits(overview.activeDirectoryCount)} مرکز فعال
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveWorkspaceTab('businesses');
            setStatusFilter('VIP');
          }}
          className="bg-white p-4 sm:p-5 text-right space-y-1.5 hover:bg-slate-50/80 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
            <span>سفیران VIP و تبلیغات</span>
            <Crown className="w-4 h-4 text-slate-400 shrink-0" />
          </div>
          <div className="flex items-baseline gap-1.5 whitespace-nowrap">
            <span className="text-xl xl:text-[22px] font-extrabold text-[#061138] tabular-nums">
              {toPersianDigits(overview.vipCount)}
            </span>
            <span className="text-xs font-semibold text-slate-500">
              سفیر VIP
            </span>
          </div>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {toPersianDigits(overview.sponsoredActiveCount)} جایگاه تبلیغاتی
            فعال
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveWorkspaceTab('businesses');
            setStatusFilter('MISSING_BANK');
          }}
          className="bg-white p-4 sm:p-5 text-right space-y-1.5 hover:bg-slate-50/80 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
            <span>حساب بانکی و سهمیه</span>
            <Wallet className="w-4 h-4 text-slate-400 shrink-0" />
          </div>
          <div className="flex items-baseline gap-1.5 whitespace-nowrap">
            <span
              className={`text-xl xl:text-[22px] font-extrabold tabular-nums ${
                overview.missingBankCount > 0
                  ? 'text-rose-700'
                  : 'text-emerald-700'
              }`}
            >
              {toPersianDigits(overview.missingBankCount)}
            </span>
            <span className="text-xs font-semibold text-slate-500">
              بدون شبا
            </span>
          </div>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {toPersianDigits(overview.quotaExhaustedCount)} مرکز با سهمیه تکمیل
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            if (overview.rejectedCount > 0) {
              setActiveWorkspaceTab('businesses');
              setStatusFilter('REJECTED');
            } else {
              setActiveWorkspaceTab('notices');
            }
          }}
          className="bg-white p-4 sm:p-5 text-right space-y-1.5 hover:bg-slate-50/80 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
            <span>زباله‌دان و پیام‌ها</span>
            <Megaphone className="w-4 h-4 text-slate-400 shrink-0" />
          </div>
          <div className="flex items-baseline gap-1.5 whitespace-nowrap">
            <span className="text-xl xl:text-[22px] font-extrabold text-[#061138] tabular-nums">
              {toPersianDigits(overview.rejectedCount)}
            </span>
            <span className="text-xs font-semibold text-slate-500">
              رد صلاحیت‌شده
            </span>
          </div>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {toPersianDigits(adminManualNotices.length)} پیام مدیریتی
            ارسالی
          </p>
        </button>
      </div>

      {/* ۳. فضای کاری متمرکز ۲-تبه (فهرست کسب‌وکارها | پیام‌ها و اطلاعیه‌ها) */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        {/* نوار تب‌های اصلی */}
        <div className="px-4 sm:px-5 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50/60">
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="tablist"
            aria-label="بخش‌های مدیریت کسب‌وکارها"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeWorkspaceTab === 'businesses'}
              onClick={() => setActiveWorkspaceTab('businesses')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 ${
                activeWorkspaceTab === 'businesses'
                  ? 'bg-white text-[#0057FF] border border-slate-200 shadow-2xs'
                  : 'text-slate-600 hover:text-[#061138]'
              }`}
            >
              <span>فهرست کسب‌وکارها</span>
              <span className="tabular-nums text-[11px] opacity-80">
                ({toPersianDigits(overview.activeDirectoryCount)})
              </span>
              {overview.pendingCount > 0 ? (
                <span className="text-[11px] font-bold text-amber-700 tabular-nums">
                  · {toPersianDigits(overview.pendingCount)} در انتظار
                </span>
              ) : null}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeWorkspaceTab === 'notices'}
              onClick={() => setActiveWorkspaceTab('notices')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 ${
                activeWorkspaceTab === 'notices'
                  ? 'bg-white text-[#0057FF] border border-slate-200 shadow-2xs'
                  : 'text-slate-600 hover:text-[#061138]'
              }`}
            >
              <span>پیام‌ها و اطلاعیه‌های ارسالی</span>
              <span className="tabular-nums text-[11px] opacity-80">
                ({toPersianDigits(adminManualNotices.length)})
              </span>
            </button>
          </div>

          {activeWorkspaceTab === 'notices' ? (
            <button
              type="button"
              onClick={() => openSendNoticeModal('ALL')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#061138] text-white text-xs font-bold hover:bg-[#0057FF] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>پیام جدید</span>
            </button>
          ) : null}
        </div>

        {/* تب ۱: فهرست کسب‌وکارها */}
        {activeWorkspaceTab === 'businesses' ? (
          <div className="p-4 sm:p-5 space-y-4">
            {/* نوار فیلترها و جست‌وجو در یک ردیف */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {filterChips.map((chip) => {
                  const isActive = statusFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setStatusFilter(chip.id)}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer inline-flex items-center gap-1 ${
                        isActive
                          ? chip.tone === 'danger'
                            ? 'bg-rose-600 text-white'
                            : 'bg-[#061138] text-white'
                          : chip.tone === 'warning'
                            ? 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100/70'
                            : chip.tone === 'danger'
                              ? 'bg-slate-100 text-rose-700 hover:bg-rose-50'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
                      }`}
                    >
                      <span>{chip.label}</span>
                      <span className="tabular-nums opacity-80">
                        ({toPersianDigits(chip.count)})
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full lg:w-60 shrink-0">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="adm-biz-search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="جست‌وجوی سالن، مالک، موبایل یا شهر..."
                  className="w-full h-9 pr-9 pl-8 rounded-xl border border-slate-200 bg-white text-xs text-[#061138] placeholder:text-slate-400 focus:border-[#0057FF] focus:outline-none"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    aria-label="پاک کردن جست‌وجو"
                    onClick={() => setSearchQuery('')}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                ) : null}
              </div>
            </div>

            {statusFilter === 'REJECTED' ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50/70 px-3.5 py-2.5 text-xs text-rose-800 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>
                  کسب‌وکارهای رد صلاحیت‌شده از صفحات عمومی پلتفرم مخفی هستند؛
                  می‌توانید آن‌ها را مجدداً تایید و بازیابی کرده یا برای همیشه
                  حذف کنید.
                </span>
              </div>
            ) : null}

            {filteredRows.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50/60 px-6 py-10 text-center space-y-2">
                <p className="text-sm font-bold text-[#061138]">
                  {statusFilter === 'REJECTED'
                    ? 'زباله‌دان خالی است'
                    : statusFilter === 'PENDING_REVIEW'
                      ? 'هیچ کسب‌وکاری در انتظار بررسی نیست'
                      : 'کسب‌وکاری با این فیلتر یافت نشد'}
                </p>
                <p className="text-xs text-slate-500">
                  {searchQuery
                    ? 'عبارت جست‌وجو را تغییر دهید یا فیلتر وضعیت را روی «همه فعال» قرار دهید.'
                    : 'پس از ثبت‌نام یا تغییر وضعیت کسب‌وکارها، فهرست به‌صورت آنی به‌روز می‌شود.'}
                </p>
                {(searchQuery || statusFilter !== 'ALL') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setStatusFilter('ALL');
                    }}
                    className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-[#0057FF] hover:border-[#0057FF] cursor-pointer"
                  >
                    نمایش همه کسب‌وکارهای فعال
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* جدول دسکتاپ بدون شلوغی و بدون بریدگی افقی */}
                <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-right border-collapse">
                    <thead>
                      <tr className="bg-slate-50/90 border-b border-slate-200 text-[11px] font-bold text-slate-500">
                        <th className="py-2.5 px-3.5">کسب‌وکار و وضعیت</th>
                        <th className="py-2.5 px-3">مالک و حساب بانکی</th>
                        <th className="py-2.5 px-3">اشتراک و سهمیه</th>
                        <th className="py-2.5 px-3">عملکرد و مانده شبا</th>
                        <th className="py-2.5 px-3 w-[256px]">عملیات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {paginatedRows.map((row) => {
                        const b = row.business;
                        const q = row.quota;
                        const hasBank = Boolean(
                          String(b.bankShebaNumber || '').trim() ||
                            String(b.bankCardNumber || '').trim()
                        );
                        const usedPercent =
                          q.quotaLimit > 0
                            ? Math.min(
                                100,
                                Math.round(
                                  (q.usedBookingsCount / q.quotaLimit) * 100
                                )
                              )
                            : 0;
                        const isRejected = b.approvalStatus === 'REJECTED';
                        const isPending = b.approvalStatus === 'PENDING_REVIEW';

                        return (
                          <tr
                            key={b.id}
                            className="hover:bg-slate-50/70 transition-colors align-top"
                          >
                            {/* ۱. کسب‌وکار و وضعیت */}
                            <td className="py-3 px-3.5">
                              <div className="space-y-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <button
                                    type="button"
                                    onClick={() => setInspectingBusinessId(b.id)}
                                    className="font-extrabold text-[#061138] hover:text-[#0057FF] transition-colors text-right cursor-pointer"
                                  >
                                    {b.name}
                                  </button>
                                  {b.isVipPartner && !isRejected ? (
                                    <span className="text-[10px] font-extrabold text-amber-700">
                                      سفیر VIP
                                    </span>
                                  ) : null}
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                                  <span>
                                    {b.type ===
                                    BusinessType.IndependentSpecialist
                                      ? 'متخصص مستقل'
                                      : b.typeLabel || 'سالن / مرکز'}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span>
                                    {b.city}
                                    {b.neighborhood
                                      ? `، ${b.neighborhood}`
                                      : ''}
                                  </span>
                                </div>
                                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                                  <span
                                    className={`font-bold ${
                                      b.approvalStatus === 'APPROVED'
                                        ? 'text-emerald-700'
                                        : isPending
                                          ? 'text-amber-700'
                                          : 'text-rose-700'
                                    }`}
                                  >
                                    {getApprovalLabel(b.approvalStatus)}
                                  </span>
                                  {b.isSponsored &&
                                  Number(b.sponsoredDaysRemaining || 0) > 0 &&
                                  !isRejected ? (
                                    <>
                                      <span className="text-slate-300">·</span>
                                      <span className="text-[#0057FF] font-semibold tabular-nums">
                                        {toPersianDigits(
                                          b.sponsoredDaysRemaining || 0
                                        )}{' '}
                                        روز تبلیغ ویژه
                                      </span>
                                    </>
                                  ) : null}
                                </div>
                              </div>
                            </td>

                            {/* ۲. مالک و حساب بانکی */}
                            <td className="py-3 px-3">
                              <div className="space-y-1">
                                <p className="font-bold text-[#061138]">
                                  {b.ownerName || 'صاحب کسب‌وکار'}
                                </p>
                                <p
                                  dir="ltr"
                                  className="font-mono text-[11px] font-semibold text-slate-700 tabular-nums text-right"
                                >
                                  {b.ownerPhone || b.phoneDisplay}
                                </p>
                                <p
                                  className={`text-[11px] font-semibold ${
                                    hasBank
                                      ? 'text-emerald-700'
                                      : 'text-rose-600'
                                  }`}
                                >
                                  {hasBank
                                    ? 'شبا / کارت ثبت‌شده'
                                    : 'بدون حساب بانکی'}
                                </p>
                              </div>
                            </td>

                            {/* ۳. اشتراک و سهمیه */}
                            <td className="py-3 px-3 min-w-[168px]">
                              <div className="space-y-1.5">
                                <p className="font-bold text-[#061138] truncate max-w-[180px]">
                                  {q.isFreeTrial
                                    ? `هدیه (${toPersianDigits(q.quotaLimit)} نوبت · ${toPersianDigits(q.freeTrialDaysLimit)} روز)`
                                    : q.planTitle}
                                </p>
                                <div className="w-full max-w-[150px] h-1.5 rounded-full bg-slate-100 overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${
                                      q.isQuotaExhausted
                                        ? 'bg-rose-500'
                                        : 'bg-[#0057FF]'
                                    }`}
                                    style={{ width: `${usedPercent}%` }}
                                  />
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums">
                                  <span className="text-slate-600">
                                    {toPersianDigits(q.usedBookingsCount)} /{' '}
                                    {toPersianDigits(q.quotaLimit)}
                                  </span>
                                  <span className="text-slate-300">·</span>
                                  <span
                                    className={
                                      q.isQuotaExhausted
                                        ? 'font-bold text-rose-600'
                                        : 'font-semibold text-emerald-700'
                                    }
                                  >
                                    {q.isQuotaExhausted
                                      ? 'تکمیل‌شده'
                                      : `${toPersianDigits(
                                          q.remainingBookingsCount
                                        )} مانده`}
                                  </span>
                                </div>
                                {(b.extraSmsBalance ?? 0) > 0 ? (
                                  <p className="text-[10px] text-slate-500 tabular-nums">
                                    پیامک اضافه: +
                                    {toPersianDigits(b.extraSmsBalance || 0)}
                                  </p>
                                ) : null}
                              </div>
                            </td>

                            {/* ۴. عملکرد و مانده شبا */}
                            <td className="py-3 px-3 whitespace-nowrap">
                              <div className="space-y-1 tabular-nums">
                                <p className="font-bold text-[#061138]">
                                  {toPersianDigits(row.bookingsCount)} نوبت فعال
                                </p>
                                <p
                                  className={`text-[11px] font-bold ${
                                    row.netPayableToman > 0
                                      ? 'text-emerald-700'
                                      : 'text-slate-500'
                                  }`}
                                >
                                  مانده شبا:{' '}
                                  {formatPriceToman(row.netPayableToman)}
                                </p>
                              </div>
                            </td>

                            {/* ۵. عملیات منظم و یک‌خطی */}
                            <td className="py-3 px-3 w-[256px]">
                              {isRejected ? (
                                <div className="space-y-1.5">
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateBusinessApproval(b.id, 'APPROVED')
                                      }
                                      className="flex-1 inline-flex items-center justify-center gap-1 h-8 px-2.5 rounded-lg bg-[#0057FF] text-white text-[11px] font-bold hover:bg-[#0046CC] transition-colors whitespace-nowrap cursor-pointer"
                                    >
                                      <Check className="w-3.5 h-3.5" />
                                      <span>بازگردانی و تایید</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPermDeleteTargetId(b.id)
                                      }
                                      className="inline-flex items-center justify-center gap-1 h-8 px-2.5 rounded-lg bg-white border border-rose-200 text-rose-700 text-[11px] font-bold hover:bg-rose-50 transition-colors whitespace-nowrap cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      <span>حذف دائمی</span>
                                    </button>
                                  </div>
                                  <div className="flex items-center gap-2 text-[11px] text-slate-600">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setInspectingBusinessId(b.id)
                                      }
                                      className="hover:text-[#0057FF] font-semibold cursor-pointer"
                                    >
                                      مشاهده پرونده
                                    </button>
                                    <span className="text-slate-300">·</span>
                                    <button
                                      type="button"
                                      onClick={() => openSendNoticeModal(b.id)}
                                      className="hover:text-[#0057FF] font-semibold cursor-pointer"
                                    >
                                      ارسال پیام
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <div className="space-y-1.5">
                                  <div className="flex items-center gap-1.5">
                                    {isPending ? (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateBusinessApproval(
                                            b.id,
                                            'APPROVED'
                                          )
                                        }
                                        className="flex-1 inline-flex items-center justify-center gap-1 h-8 px-2.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold hover:bg-emerald-700 transition-colors whitespace-nowrap cursor-pointer"
                                      >
                                        <Check className="w-3.5 h-3.5" />
                                        <span>تایید سالن</span>
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          openGrantModal(b, 'PLAN')
                                        }
                                        className="flex-1 inline-flex items-center justify-center gap-1 h-8 px-2.5 rounded-lg bg-[#0057FF] text-white text-[11px] font-bold hover:bg-[#0046CC] transition-colors whitespace-nowrap cursor-pointer"
                                      >
                                        <Crown className="w-3.5 h-3.5" />
                                        <span>اشتراک / تبلیغ</span>
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setInspectingBusinessId(b.id)
                                      }
                                      className="inline-flex items-center justify-center gap-1 h-8 px-2.5 rounded-lg bg-white border border-slate-200 text-[#061138] text-[11px] font-bold hover:border-[#0057FF] hover:text-[#0057FF] transition-colors whitespace-nowrap cursor-pointer"
                                    >
                                      <Eye className="w-3.5 h-3.5" />
                                      <span>پرونده</span>
                                    </button>
                                  </div>

                                  <div className="flex items-center gap-x-1.5 text-[11px] text-slate-600 whitespace-nowrap">
                                    {isPending ? (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          openGrantModal(b, 'PLAN')
                                        }
                                        className="hover:text-[#0057FF] font-semibold cursor-pointer"
                                      >
                                        اشتراک
                                      </button>
                                    ) : (
                                      <Link
                                        to={`/me/book/${b.slug || b.id}`}
                                        className="inline-flex items-center gap-0.5 hover:text-[#0057FF] font-semibold"
                                      >
                                        <span>پروفایل</span>
                                        <ArrowUpLeft className="w-3 h-3" />
                                      </Link>
                                    )}
                                    <span className="text-slate-300">·</span>
                                    <button
                                      type="button"
                                      onClick={() => openSendNoticeModal(b.id)}
                                      className="hover:text-[#0057FF] font-semibold cursor-pointer"
                                    >
                                      پیام
                                    </button>
                                    <span className="text-slate-300">·</span>
                                    <button
                                      type="button"
                                      onClick={() => handleQuickSmsTopUp(b)}
                                      className="hover:text-[#0057FF] font-semibold cursor-pointer"
                                    >
                                      +۲۰۰ پیامک
                                    </button>
                                    <span className="text-slate-300">·</span>
                                    <button
                                      type="button"
                                      onClick={() => setRejectTargetId(b.id)}
                                      className="text-rose-600 hover:text-rose-700 font-semibold cursor-pointer"
                                    >
                                      رد صلاحیت
                                    </button>
                                  </div>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* کارت‌های موبایل خوانا بدون اسکرول افقی */}
                <div className="md:hidden space-y-3">
                  {paginatedRows.map((row) => {
                    const b = row.business;
                    const q = row.quota;
                    const hasBank = Boolean(
                      String(b.bankShebaNumber || '').trim() ||
                        String(b.bankCardNumber || '').trim()
                    );
                    const isRejected = b.approvalStatus === 'REJECTED';
                    const isPending = b.approvalStatus === 'PENDING_REVIEW';

                    return (
                      <div
                        key={b.id}
                        className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="space-y-0.5 min-w-0">
                            <button
                              type="button"
                              onClick={() => setInspectingBusinessId(b.id)}
                              className="font-extrabold text-sm text-[#061138] text-right truncate block max-w-full cursor-pointer"
                            >
                              {b.name}
                            </button>
                            <p className="text-[11px] text-slate-500">
                              {b.city}
                              {b.neighborhood ? `، ${b.neighborhood}` : ''} ·{' '}
                              {b.ownerName || 'صاحب کسب‌وکار'}
                            </p>
                          </div>
                          <span
                            className={`text-[11px] font-bold shrink-0 ${
                              b.approvalStatus === 'APPROVED'
                                ? 'text-emerald-700'
                                : isPending
                                  ? 'text-amber-700'
                                  : 'text-rose-700'
                            }`}
                          >
                            {getApprovalLabel(b.approvalStatus)}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-[11px] tabular-nums">
                          <div>
                            <span className="text-slate-500 block">تماس و شبا</span>
                            <span
                              dir="ltr"
                              className="font-mono font-semibold text-[#061138] block text-right"
                            >
                              {b.ownerPhone || b.phoneDisplay}
                            </span>
                            <span
                              className={
                                hasBank ? 'text-emerald-700' : 'text-rose-600'
                              }
                            >
                              {hasBank ? 'شبا ثبت‌شده' : 'بدون حساب بانکی'}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-500 block">
                              اشتراک و عملکرد
                            </span>
                            <span className="font-bold text-[#061138] block truncate">
                              {q.isFreeTrial
                                ? `هدیه (${toPersianDigits(q.freeTrialDaysLimit)} روز)`
                                : q.planTitle}{' '}
                              ({toPersianDigits(q.remainingBookingsCount)} مانده)
                            </span>
                            <span className="text-slate-600">
                              {toPersianDigits(row.bookingsCount)} نوبت ·{' '}
                              {formatPriceToman(row.netPayableToman)}
                            </span>
                          </div>
                        </div>

                        {isRejected ? (
                          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                            <button
                              type="button"
                              onClick={() =>
                                updateBusinessApproval(b.id, 'APPROVED')
                              }
                              className="h-10 rounded-xl bg-[#0057FF] text-white text-xs font-bold cursor-pointer"
                            >
                              بازگردانی و تایید
                            </button>
                            <button
                              type="button"
                              onClick={() => setPermDeleteTargetId(b.id)}
                              className="h-10 rounded-xl border border-rose-200 text-rose-700 text-xs font-bold cursor-pointer"
                            >
                              حذف دائمی
                            </button>
                          </div>
                        ) : (
                          <div className="space-y-2 pt-2 border-t border-slate-100">
                            <div className="grid grid-cols-2 gap-2">
                              {isPending ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateBusinessApproval(b.id, 'APPROVED')
                                  }
                                  className="h-10 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                                >
                                  تایید سالن
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => openGrantModal(b, 'PLAN')}
                                  className="h-10 rounded-xl bg-[#0057FF] text-white text-xs font-bold cursor-pointer"
                                >
                                  اشتراک / تبلیغ
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setInspectingBusinessId(b.id)}
                                className="h-10 rounded-xl border border-slate-200 text-[#061138] text-xs font-bold cursor-pointer"
                              >
                                بررسی پرونده
                              </button>
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-0.5">
                              <div className="flex items-center gap-3 text-slate-600">
                                <button
                                  type="button"
                                  onClick={() => openSendNoticeModal(b.id)}
                                  className="font-semibold hover:text-[#0057FF] cursor-pointer"
                                >
                                  ارسال پیام
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleQuickSmsTopUp(b)}
                                  className="font-semibold hover:text-[#0057FF] cursor-pointer"
                                >
                                  +۲۰۰ پیامک
                                </button>
                              </div>
                              <button
                                type="button"
                                onClick={() => setRejectTargetId(b.id)}
                                className="text-rose-600 font-semibold cursor-pointer"
                              >
                                رد صلاحیت
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {totalPages > 1 ? (
                  <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="tabular-nums">
                      نمایش {toPersianDigits((safePage - 1) * PAGE_SIZE + 1)} تا{' '}
                      {toPersianDigits(
                        Math.min(safePage * PAGE_SIZE, filteredRows.length)
                      )}{' '}
                      از {toPersianDigits(filteredRows.length)} کسب‌وکار
                    </span>
                    <Pagination
                      currentPage={safePage}
                      totalPages={totalPages}
                      onPageChange={setCurrentPage}
                    />
                  </div>
                ) : null}
              </>
            )}
          </div>
        ) : (
          /* تب ۲: پیام‌ها و اطلاعیه‌های ارسالی */
          <div className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {[
                  {
                    id: 'ALL' as const,
                    label: 'همه پیام‌ها',
                    count: adminManualNotices.length,
                  },
                  {
                    id: 'BROADCAST' as const,
                    label: 'سراسری',
                    count: adminManualNotices.filter(
                      (n) => n.targetBusinessId === 'ALL'
                    ).length,
                  },
                  {
                    id: 'DIRECT' as const,
                    label: 'اختصاصی سالن',
                    count: adminManualNotices.filter(
                      (n) => n.targetBusinessId !== 'ALL'
                    ).length,
                  },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setNoticeTypeFilter(f.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                      noticeTypeFilter === f.id
                        ? 'bg-[#061138] text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
                    }`}
                  >
                    {f.label} ({toPersianDigits(f.count)})
                  </button>
                ))}
              </div>
            </div>

            {filteredNotices.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50/60 px-6 py-10 text-center space-y-2">
                <p className="text-sm font-bold text-[#061138]">
                  هنوز پیامی در این بخش ثبت نشده است
                </p>
                <p className="text-xs text-slate-500">
                  پیام‌های ارسالی بلافاصله در پیشخوان و بخش اعلان‌های صاحب
                  کسب‌وکار نمایش داده می‌شوند.
                </p>
                <button
                  type="button"
                  onClick={() => openSendNoticeModal('ALL')}
                  className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0057FF] text-white text-xs font-bold hover:bg-[#0046CC] cursor-pointer"
                >
                  <Megaphone className="w-3.5 h-3.5" />
                  <span>ارسال اولین پیام مدیریتی</span>
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden">
                {filteredNotices.map((item) => {
                  const readCount = Array.isArray(item.readByBusinessIds)
                    ? item.readByBusinessIds.length
                    : 0;
                  return (
                    <div
                      key={item.id}
                      className="px-4 py-3 hover:bg-slate-50/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => setViewingNotice(item)}
                        className="text-right min-w-0 flex-1 space-y-1 cursor-pointer"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-extrabold text-[#061138]">
                            {item.title}
                          </span>
                          <span className="text-slate-300">·</span>
                          <span className="text-[11px] font-semibold text-[#0057FF]">
                            {item.targetBusinessId === 'ALL'
                              ? 'همه کسب‌وکارها (سراسری)'
                              : item.targetBusinessName || 'کسب‌وکار اختصاصی'}
                          </span>
                        </div>
                        <p className="text-slate-600 line-clamp-1">
                          {item.message}
                        </p>
                      </button>

                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                        <div className="flex items-center gap-2 text-[11px] tabular-nums">
                          <span
                            className={
                              readCount > 0
                                ? 'font-semibold text-emerald-700'
                                : 'text-slate-500'
                            }
                          >
                            {readCount > 0
                              ? `خوانده‌شده (${toPersianDigits(readCount)})`
                              : 'ارسال‌شده'}
                          </span>
                          <span className="text-slate-300">·</span>
                          <span className="text-slate-500">
                            {item.createdAtJalali}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewingNotice(item)}
                            className="h-8 px-2.5 rounded-lg bg-white border border-slate-200 text-[#061138] hover:border-[#0057FF] hover:text-[#0057FF] text-[11px] font-bold whitespace-nowrap cursor-pointer"
                          >
                            مشاهده
                          </button>
                          <button
                            type="button"
                            onClick={() => deletePlatformBusinessNotice(item.id)}
                            aria-label={`حذف پیام ${item.title}`}
                            className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50 hover:border-rose-200 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* مودال مشاهده کامل متن پیام / اطلاعیه ارسال‌شده */}
      <Modal
        isOpen={Boolean(viewingNotice)}
        onClose={() => setViewingNotice(null)}
        title={viewingNotice?.title || 'جزئیات پیام مدیریتی'}
        description={
          viewingNotice
            ? `مخاطب: ${
                viewingNotice.targetBusinessName || 'همه کسب‌وکارها'
              } · ${viewingNotice.createdAtJalali}`
            : ''
        }
      >
        {viewingNotice ? (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-slate-600">
                گیرنده:{' '}
                <strong className="text-[#061138]">
                  {viewingNotice.targetBusinessName || 'همه صاحبان کسب‌وکار'}
                </strong>
              </span>
              <span
                className={`font-bold ${
                  viewingNotice.readByBusinessIds?.length > 0
                    ? 'text-emerald-700'
                    : 'text-amber-700'
                }`}
              >
                {viewingNotice.readByBusinessIds?.length > 0
                  ? `مشاهده‌شده توسط ${toPersianDigits(
                      viewingNotice.readByBusinessIds.length
                    )} کسب‌وکار`
                  : 'ارسال‌شده به پیشخوان سالن‌دار'}
              </span>
            </div>

            <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-1.5">
              <p className="text-[11px] font-bold text-slate-500">متن پیام</p>
              <p className="text-sm text-[#061138] leading-7 whitespace-pre-wrap">
                {viewingNotice.message}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => {
                  const idToDelete = viewingNotice.id;
                  setViewingNotice(null);
                  deletePlatformBusinessNotice(idToDelete);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 text-rose-700 font-bold hover:bg-rose-50 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>حذف پیام</span>
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    navigator.clipboard?.writeText(viewingNotice.message);
                    showToast('متن پیام کپی شد.');
                  }}
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>کپی متن</span>
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    const target = viewingNotice.targetBusinessId;
                    const title = viewingNotice.title;
                    const msg = viewingNotice.message;
                    setViewingNotice(null);
                    openSendNoticeModal(target, title, msg);
                  }}
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>ویرایش و ارسال مجدد</span>
                </Button>
              </div>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* مودال فعال‌سازی اشتراک ۱ ماهه، جایگاه تبلیغاتی یا سفیر VIP */}
      <Modal
        isOpen={Boolean(grantModalBiz)}
        onClose={() => setGrantModalBizId(null)}
        title={`فعال‌سازی اشتراک یا تبلیغات برای «${grantModalBiz?.name || ''}»`}
        description="انتخاب پکیج اشتراک ماهانه، جایگاه تبلیغاتی یا جایگاه سفیر برند VIP با اعمال فوری روی حساب سالن."
      >
        <form onSubmit={handleGrantSubmit} className="space-y-4 text-xs">
          <div className="space-y-1.5">
            <label className="font-bold text-[#061138] block">
              نوع فعال‌سازی
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { id: 'PLAN' as const, label: 'اشتراک ۱ ماهه' },
                { id: 'SPONSORED_AD' as const, label: 'تبلیغ ۷ / ۱۴ روزه' },
                { id: 'BOTH' as const, label: 'اشتراک + تبلیغ' },
                { id: 'VIP_AMBASSADOR' as const, label: 'سفیر برند VIP' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setGrantTargetType(opt.id);
                    if (opt.id === 'VIP_AMBASSADOR') {
                      setGrantPlanId('plan-vip-brand');
                      setGrantPlacement('HERO_SPOTLIGHT');
                      setGrantLabel('سالن منتخب و سفیر برند تایم‌تو');
                      setGrantDurationDays(30);
                      setGrantExtraSms(300);
                    } else if (opt.id === 'SPONSORED_AD') {
                      setGrantDurationDays(14);
                      setGrantExtraSms(0);
                    } else {
                      setGrantDurationDays(30);
                      const matched = TIMETO_MONTHLY_PACKAGES.find(
                        (p) => p.id === grantPlanId
                      );
                      setGrantExtraSms(matched?.freeMarketingSmsMonthly ?? 100);
                    }
                  }}
                  className={`py-2 px-2.5 rounded-xl font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                    grantTargetType === opt.id
                      ? 'bg-[#061138] text-white border-[#061138]'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {grantTargetType === 'PLAN' ||
          grantTargetType === 'BOTH' ||
          grantTargetType === 'VIP_AMBASSADOR' ? (
            <div className="space-y-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
              <label className="font-bold text-[#061138] block">
                پکیج اشتراک ماهانه
              </label>
              <div className="grid grid-cols-1 gap-2">
                {TIMETO_MONTHLY_PACKAGES.map((pkg) => {
                  const selected = grantPlanId === pkg.id;
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => {
                        setGrantPlanId(pkg.id);
                        setGrantExtraSms(pkg.freeMarketingSmsMonthly);
                      }}
                      className={`p-3 rounded-xl text-right border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                        selected
                          ? 'bg-[#061138] text-white border-[#061138]'
                          : 'bg-white text-[#061138] border-slate-200 hover:border-[#0057FF]'
                      }`}
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="font-bold text-xs">{pkg.name}</div>
                        <div
                          className={`text-[11px] ${
                            selected ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          {pkg.monthlyBookingCapLabel} · {pkg.staffLimitLabel}
                          {pkg.adDiscountPercent > 0
                            ? ` · ${toPersianDigits(
                                pkg.adDiscountPercent
                              )}٪ تخفیف بنر`
                            : ''}
                        </div>
                      </div>
                      <span className="font-extrabold text-xs shrink-0 tabular-nums">
                        {formatPriceToman(pkg.monthlyPriceToman)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {grantTargetType === 'SPONSORED_AD' ||
          grantTargetType === 'BOTH' ||
          grantTargetType === 'VIP_AMBASSADOR' ? (
            <div className="space-y-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
              <FormField id="grant-ad-slot" label="جایگاه تبلیغاتی">
                <Select
                  id="grant-ad-slot"
                  value={grantPlacement}
                  onChange={(e) =>
                    setGrantPlacement(
                      e.target.value as
                        | 'SEARCH_TOP'
                        | 'HOME_BANNER'
                        | 'HERO_SPOTLIGHT'
                    )
                  }
                  options={[
                    {
                      value: 'SEARCH_TOP',
                      label: 'صدر نتایج جست‌وجوی شهر (/search)',
                    },
                    {
                      value: 'HOME_BANNER',
                      label: 'بنر ویژه صفحه اصلی + صدر جست‌وجو',
                    },
                    {
                      value: 'HERO_SPOTLIGHT',
                      label: 'ویترین منتخب بالای صفحه اصلی',
                    },
                  ]}
                />
              </FormField>
              <FormField id="grant-ad-label" label="برچسب نمایشی روی کارت سالن">
                <Input
                  id="grant-ad-label"
                  value={grantLabel}
                  onChange={(e) => setGrantLabel(e.target.value)}
                  placeholder="مثلاً: پیشنهاد ویژه · رزرو آنلاین"
                />
              </FormField>
            </div>
          ) : null}

          <div className="space-y-2">
            <label className="font-bold text-[#061138] block">
              مدت اعتبار (روز)
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {[7, 14, 30].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setGrantDurationDays(d)}
                  className={`px-3 py-1.5 rounded-xl font-bold border transition-colors cursor-pointer tabular-nums ${
                    grantDurationDays === d
                      ? 'bg-[#0057FF] text-white border-[#0057FF]'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {d === 7 ? '۷ روز' : d === 14 ? '۱۴ روز' : '۳۰ روز'}
                </button>
              ))}
              <div className="flex items-center gap-1.5 mr-auto">
                <span className="text-slate-500">دلخواه:</span>
                <input
                  type="number"
                  min={1}
                  max={365}
                  dir="ltr"
                  value={grantDurationDays}
                  onChange={(e) =>
                    setGrantDurationDays(Math.max(1, Number(e.target.value) || 1))
                  }
                  className="w-20 rounded-xl border border-slate-200 px-2.5 py-1.5 text-center font-bold text-[#061138] tabular-nums"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <FormField
              id="grant-extra-sms"
              label="شارژ پیامک هدیه همراه این فعال‌سازی"
            >
              <Input
                id="grant-extra-sms"
                type="number"
                min={0}
                dir="ltr"
                value={String(grantExtraSms)}
                onChange={(e) =>
                  setGrantExtraSms(Math.max(0, Number(e.target.value) || 0))
                }
              />
            </FormField>

            <div className="flex flex-col justify-end gap-2 pb-1">
              <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 font-medium">
                <input
                  type="checkbox"
                  checked={grantIsTrial}
                  onChange={(e) => setGrantIsTrial(e.target.checked)}
                  className="w-4 h-4 accent-[#0057FF]"
                />
                <span>ثبت به عنوان هدیه / تست رایگان</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 font-medium">
                <input
                  type="checkbox"
                  checked={grantSendNotice}
                  onChange={(e) => setGrantSendNotice(e.target.checked)}
                  className="w-4 h-4 accent-[#0057FF]"
                />
                <span>ارسال اعلان به پیشخوان سالن‌دار</span>
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setGrantModalBizId(null)}
            >
              انصراف
            </Button>
            <Button type="submit" variant="primary" size="sm">
              <Check className="w-3.5 h-3.5" />
              <span>
                فعال‌سازی به مدت {toPersianDigits(grantDurationDays)} روز
              </span>
            </Button>
          </div>
        </form>
      </Modal>

      <BusinessFullInspectModal
        business={inspectingBusiness}
        onClose={() => setInspectingBusinessId(null)}
        onApprove={(id) => updateBusinessApproval(id, 'APPROVED')}
        onReject={(id) => updateBusinessApproval(id, 'REJECTED')}
      />

      {/* مودال ارسال پیام یا اطلاعیه از طرف مدیر پلتفرم */}
      <Modal
        isOpen={noticeModalOpen}
        onClose={() => setNoticeModalOpen(false)}
        title="ارسال پیام و اطلاعیه به صاحبان کسب‌وکار"
        description="این پیام بلافاصله در اعلان‌های پیشخوان صاحب کسب‌وکار نمایش داده می‌شود."
      >
        <form onSubmit={handleSendNoticeSubmit} className="space-y-4 text-xs">
          <FormField id="notice-target-biz" label="مخاطب پیام">
            <Select
              id="notice-target-biz"
              value={noticeTargetBizId}
              onChange={(e) => setNoticeTargetBizId(e.target.value)}
              options={[
                {
                  value: 'ALL',
                  label: 'همه صاحبان کسب‌وکار (اطلاعیه سراسری)',
                },
                ...realBusinessesAll.map((b) => ({
                  value: b.id,
                  label: `${b.name} (${b.ownerName || b.ownerPhone || b.city})`,
                })),
              ]}
            />
          </FormField>

          <FormField id="notice-title" label="عنوان پیام">
            <Input
              id="notice-title"
              value={noticeTitle}
              onChange={(e) => setNoticeTitle(e.target.value)}
              placeholder="مثلاً: تکمیل اطلاعات شبا یا اطلاعیه جدید"
            />
          </FormField>

          <FormField id="notice-body" label="متن پیام">
            <textarea
              id="notice-body"
              rows={4}
              value={noticeMessage}
              onChange={(e) => setNoticeMessage(e.target.value)}
              placeholder="متن پیام یا راهنمایی مدیریتی را بنویسید..."
              className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-[#061138] focus:border-[#0057FF] focus:outline-none"
            />
          </FormField>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setNoticeModalOpen(false)}
            >
              انصراف
            </Button>
            <Button type="submit" variant="primary" size="sm">
              <Send className="w-3.5 h-3.5" />
              <span>ارسال پیام</span>
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmationDialog
        isOpen={Boolean(rejectTargetId)}
        onClose={() => setRejectTargetId(null)}
        onConfirm={() => {
          if (rejectTargetId) {
            updateBusinessApproval(rejectTargetId, 'REJECTED');
            setRejectTargetId(null);
          }
        }}
        title="انتقال کسب‌وکار به زباله‌دان (رد صلاحیت)"
        confirmLabel="رد صلاحیت و انتقال به زباله‌دان"
        message={`با رد صلاحیت «${rejectTargetBiz?.name ?? ''}»، این مرکز از صفحات عمومی پلتفرم مخفی شده و به بخش زباله‌دان منتقل می‌شود. آیا ادامه می‌دهید؟`}
      />

      <ConfirmationDialog
        isOpen={Boolean(permDeleteTargetId)}
        onClose={() => setPermDeleteTargetId(null)}
        onConfirm={() => {
          if (permDeleteTargetId) {
            permanentlyDeleteBusiness(permDeleteTargetId);
            setPermDeleteTargetId(null);
          }
        }}
        title="حذف دائمی از زباله‌دان"
        confirmLabel="حذف دائمی"
        message={`آیا از حذف دائمی کسب‌وکار «${permDeleteTargetBiz?.name ?? ''}» اطمینان دارید؟ این عملیات غیرقابل بازگشت است.`}
      />
    </div>
  );
};
