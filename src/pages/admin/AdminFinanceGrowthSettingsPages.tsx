import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowUpLeft,
  BarChart3,
  Bell,
  Building2,
  CalendarPlus,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Crown,
  Database,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  Gift,
  GraduationCap,
  KeyRound,
  MapPin,
  Megaphone,
  MessageSquare,
  PauseCircle,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Wallet,
} from 'lucide-react';
import {
  AdPackageItem,
  AppointmentStatus,
  BusinessItem,
  SponsoredPlacementSlot,
  SubscriptionPlanItem,
  SubscriptionStatus,
} from '../../types';
import {
  formatPriceToman,
  toPersianDigits,
} from '../../utils/formatters';
import {
  FREE_TRIAL_BOOKING_QUOTA,
  FREE_TRIAL_DAYS_QUOTA,
  TIMETO_MONTHLY_PACKAGES,
  computePlatformAdminSummary,
  normalizeDepositPercent,
  resolveBusinessSubscriptionQuotaStatus,
} from '../../utils/financialEngine';
import {
  buildAdminReportsBreakdown,
  normalizeAdminSearchText,
  serializeAdminReportsCsv,
} from '../../utils/panelBusinessLogic';
import { isPaidWorkshopsAddonActive } from '../../utils/workshopLogic';
import { extractActiveCitiesWithCounts } from '../../utils/locationGeoLogic';
import { getSavedSessionToken } from '../../services/apiClient';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import { Button } from '../../components/ui/Button';
import { ClickPopover } from '../../components/ui/ClickPopover';
import { FormField } from '../../components/ui/FormField';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { ResponsiveTable } from '../../components/ui/ResponsiveTable';
import { Select } from '../../components/ui/Select';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Pagination } from '../../components/ui/MarketplaceComponents';
import {
  BusinessFinancialDossierTable,
  BusinessFullInspectModal,
} from './AdminPages';

const isRealPlatformBusiness = (b: {
  id: string;
  slug?: string;
  isSampleShowcase?: boolean;
}) =>
  !b.isSampleShowcase &&
  !/^biz-[1-8]$/.test(String(b.id || '')) &&
  b.slug !== 'royal-golzar';

const isRealPaymentOrder = (o: {
  businessId?: string;
  businessName?: string;
}) =>
  !/^biz-[1-8]$/.test(String(o.businessId || '')) &&
  !String(o.businessName || '').includes('مهتاب');

const PLACEMENT_LABELS: Record<SponsoredPlacementSlot, string> = {
  SEARCH_TOP: 'صدر نتایج جست‌وجو',
  HOME_BANNER: 'بنر ویژه صفحه اصلی و جست‌وجو',
  HERO_SPOTLIGHT: 'منتخب ماه و ویترین اصلی',
};

type SubscriptionsWorkspaceTab = 'businesses' | 'pricing' | 'orders';
type SubscriptionsBizFilter =
  | 'ALL'
  | 'PAID_PLAN'
  | 'TRIAL'
  | 'QUOTA_EXHAUSTED'
  | 'SPONSORED';

/** ۵. مدیریت اشتراک‌های ماهانه، سهمیه نوبت و جایگاه‌های تبلیغاتی (/admin/subscriptions) */
export const AdminSubscriptionsPage: React.FC = () => {
  const {
    plans,
    updatePlan,
    adPackages,
    updateAdPackage,
    businesses,
    appointments,
    updateBusinessProfile,
    updateBusinessApproval,
    grantBusinessPlanOrAdByAdmin,
    paymentOrders,
    reviewPaymentOrder,
    syncAdminLiveNow,
    dataMode,
    showToast,
  } = usePrototypeData();

  const [activeTab, setActiveTab] =
    useState<SubscriptionsWorkspaceTab>('businesses');
  const [bizFilter, setBizFilter] = useState<SubscriptionsBizFilter>('ALL');
  const [bizSearch, setBizSearch] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);

  // مودال ویرایش پلن اشتراک
  const [editingPlan, setEditingPlan] = useState<SubscriptionPlanItem | null>(
    null
  );
  const [planNameInput, setPlanNameInput] = useState('');
  const [planPriceInput, setPlanPriceInput] = useState('');
  const [planStaffInput, setPlanStaffInput] = useState('');
  const [planSmsInput, setPlanSmsInput] = useState('');
  const [planAudienceInput, setPlanAudienceInput] = useState('');
  const [planFeaturesInput, setPlanFeaturesInput] = useState('');

  // مودال ویرایش بسته تبلیغاتی / پیامک
  const [editingAdPkg, setEditingAdPkg] = useState<AdPackageItem | null>(null);
  const [adTitleInput, setAdTitleInput] = useState('');
  const [adMonthlyPriceInput, setAdMonthlyPriceInput] = useState('');
  const [adWeeklyPriceInput, setAdWeeklyPriceInput] = useState('');
  const [adCapacityInput, setAdCapacityInput] = useState('');
  const [adDescInput, setAdDescInput] = useState('');
  const [adSmsCountInput, setAdSmsCountInput] = useState('');

  // مودال مدیریت جایگاه و اشتراک یک کسب‌وکار
  const [managingBiz, setManagingBiz] = useState<BusinessItem | null>(null);
  const [bizSponsoredActive, setBizSponsoredActive] = useState(false);
  const [bizPlacementSlot, setBizPlacementSlot] =
    useState<SponsoredPlacementSlot>('SEARCH_TOP');
  const [bizSponsoredOrder, setBizSponsoredOrder] = useState('1');
  const [bizSponsoredDays, setBizSponsoredDays] = useState('14');
  const [bizSponsoredLabel, setBizSponsoredLabel] = useState('');
  const [bizExtraSms, setBizExtraSms] = useState('0');
  const [bizPlanName, setBizPlanName] = useState('');
  const [bizTrialDays, setBizTrialDays] = useState('7');
  const [bizTrialBonusBookings, setBizTrialBonusBookings] = useState('0');
  const [bizPaidPlanDays, setBizPaidPlanDays] = useState('30');
  const [bizSubStatus, setBizSubStatus] = useState<SubscriptionStatus>(
    SubscriptionStatus.Trial
  );
  const [inspectingBusinessId, setInspectingBusinessId] = useState<
    string | null
  >(null);

  useEffect(() => {
    void syncAdminLiveNow();
  }, []);

  const realActiveBusinesses = useMemo(
    () =>
      businesses.filter(
        (b) => isRealPlatformBusiness(b) && b.approvalStatus !== 'REJECTED'
      ),
    [businesses]
  );

  const realPendingOrders = useMemo(
    () =>
      paymentOrders.filter(
        (o) =>
          o.status === 'PENDING' &&
          (dataMode === 'mock' ||
            isRealPaymentOrder(o) ||
            o.itemType === 'WORKSHOPS_ADDON')
      ),
    [paymentOrders, dataMode]
  );

  const businessRows = useMemo(
    () =>
      realActiveBusinesses.map((biz) => {
        const quotaInfo = resolveBusinessSubscriptionQuotaStatus({
          business: biz,
          appointments,
        });
        return {
          biz,
          quotaInfo,
          hasPaidPlan: Boolean(quotaInfo.activePackage),
          isSponsoredActive: Boolean(
            biz.isSponsored && (biz.sponsoredDaysRemaining ?? 0) > 0
          ),
        };
      }),
    [realActiveBusinesses, appointments]
  );

  const activeCitiesSummary = useMemo(
    () => extractActiveCitiesWithCounts(realActiveBusinesses),
    [realActiveBusinesses]
  );

  const inspectingBusiness = useMemo(
    () =>
      inspectingBusinessId
        ? businesses.find((b) => b.id === inspectingBusinessId) || null
        : null,
    [businesses, inspectingBusinessId]
  );

  const kpis = useMemo(() => {
    let paidCount = 0;
    let trialCount = 0;
    let exhaustedCount = 0;
    let expiringSoonCount = 0;
    let sponsoredCount = 0;
    for (const row of businessRows) {
      if (row.hasPaidPlan) paidCount += 1;
      else trialCount += 1;
      if (row.quotaInfo.isQuotaExhausted) exhaustedCount += 1;
      else if (row.quotaInfo.isNearQuotaLimit) expiringSoonCount += 1;
      if (row.isSponsoredActive) sponsoredCount += 1;
    }
    return {
      paidCount,
      trialCount,
      exhaustedCount,
      expiringSoonCount,
      sponsoredCount,
      activeCitiesCount: activeCitiesSummary.length,
      pendingOrdersCount: realPendingOrders.length,
    };
  }, [businessRows, activeCitiesSummary.length, realPendingOrders.length]);

  const filteredRows = useMemo(() => {
    const q = normalizeAdminSearchText(bizSearch);
    return businessRows.filter((row) => {
      if (bizFilter === 'PAID_PLAN' && !row.hasPaidPlan) return false;
      if (bizFilter === 'TRIAL' && row.hasPaidPlan) return false;
      if (bizFilter === 'QUOTA_EXHAUSTED' && !row.quotaInfo.isQuotaExhausted) {
        return false;
      }
      if (bizFilter === 'SPONSORED' && !row.isSponsoredActive) return false;
      if (!q) return true;
      const hay = normalizeAdminSearchText(
        [
          row.biz.name,
          row.biz.ownerName,
          row.biz.city,
          row.biz.neighborhood,
          row.biz.subscriptionPlan,
        ].join(' ')
      );
      return hay.includes(q);
    });
  }, [businessRows, bizFilter, bizSearch]);

  const openEditPlanModal = (plan: SubscriptionPlanItem) => {
    setEditingPlan(plan);
    setPlanNameInput(plan.name);
    setPlanPriceInput(String(plan.monthlyPriceToman));
    setPlanStaffInput(plan.staffLimit);
    setPlanSmsInput(String(plan.smsQuotaMonthly));
    setPlanAudienceInput(plan.audience);
    setPlanFeaturesInput(plan.features.join('\n'));
  };

  const handleSavePlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlan) return;
    updatePlan(editingPlan.id, {
      name: planNameInput.trim() || editingPlan.name,
      monthlyPriceToman: Math.max(0, Number(planPriceInput) || 0),
      staffLimit: planStaffInput.trim() || editingPlan.staffLimit,
      smsQuotaMonthly: Math.max(0, Number(planSmsInput) || 0),
      audience: planAudienceInput.trim() || editingPlan.audience,
      features: planFeaturesInput
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
    });
    setEditingPlan(null);
  };

  const openEditAdPkgModal = (pkg: AdPackageItem) => {
    setEditingAdPkg(pkg);
    setAdTitleInput(pkg.title);
    setAdMonthlyPriceInput(String(pkg.priceToman));
    setAdWeeklyPriceInput(String(pkg.weeklyPriceToman ?? 190000));
    setAdCapacityInput(pkg.badge);
    setAdDescInput(pkg.description);
    setAdSmsCountInput(String(pkg.smsCount ?? 200));
  };

  const handleSaveAdPkg = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAdPkg) return;
    updateAdPackage(editingAdPkg.id, {
      title: adTitleInput.trim() || editingAdPkg.title,
      priceToman: Math.max(0, Number(adMonthlyPriceInput) || 0),
      weeklyPriceToman: Math.max(0, Number(adWeeklyPriceInput) || 0),
      badge: adCapacityInput.trim() || editingAdPkg.badge,
      description: adDescInput.trim() || editingAdPkg.description,
      smsCount:
        editingAdPkg.slot === 'SMS_ADDON'
          ? Math.max(10, Number(adSmsCountInput) || 200)
          : undefined,
    });
    setEditingAdPkg(null);
  };

  const handleExtendTrialDays = (biz: BusinessItem, addDays: number) => {
    const dayMs = 24 * 60 * 60 * 1000;
    const nowMs = Date.now();
    const quota = resolveBusinessSubscriptionQuotaStatus({
      business: biz,
      appointments,
    });
    const currentStart = quota.trialStartedAtMs || nowMs;
    const currentExpiry = currentStart + quota.freeTrialDaysLimit * dayMs;
    const isExpiredOrMissing =
      biz.subscriptionStatus === SubscriptionStatus.Expired ||
      !quota.trialStartedAtMs ||
      currentExpiry <= nowMs;
    const nextStart = isExpiredOrMissing ? nowMs : currentStart;
    const nextDuration = isExpiredOrMissing
      ? addDays
      : quota.freeTrialDaysLimit + addDays;
    updateBusinessProfile(
      biz.id,
      {
        subscriptionStatus: SubscriptionStatus.Trial,
        freeTrialStartedAtMs: nextStart,
        freeTrialDurationDays: nextDuration,
        trialDaysRemaining: isExpiredOrMissing
          ? addDays
          : Math.max(addDays, quota.trialDaysRemaining + addDays),
      },
      { silentToast: true }
    );
    showToast(
      `مهلت هدیه شروع «${biz.name}» به مدت +${toPersianDigits(addDays)} روز تمدید شد.`
    );
  };

  const handleExtendTrialBookings = (biz: BusinessItem, addBookings: number) => {
    const currentBonus = Math.max(
      0,
      Math.round(Number(biz.freeTrialBonusBookings) || 0)
    );
    const nextBonus = currentBonus + addBookings;
    const nextLimit = FREE_TRIAL_BOOKING_QUOTA + nextBonus;
    updateBusinessProfile(
      biz.id,
      {
        freeTrialBonusBookings: nextBonus,
        subscriptionStatus:
          biz.subscriptionStatus === SubscriptionStatus.Expired
            ? SubscriptionStatus.Trial
            : biz.subscriptionStatus,
      },
      { silentToast: true }
    );
    showToast(
      `+${toPersianDigits(addBookings)} نوبت رایگان به «${biz.name}» اضافه شد (سقف جدید: ${toPersianDigits(nextLimit)} نوبت).`
    );
  };

  const handleResetTrialGift = (biz: BusinessItem) => {
    updateBusinessProfile(
      biz.id,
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
      `هدیه شروع «${biz.name}» روی ۷ روز و ۱۰ نوبت تازه بازنشانی شد.`
    );
  };

  const handleExtendPaidPlanDays = (biz: BusinessItem, addDays: number) => {
    const dayMs = 24 * 60 * 60 * 1000;
    const nowMs = Date.now();
    const baseExpiry =
      typeof biz.planExpiresAtMs === 'number' && biz.planExpiresAtMs > nowMs
        ? biz.planExpiresAtMs
        : nowMs;
    const nextExpiry = baseExpiry + addDays * dayMs;
    updateBusinessProfile(
      biz.id,
      {
        subscriptionStatus: SubscriptionStatus.Active,
        planCycleStartedAtMs:
          biz.planExpiresAtMs && biz.planExpiresAtMs > nowMs
            ? biz.planCycleStartedAtMs || nowMs
            : nowMs,
        planExpiresAtMs: nextExpiry,
        trialDaysRemaining: Math.ceil((nextExpiry - nowMs) / dayMs),
      },
      { silentToast: true }
    );
    showToast(
      `اعتبار اشتراک «${biz.name}» به مدت +${toPersianDigits(addDays)} روز تمدید شد.`
    );
  };

  const openManageBizModal = (biz: BusinessItem) => {
    const q = resolveBusinessSubscriptionQuotaStatus({
      business: biz,
      appointments,
    });
    setManagingBiz(biz);
    setBizSponsoredActive(Boolean(biz.isSponsored));
    setBizPlacementSlot(biz.sponsoredPlacement || 'SEARCH_TOP');
    setBizSponsoredOrder(String(biz.sponsoredOrder ?? 1));
    setBizSponsoredDays(String(biz.sponsoredDaysRemaining ?? 14));
    setBizSponsoredLabel(biz.sponsoredLabel || 'پیشنهاد ویژه رزرو آنلاین');
    setBizExtraSms(String(biz.extraSmsBalance ?? 0));
    setBizPlanName(biz.subscriptionPlan);
    setBizTrialDays(String(q.isFreeTrial ? q.trialDaysRemaining : 7));
    setBizTrialBonusBookings(String(Math.max(0, Number(biz.freeTrialBonusBookings) || 0)));
    setBizPaidPlanDays(String(!q.isFreeTrial ? Math.max(0, q.trialDaysRemaining) : 30));
    setBizSubStatus(biz.subscriptionStatus || SubscriptionStatus.Trial);
  };

  const handleSaveBizPlacement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!managingBiz) return;
    const dayMs = 24 * 60 * 60 * 1000;
    const daysNum = Math.max(0, Math.min(14, Number(bizSponsoredDays) || 0));
    const orderNum = Math.max(1, Number(bizSponsoredOrder) || 1);
    const nowMs = Date.now();
    const nextPlanName = bizPlanName || managingBiz.subscriptionPlan;
    const isTrialSelected =
      nextPlanName.includes('رایگان') ||
      nextPlanName.includes('هدیه') ||
      nextPlanName.includes('شروع');

    if (isTrialSelected) {
      const targetTrialRemaining = Math.max(0, Math.min(365, Math.round(Number(bizTrialDays) || 0)));
      const bonusBookingsNum = Math.max(
        0,
        Math.min(5000, Math.round(Number(bizTrialBonusBookings) || 0))
      );
      const nextTrialStatus =
        bizSubStatus === SubscriptionStatus.Expired || targetTrialRemaining === 0
          ? SubscriptionStatus.Expired
          : SubscriptionStatus.Trial;
      updateBusinessProfile(
        managingBiz.id,
        {
          isSponsored: bizSponsoredActive && daysNum > 0,
          featured:
            bizSponsoredActive &&
            daysNum > 0 &&
            (bizPlacementSlot === 'HOME_BANNER' ||
              bizPlacementSlot === 'HERO_SPOTLIGHT')
              ? true
              : managingBiz.featured,
          sponsoredPlacement: bizPlacementSlot,
          sponsoredOrder: orderNum,
          sponsoredDaysRemaining: daysNum,
          sponsoredExpiresAtMs:
            bizSponsoredActive && daysNum > 0
              ? nowMs + daysNum * dayMs
              : undefined,
          sponsoredLabel: bizSponsoredLabel.trim() || 'پیشنهاد ویژه',
          extraSmsBalance: Math.max(0, Number(bizExtraSms) || 0),
          subscriptionPlan: nextPlanName,
          subscriptionStatus: nextTrialStatus,
          trialDaysRemaining: targetTrialRemaining,
          freeTrialStartedAtMs: nowMs,
          freeTrialDurationDays: Math.max(1, targetTrialRemaining || FREE_TRIAL_DAYS_QUOTA),
          freeTrialBonusBookings: bonusBookingsNum,
        },
        { silentToast: true }
      );
    } else {
      const paidDaysNum = Math.max(0, Math.min(365, Math.round(Number(bizPaidPlanDays) || 0)));
      const nextPaidStatus =
        bizSubStatus === SubscriptionStatus.Expired || paidDaysNum === 0
          ? SubscriptionStatus.Expired
          : SubscriptionStatus.Active;
      updateBusinessProfile(
        managingBiz.id,
        {
          isSponsored: bizSponsoredActive && daysNum > 0,
          featured:
            bizSponsoredActive &&
            daysNum > 0 &&
            (bizPlacementSlot === 'HOME_BANNER' ||
              bizPlacementSlot === 'HERO_SPOTLIGHT')
              ? true
              : managingBiz.featured,
          sponsoredPlacement: bizPlacementSlot,
          sponsoredOrder: orderNum,
          sponsoredDaysRemaining: daysNum,
          sponsoredExpiresAtMs:
            bizSponsoredActive && daysNum > 0
              ? nowMs + daysNum * dayMs
              : undefined,
          sponsoredLabel: bizSponsoredLabel.trim() || 'پیشنهاد ویژه',
          extraSmsBalance: Math.max(0, Number(bizExtraSms) || 0),
          subscriptionPlan: nextPlanName,
          subscriptionStatus: nextPaidStatus,
          planCycleStartedAtMs: managingBiz.planCycleStartedAtMs || nowMs,
          planExpiresAtMs: nowMs + paidDaysNum * dayMs,
          trialDaysRemaining: paidDaysNum,
        },
        { silentToast: true }
      );
    }
    showToast(
      `تنظیمات اشتراک، هدیه شروع، جایگاه تبلیغاتی و پیامک «${managingBiz.name}» ذخیره شد.`
    );
    setManagingBiz(null);
  };

  const handleSync = async () => {
    setIsSyncing(true);
    try {
      await syncAdminLiveNow();
      showToast('اطلاعات اشتراک‌ها و سفارش‌ها بروزرسانی شد.');
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* سرصفحه اجرایی */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Link to="/admin" className="hover:text-[#061138] transition-colors">
              پیشخوان کلان
            </Link>
            <span>/</span>
            <span className="text-[#061138] font-bold">اشتراک‌ها و تبلیغات</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-[#061138] tracking-tight">
            اشتراک‌های ماهانه و جایگاه‌های تبلیغاتی
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            مدیریت سهمیه نوبت کسب‌وکارها، تعرفه ۳ پکیج ماهانه، جایگاه‌های بنر و تایید سفارش‌های خرید
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleSync}
            disabled={isSyncing}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:border-slate-300 hover:text-[#061138] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`}
            />
            <span>بروزرسانی</span>
          </button>
          <Link
            to="/admin/payments"
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:border-slate-300 hover:text-[#061138] transition-colors whitespace-nowrap"
          >
            <span>مالی و تسویه شبا</span>
            <ArrowUpLeft className="w-3.5 h-3.5" />
          </Link>
          {realActiveBusinesses.length > 0 ? (
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => openManageBizModal(realActiveBusinesses[0])}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>تنظیم جایگاه سالن</span>
            </Button>
          ) : null}
        </div>
      </div>

      {/* نوار ۴ کارت KPI هم‌تراز */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 rounded-2xl overflow-hidden border border-slate-200">
        <button
          type="button"
          onClick={() => {
            setActiveTab('businesses');
            setBizFilter('PAID_PLAN');
          }}
          className="bg-white p-4 sm:p-5 space-y-1.5 text-right hover:bg-slate-50/80 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold">اشتراک‌های پولی فعال</span>
            <Crown className="w-4 h-4 text-[#0057FF]" />
          </div>
          <p className="text-xl sm:text-2xl font-black text-[#061138] tabular-nums">
            {toPersianDigits(kpis.paidCount)}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            از {toPersianDigits(realActiveBusinesses.length)} مرکز در{' '}
            {toPersianDigits(kpis.activeCitiesCount)} شهر
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('businesses');
            setBizFilter('TRIAL');
          }}
          className="bg-white p-4 sm:p-5 space-y-1.5 text-right hover:bg-slate-50/80 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold">دوره هدیه شروع</span>
            <Gift className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-xl sm:text-2xl font-black text-[#061138] tabular-nums">
            {toPersianDigits(kpis.trialCount)}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            پایه {toPersianDigits(FREE_TRIAL_BOOKING_QUOTA)} نوبت ·{' '}
            {toPersianDigits(FREE_TRIAL_DAYS_QUOTA)} روز (قابل تمدید)
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('businesses');
            setBizFilter('QUOTA_EXHAUSTED');
          }}
          className="bg-white p-4 sm:p-5 space-y-1.5 text-right hover:bg-slate-50/80 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold">سهمیه تکمیل / رو به اتمام</span>
            <AlertCircle
              className={`w-4 h-4 ${
                kpis.exhaustedCount > 0 ? 'text-rose-600' : 'text-slate-400'
              }`}
            />
          </div>
          <p
            className={`text-xl sm:text-2xl font-black tabular-nums ${
              kpis.exhaustedCount > 0 ? 'text-rose-700' : 'text-[#061138]'
            }`}
          >
            {toPersianDigits(kpis.exhaustedCount)}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {kpis.expiringSoonCount > 0
              ? `${toPersianDigits(kpis.expiringSoonCount)} مرکز نزدیک به اتمام`
              : 'آماده تمدید هدیه یا ارتقا'}
          </p>
        </button>

        <button
          type="button"
          onClick={() =>
            setActiveTab(kpis.pendingOrdersCount > 0 ? 'orders' : 'businesses')
          }
          className="bg-white p-4 sm:p-5 space-y-1.5 text-right hover:bg-slate-50/80 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold">تبلیغات و سفارش باز</span>
            <Megaphone
              className={`w-4 h-4 ${
                kpis.pendingOrdersCount > 0 ? 'text-amber-600' : 'text-[#059669]'
              }`}
            />
          </div>
          <p className="text-xl sm:text-2xl font-black text-[#061138] tabular-nums">
            {toPersianDigits(kpis.sponsoredCount)}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {toPersianDigits(kpis.pendingOrdersCount)} سفارش در انتظار تایید
          </p>
        </button>
      </div>

      {/* نوار تب‌های اصلی */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 border-b border-slate-200 overflow-x-auto">
          <div className="flex items-center gap-1">
            {(
              [
                {
                  id: 'businesses' as const,
                  label: 'وضعیت کسب‌وکارها و جایگاه‌ها',
                  count: realActiveBusinesses.length,
                },
                {
                  id: 'pricing' as const,
                  label: 'تعرفه پکیج‌ها و تبلیغات',
                  count: TIMETO_MONTHLY_PACKAGES.length + adPackages.length,
                },
                {
                  id: 'orders' as const,
                  label: 'سفارش‌های در انتظار تایید',
                  count: realPendingOrders.length,
                  alert: realPendingOrders.length > 0,
                },
              ] as Array<{
                id: SubscriptionsWorkspaceTab;
                label: string;
                count: number;
                alert?: boolean;
              }>
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative inline-flex items-center gap-2 px-3.5 py-3.5 text-xs sm:text-sm font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'text-[#0057FF]'
                      : 'text-slate-600 hover:text-[#061138]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-black tabular-nums ${
                      tab.alert
                        ? 'bg-amber-50 text-amber-800 border border-amber-200'
                        : active
                          ? 'bg-[#EFF6FF] text-[#0057FF]'
                          : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {toPersianDigits(tab.count)}
                  </span>
                  {active ? (
                    <span className="absolute inset-x-2 bottom-0 h-0.5 bg-[#0057FF] rounded-t-full" />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        {/* تب ۱: جدول یکپارچه سهمیه و جایگاه تبلیغاتی کسب‌وکارها */}
        {activeTab === 'businesses' ? (
          <div className="p-4 sm:p-6 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'ALL', label: 'همه' },
                    { id: 'PAID_PLAN', label: 'اشتراک پولی' },
                    { id: 'TRIAL', label: 'دوره هدیه' },
                    { id: 'QUOTA_EXHAUSTED', label: 'سهمیه تکمیل‌شده' },
                    { id: 'SPONSORED', label: 'تبلیغ فعال' },
                  ] as const
                ).map((chip) => {
                  const selected = bizFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setBizFilter(chip.id)}
                      className={`h-8 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        selected
                          ? 'bg-[#061138] text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-[#061138]'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full lg:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={bizSearch}
                  onChange={(e) => setBizSearch(e.target.value)}
                  placeholder="جست‌وجوی نام سالن، مدیر یا شهر..."
                  className="w-full h-9 pr-9 pl-3 rounded-xl border border-slate-200 bg-slate-50/70 text-xs text-[#061138] placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0057FF]"
                />
              </div>
            </div>

            <ResponsiveTable
              keyExtractor={(row) => row.biz.id}
              data={filteredRows}
              emptyMessage="کسب‌وکاری با این فیلتر یافت نشد."
              columns={[
                {
                  key: 'business',
                  header: 'کسب‌وکار و موقعیت',
                  render: ({ biz }) => (
                    <div className="space-y-0.5 min-w-[175px]">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setInspectingBusinessId(biz.id)}
                          className="font-extrabold text-[#061138] hover:text-[#0057FF] text-xs sm:text-sm text-right cursor-pointer transition-colors"
                        >
                          {biz.name}
                        </button>
                      </div>
                      <span className="text-[11px] text-slate-500 flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>
                          {biz.ownerName || 'صاحب کسب‌وکار'} · {biz.city} (
                          {biz.neighborhood})
                        </span>
                      </span>
                      <span className="text-[11px] text-slate-500 tabular-nums block">
                        بیعانه: {toPersianDigits(normalizeDepositPercent(biz.depositPercent))}٪ · پیامک اضافه:{' '}
                        {toPersianDigits(biz.extraSmsBalance ?? 0)}
                      </span>
                      {biz.referredByName || biz.referredByCode ? (
                        <span className="text-[11px] font-bold text-[#059669] block">
                          معرف: {biz.referredByName || 'ثبت‌شده'}
                          {biz.referredByCode ? ` (${biz.referredByCode})` : ''}
                          {biz.referralDiscountRedeemed ? ' · استفاده‌شده' : ' · کد ثبت‌شده'}
                        </span>
                      ) : null}
                    </div>
                  ),
                },
                {
                  key: 'quota',
                  header: 'پکیج و مصرف سهمیه نوبت',
                  render: ({ quotaInfo }) => {
                    const ratio =
                      quotaInfo.quotaLimit > 0
                        ? Math.min(
                            100,
                            Math.round(
                              (quotaInfo.usedBookingsCount /
                                quotaInfo.quotaLimit) *
                                100
                            )
                          )
                        : 0;
                    return (
                      <div className="space-y-1.5 min-w-[205px]">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-[#061138]">
                            {quotaInfo.activePackage
                              ? quotaInfo.activePackage.shortTitle
                              : `${toPersianDigits(quotaInfo.quotaLimit)} نوبت · ${toPersianDigits(quotaInfo.freeTrialDaysLimit)} روز`}
                          </span>
                          <span
                            className={`text-[11px] font-bold tabular-nums ${
                              quotaInfo.isQuotaExhausted
                                ? 'text-rose-700'
                                : 'text-[#059669]'
                            }`}
                          >
                            {toPersianDigits(quotaInfo.usedBookingsCount)} از{' '}
                            {toPersianDigits(quotaInfo.quotaLimit)}
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              quotaInfo.isQuotaExhausted
                                ? 'bg-rose-500'
                                : quotaInfo.activePackage
                                  ? 'bg-[#0057FF]'
                                  : 'bg-[#059669]'
                            }`}
                            style={{ width: `${ratio}%` }}
                          />
                        </div>
                        {quotaInfo.isFreeTrial ? (
                          <div className="flex flex-wrap items-center justify-between gap-1 text-[10.5px] tabular-nums">
                            <span
                              className={`font-bold ${
                                quotaInfo.isTrialTimeExpired
                                  ? 'text-rose-700'
                                  : 'text-slate-500'
                              }`}
                            >
                              {!quotaInfo.isTrialStarted
                                ? `در انتظار شروع ${toPersianDigits(quotaInfo.freeTrialDaysLimit)} روز`
                                : quotaInfo.isTrialTimeExpired
                                  ? `مهلت ${toPersianDigits(quotaInfo.freeTrialDaysLimit)} روزه منقضی`
                                  : `${toPersianDigits(quotaInfo.trialDaysRemaining)} از ${toPersianDigits(quotaInfo.freeTrialDaysLimit)} روز مانده`}
                            </span>
                            {quotaInfo.freeTrialBonusBookings > 0 ? (
                              <span className="font-bold text-emerald-700">
                                +{toPersianDigits(quotaInfo.freeTrialBonusBookings)} هدیه
                              </span>
                            ) : null}
                          </div>
                        ) : (
                          <span
                            className={`text-[10.5px] font-bold tabular-nums block ${
                              quotaInfo.isTrialTimeExpired
                                ? 'text-rose-700'
                                : 'text-[#0057FF]'
                            }`}
                          >
                            {quotaInfo.isTrialTimeExpired
                              ? 'اشتراک منقضی شده (نیاز به تمدید)'
                              : `${toPersianDigits(quotaInfo.trialDaysRemaining)} روز اعتبار مانده`}
                          </span>
                        )}
                      </div>
                    );
                  },
                },
                {
                  key: 'placement',
                  header: 'جایگاه تبلیغاتی',
                  render: ({ biz, isSponsoredActive }) =>
                    isSponsoredActive ? (
                      <div className="space-y-0.5 text-xs">
                        <StatusBadge
                          label={
                            PLACEMENT_LABELS[
                              biz.sponsoredPlacement || 'SEARCH_TOP'
                            ]
                          }
                          tone="primary"
                        />
                        <span className="text-[11px] text-slate-500 tabular-nums block">
                          رتبه {toPersianDigits(biz.sponsoredOrder ?? 1)} ·{' '}
                          {toPersianDigits(biz.sponsoredDaysRemaining ?? 0)} روز
                          باقی‌مانده
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">
                        نمایش عادی
                      </span>
                    ),
                },
                {
                  key: 'quickPlan',
                  header: 'تغییر پلن و تمدید هدیه شروع',
                  render: ({ biz, quotaInfo }) => (
                    <div className="space-y-1.5 min-w-[250px]">
                      <div className="flex flex-wrap items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleResetTrialGift(biz)}
                          className={`h-7 px-2 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                            !quotaInfo.activePackage
                              ? 'bg-[#061138] text-white border-[#061138]'
                              : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          هدیه شروع
                        </button>
                        {TIMETO_MONTHLY_PACKAGES.map((pkg) => {
                          const selected = quotaInfo.activePackage?.id === pkg.id;
                          const compactLabel =
                            pkg.id === 'plan-independent'
                              ? 'پایه'
                              : pkg.id === 'plan-professional'
                                ? 'حرفه‌ای'
                                : 'VIP';
                          return (
                            <button
                              key={pkg.id}
                              type="button"
                              onClick={() => {
                                grantBusinessPlanOrAdByAdmin({
                                  businessId: biz.id,
                                  grantType:
                                    pkg.id === 'plan-vip-brand'
                                      ? 'VIP_AMBASSADOR'
                                      : 'PLAN',
                                  planId: pkg.id,
                                  durationDays: 30,
                                  bonusSmsCount: pkg.freeMarketingSmsMonthly,
                                  isTrialGift: false,
                                  isVipPartner: pkg.id === 'plan-vip-brand',
                                  vipCommissionPercent: 0,
                                });
                              }}
                              className={`h-7 px-2.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                                selected
                                  ? 'bg-[#0057FF] text-white border-[#0057FF]'
                                  : 'bg-white text-slate-600 border-slate-200 hover:border-[#0057FF] hover:text-[#0057FF]'
                              }`}
                            >
                              {compactLabel}
                            </button>
                          );
                        })}
                      </div>
                      <div className="flex flex-wrap items-center gap-1">
                        {quotaInfo.isFreeTrial ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleExtendTrialDays(biz, 7)}
                              className="inline-flex items-center gap-1 h-6 px-2 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10.5px] font-bold hover:bg-emerald-600 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <CalendarPlus className="w-3 h-3" />
                              <span>+۷ روز</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleExtendTrialBookings(biz, 10)}
                              className="inline-flex items-center gap-1 h-6 px-2 rounded-md bg-blue-50 border border-blue-200 text-[#0057FF] text-[10.5px] font-bold hover:bg-[#0057FF] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Gift className="w-3 h-3" />
                              <span>+۱۰ نوبت</span>
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleExtendPaidPlanDays(biz, 30)}
                            className="inline-flex items-center gap-1 h-6 px-2 rounded-md bg-blue-50 border border-blue-200 text-[#0057FF] text-[10.5px] font-bold hover:bg-[#0057FF] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <CalendarPlus className="w-3 h-3" />
                            <span>تمدید +۳۰ روز</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ),
                },
                {
                  key: 'actions',
                  header: 'عملیات و پروفایل',
                  align: 'left',
                  render: ({ biz }) => (
                    <div className="flex flex-col items-end gap-1.5 whitespace-nowrap">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openManageBizModal(biz)}
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        <span>مدیریت پلن و هدیه</span>
                      </Button>
                      <div className="flex items-center gap-2 text-[11px] font-bold text-slate-600">
                        <button
                          type="button"
                          onClick={() => setInspectingBusinessId(biz.id)}
                          className="inline-flex items-center gap-1 hover:text-[#0057FF] cursor-pointer"
                        >
                          <Eye className="w-3 h-3" />
                          <span>پروفایل کامل</span>
                        </button>
                        <span className="text-slate-300">·</span>
                        <Link
                          to={`/me/book/${biz.slug || biz.id}`}
                          className="inline-flex items-center gap-0.5 hover:text-[#0057FF]"
                        >
                          <span>صفحه رزرو</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      </div>
                    </div>
                  ),
                },
              ]}
            />
          </div>
        ) : null}

        {/* تب ۲: تعرفه ۳ پکیج اشتراک ماهانه + بسته‌های تبلیغاتی و پیامک */}
        {activeTab === 'pricing' ? (
          <div className="p-4 sm:p-6 space-y-8">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm sm:text-base font-extrabold text-[#061138]">
                    پکیج‌های اشتراک ۱ ماهه (۳۰ روزه)
                  </h2>
                  <ClickPopover
                    iconOnly
                    tone="blue"
                    align="right"
                    title="مدل سهمیه و اشتراک ماهانه"
                  >
                    <p>
                      هر کسب‌وکار جدید در ابتدا{' '}
                      <strong>
                        {toPersianDigits(FREE_TRIAL_BOOKING_QUOTA)} نوبت رایگان
                        هدیه
                      </strong>{' '}
                      دریافت می‌کند و پس از آن یکی از ۳ پکیج زیر را فعال می‌نماید.
                    </p>
                  </ClickPopover>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {TIMETO_MONTHLY_PACKAGES.map((pkg) => {
                  const matchedPlan = plans.find((p) => p.id === pkg.id);
                  const displayPrice =
                    matchedPlan?.monthlyPriceToman ?? pkg.monthlyPriceToman;
                  const displayFeatures =
                    matchedPlan?.features || pkg.features;
                  return (
                    <div
                      key={pkg.id}
                      className={`p-5 rounded-2xl border flex flex-col justify-between gap-4 ${
                        pkg.isRecommended
                          ? 'bg-[#061138] text-white border-[#061138]'
                          : 'bg-white text-[#061138] border-slate-200'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-[11px] font-bold ${
                              pkg.isRecommended
                                ? 'text-[#00E5FF]'
                                : 'text-[#0057FF]'
                            }`}
                          >
                            {pkg.badge || pkg.shortTitle}
                          </span>
                          <span
                            className={`text-[11px] font-semibold tabular-nums ${
                              pkg.isRecommended
                                ? 'text-slate-300'
                                : 'text-slate-500'
                            }`}
                          >
                            تا {toPersianDigits(pkg.monthlyBookingCap)} نوبت
                          </span>
                        </div>

                        <div>
                          <h3 className="text-base font-black">
                            {matchedPlan?.name || pkg.name}
                          </h3>
                          <p
                            className={`text-xs mt-1 leading-relaxed ${
                              pkg.isRecommended
                                ? 'text-slate-300'
                                : 'text-slate-500'
                            }`}
                          >
                            {matchedPlan?.audience || pkg.audience}
                          </p>
                        </div>

                        <div
                          className={`py-3 border-y ${
                            pkg.isRecommended
                              ? 'border-white/10'
                              : 'border-slate-100'
                          }`}
                        >
                          <div className="flex items-baseline gap-1.5">
                            <span className="text-xl font-black tabular-nums">
                              {formatPriceToman(displayPrice)}
                            </span>
                            <span
                              className={`text-xs ${
                                pkg.isRecommended
                                  ? 'text-slate-300'
                                  : 'text-slate-500'
                              }`}
                            >
                              / ماهانه
                            </span>
                          </div>
                          <div
                            className={`flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-[11px] ${
                              pkg.isRecommended
                                ? 'text-slate-300'
                                : 'text-slate-600'
                            }`}
                          >
                            <span>
                              ظرفیت:{' '}
                              {matchedPlan?.staffLimit ||
                                `تا ${toPersianDigits(pkg.staffLimitCount)} متخصص`}
                            </span>
                            <span>
                              پیامک هدیه:{' '}
                              {toPersianDigits(
                                matchedPlan?.smsQuotaMonthly ??
                                  pkg.freeMarketingSmsMonthly
                              )}
                            </span>
                          </div>
                        </div>

                        <ul className="space-y-1.5 text-xs">
                          {displayFeatures.slice(0, 5).map((f) => (
                            <li key={f} className="flex items-start gap-2">
                              <Check
                                className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                                  pkg.isRecommended
                                    ? 'text-[#00E5FF]'
                                    : 'text-[#059669]'
                                }`}
                              />
                              <span
                                className={
                                  pkg.isRecommended
                                    ? 'text-slate-200'
                                    : 'text-slate-700'
                                }
                              >
                                {f}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {matchedPlan ? (
                        <Button
                          type="button"
                          variant={pkg.isRecommended ? 'secondary' : 'outline'}
                          size="sm"
                          fullWidth
                          onClick={() => openEditPlanModal(matchedPlan)}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>ویرایش تعرفه و امکانات</span>
                        </Button>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-4 pt-6 border-t border-slate-200">
              <h2 className="text-sm sm:text-base font-extrabold text-[#061138]">
                تعرفه جایگاه‌های تبلیغاتی (۷ و ۱۴ روزه) و بسته‌های پیامک
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {adPackages.map((pkg) => (
                  <div
                    key={pkg.id}
                    className="p-5 rounded-2xl border border-slate-200 bg-slate-50/50 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-[#0057FF]">
                          {pkg.badge}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {pkg.slot === 'SMS_ADDON'
                            ? `${toPersianDigits(pkg.smsCount ?? 200)} پیامک`
                            : 'دوره ۷ / ۱۴ روزه'}
                        </span>
                      </div>
                      <h3 className="text-sm font-black text-[#061138]">
                        {pkg.title}
                      </h3>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {pkg.description}
                      </p>
                      <div className="pt-2 border-t border-slate-200/80 space-y-1 text-xs tabular-nums">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500">
                            {pkg.slot === 'SMS_ADDON'
                              ? 'قیمت بسته:'
                              : 'تعرفه ۱۴ روزه:'}
                          </span>
                          <span className="font-black text-[#061138]">
                            {formatPriceToman(pkg.priceToman)}
                          </span>
                        </div>
                        {pkg.slot !== 'SMS_ADDON' && pkg.weeklyPriceToman ? (
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500">
                              تعرفه ۷ روزه:
                            </span>
                            <span className="font-bold text-slate-700">
                              {formatPriceToman(pkg.weeklyPriceToman)}
                            </span>
                          </div>
                        ) : null}
                      </div>
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      fullWidth
                      onClick={() => openEditAdPkgModal(pkg)}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>ویرایش بسته</span>
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {/* تب ۳: سفارش‌های در انتظار تایید */}
        {activeTab === 'orders' ? (
          <div className="p-4 sm:p-6">
            <ResponsiveTable
              keyExtractor={(o) => o.id}
              data={realPendingOrders}
              emptyMessage="در حال حاضر سفارش اشتراک یا تبلیغ در انتظار تاییدی وجود ندارد."
              columns={[
                {
                  key: 'biz',
                  header: 'کسب‌وکار و سفارش',
                  render: (o) => (
                    <div className="space-y-0.5">
                      <span className="font-extrabold text-[#061138] text-xs sm:text-sm block">
                        {o.businessName}
                      </span>
                      <span className="text-xs text-slate-600 block">
                        {o.itemTitle}
                      </span>
                      {o.referralCode || o.referrerName ? (
                        <span className="text-[11px] font-bold text-[#059669] block">
                          معرف: {o.referrerName || 'کد معرف'}{' '}
                          {o.referralCode ? `(${o.referralCode})` : ''}
                          {o.originalAmountToman && o.referralDiscountToman
                            ? ` · ${toPersianDigits(Math.round((o.referralDiscountToman / o.originalAmountToman) * 100))}٪ تخفیف`
                            : ' · دارای تخفیف'}
                        </span>
                      ) : null}
                      <span
                        dir="ltr"
                        className="font-mono text-[11px] text-slate-500 block"
                      >
                        Ref: {o.trackingCode}
                      </span>
                    </div>
                  ),
                },
                {
                  key: 'amount',
                  header: 'مبلغ پرداختی',
                  render: (o) => (
                    <div className="tabular-nums text-xs space-y-0.5">
                      {o.originalAmountToman &&
                      o.referralDiscountToman &&
                      o.referralDiscountToman > 0 ? (
                        <span className="text-[11px] text-slate-400 line-through block">
                          {formatPriceToman(o.originalAmountToman)}
                        </span>
                      ) : null}
                      <span className="font-black text-[#0057FF] block">
                        {formatPriceToman(o.amountToman)}
                      </span>
                      {o.requestedDurationDays ? (
                        <span className="text-[11px] text-slate-500">
                          مدت: {toPersianDigits(o.requestedDurationDays)} روز
                        </span>
                      ) : null}
                    </div>
                  ),
                },
                {
                  key: 'date',
                  header: 'تاریخ ثبت',
                  render: (o) => (
                    <span className="text-xs text-slate-600 tabular-nums">
                      {toPersianDigits(o.createdAtJalali)}
                    </span>
                  ),
                },
                {
                  key: 'actions',
                  header: 'تایید و فعال‌سازی',
                  align: 'left',
                  render: (o) => (
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={() => reviewPaymentOrder(o.id, 'APPROVED')}
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>تایید و فعال‌سازی</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => reviewPaymentOrder(o.id, 'REJECTED')}
                      >
                        رد
                      </Button>
                    </div>
                  ),
                },
              ]}
            />
          </div>
        ) : null}
      </div>

      {/* مودال ۱: ویرایش پکیج اشتراک */}
      <Modal
        isOpen={Boolean(editingPlan)}
        onClose={() => setEditingPlan(null)}
        title={`ویرایش پکیج اشتراک: ${editingPlan?.name ?? ''}`}
        description="تغییرات بلافاصله در پنل انتخاب اشتراک کسب‌وکارها اعمال می‌شود."
      >
        <form onSubmit={handleSavePlan} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField id="edit-plan-name" label="نام پکیج اشتراک" required>
              <Input
                id="edit-plan-name"
                value={planNameInput}
                onChange={(e) => setPlanNameInput(e.target.value)}
              />
            </FormField>
            <FormField
              id="edit-plan-price"
              label="قیمت اشتراک ۱ ماهه (تومان)"
              required
            >
              <Input
                id="edit-plan-price"
                dir="ltr"
                type="number"
                value={planPriceInput}
                onChange={(e) => setPlanPriceInput(e.target.value)}
              />
            </FormField>
            <FormField
              id="edit-plan-staff"
              label="متن ظرفیت متخصصان"
              required
            >
              <Input
                id="edit-plan-staff"
                value={planStaffInput}
                onChange={(e) => setPlanStaffInput(e.target.value)}
              />
            </FormField>
            <FormField
              id="edit-plan-sms"
              label="سهمیه پیامک ماهانه هدیه (عدد)"
              required
            >
              <Input
                id="edit-plan-sms"
                dir="ltr"
                type="number"
                value={planSmsInput}
                onChange={(e) => setPlanSmsInput(e.target.value)}
              />
            </FormField>
          </div>

          <FormField id="edit-plan-aud" label="مخاطب هدف پکیج">
            <Input
              id="edit-plan-aud"
              value={planAudienceInput}
              onChange={(e) => setPlanAudienceInput(e.target.value)}
            />
          </FormField>

          <FormField
            id="edit-plan-features"
            label="امکانات پکیج (هر ویژگی در یک خط)"
          >
            <textarea
              id="edit-plan-features"
              rows={4}
              value={planFeaturesInput}
              onChange={(e) => setPlanFeaturesInput(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs text-[#061138] focus:outline-none focus:border-[#0057FF]"
            />
          </FormField>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditingPlan(null)}
            >
              انصراف
            </Button>
            <Button type="submit" variant="primary">
              <Check className="w-4 h-4" />
              <span>ذخیره تغییرات</span>
            </Button>
          </div>
        </form>
      </Modal>

      {/* مودال ۲: ویرایش بسته تبلیغاتی / پیامک */}
      <Modal
        isOpen={Boolean(editingAdPkg)}
        onClose={() => setEditingAdPkg(null)}
        title={`ویرایش بسته: ${editingAdPkg?.title ?? ''}`}
        description="تغییر تعرفه ۷ و ۱۴ روزه و شرح جایگاه تبلیغاتی یا بسته پیامک"
      >
        <form onSubmit={handleSaveAdPkg} className="space-y-4">
          <FormField id="edit-ad-title" label="عنوان بسته" required>
            <Input
              id="edit-ad-title"
              value={adTitleInput}
              onChange={(e) => setAdTitleInput(e.target.value)}
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
              id="edit-ad-monthly"
              label={
                editingAdPkg?.slot === 'SMS_ADDON'
                  ? 'قیمت بسته پیامک (تومان)'
                  : 'تعرفه ۱۴ روزه (تومان)'
              }
              required
            >
              <Input
                id="edit-ad-monthly"
                dir="ltr"
                type="number"
                value={adMonthlyPriceInput}
                onChange={(e) => setAdMonthlyPriceInput(e.target.value)}
              />
            </FormField>

            {editingAdPkg?.slot !== 'SMS_ADDON' ? (
              <FormField
                id="edit-ad-weekly"
                label="تعرفه ۷ روزه (تومان)"
                required
              >
                <Input
                  id="edit-ad-weekly"
                  dir="ltr"
                  type="number"
                  value={adWeeklyPriceInput}
                  onChange={(e) => setAdWeeklyPriceInput(e.target.value)}
                />
              </FormField>
            ) : (
              <FormField
                id="edit-ad-sms-count"
                label="تعداد پیامک داخل بسته"
                required
              >
                <Input
                  id="edit-ad-sms-count"
                  dir="ltr"
                  type="number"
                  value={adSmsCountInput}
                  onChange={(e) => setAdSmsCountInput(e.target.value)}
                />
              </FormField>
            )}
          </div>

          <FormField id="edit-ad-cap" label="برچسب اولویت / ظرفیت">
            <Input
              id="edit-ad-cap"
              value={adCapacityInput}
              onChange={(e) => setAdCapacityInput(e.target.value)}
            />
          </FormField>

          <FormField id="edit-ad-desc" label="توضیحات بسته">
            <Input
              id="edit-ad-desc"
              value={adDescInput}
              onChange={(e) => setAdDescInput(e.target.value)}
            />
          </FormField>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditingAdPkg(null)}
            >
              انصراف
            </Button>
            <Button type="submit" variant="primary">
              <Check className="w-4 h-4" />
              <span>ذخیره تعرفه</span>
            </Button>
          </div>
        </form>
      </Modal>

      {/* مودال ۳: مدیریت اشتراک، هدیه شروع (۷ روز / ۱۰ نوبت)، جایگاه تبلیغاتی و پیامک یک کسب‌وکار */}
      <Modal
        isOpen={Boolean(managingBiz)}
        onClose={() => setManagingBiz(null)}
        title={`مدیریت پلن، هدیه شروع و جایگاه: ${managingBiz?.name ?? ''}`}
        description="تمدید هدیه ۷ روزه و ۱۰ نوبت رایگان، تغییر یا تمدید اشتراک پولی، تنظیم بنر تبلیغاتی و دسترسی سریع به پروفایل"
      >
        <form onSubmit={handleSaveBizPlacement} className="space-y-4">
          {managingBiz ? (
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <div className="min-w-0">
                <p className="font-extrabold text-[#061138] truncate">
                  {managingBiz.name} · {managingBiz.city} ({managingBiz.neighborhood})
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                  مالک: {managingBiz.ownerName || 'صاحب کسب‌وکار'} ·{' '}
                  {managingBiz.ownerPhone || managingBiz.phoneDisplay}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const id = managingBiz.id;
                    setManagingBiz(null);
                    setInspectingBusinessId(id);
                  }}
                  className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-white border border-slate-200 text-[#061138] text-[11px] font-bold hover:border-[#0057FF] hover:text-[#0057FF] cursor-pointer whitespace-nowrap"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>پروفایل کامل</span>
                </button>
                <Link
                  to={`/me/book/${managingBiz.slug || managingBiz.id}`}
                  className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-[#061138] text-white text-[11px] font-bold hover:bg-[#0057FF] whitespace-nowrap"
                >
                  <span>صفحه رزرو</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
            </div>
          ) : null}

          <FormField
            id="modal-select-business"
            label="انتخاب کسب‌وکار"
            required
          >
            <Select
              id="modal-select-business"
              value={managingBiz?.id || ''}
              onChange={(e) => {
                const chosen = realActiveBusinesses.find(
                  (b) => b.id === e.target.value
                );
                if (chosen) openManageBizModal(chosen);
              }}
              options={realActiveBusinesses.map((b) => ({
                value: b.id,
                label: `${b.name} (${b.city} — ${b.neighborhood})`,
              }))}
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField id="biz-plan-select" label="پکیج اشتراک فعال">
              <Select
                id="biz-plan-select"
                value={bizPlanName}
                onChange={(e) => {
                  const nextVal = e.target.value;
                  setBizPlanName(nextVal);
                  const isTrialNext =
                    nextVal.includes('رایگان') ||
                    nextVal.includes('هدیه') ||
                    nextVal.includes('شروع');
                  setBizSubStatus(
                    isTrialNext
                      ? SubscriptionStatus.Trial
                      : SubscriptionStatus.Active
                  );
                }}
                options={[
                  {
                    value: '۱۰ نوبت رایگان هدیه شروع طی ۷ روز (کارمزد ۰٪)',
                    label: 'هدیه شروع (۱۰ نوبت پایه · ۷ روز)',
                  },
                  ...TIMETO_MONTHLY_PACKAGES.map((p) => ({
                    value: p.name,
                    label: `${p.name} (${formatPriceToman(p.monthlyPriceToman)})`,
                  })),
                ]}
              />
            </FormField>

            <FormField id="biz-sub-status" label="وضعیت اشتراک">
              <Select
                id="biz-sub-status"
                value={bizSubStatus}
                onChange={(e) =>
                  setBizSubStatus(e.target.value as SubscriptionStatus)
                }
                options={[
                  { value: SubscriptionStatus.Trial, label: 'دوره هدیه شروع (فعال)' },
                  { value: SubscriptionStatus.Active, label: 'اشتراک پولی (فعال)' },
                  { value: SubscriptionStatus.Expired, label: 'متوقف / منقضی‌شده' },
                ]}
              />
            </FormField>
          </div>

          {bizPlanName.includes('رایگان') ||
          bizPlanName.includes('هدیه') ||
          bizPlanName.includes('شروع') ? (
            <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-emerald-950 flex items-center gap-1.5">
                  <Gift className="w-4 h-4 text-emerald-600" />
                  <span>مدیریت و تمدید هدیه شروع (۷ روز / ۱۰ نوبت رایگان)</span>
                </span>
                {managingBiz ? (
                  <button
                    type="button"
                    onClick={() => {
                      setBizTrialDays(String(FREE_TRIAL_DAYS_QUOTA));
                      setBizTrialBonusBookings('0');
                      setBizSubStatus(SubscriptionStatus.Trial);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 hover:underline cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>بازنشانی پایه</span>
                  </button>
                ) : null}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <FormField id="biz-trial-days" label="روزهای باقی‌مانده هدیه از امروز">
                    <Input
                      id="biz-trial-days"
                      dir="ltr"
                      type="number"
                      min={0}
                      max={365}
                      value={bizTrialDays}
                      onChange={(e) => setBizTrialDays(e.target.value)}
                    />
                  </FormField>
                  <div className="flex flex-wrap items-center gap-1">
                    {[3, 7, 14, 30].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => {
                          setBizTrialDays(
                            String((Math.max(0, Number(bizTrialDays) || 0)) + d)
                          );
                          setBizSubStatus(SubscriptionStatus.Trial);
                        }}
                        className="h-6 px-2 rounded-md bg-white border border-emerald-200 text-emerald-800 text-[10.5px] font-bold hover:bg-emerald-600 hover:text-white transition-colors cursor-pointer"
                      >
                        +{toPersianDigits(d)} روز
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <FormField
                    id="biz-trial-bonus"
                    label={`نوبت رایگان اضافه (روی پایه ${toPersianDigits(FREE_TRIAL_BOOKING_QUOTA)} نوبت)`}
                  >
                    <Input
                      id="biz-trial-bonus"
                      dir="ltr"
                      type="number"
                      min={0}
                      max={5000}
                      value={bizTrialBonusBookings}
                      onChange={(e) => setBizTrialBonusBookings(e.target.value)}
                    />
                  </FormField>
                  <div className="flex flex-wrap items-center gap-1">
                    {[5, 10, 20].map((bCount) => (
                      <button
                        key={bCount}
                        type="button"
                        onClick={() => {
                          setBizTrialBonusBookings(
                            String(
                              Math.max(0, Number(bizTrialBonusBookings) || 0) +
                                bCount
                            )
                          );
                          setBizSubStatus(SubscriptionStatus.Trial);
                        }}
                        className="h-6 px-2 rounded-md bg-white border border-blue-200 text-[#0057FF] text-[10.5px] font-bold hover:bg-[#0057FF] hover:text-white transition-colors cursor-pointer"
                      >
                        +{toPersianDigits(bCount)} نوبت
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <p className="text-[11px] text-emerald-900 tabular-nums">
                سقف نهایی نوبت هدیه پس از ذخیره:{' '}
                <strong>
                  {toPersianDigits(
                    FREE_TRIAL_BOOKING_QUOTA +
                      Math.max(0, Math.round(Number(bizTrialBonusBookings) || 0))
                  )}{' '}
                  نوبت رایگان
                </strong>{' '}
                طی{' '}
                <strong>
                  {toPersianDigits(Math.max(0, Math.round(Number(bizTrialDays) || 0)))}{' '}
                  روز
                </strong>
              </p>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-200 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[#061138] flex items-center gap-1.5">
                  <Crown className="w-4 h-4 text-[#0057FF]" />
                  <span>مدت اعتبار اشتراک پولی (روز از امروز)</span>
                </span>
                <button
                  type="button"
                  onClick={() => setBizSubStatus(SubscriptionStatus.Expired)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 hover:underline cursor-pointer"
                >
                  <PauseCircle className="w-3.5 h-3.5" />
                  <span>توقف / انقضا</span>
                </button>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <Input
                  id="biz-paid-days"
                  dir="ltr"
                  type="number"
                  min={0}
                  max={365}
                  value={bizPaidPlanDays}
                  onChange={(e) => setBizPaidPlanDays(e.target.value)}
                />
                <div className="flex items-center gap-1.5 shrink-0">
                  {[15, 30, 90].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        setBizPaidPlanDays(
                          String(Math.max(0, Number(bizPaidPlanDays) || 0) + d)
                        );
                        setBizSubStatus(SubscriptionStatus.Active);
                      }}
                      className="h-9 px-2.5 rounded-lg bg-white border border-blue-200 text-[#0057FF] text-xs font-bold hover:bg-[#0057FF] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                    >
                      +{toPersianDigits(d)} روز
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-extrabold text-[#061138]">
                وضعیت نمایش تبلیغاتی (Sponsored)
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                در صورت فعال بودن، این مرکز در جایگاه انتخابی بالاتر از نتایج عادی نمایش داده می‌شود.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setBizSponsoredActive((prev) => !prev)}
              className={`h-9 px-3.5 rounded-xl text-xs font-extrabold transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                bizSponsoredActive
                  ? 'bg-[#059669] text-white'
                  : 'bg-white border border-slate-300 text-slate-600'
              }`}
            >
              {bizSponsoredActive ? 'تبلیغ فعال' : 'نمایش عادی'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <FormField id="biz-slot" label="محل نمایش تبلیغ" required>
              <Select
                id="biz-slot"
                value={bizPlacementSlot}
                onChange={(e) =>
                  setBizPlacementSlot(e.target.value as SponsoredPlacementSlot)
                }
                options={[
                  {
                    value: 'HERO_SPOTLIGHT',
                    label: PLACEMENT_LABELS.HERO_SPOTLIGHT,
                  },
                  {
                    value: 'HOME_BANNER',
                    label: PLACEMENT_LABELS.HOME_BANNER,
                  },
                  {
                    value: 'SEARCH_TOP',
                    label: PLACEMENT_LABELS.SEARCH_TOP,
                  },
                ]}
              />
            </FormField>

            <FormField id="biz-order" label="رتبه قرارگیری" required>
              <Select
                id="biz-order"
                value={bizSponsoredOrder}
                onChange={(e) => setBizSponsoredOrder(e.target.value)}
                options={[
                  { value: '1', label: 'رتبه ۱ (اولین کارت)' },
                  { value: '2', label: 'رتبه ۲' },
                  { value: '3', label: 'رتبه ۳' },
                  { value: '4', label: 'رتبه ۴' },
                  { value: '5', label: 'رتبه ۵' },
                ]}
              />
            </FormField>

            <FormField
              id="biz-days"
              label="مدت تبلیغ (حداکثر ۱۴ روز)"
              required
            >
              <Input
                id="biz-days"
                dir="ltr"
                type="number"
                min={0}
                max={14}
                value={bizSponsoredDays}
                onChange={(e) => setBizSponsoredDays(e.target.value)}
              />
            </FormField>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-500">
              مدت سریع تبلیغ:
            </span>
            {[3, 7, 10, 14].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setBizSponsoredDays(String(d))}
                className="h-7 px-2.5 rounded-lg bg-slate-100 text-[#061138] text-[11px] font-bold hover:bg-[#0057FF] hover:text-white transition-colors cursor-pointer"
              >
                {toPersianDigits(d)} روز
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField id="biz-label-input" label="متن برچسب روی کارت سالن">
              <Input
                id="biz-label-input"
                value={bizSponsoredLabel}
                onChange={(e) => setBizSponsoredLabel(e.target.value)}
                placeholder="مثلاً پیشنهاد ویژه رزرو آنلاین"
              />
            </FormField>

            <div className="space-y-1.5">
              <FormField id="biz-extra-sms" label="موجودی پیامک اضافه">
                <Input
                  id="biz-extra-sms"
                  dir="ltr"
                  type="number"
                  min={0}
                  value={bizExtraSms}
                  onChange={(e) => setBizExtraSms(e.target.value)}
                />
              </FormField>
              <div className="flex flex-wrap items-center gap-1.5">
                {[100, 200, 500].map((pack) => (
                  <button
                    key={pack}
                    type="button"
                    onClick={() =>
                      setBizExtraSms(
                        String((Number(bizExtraSms) || 0) + pack)
                      )
                    }
                    className="h-6 px-2 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold hover:bg-emerald-600 hover:text-white transition-colors cursor-pointer"
                  >
                    +{toPersianDigits(pack)} پیامک
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
            <Button
              type="button"
              variant="outline"
              onClick={() => setManagingBiz(null)}
            >
              انصراف
            </Button>
            <Button type="submit" variant="primary">
              <Check className="w-4 h-4" />
              <span>ذخیره تنظیمات</span>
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
    </div>
  );
};

type PaymentsWorkspaceTab = 'settlements' | 'ledger' | 'orders' | 'gateway';

/** ۶. مالی، تسویه شبا (پایا)، دفتر بیعانه و درگاه زیبال (/admin/payments) */
export const AdminPaymentsPage: React.FC = () => {
  const {
    paymentConfig,
    updatePaymentConfig,
    paymentOrders,
    reviewPaymentOrder,
    businesses,
    appointments,
    services,
    settlementRequests,
    markSettlementPaid,
    runNightlyBatchSettlement,
    syncAdminLiveNow,
    dataMode,
    showToast,
  } = usePrototypeData();

  const [searchParams] = useSearchParams();
  const initialPaymentTab = (() => {
    const t = searchParams.get('tab');
    if (t === 'orders' || t === 'ledger' || t === 'gateway' || t === 'settlements') {
      return t;
    }
    return 'settlements';
  })();
  const [activeTab, setActiveTab] =
    useState<PaymentsWorkspaceTab>(initialPaymentTab);
  const [isSyncing, setIsSyncing] = useState(false);

  useEffect(() => {
    const t = searchParams.get('tab');
    if (t === 'orders' || t === 'ledger' || t === 'gateway' || t === 'settlements') {
      setActiveTab(t);
    }
    const typeParam = searchParams.get('type');
    if (
      typeParam === 'WORKSHOPS_ADDON' ||
      typeParam === 'PLAN' ||
      typeParam === 'AD_PACKAGE' ||
      typeParam === 'SMS_PACK' ||
      typeParam === 'ALL'
    ) {
      setOrderTypeFilter(typeParam);
    }
  }, [searchParams]);

  // فیلتر دفتر بیعانه نوبت‌ها
  const [depositLedgerFilter, setDepositLedgerFilter] = useState<
    'ALL' | 'ACTIVE' | 'CANCELLED'
  >('ALL');
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [ledgerPage, setLedgerPage] = useState(1);

  // فیلتر سفارش‌های اشتراک، تبلیغ و افزونه
  const [orderStatusFilter, setOrderStatusFilter] = useState<
    'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'
  >('ALL');
  const initialOrderTypeFilter = (() => {
    const typeParam = searchParams.get('type');
    if (
      typeParam === 'WORKSHOPS_ADDON' ||
      typeParam === 'PLAN' ||
      typeParam === 'AD_PACKAGE' ||
      typeParam === 'SMS_PACK'
    ) {
      return typeParam;
    }
    return 'ALL';
  })();
  const [orderTypeFilter, setOrderTypeFilter] = useState<
    'ALL' | 'WORKSHOPS_ADDON' | 'PLAN' | 'AD_PACKAGE' | 'SMS_PACK'
  >(initialOrderTypeFilter);

  // تنظیمات درگاه زیبال
  const [zibalMerchantId, setZibalMerchantId] = useState(
    paymentConfig.zibalMerchantId || paymentConfig.zarinpalMerchantId || ''
  );
  const [settlementCycle, setSettlementCycle] = useState<'WEEKLY' | 'BIWEEKLY'>(
    paymentConfig.settlementCycle ?? 'WEEKLY'
  );
  const [shebaNumber, setShebaNumber] = useState(
    paymentConfig.shebaNumber || ''
  );
  const [detectedServerIp, setDetectedServerIp] = useState<string>('');

  useEffect(() => {
    void syncAdminLiveNow();
    const token = getSavedSessionToken();
    if (!token) return;
    fetch('/api/v1/payments/zibal/server-ip', {
      credentials: 'include',
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { outgoingIp?: string } | null) => {
        if (d?.outgoingIp) setDetectedServerIp(d.outgoingIp);
      })
      .catch(() => {});
  }, []);

  const paymentSummary = useMemo(
    () =>
      computePlatformAdminSummary({
        businesses,
        appointments,
        services,
        settlementRequests,
        paymentOrders,
        commissionConfig: paymentConfig,
      }),
    [
      businesses,
      appointments,
      services,
      settlementRequests,
      paymentOrders,
      paymentConfig,
    ]
  );

  const realOrders = useMemo(
    () =>
      paymentOrders.filter(
        (o) =>
          dataMode === 'mock' ||
          isRealPaymentOrder(o) ||
          o.itemType === 'WORKSHOPS_ADDON'
      ),
    [paymentOrders, dataMode]
  );

  const pendingOrdersCount = useMemo(
    () => realOrders.filter((o) => o.status === 'PENDING').length,
    [realOrders]
  );

  const pendingSettlementsCount = useMemo(
    () => settlementRequests.filter((s) => s.status === 'PENDING').length,
    [settlementRequests]
  );

  const salonsWithWalletBalance = useMemo(
    () =>
      paymentSummary.businessDossiers.filter((d) => d.netPayableToman > 0),
    [paymentSummary.businessDossiers]
  );

  const filteredLedgerEntries = useMemo(() => {
    const q = normalizeAdminSearchText(ledgerSearch);
    return paymentSummary.allDepositLedgerEntries.filter((entry) => {
      if (depositLedgerFilter === 'CANCELLED' && !entry.isCancelled) {
        return false;
      }
      if (depositLedgerFilter === 'ACTIVE' && entry.isCancelled) {
        return false;
      }
      if (!q) return true;
      const hay = normalizeAdminSearchText(
        [
          entry.appointment.customerName,
          entry.appointment.customerPhone,
          entry.appointment.paymentTrackingCode,
          entry.appointment.referenceCode,
          entry.business.name,
          entry.appointment.serviceTitle,
        ].join(' ')
      );
      return hay.includes(q);
    });
  }, [paymentSummary.allDepositLedgerEntries, depositLedgerFilter, ledgerSearch]);

  const LEDGER_PAGE_SIZE = 12;
  const totalLedgerPages = Math.max(
    1,
    Math.ceil(filteredLedgerEntries.length / LEDGER_PAGE_SIZE)
  );
  const safeLedgerPage = Math.min(ledgerPage, totalLedgerPages);
  const pagedLedgerEntries = filteredLedgerEntries.slice(
    (safeLedgerPage - 1) * LEDGER_PAGE_SIZE,
    safeLedgerPage * LEDGER_PAGE_SIZE
  );

  const workshopsAddonStats = useMemo(() => {
    const addonOrders = realOrders.filter(
      (o) => o.itemType === 'WORKSHOPS_ADDON'
    );
    const approvedAddonOrders = addonOrders.filter(
      (o) => o.status === 'APPROVED'
    );
    const totalRevenueToman = approvedAddonOrders.reduce(
      (sum, o) => sum + Math.max(0, Number(o.amountToman) || 0),
      0
    );
    const activeAddonBusinesses = businesses.filter(
      (b) => isRealPlatformBusiness(b) && isPaidWorkshopsAddonActive(b)
    );
    return {
      totalCount: addonOrders.length,
      approvedCount: approvedAddonOrders.length,
      totalRevenueToman,
      activeAddonBusinesses,
    };
  }, [realOrders, businesses]);

  const filteredOrders = useMemo(
    () =>
      realOrders.filter((o) => {
        if (orderStatusFilter !== 'ALL' && o.status !== orderStatusFilter) {
          return false;
        }
        if (orderTypeFilter !== 'ALL' && o.itemType !== orderTypeFilter) {
          return false;
        }
        return true;
      }),
    [realOrders, orderStatusFilter, orderTypeFilter]
  );

  const handleSaveGateway = (e: React.FormEvent) => {
    e.preventDefault();
    updatePaymentConfig({
      activeMethod: 'ZIBAL',
      zibalMerchantId: zibalMerchantId.trim(),
      zarinpalMerchantId: zibalMerchantId.trim(),
      shebaNumber: shebaNumber.trim(),
      maleCommissionPercent: 0,
      laserCommissionPercent: 0,
      femaleCommissionPercent: 0,
      settlementCycle,
      platformCommissionPercent: 0,
    });
  };

  const handleExportPayaCsv = () => {
    const pendingList = settlementRequests.filter((s) => s.status === 'PENDING');
    if (pendingList.length === 0) {
      showToast('در حال حاضر درخواست تسویه شبای در انتظار واریزی وجود ندارد.');
      return;
    }
    const escapeCsv = (val: string) => {
      const safe = /^[=+\-@]/.test(val) ? `'${val}` : val;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const header =
      'BusinessName,OwnerName,ShebaNumber,AmountToman,AmountRial,RequestId\n';
    const rows = pendingList
      .map(
        (s) =>
          `${escapeCsv(s.businessName)},${escapeCsv(s.ownerName || '')},${escapeCsv(s.shebaNumber)},${s.netPayoutToman},${s.netPayoutToman * 10},${escapeCsv(s.id)}`
      )
      .join('\n');
    const blob = new Blob(['\uFEFF' + header + rows], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `timeto-paya-settlements-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(
      `فایل CSV واریز گروهی پایا برای ${toPersianDigits(pendingList.length)} کسب‌وکار دانلود شد.`
    );
  };

  const handleManualSync = async () => {
    setIsSyncing(true);
    try {
      await syncAdminLiveNow();
      showToast('دفتر مالی و تسویه‌ها با سرور همگام‌سازی شد.');
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* سرصفحه اجرایی */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Link to="/admin" className="hover:text-[#061138] transition-colors">
              پیشخوان کلان
            </Link>
            <span>/</span>
            <span className="text-[#061138] font-bold">مالی و تسویه شبا</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-[#061138] tracking-tight">
            مدیریت مالی، تسویه شبا و درگاه زیبال
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            کنترل پرونده تسویه سالن‌ها، دفتر کل بیعانه‌ها، سفارش‌های اشتراک و پیکربندی درگاه پرداخت
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleManualSync}
            disabled={isSyncing}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:border-slate-300 hover:text-[#061138] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`}
            />
            <span>بروزرسانی زنده</span>
          </button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportPayaCsv}
          >
            <Download className="w-3.5 h-3.5" />
            <span>خروجی CSV پایا</span>
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => runNightlyBatchSettlement()}
          >
            <Check className="w-3.5 h-3.5" />
            <span>
              ایجاد لیست تسویه ({toPersianDigits(salonsWithWalletBalance.length)})
            </span>
          </Button>
        </div>
      </div>

      {/* نوار ۴ کارت KPI مالی هم‌تراز با داشبورد */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 rounded-2xl overflow-hidden border border-slate-200">
        <div className="bg-white p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold">مانده قابل تسویه شبا</span>
            <Wallet className="w-4 h-4 text-[#0057FF]" />
          </div>
          <p className="text-lg sm:text-xl font-black text-[#061138] tabular-nums">
            {formatPriceToman(paymentSummary.totalPendingPayableToman)}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {toPersianDigits(salonsWithWalletBalance.length)} سالن دارای مانده
          </p>
        </div>

        <div className="bg-white p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold">کل بیعانه ورودی درگاه</span>
            <CreditCard className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-lg sm:text-xl font-black text-[#061138] tabular-nums">
            {formatPriceToman(paymentSummary.totalOnlineDepositsToman)}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {toPersianDigits(paymentSummary.allDepositLedgerEntries.length)}{' '}
            تراکنش ثبت‌شده
          </p>
        </div>

        <div className="bg-white p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold">درآمد خالص پلتفرم</span>
            <Sparkles className="w-4 h-4 text-[#059669]" />
          </div>
          <p className="text-lg sm:text-xl font-black text-[#059669] tabular-nums">
            {formatPriceToman(paymentSummary.platformNetRevenueToman)}
          </p>
          <p className="text-[11px] text-slate-500">
            از اشتراک‌ها، تبلیغات و افزونه دوره‌ها
          </p>
        </div>

        <div className="bg-white p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold">صف تایید مالی</span>
            <AlertCircle
              className={`w-4 h-4 ${
                pendingOrdersCount + pendingSettlementsCount > 0
                  ? 'text-amber-600'
                  : 'text-slate-400'
              }`}
            />
          </div>
          <p className="text-lg sm:text-xl font-black text-[#061138] tabular-nums">
            {toPersianDigits(pendingOrdersCount + pendingSettlementsCount)}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {toPersianDigits(pendingSettlementsCount)} پایا ·{' '}
            {toPersianDigits(pendingOrdersCount)} سفارش اشتراک
          </p>
        </div>
      </div>

      {/* فضای کاری ۴ تب مالی */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 border-b border-slate-200 overflow-x-auto">
          <div className="flex items-center gap-1">
            {(
              [
                {
                  id: 'settlements' as const,
                  label: 'تسویه شبا و پرونده سالن‌ها',
                  count: pendingSettlementsCount,
                  alert: pendingSettlementsCount > 0,
                },
                {
                  id: 'ledger' as const,
                  label: 'دفتر بیعانه نوبت‌ها',
                  count: paymentSummary.allDepositLedgerEntries.length,
                },
                {
                  id: 'orders' as const,
                  label: 'سفارش‌های اشتراک، تبلیغ و افزونه',
                  count: realOrders.length,
                  alert: pendingOrdersCount > 0,
                },
                {
                  id: 'gateway' as const,
                  label: 'تنظیمات درگاه زیبال',
                },
              ] as Array<{
                id: PaymentsWorkspaceTab;
                label: string;
                count?: number;
                alert?: boolean;
              }>
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative inline-flex items-center gap-2 px-3.5 py-3.5 text-xs sm:text-sm font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'text-[#0057FF]'
                      : 'text-slate-600 hover:text-[#061138]'
                  }`}
                >
                  <span>{tab.label}</span>
                  {typeof tab.count === 'number' ? (
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-black tabular-nums ${
                        tab.alert
                          ? 'bg-amber-50 text-amber-800 border border-amber-200'
                          : active
                            ? 'bg-[#EFF6FF] text-[#0057FF]'
                            : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {toPersianDigits(tab.count)}
                    </span>
                  ) : null}
                  {active ? (
                    <span className="absolute inset-x-2 bottom-0 h-0.5 bg-[#0057FF] rounded-t-full" />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        {/* تب ۱: پرونده مالی سالن‌ها + صف درخواست‌های تسویه پایا */}
        {activeTab === 'settlements' ? (
          <div className="p-4 sm:p-6 space-y-8">
            <BusinessFinancialDossierTable embedded businesses={businesses} />

            <div className="pt-6 border-t border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm sm:text-base font-extrabold text-[#061138]">
                    درخواست‌های تسویه شبا (پایا)
                  </h2>
                  <ClickPopover
                    iconOnly
                    tone="emerald"
                    align="right"
                    wide
                    title="روند واریز پایا و ثبت رسید"
                  >
                    <p>
                      ۱. بیعانه نوبت‌ها از درگاه زیبال در مانده قابل تسویه هر
                      سالن ثبت می‌شود.
                    </p>
                    <p>
                      ۲. با کپی شبا یا دریافت فایل CSV پایا، انتقال را از
                      اینترنت‌بانک یا پنل زیبال انجام دهید.
                    </p>
                    <p>
                      ۳. با زدن «تایید واریز شبا» رسید رسمی در پنل سالن ثبت و
                      مانده آن صفر می‌شود.
                    </p>
                  </ClickPopover>
                </div>
                <span className="text-xs text-slate-500 tabular-nums">
                  مجموع {toPersianDigits(settlementRequests.length)} درخواست ثبت‌شده
                </span>
              </div>

              <ResponsiveTable
                keyExtractor={(s) => s.id}
                data={settlementRequests}
                emptyMessage="هنوز درخواست تسویه شبایی ثبت نشده است. می‌توانید از دکمه «ایجاد لیست تسویه» در بالای صفحه استفاده کنید."
                columns={[
                  {
                    key: 'biz',
                    header: 'سالن و صاحب حساب',
                    render: (s) => (
                      <div>
                        <span className="font-extrabold text-[#061138] text-xs sm:text-sm block">
                          {s.businessName}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {s.ownerName}
                        </span>
                      </div>
                    ),
                  },
                  {
                    key: 'sheba',
                    header: 'شماره شبا (IR)',
                    render: (s) => (
                      <div className="flex items-center gap-1.5">
                        <span
                          dir="ltr"
                          className="font-mono text-xs font-bold text-[#0057FF] bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-lg"
                        >
                          {s.shebaNumber}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(s.shebaNumber);
                            showToast(
                              `شماره شبای «${s.businessName}» کپی شد.`
                            );
                          }}
                          className="h-7 px-2 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-slate-700 hover:border-[#0057FF] hover:text-[#0057FF] cursor-pointer whitespace-nowrap"
                        >
                          کپی
                        </button>
                      </div>
                    ),
                  },
                  {
                    key: 'amount',
                    header: 'مبلغ قابل واریز',
                    render: (s) => (
                      <span className="font-black text-[#059669] text-xs sm:text-sm tabular-nums">
                        {formatPriceToman(s.netPayoutToman)}
                      </span>
                    ),
                  },
                  {
                    key: 'date',
                    header: 'تاریخ درخواست / واریز',
                    render: (s) => (
                      <div className="text-xs tabular-nums text-slate-600">
                        <span className="block">
                          {toPersianDigits(s.createdAtJalali)}
                        </span>
                        {s.paidAtJalali ? (
                          <span className="text-[11px] text-[#059669] font-bold">
                            واریز: {toPersianDigits(s.paidAtJalali)}
                          </span>
                        ) : null}
                      </div>
                    ),
                  },
                  {
                    key: 'status',
                    header: 'وضعیت و عملیات',
                    align: 'left',
                    render: (s) => (
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <StatusBadge
                          label={
                            s.status === 'PAID'
                              ? `واریز شد (${s.paidTrackingCode || 'پایا'})`
                              : 'در انتظار واریز'
                          }
                          tone={s.status === 'PAID' ? 'success' : 'warning'}
                        />
                        {s.status === 'PENDING' ? (
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            onClick={() =>
                              markSettlementPaid(
                                s.id,
                                `PAYA-${Math.floor(100000 + Math.random() * 900000)}`
                              )
                            }
                          >
                            تایید واریز شبا
                          </Button>
                        ) : null}
                      </div>
                    ),
                  },
                ]}
              />
            </div>
          </div>
        ) : null}

        {/* تب ۲: دفتر کل بیعانه نوبت‌ها */}
        {activeTab === 'ledger' ? (
          <div className="p-4 sm:p-6 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    {
                      id: 'ALL' as const,
                      label: `همه (${toPersianDigits(paymentSummary.allDepositLedgerEntries.length)})`,
                    },
                    {
                      id: 'ACTIVE' as const,
                      label: `نوبت فعال (${toPersianDigits(paymentSummary.allDepositLedgerEntries.filter((e) => !e.isCancelled).length)})`,
                    },
                    {
                      id: 'CANCELLED' as const,
                      label: `لغوشده / کیف پول (${toPersianDigits(paymentSummary.allDepositLedgerEntries.filter((e) => e.isCancelled).length)})`,
                    },
                  ] as const
                ).map((chip) => {
                  const selected = depositLedgerFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => {
                        setDepositLedgerFilter(chip.id);
                        setLedgerPage(1);
                      }}
                      className={`h-8 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        selected
                          ? 'bg-[#061138] text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-[#061138]'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full lg:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={ledgerSearch}
                  onChange={(e) => {
                    setLedgerSearch(e.target.value);
                    setLedgerPage(1);
                  }}
                  placeholder="جست‌وجوی مشتری، موبایل، سالن یا کد پیگیری..."
                  className="w-full h-9 pr-9 pl-3 rounded-xl border border-slate-200 bg-slate-50/70 text-xs text-[#061138] placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0057FF]"
                />
              </div>
            </div>

            <ResponsiveTable
              keyExtractor={(entry) => entry.appointment.id}
              data={pagedLedgerEntries}
              emptyMessage="تراکنش بیعانه‌ای با این فیلتر یافت نشد."
              columns={[
                {
                  key: 'customer',
                  header: 'مشتری و کد پیگیری',
                  render: (entry) => (
                    <div className="space-y-0.5 text-xs">
                      <span className="font-extrabold text-[#061138] block">
                        {entry.appointment.customerName || 'مشتری تایم تو'}
                      </span>
                      <span
                        dir="ltr"
                        className="font-mono text-[11px] font-bold text-[#0057FF] block"
                      >
                        {entry.appointment.customerPhone ||
                          entry.appointment.customerPhoneMasked}
                      </span>
                      <span
                        dir="ltr"
                        className="font-mono text-[10px] text-slate-500 block"
                      >
                        {entry.appointment.paymentTrackingCode ||
                          entry.appointment.referenceCode}
                      </span>
                    </div>
                  ),
                },
                {
                  key: 'salon',
                  header: 'سالن، خدمت و زمان',
                  render: (entry) => (
                    <div className="space-y-0.5 text-xs">
                      <span className="font-extrabold text-[#061138] block">
                        {entry.business.name}
                      </span>
                      <span className="text-[11px] text-slate-600 block">
                        {entry.appointment.serviceTitle}
                      </span>
                      <span className="text-[11px] text-slate-500 tabular-nums block">
                        {toPersianDigits(entry.appointment.dateJalali)} · ساعت{' '}
                        {toPersianDigits(entry.appointment.timeSlot)}
                      </span>
                    </div>
                  ),
                },
                {
                  key: 'deposit',
                  header: 'بیعانه پرداخت‌شده',
                  render: (entry) => (
                    <div className="space-y-0.5 text-xs tabular-nums">
                      <span className="font-black text-[#0057FF] block">
                        {formatPriceToman(entry.depositPaidToman)}
                      </span>
                      <span className="text-[11px] text-slate-500 block">
                        {entry.appointment.paymentMethod === 'WALLET'
                          ? 'کیف پول مشتری'
                          : 'درگاه آنلاین زیبال'}
                      </span>
                    </div>
                  ),
                },
                {
                  key: 'accounting',
                  header: 'وضعیت تسویه / بازگشت وجه',
                  render: (entry) =>
                    entry.isCancelled ? (
                      <div className="space-y-1 text-xs tabular-nums">
                        <StatusBadge label="لغوشده" tone="danger" />
                        {entry.refundedToWalletToman > 0 ? (
                          <span className="text-[11px] font-bold text-amber-800 block">
                            بازگشت به کیف پول:{' '}
                            {formatPriceToman(entry.refundedToWalletToman)}
                          </span>
                        ) : null}
                        {entry.penaltyForSalonToman > 0 ? (
                          <span className="text-[11px] font-bold text-[#059669] block">
                            سهم جریمه سالن:{' '}
                            {formatPriceToman(entry.penaltyForSalonToman)}
                          </span>
                        ) : null}
                      </div>
                    ) : (
                      <div className="space-y-1 text-xs tabular-nums">
                        <StatusBadge
                          label={
                            entry.appointment.status ===
                            AppointmentStatus.Completed
                              ? 'انجام‌شده'
                              : entry.appointment.status ===
                                  AppointmentStatus.Confirmed
                                ? 'تاییدشده'
                                : 'در انتظار تایید'
                          }
                          tone={
                            entry.appointment.status ===
                            AppointmentStatus.Completed
                              ? 'success'
                              : entry.appointment.status ===
                                  AppointmentStatus.Confirmed
                                ? 'primary'
                                : 'warning'
                          }
                        />
                        <span className="text-[11px] font-bold text-[#059669] block">
                          اعتبار تسویه شبا:{' '}
                          {formatPriceToman(entry.salonCreditToman)}
                        </span>
                      </div>
                    ),
                },
              ]}
            />

            {totalLedgerPages > 1 ? (
              <div className="pt-2">
                <Pagination
                  currentPage={safeLedgerPage}
                  totalPages={totalLedgerPages}
                  onPageChange={setLedgerPage}
                />
              </div>
            ) : null}
          </div>
        ) : null}

        {/* تب ۳: سفارش‌های اشتراک، تبلیغات و افزونه دوره‌ها */}
        {activeTab === 'orders' ? (
          <div className="p-4 sm:p-6 space-y-4">
            {/* خلاصه گزارش اختصاصی خرید افزونه دوره‌ها و ورکشاپ‌ها */}
            <div
              data-testid="admin-workshops-addon-report"
              className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] text-[#0057FF] flex items-center justify-center shrink-0">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div className="space-y-0.5">
                  <h2 className="text-xs sm:text-sm font-black text-[#061138]">
                    گزارش خرید افزونه دوره‌ها و ورکشاپ‌ها
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    پرداخت‌های موفق زیبال بلافاصله فعال شده و در این بخش گزارش می‌شوند
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 sm:gap-5 text-xs tabular-nums">
                <div>
                  <span className="text-[11px] text-slate-500 block">
                    خریدهای موفق
                  </span>
                  <strong className="text-sm font-black text-[#061138]">
                    {toPersianDigits(workshopsAddonStats.approvedCount)} سفارش
                  </strong>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block">
                    مجموع درآمد افزونه
                  </span>
                  <strong className="text-sm font-black text-[#059669]">
                    {formatPriceToman(workshopsAddonStats.totalRevenueToman)}
                  </strong>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block">
                    سالن‌های فعال فعلی
                  </span>
                  <strong className="text-sm font-black text-[#0057FF]">
                    {toPersianDigits(
                      workshopsAddonStats.activeAddonBusinesses.length
                    )}{' '}
                    کسب‌وکار
                  </strong>
                </div>
              </div>
            </div>

            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              {/* فیلتر نوع سفارش */}
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'ALL', label: `همه (${toPersianDigits(realOrders.length)})` },
                    {
                      id: 'WORKSHOPS_ADDON',
                      label: `افزونه دوره‌ها (${toPersianDigits(workshopsAddonStats.totalCount)})`,
                    },
                    { id: 'PLAN', label: 'اشتراک ماهانه' },
                    { id: 'AD_PACKAGE', label: 'تبلیغات' },
                    { id: 'SMS_PACK', label: 'بسته پیامک' },
                  ] as const
                ).map((chip) => {
                  const selected = orderTypeFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setOrderTypeFilter(chip.id)}
                      className={`h-8 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        selected
                          ? 'bg-[#0057FF] text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-[#061138]'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>

              {/* فیلتر وضعیت */}
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'ALL', label: 'همه وضعیت‌ها' },
                    { id: 'PENDING', label: 'در انتظار تایید' },
                    { id: 'APPROVED', label: 'تاییدشده' },
                    { id: 'REJECTED', label: 'رد شده' },
                  ] as const
                ).map((chip) => {
                  const selected = orderStatusFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setOrderStatusFilter(chip.id)}
                      className={`h-8 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        selected
                          ? 'bg-[#061138] text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-[#061138]'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <ResponsiveTable
              keyExtractor={(i) => i.id}
              data={filteredOrders}
              emptyMessage="سفارش اشتراک یا تبلیغاتی در این وضعیت ثبت نشده است."
              columns={[
                {
                  key: 'biz',
                  header: 'کسب‌وکار و بسته',
                  render: (i) => (
                    <div className="space-y-0.5">
                      <span className="font-extrabold text-[#061138] text-xs sm:text-sm block">
                        {i.businessName}
                      </span>
                      <span className="text-xs text-slate-600 block">
                        {i.itemTitle}
                        {i.requestedDurationDays
                          ? ` (${toPersianDigits(i.requestedDurationDays)} روز)`
                          : ''}
                      </span>
                      {i.referralCode || i.referrerName ? (
                        <span className="text-[11px] font-bold text-[#059669] block">
                          کد معرف: {i.referralCode || '—'} · معرف:{' '}
                          {i.referrerName || 'ثبت‌شده'}
                          {i.originalAmountToman && i.referralDiscountToman
                            ? ` · ${toPersianDigits(Math.round((i.referralDiscountToman / i.originalAmountToman) * 100))}٪ تخفیف`
                            : ' · دارای تخفیف'}
                        </span>
                      ) : null}
                    </div>
                  ),
                },
                {
                  key: 'method',
                  header: 'درگاه و کد رهگیری',
                  render: (i) => (
                    <div className="text-xs">
                      <span className="font-bold text-[#061138] block">
                        درگاه آنلاین زیبال
                      </span>
                      <span
                        dir="ltr"
                        className="font-mono text-[11px] text-[#059669]"
                      >
                        Ref: {i.trackingCode}
                      </span>
                    </div>
                  ),
                },
                {
                  key: 'date',
                  header: 'تاریخ ثبت',
                  render: (i) => (
                    <span className="tabular-nums text-xs text-slate-600">
                      {toPersianDigits(i.createdAtJalali)}
                    </span>
                  ),
                },
                {
                  key: 'amount',
                  header: 'مبلغ',
                  render: (i) => (
                    <div className="tabular-nums space-y-0.5">
                      {i.originalAmountToman &&
                      i.referralDiscountToman &&
                      i.referralDiscountToman > 0 ? (
                        <span className="text-[11px] text-slate-400 line-through block">
                          {formatPriceToman(i.originalAmountToman)}
                        </span>
                      ) : null}
                      <span className="font-black text-[#0057FF] text-xs sm:text-sm block">
                        {formatPriceToman(i.amountToman)}
                      </span>
                    </div>
                  ),
                },
                {
                  key: 'status',
                  header: 'وضعیت و عملیات',
                  align: 'left',
                  render: (i) => (
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <StatusBadge
                        label={
                          i.status === 'APPROVED'
                            ? 'تایید و فعال شد'
                            : i.status === 'REJECTED'
                              ? 'رد شده'
                              : 'در انتظار تایید'
                        }
                        tone={
                          i.status === 'APPROVED'
                            ? 'success'
                            : i.status === 'REJECTED'
                              ? 'danger'
                              : 'warning'
                        }
                      />
                      {i.status === 'PENDING' ? (
                        <>
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            onClick={() => reviewPaymentOrder(i.id, 'APPROVED')}
                          >
                            تایید و فعال‌سازی
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => reviewPaymentOrder(i.id, 'REJECTED')}
                          >
                            رد
                          </Button>
                        </>
                      ) : null}
                    </div>
                  ),
                },
              ]}
            />
          </div>
        ) : null}

        {/* تب ۴: تنظیمات درگاه زیبال */}
        {activeTab === 'gateway' ? (
          <div className="p-4 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-extrabold text-[#061138]">
                  پیکربندی درگاه پرداخت زیبال (Zibal) و سیکل پایا
                </h2>
                <ClickPopover
                  iconOnly
                  tone="blue"
                  align="right"
                  wide
                  title="راهنمای IP مجاز در پنل زیبال (خطای ۱۱۵)"
                >
                  <p>
                    در پنل زیبال (درگاه‌های پرداخت ← ویرایش درگاه) اگر محدودیت
                    IP فعال است، آی‌پی‌های زیر را در لیست مجاز وارد کنید:
                  </p>
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-200">
                      <span className="text-[11px] text-slate-600">
                        IP دامنه اصلی:
                      </span>
                      <code
                        dir="ltr"
                        className="font-mono font-bold text-[#061138]"
                      >
                        185.208.181.150
                      </code>
                    </div>
                    <div className="flex items-center justify-between p-2 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE]">
                      <span className="text-[11px] text-[#0057FF]">
                        IP خروجی سرور:
                      </span>
                      <code
                        dir="ltr"
                        className="font-mono font-bold text-[#0057FF]"
                      >
                        {detectedServerIp || '34.34.229.54'}
                      </code>
                    </div>
                  </div>
                </ClickPopover>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const ip = detectedServerIp || '34.34.229.54';
                    navigator.clipboard?.writeText(ip);
                    showToast(`آی‌پی خروجی سرور (${ip}) کپی شد.`);
                  }}
                  className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-mono font-bold text-[#061138] hover:border-[#0057FF] hover:text-[#0057FF] cursor-pointer"
                >
                  <span>IP: {detectedServerIp || '34.34.229.54'}</span>
                  <Copy className="w-3 h-3" />
                </button>
                <StatusBadge label="درگاه زیبال متصل" tone="success" />
              </div>
            </div>

            <form onSubmit={handleSaveGateway} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FormField
                  id="pay-zibal-merchant"
                  label="کد مرچنت زیبال (Merchant Code)"
                  required
                >
                  <Input
                    id="pay-zibal-merchant"
                    dir="ltr"
                    value={zibalMerchantId}
                    onChange={(e) => setZibalMerchantId(e.target.value)}
                    placeholder="65a4b8c9d0e1f2a3b4c5d6e7"
                  />
                </FormField>

                <FormField
                  id="pay-sheba"
                  label="شبای حساب مادر متصل به درگاه"
                >
                  <Input
                    id="pay-sheba"
                    dir="ltr"
                    value={shebaNumber}
                    onChange={(e) => setShebaNumber(e.target.value)}
                    placeholder="IR820170000000123456789001"
                  />
                </FormField>

                <FormField
                  id="pay-settlement-cycle"
                  label="سیکل واریز تسویه شبا به سالن‌ها"
                >
                  <Select
                    id="pay-settlement-cycle"
                    value={settlementCycle}
                    onChange={(e) =>
                      setSettlementCycle(
                        e.target.value as 'WEEKLY' | 'BIWEEKLY'
                      )
                    }
                    options={[
                      { value: 'WEEKLY', label: 'هفتگی پایا (شنبه‌ها)' },
                      {
                        value: 'BIWEEKLY',
                        label: 'دو هفته یک‌بار (۱ و ۱۵ ماه)',
                      },
                    ]}
                  />
                </FormField>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200">
                <span className="text-xs text-slate-600">
                  تنظیمات ارسال یادآور نوبت و پنل پیامک ملی‌پیامک در بخش{' '}
                  <Link
                    to="/admin/settings"
                    className="font-bold text-[#0057FF] hover:underline"
                  >
                    تنظیمات و پیامک
                  </Link>{' '}
                  در دسترس است.
                </span>
                <Button type="submit" variant="primary" size="sm">
                  <Check className="w-4 h-4" />
                  <span>ذخیره تنظیمات درگاه</span>
                </Button>
              </div>
            </form>
          </div>
        ) : null}
      </div>
    </div>
  );
};

type ReportSortKey = 'bookings' | 'volume' | 'deposits' | 'payable';

/** ۷. گزارش‌های تحلیلی کلان پلتفرم (/admin/reports) */
export const AdminReportsPage: React.FC = () => {
  const {
    businesses,
    appointments,
    services,
    paymentOrders,
    paymentConfig,
    settlementRequests,
    syncAdminLiveNow,
    showToast,
  } = usePrototypeData();

  const [sortBy, setSortBy] = useState<ReportSortKey>('volume');
  const [isSyncing, setIsSyncing] = useState(false);

  useEffect(() => {
    void syncAdminLiveNow();
  }, []);

  const summary = useMemo(
    () =>
      computePlatformAdminSummary({
        businesses,
        appointments,
        services,
        settlementRequests,
        paymentOrders,
        commissionConfig: paymentConfig,
      }),
    [
      businesses,
      appointments,
      services,
      settlementRequests,
      paymentOrders,
      paymentConfig,
    ]
  );

  const breakdown = useMemo(
    () =>
      buildAdminReportsBreakdown({
        businesses: summary.realBusinesses,
        dossiers: summary.businessDossiers,
      }),
    [summary.realBusinesses, summary.businessDossiers]
  );

  const approvedOrdersCount = useMemo(
    () =>
      paymentOrders.filter(
        (o) => o.status === 'APPROVED' && isRealPaymentOrder(o)
      ).length,
    [paymentOrders]
  );

  const sortedDossiers = useMemo(() => {
    const list = [...summary.businessDossiers];
    list.sort((a, b) => {
      if (sortBy === 'bookings') return b.bookingsCount - a.bookingsCount;
      if (sortBy === 'deposits') {
        return b.totalDepositCollectedToman - a.totalDepositCollectedToman;
      }
      if (sortBy === 'payable') return b.netPayableToman - a.netPayableToman;
      return b.totalServiceToman - a.totalServiceToman;
    });
    return list;
  }, [summary.businessDossiers, sortBy]);

  const handleExportCsv = () => {
    if (sortedDossiers.length === 0) {
      showToast('داده‌ای برای خروجی CSV وجود ندارد.');
      return;
    }
    const csv = serializeAdminReportsCsv(
      sortedDossiers.map((d) => ({
        businessName: d.business.name,
        city: `${d.business.city} - ${d.business.neighborhood || ''}`.trim(),
        bookingsCount: d.bookingsCount,
        cancelledCount: d.cancelledBookings.length,
        totalServiceToman: d.totalServiceToman,
        totalDepositToman: d.totalDepositCollectedToman,
        alreadySettledToman: d.totalAlreadySettledToman,
        netPayableToman: d.netPayableToman,
      }))
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `timeto-admin-report-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('فایل CSV گزارش عملکرد کسب‌وکارها دانلود شد.');
  };

  const handleRefresh = async () => {
    setIsSyncing(true);
    try {
      await syncAdminLiveNow();
      showToast('گزارش‌های تحلیلی با دیتابیس مرکزی همگام شد.');
    } finally {
      setIsSyncing(false);
    }
  };

  const statusRows = [
    {
      label: 'انجام‌شده',
      count: breakdown.statusCounts.completed,
      barClass: 'bg-[#059669]',
    },
    {
      label: 'تاییدشده',
      count: breakdown.statusCounts.confirmed,
      barClass: 'bg-[#0057FF]',
    },
    {
      label: 'در انتظار تایید',
      count: breakdown.statusCounts.pending,
      barClass: 'bg-amber-500',
    },
    {
      label: 'لغوشده',
      count: breakdown.statusCounts.cancelled,
      barClass: 'bg-rose-500',
    },
    {
      label: 'عدم حضور',
      count: breakdown.statusCounts.noShow,
      barClass: 'bg-slate-400',
    },
  ];

  return (
    <div className="space-y-6">
      {/* سرصفحه اجرایی */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Link to="/admin" className="hover:text-[#061138] transition-colors">
              پیشخوان کلان
            </Link>
            <span>/</span>
            <span className="text-[#061138] font-bold">گزارش‌های تحلیلی</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-[#061138] tracking-tight">
            گزارش‌های تحلیلی و تراز عملکرد پلتفرم
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            تحلیل توزیع جغرافیایی، قیف وضعیت نوبت‌ها و مقایسه مالی سالن‌ها هم‌تراز با دیتابیس مرکزی
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isSyncing}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:border-slate-300 hover:text-[#061138] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`}
            />
            <span>بروزرسانی زنده</span>
          </button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={handleExportCsv}
          >
            <Download className="w-3.5 h-3.5" />
            <span>خروجی CSV گزارش سالن‌ها</span>
          </Button>
        </div>
      </div>

      {/* نوار ۴ کارت KPI */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 rounded-2xl overflow-hidden border border-slate-200">
        <div className="bg-white p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold">گردش مالی کل آنلاین</span>
            <BarChart3 className="w-4 h-4 text-[#0057FF]" />
          </div>
          <p className="text-lg sm:text-xl font-black text-[#061138] tabular-nums">
            {formatPriceToman(summary.grossOnlineTurnoverToman)}
          </p>
          <p className="text-[11px] text-slate-500">
            بیعانه امانی + اشتراک و تبلیغ
          </p>
        </div>

        <div className="bg-white p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold">درآمد خالص پلتفرم</span>
            <Sparkles className="w-4 h-4 text-[#059669]" />
          </div>
          <p className="text-lg sm:text-xl font-black text-[#059669] tabular-nums">
            {formatPriceToman(summary.platformNetRevenueToman)}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {toPersianDigits(approvedOrdersCount)} سفارش تاییدشده
          </p>
        </div>

        <div className="bg-white p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold">ارزش کل خدمات ثبت‌شده</span>
            <Building2 className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-lg sm:text-xl font-black text-[#061138] tabular-nums">
            {formatPriceToman(summary.totalServiceVolumeToman)}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            میانگین نوبت: {formatPriceToman(breakdown.averageBookingValueToman)}
          </p>
        </div>

        <div className="bg-white p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold">نرخ تکمیل و تایید</span>
            <CheckCircle2 className="w-4 h-4 text-[#059669]" />
          </div>
          <p className="text-lg sm:text-xl font-black text-[#061138] tabular-nums">
            {toPersianDigits(breakdown.completionRatePercent)}٪
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            نرخ لغو: {toPersianDigits(breakdown.cancellationRatePercent)}٪ از{' '}
            {toPersianDigits(breakdown.statusCounts.total)} نوبت
          </p>
        </div>
      </div>

      {/* تحلیل دو ستونه: جغرافیا + قیف نوبت‌ها */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-[#061138]">
                توزیع جغرافیایی و ترکیب کسب‌وکارها
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                مجموع {toPersianDigits(summary.totalBusinesses)} مرکز واقعی ثبت‌شده
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs tabular-nums shrink-0">
              <span className="text-slate-600 whitespace-nowrap">
                سالن:{' '}
                <strong className="text-[#061138]">
                  {toPersianDigits(breakdown.salonsCount)}
                </strong>
              </span>
              <span className="text-slate-600 whitespace-nowrap">
                متخصص مستقل:{' '}
                <strong className="text-[#0057FF]">
                  {toPersianDigits(breakdown.independentSpecialistsCount)}
                </strong>
              </span>
            </div>
          </div>

          {breakdown.cityBreakdown.length === 0 ? (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500 text-center">
              هنوز کسب‌وکار واقعی ثبت نشده است.
            </div>
          ) : (
            <div className="space-y-3.5">
              {breakdown.cityBreakdown.slice(0, 8).map((item) => (
                <div key={item.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#061138]">
                      {item.label}
                    </span>
                    <span className="text-slate-600 tabular-nums font-semibold">
                      {toPersianDigits(item.count)} مرکز (
                      {toPersianDigits(item.pct)}٪)
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-[#0057FF] rounded-full"
                      style={{ width: `${Math.max(4, item.pct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-[#061138]">
                قیف وضعیت نوبت‌های پلتفرم
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                تفکیک دقیق {toPersianDigits(breakdown.statusCounts.total)} نوبت
                در چرخه رزرو
              </p>
            </div>
            <span className="text-xs font-bold text-slate-600 tabular-nums">
              مانده شبا:{' '}
              <strong className="text-[#061138]">
                {formatPriceToman(summary.totalPendingPayableToman)}
              </strong>
            </span>
          </div>

          <div className="space-y-3.5">
            {statusRows.map((row) => {
              const pct =
                breakdown.statusCounts.total > 0
                  ? Math.round(
                      (row.count / breakdown.statusCounts.total) * 100
                    )
                  : 0;
              return (
                <div key={row.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#061138]">
                      {row.label}
                    </span>
                    <span className="text-slate-600 tabular-nums font-semibold">
                      {toPersianDigits(row.count)} نوبت ({toPersianDigits(pct)}٪)
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${row.barClass}`}
                      style={{ width: `${row.count > 0 ? Math.max(4, pct) : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* جدول مقایسه عملکرد مالی کسب‌وکارها */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-[#061138]">
              رتبه‌بندی عملکرد مالی کسب‌وکارها
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              مقایسه حجم خدمات، بیعانه دریافتی و مانده تسویه تمامی مراکز واقعی
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'volume', label: 'ارزش خدمات' },
                { id: 'bookings', label: 'تعداد نوبت' },
                { id: 'deposits', label: 'بیعانه آنلاین' },
                { id: 'payable', label: 'مانده تسویه' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSortBy(opt.id)}
                className={`h-8 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  sortBy === opt.id
                    ? 'bg-[#061138] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-[#061138]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <ResponsiveTable
          keyExtractor={(d) => d.business.id}
          data={sortedDossiers}
          emptyMessage="هنوز پرونده عملکرد مالی ثبت نشده است."
          columns={[
            {
              key: 'biz',
              header: 'کسب‌وکار',
              render: (d) => (
                <div>
                  <span className="font-extrabold text-[#061138] text-xs sm:text-sm block">
                    {d.business.name}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {d.business.city} — {d.business.neighborhood}
                  </span>
                </div>
              ),
            },
            {
              key: 'bookings',
              header: 'نوبت فعال / لغو',
              render: (d) => (
                <div className="text-xs tabular-nums">
                  <span className="font-bold text-[#061138]">
                    {toPersianDigits(d.bookingsCount)} فعال
                  </span>
                  <span className="text-slate-400 mx-1">/</span>
                  <span className="text-rose-600">
                    {toPersianDigits(d.cancelledBookings.length)} لغو
                  </span>
                </div>
              ),
            },
            {
              key: 'volume',
              header: 'ارزش کل خدمات',
              render: (d) => (
                <span className="font-bold text-[#061138] text-xs tabular-nums">
                  {formatPriceToman(d.totalServiceToman)}
                </span>
              ),
            },
            {
              key: 'deposits',
              header: 'بیعانه آنلاین',
              render: (d) => (
                <span className="font-bold text-[#0057FF] text-xs tabular-nums">
                  {formatPriceToman(d.totalDepositCollectedToman)}
                </span>
              ),
            },
            {
              key: 'payable',
              header: 'مانده تسویه شبا',
              align: 'left',
              render: (d) => (
                <span
                  className={`font-black text-xs tabular-nums ${
                    d.netPayableToman > 0 ? 'text-[#059669]' : 'text-slate-400'
                  }`}
                >
                  {formatPriceToman(d.netPayableToman)}
                </span>
              ),
            },
          ]}
        />
      </div>
    </div>
  );
};

type SettingsWorkspaceTab = 'account' | 'sms' | 'system';

/** ۹. تنظیمات سامانه، امنیت مدیر کل و درگاه پیامک (/admin/settings) */
export const AdminSettingsPage: React.FC = () => {
  const {
    authUser,
    setAccountPassword,
    businesses,
    adminUsers,
    paymentConfig,
    adminNotificationSettings,
    updateAdminNotificationSettings,
    sendAppointmentReminders,
    showToast,
  } = usePrototypeData();

  const [activeTab, setActiveTab] = useState<SettingsWorkspaceTab>('account');

  // مشخصات مدیر کل
  const [adminUsernameInput, setAdminUsernameInput] = useState(
    adminNotificationSettings.adminUsername || 'admin'
  );
  const [adminDisplayNameInput, setAdminDisplayNameInput] = useState(
    adminNotificationSettings.adminDisplayName || 'مدیر کل پلتفرم تایم تو'
  );
  const [adminNewPassword, setAdminNewPassword] = useState('');
  const [isSavingAdminPass, setIsSavingAdminPass] = useState(false);
  const [notifyPhoneInput, setNotifyPhoneInput] = useState(
    adminNotificationSettings.adminPhone || '09138201042'
  );

  // وضعیت درگاه ملی‌پیامک
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [maskedSavedKey, setMaskedSavedKey] = useState<string | null>(null);
  const [bodyIdInput, setBodyIdInput] = useState('');
  const [bookingOwnerBodyIdInput, setBookingOwnerBodyIdInput] = useState('');
  const [bookingCustomerBodyIdInput, setBookingCustomerBodyIdInput] =
    useState('');
  const [bookingCancelBodyIdInput, setBookingCancelBodyIdInput] = useState('');
  const [senderInput, setSenderInput] = useState('');
  const [smsConfigured, setSmsConfigured] = useState(false);
  const [smsSaving, setSmsSaving] = useState(false);
  const [smsStatusMessage, setSmsStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // تست ارسال زنده پیامک و یادآورها
  const [testPhone, setTestPhone] = useState('');
  const [testingSms, setTestingSms] = useState(false);
  const [sendingReminders, setSendingReminders] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const realBusinessesCount = useMemo(
    () => businesses.filter((b) => isRealPlatformBusiness(b)).length,
    [businesses]
  );

  const buildAuthHeaders = (withJson = false): Record<string, string> => {
    const headers: Record<string, string> = {};
    if (withJson) headers['Content-Type'] = 'application/json';
    const token = getSavedSessionToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    return headers;
  };

  const fetchSmsStatus = async () => {
    try {
      const r = await fetch('/api/v1/sms-gateway/status', {
        credentials: 'include',
        headers: buildAuthHeaders(false),
      });
      const data = await r.json();
      if (!data?.ok) return;
      setSmsConfigured(Boolean(data.configured));
      setMaskedSavedKey(data.maskedApiKey ?? null);
      if (data.template) setBodyIdInput(String(data.template));
      if (data.bookingOwnerTemplate !== undefined) {
        setBookingOwnerBodyIdInput(String(data.bookingOwnerTemplate || ''));
      }
      if (data.bookingCustomerTemplate !== undefined) {
        setBookingCustomerBodyIdInput(
          String(data.bookingCustomerTemplate || '')
        );
      }
      if (data.bookingCancelTemplate !== undefined) {
        setBookingCancelBodyIdInput(String(data.bookingCancelTemplate || ''));
      }
      if (data.sender) setSenderInput(String(data.sender));
    } catch {
      // نادیده گرفتن خطای شبکه در بارگذاری اولیه
    }
  };

  useEffect(() => {
    void fetchSmsStatus();
  }, []);

  const handleSaveAdminCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingAdminPass(true);
    try {
      updateAdminNotificationSettings({
        adminUsername: adminUsernameInput.trim() || 'admin',
        adminDisplayName:
          adminDisplayNameInput.trim() || 'مدیر کل پلتفرم تایم تو',
        adminPhone: notifyPhoneInput.trim() || '09138201042',
      });

      if (adminNewPassword.trim()) {
        const ok = await setAccountPassword(adminNewPassword.trim());
        if (ok) {
          setAdminNewPassword('');
        }
      } else {
        showToast(
          `مشخصات حساب مدیر کل (${adminUsernameInput.trim() || 'admin'}) ذخیره شد.`
        );
      }
    } finally {
      setIsSavingAdminPass(false);
    }
  };

  const handleSaveMelipayamak = async (e: React.FormEvent) => {
    e.preventDefault();
    setSmsStatusMessage(null);

    const effectiveKeyToSend =
      apiKeyInput.trim() || (maskedSavedKey ? '__KEEP_EXISTING__' : '');

    if (!effectiveKeyToSend || !bodyIdInput.trim()) {
      setSmsStatusMessage({
        type: 'error',
        text: 'لطفاً هم کلید وب‌سرویس ملی‌پیامک و هم کد الگوی اصلی (bodyId) را وارد کنید.',
      });
      return;
    }

    setSmsSaving(true);
    try {
      const res = await fetch('/api/v1/sms-gateway/configure', {
        method: 'POST',
        headers: buildAuthHeaders(true),
        credentials: 'include',
        body: JSON.stringify({
          provider: 'melipayamak',
          apiKey: effectiveKeyToSend,
          template: bodyIdInput.trim(),
          bookingOwnerTemplate: bookingOwnerBodyIdInput.trim(),
          bookingCustomerTemplate: bookingCustomerBodyIdInput.trim(),
          bookingCancelTemplate: bookingCancelBodyIdInput.trim(),
          sender: senderInput.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        setSmsStatusMessage({
          type: 'error',
          text: data?.message || 'خطا در ذخیره تنظیمات ملی‌پیامک.',
        });
        return;
      }

      setSmsConfigured(Boolean(data.configured));
      setMaskedSavedKey(data.maskedApiKey ?? null);
      setApiKeyInput('');
      setSmsStatusMessage({
        type: 'success',
        text:
          data.message ||
          'درگاه ملی‌پیامک با موفقیت ذخیره و فعال شد.',
      });
      showToast('درگاه پیامکی ملی‌پیامک فعال شد.');
    } catch {
      setSmsStatusMessage({
        type: 'error',
        text: 'خطا در ارتباط با سرور هنگام ذخیره تنظیمات پیامک.',
      });
    } finally {
      setSmsSaving(false);
    }
  };

  const handleSendTestSms = async (e: React.FormEvent) => {
    e.preventDefault();
    setTestResult(null);
    const cleaned = testPhone.trim();
    if (!/^09\d{9}$/.test(cleaned)) {
      setTestResult({
        ok: false,
        message: 'شماره موبایل را به صورت ۱۱ رقمی صحیح (مثلاً 09123456789) وارد کنید.',
      });
      return;
    }

    setTestingSms(true);
    try {
      const res = await fetch('/api/v1/sms-gateway/test-send', {
        method: 'POST',
        headers: buildAuthHeaders(true),
        credentials: 'include',
        body: JSON.stringify({ phone: cleaned }),
      });
      const data = await res.json();
      setTestResult({
        ok: Boolean(res.ok && data?.ok),
        message:
          data?.message ||
          (res.ok
            ? 'پیامک تست با موفقیت ارسال شد.'
            : 'ارسال پیامک تست با خطا مواجه شد.'),
      });
    } catch {
      setTestResult({
        ok: false,
        message: 'خطا در برقراری ارتباط با سرور برای ارسال پیامک تست.',
      });
    } finally {
      setTestingSms(false);
    }
  };

  const envSnippet = `SMS_PROVIDER=melipayamak
SMS_API_KEY=${apiKeyInput.trim() || 'YOUR_MELIPAYAMAK_SHARED_TOKEN'}
SMS_OTP_TEMPLATE=${bodyIdInput.trim() || '123456'}
SMS_SENDER=${senderInput.trim() || '50004001'}`;

  const activeAlertsCount =
    (adminNotificationSettings.smsOnNewBusiness ? 1 : 0) +
    (adminNotificationSettings.smsOnNewPaymentOrder ? 1 : 0);

  return (
    <div className="space-y-6">
      {/* سرصفحه اجرایی */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Link to="/admin" className="hover:text-[#061138] transition-colors">
              پیشخوان کلان
            </Link>
            <span>/</span>
            <span className="text-[#061138] font-bold">تنظیمات و پیامک</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-[#061138] tracking-tight">
            تنظیمات امنیتی، اعلان‌ها و درگاه پیامک
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            مدیریت حساب ورود مدیر کل، اعلان‌های خودکار و پیکربندی وب‌سرویس ملی‌پیامک و یادآور نوبت‌ها
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            void fetchSmsStatus();
            showToast('وضعیت درگاه پیامک بررسی شد.');
          }}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:border-slate-300 hover:text-[#061138] transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>بررسی وضعیت پیامک</span>
        </button>
      </div>

      {/* نوار ۴ کارت KPI */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 rounded-2xl overflow-hidden border border-slate-200">
        <div className="bg-white p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold">درگاه پیامک</span>
            <MessageSquare
              className={`w-4 h-4 ${
                smsConfigured ? 'text-[#059669]' : 'text-amber-500'
              }`}
            />
          </div>
          <p
            className={`text-base sm:text-lg font-black ${
              smsConfigured ? 'text-[#059669]' : 'text-amber-700'
            }`}
          >
            {smsConfigured ? 'متصل و فعال' : 'در انتظار تنظیم'}
          </p>
          <p className="text-[11px] text-slate-500">وب‌سرویس ملی‌پیامک</p>
        </div>

        <div className="bg-white p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold">حساب مدیر کل</span>
            <KeyRound className="w-4 h-4 text-[#0057FF]" />
          </div>
          <p
            dir="ltr"
            className="text-base sm:text-lg font-black text-[#061138] font-mono text-right truncate"
          >
            {adminNotificationSettings.adminUsername || 'admin'}
          </p>
          <p dir="ltr" className="text-[11px] text-slate-500 font-mono text-right">
            {adminNotificationSettings.adminPhone || '09138201042'}
          </p>
        </div>

        <div className="bg-white p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold">اعلان‌های خودکار</span>
            <Bell className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-base sm:text-lg font-black text-[#061138] tabular-nums">
            {toPersianDigits(activeAlertsCount)} از ۲ فعال
          </p>
          <p className="text-[11px] text-slate-500">ثبت سالن و سفارش مالی</p>
        </div>

        <div className="bg-white p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold">پایگاه داده مرکزی</span>
            <Database className="w-4 h-4 text-[#059669]" />
          </div>
          <p className="text-base sm:text-lg font-black text-[#061138]">
            PostgreSQL
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {toPersianDigits(realBusinessesCount)} مرکز ·{' '}
            {toPersianDigits(adminUsers.length)} کاربر
          </p>
        </div>
      </div>

      {/* فضای کاری ۳ تب تنظیمات */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center gap-1 px-4 sm:px-6 border-b border-slate-200 overflow-x-auto">
          {(
            [
              { id: 'account' as const, label: 'حساب مدیر و اعلان‌ها' },
              { id: 'sms' as const, label: 'درگاه پیامک و یادآورها' },
              { id: 'system' as const, label: 'وضعیت سامانه' },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative px-3.5 py-3.5 text-xs sm:text-sm font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'text-[#0057FF]'
                    : 'text-slate-600 hover:text-[#061138]'
                }`}
              >
                <span>{tab.label}</span>
                {active ? (
                  <span className="absolute inset-x-2 bottom-0 h-0.5 bg-[#0057FF] rounded-t-full" />
                ) : null}
              </button>
            );
          })}
        </div>

        {/* تب ۱: حساب مدیر کل و اعلان‌ها */}
        {activeTab === 'account' ? (
          <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleSaveAdminCredentials}
              className="lg:col-span-7 space-y-4"
            >
              <div className="space-y-1 pb-3 border-b border-slate-100">
                <h2 className="text-sm sm:text-base font-extrabold text-[#061138]">
                  مشخصات ورود و امنیت مدیر کل
                </h2>
                <p className="text-xs text-slate-500">
                  در صفحه ورود با نام کاربری یا شماره موبایل و رمز عبور وارد پنل مدیریت کلان شوید.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  id="adm-username"
                  label="نام کاربری (Username)"
                  required
                >
                  <Input
                    id="adm-username"
                    dir="ltr"
                    value={adminUsernameInput}
                    onChange={(e) => setAdminUsernameInput(e.target.value)}
                    placeholder="admin"
                  />
                </FormField>

                <FormField id="adm-display-name" label="نام نمایشی در پنل">
                  <Input
                    id="adm-display-name"
                    value={adminDisplayNameInput}
                    onChange={(e) => setAdminDisplayNameInput(e.target.value)}
                    placeholder="مدیر کل پلتفرم تایم تو"
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  id="adm-notify-phone"
                  label="موبایل مدیر کل و دریافت اعلان"
                  required
                >
                  <Input
                    id="adm-notify-phone"
                    dir="ltr"
                    value={notifyPhoneInput}
                    onChange={(e) => setNotifyPhoneInput(e.target.value)}
                    placeholder="09138201042"
                  />
                </FormField>

                <FormField
                  id="adm-fixed-pass"
                  label="رمز عبور جدید (اختیاری، حداقل ۶ کاراکتر)"
                >
                  <Input
                    id="adm-fixed-pass"
                    type="password"
                    dir="ltr"
                    placeholder="در صورت عدم تغییر خالی بگذارید"
                    value={adminNewPassword}
                    onChange={(e) => setAdminNewPassword(e.target.value)}
                  />
                </FormField>
              </div>

              <div className="pt-2">
                <Button
                  type="submit"
                  variant="primary"
                  isLoading={isSavingAdminPass}
                >
                  <Check className="w-4 h-4" />
                  <span>ذخیره اطلاعات مدیر کل</span>
                </Button>
              </div>
            </form>

            <div className="lg:col-span-5 lg:border-r lg:border-slate-200 lg:pr-6 space-y-4">
              <div className="space-y-1 pb-3 border-b border-slate-100">
                <h2 className="text-sm sm:text-base font-extrabold text-[#061138]">
                  قوانین اعلان خودکار
                </h2>
                <p className="text-xs text-slate-500">
                  مشخص کنید کدام رویدادها بلافاصله به شما اطلاع داده شوند.
                </p>
              </div>

              <div className="space-y-3">
                <label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 cursor-pointer hover:border-slate-300 transition-colors">
                  <input
                    type="checkbox"
                    checked={adminNotificationSettings.smsOnNewBusiness}
                    onChange={(e) =>
                      updateAdminNotificationSettings({
                        smsOnNewBusiness: e.target.checked,
                      })
                    }
                    className="mt-0.5 rounded border-slate-300 text-[#0057FF]"
                  />
                  <div>
                    <span className="text-xs font-extrabold text-[#061138] block">
                      ثبت‌نام کسب‌وکار جدید
                    </span>
                    <span className="text-[11px] text-slate-500">
                      اطلاع‌رسانی آنی هنگام ثبت‌نام کسب‌وکار یا متخصص جدید در سامانه
                    </span>
                  </div>
                </label>

                <label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 cursor-pointer hover:border-slate-300 transition-colors">
                  <input
                    type="checkbox"
                    checked={adminNotificationSettings.smsOnNewBooking}
                    onChange={(e) =>
                      updateAdminNotificationSettings({
                        smsOnNewBooking: e.target.checked,
                      })
                    }
                    className="mt-0.5 rounded border-slate-300 text-[#0057FF]"
                  />
                  <div>
                    <span className="text-xs font-extrabold text-[#061138] block">
                      ثبت رزرو جدید برای کسب‌وکارها
                    </span>
                    <span className="text-[11px] text-slate-500">
                      اطلاع‌رسانی فوری رزروهای ثبت‌شده توسط کاربران برای هر کسب‌وکار
                    </span>
                  </div>
                </label>
              </div>
            </div>
          </div>
        ) : null}

        {/* تب ۲: درگاه پیامک ملی‌پیامک + تست زنده + یادآور نوبت‌ها */}
        {activeTab === 'sms' ? (
          <div className="p-4 sm:p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-extrabold text-[#061138]">
                  اتصال مستقیم وب‌سرویس ملی‌پیامک (MelliPayamak)
                </h2>
                <ClickPopover
                  iconOnly
                  tone="blue"
                  align="right"
                  wide
                  title="متغیرهای پترن ملی‌پیامک"
                >
                  <p className="text-[11px] text-slate-600">
                    اگر فقط پترن تک‌متغیره کد تایید دارید، الگوهای اختیاری را
                    خالی بگذارید. برای پترن ۴ متغیره اختصاصی:
                  </p>
                  <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11px]">
                    <div className="rounded-lg bg-slate-50 border border-slate-200 p-1.5">
                      <span dir="ltr" className="font-mono font-bold text-[#0057FF]">
                        {'{0}'}
                      </span>{' '}
                      نام مشتری / کد
                    </div>
                    <div className="rounded-lg bg-slate-50 border border-slate-200 p-1.5">
                      <span dir="ltr" className="font-mono font-bold text-[#0057FF]">
                        {'{1}'}
                      </span>{' '}
                      نام سالن یا خدمت
                    </div>
                    <div className="rounded-lg bg-slate-50 border border-slate-200 p-1.5">
                      <span dir="ltr" className="font-mono font-bold text-[#0057FF]">
                        {'{2}'}
                      </span>{' '}
                      تاریخ شمسی نوبت
                    </div>
                    <div className="rounded-lg bg-slate-50 border border-slate-200 p-1.5">
                      <span dir="ltr" className="font-mono font-bold text-[#0057FF]">
                        {'{3}'}
                      </span>{' '}
                      ساعت نوبت
                    </div>
                  </div>
                </ClickPopover>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge
                  label={smsConfigured ? 'درگاه فعال است' : 'نیازمند تنظیم کلید'}
                  tone={smsConfigured ? 'success' : 'warning'}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={sendingReminders}
                  onClick={async () => {
                    setSendingReminders(true);
                    try {
                      await sendAppointmentReminders();
                    } finally {
                      setSendingReminders(false);
                    }
                  }}
                >
                  <Megaphone className="w-3.5 h-3.5" />
                  <span>
                    {sendingReminders
                      ? 'در حال ارسال...'
                      : 'ارسال یادآوری نوبت‌های تاییدشده'}
                  </span>
                </Button>
              </div>
            </div>

            <form onSubmit={handleSaveMelipayamak} className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <FormField
                  id="mp-api-key"
                  label="کلید وب‌سرویس (API Key)"
                  hint={
                    maskedSavedKey
                      ? `کلید فعلی: ${maskedSavedKey} (برای حفظ، خالی بگذارید)`
                      : 'کلید وب‌سرویس اشتراکی ملی‌پیامک'
                  }
                  required={!maskedSavedKey}
                >
                  <Input
                    id="mp-api-key"
                    dir="ltr"
                    value={apiKeyInput}
                    onChange={(e) => setApiKeyInput(e.target.value)}
                    placeholder={
                      maskedSavedKey
                        ? `Saved: ${maskedSavedKey}`
                        : 'کلید وب‌سرویس ملی‌پیامک'
                    }
                  />
                </FormField>

                <FormField
                  id="mp-body-id"
                  label="کد الگوی اصلی ورود (bodyId)"
                  hint="کد عددی پترن تک‌متغیره {0}"
                  required
                >
                  <Input
                    id="mp-body-id"
                    dir="ltr"
                    value={bodyIdInput}
                    onChange={(e) => setBodyIdInput(e.target.value)}
                    placeholder="123456"
                  />
                </FormField>

                <FormField
                  id="mp-sender"
                  label="شماره خط اختصاصی (اختیاری)"
                  hint="برای خط خدماتی اشتراکی اجباری نیست"
                >
                  <Input
                    id="mp-sender"
                    dir="ltr"
                    value={senderInput}
                    onChange={(e) => setSenderInput(e.target.value)}
                    placeholder="50004001"
                  />
                </FormField>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <p className="text-xs font-extrabold text-[#061138]">
                  الگوهای اختصاصی نوبت‌دهی (اختیاری)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <FormField
                    id="mp-booking-owner-id"
                    label="الگوی نوبت جدید برای سالن‌دار"
                  >
                    <Input
                      id="mp-booking-owner-id"
                      dir="ltr"
                      value={bookingOwnerBodyIdInput}
                      onChange={(e) =>
                        setBookingOwnerBodyIdInput(e.target.value)
                      }
                      placeholder="خالی = الگوی اصلی"
                    />
                  </FormField>

                  <FormField
                    id="mp-booking-customer-id"
                    label="الگوی تایید نوبت برای مشتری"
                  >
                    <Input
                      id="mp-booking-customer-id"
                      dir="ltr"
                      value={bookingCustomerBodyIdInput}
                      onChange={(e) =>
                        setBookingCustomerBodyIdInput(e.target.value)
                      }
                      placeholder="خالی = الگوی اصلی"
                    />
                  </FormField>

                  <FormField
                    id="mp-booking-cancel-id"
                    label="الگوی لغو نوبت برای مشتری"
                  >
                    <Input
                      id="mp-booking-cancel-id"
                      dir="ltr"
                      value={bookingCancelBodyIdInput}
                      onChange={(e) =>
                        setBookingCancelBodyIdInput(e.target.value)
                      }
                      placeholder="خالی = پیامک متنی لغو"
                    />
                  </FormField>
                </div>
              </div>

              {smsStatusMessage ? (
                <div
                  className={`p-3 rounded-xl border flex items-start gap-2 text-xs font-bold ${
                    smsStatusMessage.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  {smsStatusMessage.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  )}
                  <span>{smsStatusMessage.text}</span>
                </div>
              ) : null}

              <div className="flex items-center justify-end">
                <Button type="submit" variant="primary" disabled={smsSaving}>
                  <Check className="w-4 h-4" />
                  <span>
                    {smsSaving ? 'در حال ذخیره...' : 'ذخیره تنظیمات ملی‌پیامک'}
                  </span>
                </Button>
              </div>
            </form>

            {/* تست ارسال پیامک */}
            <div className="pt-5 border-t border-slate-200 space-y-3">
              <h3 className="text-sm font-extrabold text-[#061138]">
                ارسال پیامک تست زنده
              </h3>
              <form
                onSubmit={handleSendTestSms}
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 max-w-xl"
              >
                <div className="flex-1">
                  <Input
                    id="mp-test-phone"
                    dir="ltr"
                    value={testPhone}
                    onChange={(e) => setTestPhone(e.target.value)}
                    placeholder={authUser?.phone || '09138201042'}
                  />
                </div>
                <Button
                  type="submit"
                  variant="secondary"
                  disabled={testingSms}
                >
                  <Send className="w-4 h-4" />
                  <span>{testingSms ? 'در حال ارسال...' : 'ارسال پیامک تست'}</span>
                </Button>
              </form>

              {testResult ? (
                <div
                  className={`p-3 rounded-xl border flex items-start gap-2 text-xs font-bold max-w-xl ${
                    testResult.ok
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  {testResult.ok ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  )}
                  <span>{testResult.message}</span>
                </div>
              ) : null}
            </div>

            {/* متغیرهای محیطی لیارا به صورت بازشونده و کم‌جا */}
            <details className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <summary className="text-xs font-extrabold text-[#061138] cursor-pointer select-none flex items-center justify-between">
                <span>متغیرهای محیطی آماده برای استقرار در سرور (Liara)</span>
                <span className="text-[11px] font-semibold text-slate-500">
                  مشاهده / کپی
                </span>
              </summary>
              <div className="mt-3 space-y-2">
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(envSnippet);
                      showToast('متغیرهای محیطی کپی شد.');
                    }}
                    className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-[#061138] hover:border-[#0057FF] cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    <span>کپی متغیرها</span>
                  </button>
                </div>
                <pre
                  dir="ltr"
                  className="p-3 rounded-xl bg-[#061138] text-emerald-300 text-[11px] font-mono overflow-x-auto leading-relaxed"
                >
                  {envSnippet}
                </pre>
              </div>
            </details>
          </div>
        ) : null}

        {/* تب ۳: وضعیت سامانه */}
        {activeTab === 'system' ? (
          <div className="p-4 sm:p-6 space-y-4">
            <h2 className="text-sm sm:text-base font-extrabold text-[#061138]">
              خلاصه وضعیت زیرساخت و سرویس‌های متصل
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[#061138]">
                    درگاه پرداخت زیبال
                  </span>
                  <StatusBadge
                    label={
                      paymentConfig.zibalMerchantId ? 'پیکربندی‌شده' : 'پیش‌فرض'
                    }
                    tone="success"
                  />
                </div>
                <p className="text-xs text-slate-500">
                  سیکل تسویه شبا:{' '}
                  <strong className="text-[#061138]">
                    {paymentConfig.settlementCycle === 'BIWEEKLY'
                      ? 'دو هفته یک‌بار'
                      : 'هفتگی پایا (شنبه‌ها)'}
                  </strong>
                </p>
                <Link
                  to="/admin/payments"
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#0057FF] hover:underline"
                >
                  <span>مدیریت تنظیمات درگاه</span>
                  <ArrowUpLeft className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[#061138]">
                    ذخیره‌سازی پایدار پایگاه داده
                  </span>
                  <StatusBadge label="PostgreSQL فعال" tone="success" />
                </div>
                <p className="text-xs text-slate-500 tabular-nums">
                  {toPersianDigits(realBusinessesCount)} کسب‌وکار واقعی و{' '}
                  {toPersianDigits(adminUsers.length)} حساب کاربری ثبت‌شده با
                  حفظ دائمی در به‌روزرسانی‌ها.
                </p>
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#059669]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>همگام‌سازی خودکار پنل مدیر کل فعال است</span>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};
