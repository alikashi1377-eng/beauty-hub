import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Plus,
  Calendar,
  ExternalLink,
  Edit3,
  Trash2,
  Eye,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  TrendingUp,
  Clock,
  Users,
  Check,
  X,
  Megaphone,
  ShieldCheck,
  Instagram,
  MapPin,
  CheckCircle2,
  AlertCircle,
  CreditCard,
  MessageSquare,
  Send,
  Download,
  Copy,
  GripVertical,
  ArrowUp,
  ArrowDown,
  Sparkles,
  Search,
  BellRing,
  CalendarPlus,
  Tag,
  UserPlus,
  Wallet,
  Ban,
  Gift,
  Lock,
  BookUser,
  Hourglass,
  Upload,
  QrCode,
  Loader2,
} from 'lucide-react';
import {
  AppointmentItem,
  AppointmentStatus,
  BusinessItem,
  BusinessSpecialistAffiliation,
  BusinessType,
  CustomerRecord,
  ServiceAddonItem,
  ServiceItem,
  SpecialistItem,
  SubscriptionStatus,
  WorkingHourItem,
} from '../../types';
import {
  ALL_SERVICE_LINE_OPTIONS,
  areServiceLineSlugsEquivalent,
  buildBusinessServiceLineOptions,
  CLINIC_SERVICE_LINE_OPTIONS,
  computeNextSpecialtiesForLineToggle,
  computeSpecialistFinancialSync,
  countActiveInternalSpecialistsForQuota,
  createCustomServiceLineSlug,
  getBusinessAllCategorySlugs,
  getBusinessTypeDisplayLabel,
  getProfileServiceLineOptions,
  getServiceLineLabel,
  hasValidIranianBankCard,
  hasValidIranianSheba,
  isCustomServiceLineSlug,
  isHostCenterBusiness,
  normalizeBusinessCategorySlugs,
  resolveBusinessDomainKitCategories,
} from '../../utils/clinicAffiliationLogic';
import {
  buildSafeServiceCategorySlug,
  doesServiceBelongToBusiness,
} from '../../utils/serviceIntegrity';
import {
  HostAffiliatedTeamHub,
  HostTeamDashboardSummaryCard,
} from '../../components/business/HostAffiliatedTeamHub';
import { SpecialistAffiliationPanel } from '../../components/business/SpecialistAffiliationPanel';
import { ServiceLineAssignmentCard } from '../../components/business/ServiceLineAssignmentCard';
import { DiscountCodesManager } from '../../components/business/DiscountCodesManager';
import { BusinessNotificationPrefsPanel } from '../../components/business/BusinessPushNotificationModal';
import { BusinessServicesGuidedFlow } from '../../components/business/BusinessServicesGuidedFlow';
import { FlashSlotOffersModal } from '../../components/business/FlashSlotOffersModal';
import {
  type ImportedPhoneContact,
  isNativeContactPickerSupported,
  parseVcardContactsText,
  pickContactsFromDevice,
} from '../../utils/phoneContactsImport';
import {
  computeDiscountFinancialSummary,
  type DiscountQuickPresetId,
} from '../../utils/discountCodeLogic';
import {
  getMeaningfulServiceDescription,
  sanitizeServiceAddons,
} from '../../utils/servicePresentation';
import {
  extractValidRecipientPhones,
  filterCustomersByLoyaltyTier,
  LOYALTY_TIER_META,
  type LoyaltyTier,
} from '../../utils/loyaltyTiers';
import {
  buildDefaultStaffWorkingHours,
  getStaffScheduleSummaryLabel,
} from '../../utils/staffScheduleLogic';
import {
  buildAppointmentReminderText,
  buildOwnerShareMessageLinks,
  extractUniqueValidPhonesForCopy,
  findOverdueOpenAppointments,
} from '../../utils/customerAppointmentExtras';
import { getBlockedIntervalsForDay } from '../../utils/timeBlockerLogic';
import { SpecialistDashboardInviteBanner } from '../../components/business/SpecialistDashboardInviteBanner';
import {
  CATEGORY_PACKAGE_STAGE_CHECKLISTS,
  FACIAL_SERVICE_PRESETS,
  ISFAHAN_NEIGHBORHOODS,
  LASER_DEVICE_PRESETS,
  LASER_SERVICE_PRESETS,
  OTHER_DOMAIN_SERVICE_PRESETS,
  SAMPLE_CATEGORIES,
} from '../../mocks/sampleData';
import {
  findWorkingHourForDay,
  formatDurationMinutes,
  formatMinutesToPersianTime,
  formatNumericInputWithCommas,
  formatPriceToman,
  formatServicePriceDisplay,
  formatServicePriceShort,
  formatWorkingHourBreakLabel,
  formatWorkingHourDisplay,
  getAppointmentStatusMeta,
  getJalaliMonthCalendarGrid,
  getPlanStaffLimitCount,
  getUpcomingJalaliDays,
  type JalaliMonthCalendarDay,
  isValidIranMobile,
  normalizeIranMobileInput,
  parseNumericInput,
  parseTimeToMinutes,
  STANDARD_WORKING_TIME_OPTIONS,
  toEnglishDigitsClient,
  toPersianDigits,
  validateServiceForm,
} from '../../utils/formatters';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { FormField } from '../../components/ui/FormField';
import { ThemeToggleIconButton } from '../../components/ui/ThemeToggleIconButton';
import { Input, Textarea } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Modal } from '../../components/ui/Modal';
import { PageHeader } from '../../components/ui/PageHeader';
import { ResponsiveTable } from '../../components/ui/ResponsiveTable';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { VisualMediaIllustration } from '../../components/ui/VisualMediaIllustration';
import { EmptyState } from '../../components/ui/StateViews';
import { ClickPopover } from '../../components/ui/ClickPopover';
import {
  Avatar,
  ConfirmationDialog,
  Tabs,
} from '../../components/ui/MarketplaceComponents';
import { LocationMapPicker } from '../../components/ui/LocationMapPicker';
import { ProfilePhotoUploader } from '../../components/ui/ProfilePhotoUploader';
import {
  EasyCheckoutModal,
  CheckoutItemPayload,
} from '../../components/ui/EasyCheckoutModal';
import { computeBusinessProfileCompletion } from '../../components/business/BusinessProfileCompletionWidget';
import {
  markBusinessOnboardingPassed,
  sanitizeBusinessAvatarUrlPure,
} from '../../utils/businessResolution';
import { BusinessStoriesBar } from '../../components/business/BusinessStoriesBar';
import {
  DEFAULT_STORY_COVER_URL,
  InstagramStoryCircle,
  InstagramStoryViewerModal,
  STORY_COVER_PRESETS,
} from '../../components/business/StorySystem';
import {
  BusinessQrCodeCard,
  generateAndDownloadPrintablePoster4K,
} from '../../components/business/BusinessQrCodeCard';
import {
  ManualAppointmentModal,
  type ManualAppointmentPrefill,
} from '../../components/business/ManualAppointmentModal';
import { BusinessDashboardOverview } from '../../components/business/BusinessDashboardOverview';
import {
  normalizeJalaliDateKey,
} from '../../utils/manualBookingEngine';
import {
  MIN_ADVANCE_NOTICE_OPTIONS,
  MAX_FUTURE_BOOKING_DAYS_OPTIONS,
  CANCELLATION_DEADLINE_HOURS_OPTIONS,
  LATE_CANCEL_PENALTY_OPTIONS,
  checkBusinessSlugAvailability,
  sanitizeBusinessSlugInput,
} from '../../utils/businessOnboardingCatalog';
import {
  buildUnifiedSalonCustomers,
  canCreateManualBookingForCustomer,
  extractCustomerMobile11,
  normalizeIranPhone11,
  resolveOnboardingGateState,
  validateBookingRulesConsistency,
} from '../../utils/panelBusinessLogic';
import {
  ALLOWED_DEPOSIT_PERCENTS,
  calculateBookingFinancialBreakdown,
  FREE_TRIAL_BOOKING_QUOTA,
  FREE_TRIAL_DAYS_QUOTA,
  FREE_TRIAL_MARKETING_SMS_QUOTA,
  FREE_TRIAL_STAFF_LIMIT,
  getRecommendedUpgradePackage,
  isAppointmentEligibleForSettlement,
  normalizeDepositPercent,
  resolveAppointmentFinancialBreakdown,
  resolveBusinessCommissionMeta,
  resolveBusinessSmsQuotaStatus,
  resolveBusinessSubscriptionQuotaStatus,
  resolveInitialFreeTrialStartMs,
  TIMETO_MONTHLY_PACKAGES,
  TIMETO_SMS_PACKAGES,
} from '../../utils/financialEngine';
import {
  computeReferralFirstPlanPricing,
  generateBusinessReferralCode,
  isBusinessEligibleForReferralDiscount,
  normalizeReferralCodeInput,
  resolveReferralCodeOwner,
  type ResolvedReferralOwner,
} from '../../utils/referralEngine';

/**
 * در مدل جدید اشتراکی تایم تو (۱۰ نوبت هدیه شروع + ۳ پکیج ماهانه با کارمزد ۰٪)،
 * تمامی ابزارهای پایه پنل (تقویم نوبت‌دهی، ساخت پکیج ترکیبی خدمات، حسابداری دخل روزانه و تسویه شبا) باز است.
 */
const isFreeSubscriptionPlan = (
  _planId?: string,
  _planName?: string
): boolean => {
  return false;
};

/** بنر قفل امکانات ویژه پلن‌های بالاتر (حرفه‌ای / VIP) */
const PlanUpgradeLockBanner: React.FC<{
  featureTitle: string;
  description: string;
  requiredPlanLabel?: string;
}> = ({
  featureTitle,
  description,
  requiredPlanLabel = 'پلن حرفه‌ای و VIP',
}) => (
  <div className="rounded-2xl border border-[#CBD5E1] bg-slate-100/90 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
    <div className="flex items-start gap-3">
      <span className="w-9 h-9 rounded-xl bg-slate-200 text-slate-600 flex items-center justify-center shrink-0 text-sm font-black">
        🔒
      </span>
      <div className="space-y-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-xs sm:text-sm font-extrabold text-slate-700">
            {featureTitle}
          </p>
          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-extrabold">
            ویژه {requiredPlanLabel}
          </span>
        </div>
        <p className="text-[11px] text-slate-500 leading-relaxed">
          {description}
        </p>
      </div>
    </div>
    <Link to="/app/subscription" className="shrink-0">
      <Button variant="primary" size="sm">
        <span>ارتقا و خرید پلن ←</span>
      </Button>
    </Link>
  </div>
);

/** محاسبه زمان سپری‌شده از ثبت نوبت منتظر تایید (SLA تایید ۳۰ دقیقه‌ای سالن‌دار) */
const getPendingAppointmentSlaMeta = (createdAtMs?: number) => {
  const baseMs =
    createdAtMs && createdAtMs > 0 ? createdAtMs : Date.now() - 15 * 60 * 1000;
  const elapsedMinutes = Math.max(1, Math.round((Date.now() - baseMs) / 60000));
  const isOverdue = elapsedMinutes >= 30;
  const remainingSla = Math.max(0, 30 - elapsedMinutes);
  return {
    elapsedMinutes,
    isOverdue,
    label: isOverdue
      ? `⏳ ${toPersianDigits(elapsedMinutes)} دقیقه در انتظار تایید (فوری بررسی شود)`
      : `⏱ ثبت‌شده ${toPersianDigits(elapsedMinutes)} دقیقه پیش (مهلت پیشنهادی تایید: ${toPersianDigits(remainingSla)} دقیقه)`,
  };
};

/** مودال ثبت دریافتی حضوری با قابلیت تعیین «مبلغ نهایی توافق‌شده در سالن» (ویژه خدمات بازه‌ای و قیمت پایه) */
const InPersonSettlementModal: React.FC<{
  appointment: AppointmentItem | null;
  business?: BusinessItem;
  matchedService?: ServiceItem;
  onClose: () => void;
  onConfirmSettle: (
    appointmentId: string,
    remainingInPersonToman: number,
    finalTotalServicePriceToman: number
  ) => void;
}> = ({
  appointment,
  business,
  matchedService,
  onClose,
  onConfirmSettle,
}) => {
  const fin = React.useMemo(
    () =>
      appointment
        ? resolveAppointmentFinancialBreakdown({
            appointment,
            business,
          })
        : null,
    [appointment, business]
  );

  const [finalPriceInput, setFinalPriceInput] = useState<string>('');
  const [selectedExtraIds, setSelectedExtraIds] = useState<string[]>([]);
  const [customExtras, setCustomExtras] = useState<
    Array<{ id: string; title: string; priceToman: number }>
  >([]);
  const [customExtraTitle, setCustomExtraTitle] = useState('');
  const [customExtraPrice, setCustomExtraPrice] = useState('');

  const availableInServiceExtras = React.useMemo(() => {
    const serviceAddons = (matchedService?.addons || []).map((a) => ({
      id: `srv-${a.id}`,
      title: a.title,
      priceToman: Math.max(0, Number(a.priceToman) || 0),
    }));
    const businessDefaults = (business?.defaultInServiceAddons || []).map(
      (a) => ({
        id: `biz-${a.id}`,
        title: a.title,
        priceToman: Math.max(0, Number(a.priceToman) || 0),
      })
    );
    const fallbackDefaults =
      serviceAddons.length === 0 && businessDefaults.length === 0
        ? [
            { id: 'def-design', title: 'طراحی یا جزییات ویژه', priceToman: 50000 },
            { id: 'def-repair', title: 'ترمیم / مورد اضافه حین کار', priceToman: 80000 },
            { id: 'def-material', title: 'مواد مصرفی اضافه (پریمیوم)', priceToman: 120000 },
          ]
        : [];
    return [...serviceAddons, ...businessDefaults, ...fallbackDefaults, ...customExtras];
  }, [matchedService?.addons, business?.defaultInServiceAddons, customExtras]);

  React.useEffect(() => {
    if (appointment && fin) {
      setSelectedExtraIds([]);
      setCustomExtras([]);
      setCustomExtraTitle('');
      setCustomExtraPrice('');
      setFinalPriceInput(
        formatNumericInputWithCommas(String(fin.totalServicePriceToman))
      );
    }
  }, [appointment?.id, fin?.totalServicePriceToman]);

  if (!appointment || !fin) return null;

  const extrasSumToman = availableInServiceExtras
    .filter((item) => selectedExtraIds.includes(item.id))
    .reduce((sum, item) => sum + item.priceToman, 0);

  const toggleInServiceExtra = (extraId: string) => {
    const isCurrentlySelected = selectedExtraIds.includes(extraId);
    const nextIds = isCurrentlySelected
      ? selectedExtraIds.filter((id) => id !== extraId)
      : [...selectedExtraIds, extraId];
    setSelectedExtraIds(nextIds);
    const nextExtrasSum = availableInServiceExtras
      .filter((item) => nextIds.includes(item.id))
      .reduce((sum, item) => sum + item.priceToman, 0);
    setFinalPriceInput(
      formatNumericInputWithCommas(String(fin.totalServicePriceToman + nextExtrasSum))
    );
  };

  const handleAddCustomExtra = () => {
    const cleanTitle = customExtraTitle.trim();
    const parsedPrice = parseNumericInput(customExtraPrice);
    if (!cleanTitle || parsedPrice <= 0) return;
    const newItem = {
      id: `cust-extra-${Date.now()}`,
      title: cleanTitle,
      priceToman: parsedPrice,
    };
    const nextCustom = [...customExtras, newItem];
    const nextIds = [...selectedExtraIds, newItem.id];
    setCustomExtras(nextCustom);
    setSelectedExtraIds(nextIds);
    setCustomExtraTitle('');
    setCustomExtraPrice('');
    const nextExtrasSum = [...availableInServiceExtras, newItem]
      .filter((item) => nextIds.includes(item.id))
      .reduce((sum, item) => sum + item.priceToman, 0);
    setFinalPriceInput(
      formatNumericInputWithCommas(String(fin.totalServicePriceToman + nextExtrasSum))
    );
  };

  const depositPaid = fin.baseDepositToman;
  const parsedFinalTotal = Math.max(
    depositPaid,
    parseNumericInput(finalPriceInput) || fin.totalServicePriceToman
  );
  const calculatedRemainingInPerson = Math.max(
    0,
    parsedFinalTotal - depositPaid
  );
  const isVariablePricing =
    matchedService?.pricingType === 'RANGE' ||
    matchedService?.pricingType === 'STARTING_FROM';

  return (
    <Modal
      isOpen={Boolean(appointment)}
      onClose={onClose}
      title="ثبت دریافتی حضوری و تعیین مبلغ نهایی خدمت"
      description={`${appointment.customerName} · ${appointment.serviceTitle}`}
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>
            انصراف
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              onConfirmSettle(
                appointment.id,
                calculatedRemainingInPerson,
                parsedFinalTotal
              );
              onClose();
            }}
          >
            <Check className="w-4 h-4" />
            <span>
              ثبت قطعی دریافتی حضوری ({formatPriceToman(calculatedRemainingInPerson)})
            </span>
          </Button>
        </div>
      }
    >
      <div className="space-y-4 text-xs">
        {isVariablePricing ? (
          <div className="p-3 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] space-y-1">
            <p className="font-extrabold">
              💡 این خدمت دارای تعرفه{' '}
              {matchedService?.pricingType === 'RANGE'
                ? 'بازه‌ای (متغیر)'
                : 'پایه (شروع از...)'}{' '}
              است ({formatServicePriceDisplay(matchedService!)})
            </p>
            <p className="text-[11px] leading-relaxed">
              مبلغ نهایی توافق‌شده با مشتری پس از انجام خدمت در سالن را وارد کنید؛ سیستم به صورت خودکار بیعانه پرداخت‌شده آنلاین را از آن کسر کرده و مابقی دقیق را در دخل روزانه ثبت می‌کند.
            </p>
          </div>
        ) : (
          <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1] text-[#334155]">
            اگر در مراجعه حضوری خدمت یا مواد جانبی به نوبت اضافه شده است، می‌توانید مبلغ نهایی کل خدمت را ویرایش کنید تا مابقی دقیق محاسبه گردد.
          </div>
        )}

        <div className="space-y-2">
          <label
            htmlFor="final-agreed-service-price"
            className="block font-extrabold text-[#061138]"
          >
            ۱. مبلغ نهایی کل خدمت انجام‌شده در سالن (تومان):
          </label>
          <input
            id="final-agreed-service-price"
            type="text"
            inputMode="numeric"
            dir="ltr"
            value={finalPriceInput}
            onChange={(e) =>
              setFinalPriceInput(formatNumericInputWithCommas(e.target.value))
            }
            className="w-full rounded-2xl border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm font-black text-[#061138] text-left tabular-nums focus:border-[#0057FF] focus:outline-none"
          />

          {matchedService?.maxPriceToman &&
          matchedService.maxPriceToman > matchedService.priceToman ? (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] text-[#64748B]">انتخاب سریع از بازه:</span>
              {[
                {
                  lbl: `کف (${formatPriceToman(matchedService.priceToman)})`,
                  val: matchedService.priceToman,
                },
                {
                  lbl: `میانگین (${formatPriceToman(Math.round((matchedService.priceToman + matchedService.maxPriceToman) / 2))})`,
                  val: Math.round(
                    (matchedService.priceToman + matchedService.maxPriceToman) / 2
                  ),
                },
                {
                  lbl: `سقف (${formatPriceToman(matchedService.maxPriceToman)})`,
                  val: matchedService.maxPriceToman,
                },
              ].map((preset) => (
                <button
                  key={preset.lbl}
                  type="button"
                  onClick={() =>
                    setFinalPriceInput(
                      formatNumericInputWithCommas(String(preset.val))
                    )
                  }
                  className="px-2.5 py-1 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#0057FF] border border-[#BFDBFE] text-[11px] font-extrabold cursor-pointer tabular-nums"
                >
                  {preset.lbl}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {/* جزییات حین کار / آپسل فاکتور */}
        <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-[#061138] inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#0057FF]" />
              <span>۲. جزییات و موارد اضافه حین کار (آپسل فاکتور):</span>
            </span>
            {extrasSumToman > 0 ? (
              <span className="text-[11px] font-extrabold text-[#0057FF] tabular-nums">
                + {formatPriceToman(extrasSumToman)}
              </span>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {availableInServiceExtras.map((extra) => {
              const active = selectedExtraIds.includes(extra.id);
              return (
                <button
                  key={extra.id}
                  type="button"
                  onClick={() => toggleInServiceExtra(extra.id)}
                  className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5 tabular-nums ${
                    active
                      ? 'bg-[#0057FF] text-white border-[#0057FF]'
                      : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#0057FF]'
                  }`}
                >
                  <span>{active ? '✓' : '+'}</span>
                  <span>{extra.title}</span>
                  <span className={active ? 'text-white/85' : 'text-[#64748B]'}>
                    ({formatPriceToman(extra.priceToman)})
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[1fr_130px_auto] gap-1.5 pt-1">
            <input
              type="text"
              value={customExtraTitle}
              onChange={(e) => setCustomExtraTitle(e.target.value)}
              placeholder="مورد دلخواه (مثلاً طراحی فرنچ)"
              className="rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#061138] focus:border-[#0057FF] focus:outline-none"
            />
            <input
              type="text"
              inputMode="numeric"
              dir="ltr"
              value={customExtraPrice}
              onChange={(e) =>
                setCustomExtraPrice(formatNumericInputWithCommas(e.target.value))
              }
              placeholder="مبلغ (تومان)"
              className="rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#061138] text-left tabular-nums focus:border-[#0057FF] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleAddCustomExtra}
              className="px-3 py-1.5 rounded-xl bg-[#061138] hover:bg-[#0F1E54] text-white text-[11px] font-extrabold cursor-pointer whitespace-nowrap"
            >
              + افزودن
            </button>
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1] space-y-2 tabular-nums">
          <div className="flex items-center justify-between text-[#475569]">
            <span>مبلغ نهایی کل خدمت:</span>
            <strong className="font-extrabold text-[#061138]">
              {formatPriceToman(parsedFinalTotal)}
            </strong>
          </div>
          <div className="flex items-center justify-between text-[#059669]">
            <span>کسر بیعانه پرداختی آنلاین (واریزشده به کیف پول شما):</span>
            <strong className="font-extrabold">
              - {formatPriceToman(depositPaid)}
            </strong>
          </div>
          <div className="pt-2 border-t border-[#CBD5E1] flex items-center justify-between text-sm">
            <span className="font-extrabold text-[#061138]">
              مبلغ قابل دریافت حضوری از مشتری:
            </span>
            <strong className="font-black text-[#0057FF]">
              {formatPriceToman(calculatedRemainingInPerson)}
            </strong>
          </div>
        </div>
      </div>
    </Modal>
  );
};

/** ۱. پیشخوان عملیاتی کسب‌وکار (/app) — چیدمان خلوت، اولویت‌بندی‌شده و بهینه برای حجم بالای نوبت */
export const BusinessDashboardPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    authUser,
    isLoadingInitialData,
    currentBusiness,
    affiliations,
    appointments,
    services,
    specialists,
    gallery,
    customers,
    plans,
    activePlanId,
    dailyIncomeLogs,
    discountCodes,
    workshopRegistrations,
    createManualAppointment,
    updateBusinessProfile,
    showToast,
  } = usePrototypeData();
  const currentBiz = currentBusiness;
  const [manualModalOpen, setManualModalOpen] = useState(false);

  useEffect(() => {
    if (searchParams.get('newBooking') === '1') {
      setManualModalOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('newBooking');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const bizServicesList = currentBiz
    ? services.filter(
        (s) => s.businessId === currentBiz.id || s.businessId === currentBiz.slug
      )
    : [];
  const bizSpecialistsList = currentBiz
    ? specialists.filter(
        (sp) =>
          sp.businessId === currentBiz.id || sp.businessId === currentBiz.slug
      )
    : [];
  const bizGalleryList = currentBiz
    ? gallery.filter(
        (g) => g.businessId === currentBiz.id || g.businessId === currentBiz.slug
      )
    : [];
  const bizAppointments = currentBiz
    ? appointments.filter(
        (a) =>
          a.businessId === currentBiz.id ||
          a.businessSlug === currentBiz.slug ||
          a.businessName === currentBiz.name
      )
    : [];
  const bizCustomersList = useMemo(
    () =>
      buildUnifiedSalonCustomers({
        business: currentBiz,
        customers,
        appointments,
      }),
    [currentBiz, customers, appointments]
  );

  const overdueOpenAppointments = useMemo(
    () => findOverdueOpenAppointments(bizAppointments),
    [bizAppointments]
  );

  const profileCompletion = computeBusinessProfileCompletion({
    business: currentBiz,
    services: bizServicesList,
    specialists: bizSpecialistsList,
    affiliations,
    gallery: bizGalleryList,
    plans,
  });

  const readinessCacheKey = currentBiz?.id
    ? `timeto_biz_ready_v1_${currentBiz.id}`
    : '';
  const trialInitAttemptedBizIdsRef = React.useRef<Set<string>>(new Set());
  const updateBusinessProfileRef = React.useRef(updateBusinessProfile);
  updateBusinessProfileRef.current = updateBusinessProfile;

  useEffect(() => {
    if (!currentBiz || currentBiz.isSampleShowcase) return;
    markBusinessOnboardingPassed({
      businessId: currentBiz.id,
      slug: currentBiz.slug,
      phone: currentBiz.ownerPhone || authUser?.phone,
    });
  }, [currentBiz?.id, currentBiz?.slug, currentBiz?.ownerPhone, currentBiz?.isSampleShowcase, authUser?.phone]);

  useEffect(() => {
    if (!readinessCacheKey || typeof window === 'undefined') return;
    if (profileCompletion.isReadyForPublicShowcase) {
      try {
        window.localStorage.setItem(readinessCacheKey, '1');
      } catch {
        // ignore
      }
      if (
        currentBiz?.id &&
        currentBiz.subscriptionStatus === SubscriptionStatus.Trial &&
        !currentBiz.freeTrialStartedAtMs &&
        !trialInitAttemptedBizIdsRef.current.has(currentBiz.id)
      ) {
        trialInitAttemptedBizIdsRef.current.add(currentBiz.id);
        void updateBusinessProfileRef.current(
          currentBiz.id,
          {
            freeTrialStartedAtMs: resolveInitialFreeTrialStartMs(
              currentBiz.createdAtMs
            ),
            freeTrialDurationDays: FREE_TRIAL_DAYS_QUOTA,
            trialDaysRemaining:
              currentBiz.trialDaysRemaining ?? FREE_TRIAL_DAYS_QUOTA,
          },
          { silentToast: true }
        );
      }
    }
  }, [
    readinessCacheKey,
    profileCompletion.isReadyForPublicShowcase,
    currentBiz?.id,
    currentBiz?.createdAtMs,
    currentBiz?.subscriptionStatus,
    currentBiz?.freeTrialStartedAtMs,
    currentBiz?.trialDaysRemaining,
  ]);

  const activeSpecialists = bizSpecialistsList.filter(
    (sp) => sp.isActive !== false
  );

  const pendingWorkshopRegsCount = currentBiz
    ? workshopRegistrations.filter(
        (r) => r.businessId === currentBiz.id && !r.attended
      ).length
    : 0;
  const pendingAffiliationCount = currentBiz
    ? affiliations.filter(
        (af) =>
          (af.hostBusinessId === currentBiz.id ||
            af.specialistBusinessId === currentBiz.id) &&
          (af.status === 'INVITED_BY_HOST' ||
            af.status === 'REQUESTED_BY_SPECIALIST')
      ).length
    : 0;

  if (isLoadingInitialData && (!currentBiz || bizServicesList.length === 0)) {
    return (
      <div className="space-y-4 py-2 animate-pulse" aria-label="در حال بارگذاری پیشخوان">
        <div className="h-14 rounded-2xl bg-white/80 border border-[#E2E8F0]" />
        <div className="grid grid-cols-3 gap-3">
          <div className="h-24 rounded-2xl bg-white/80 border border-[#E2E8F0]" />
          <div className="h-24 rounded-2xl bg-white/80 border border-[#E2E8F0]" />
          <div className="h-24 rounded-2xl bg-white/80 border border-[#E2E8F0]" />
        </div>
        <div className="h-64 rounded-2xl bg-white/80 border border-[#E2E8F0]" />
      </div>
    );
  }

  const manualModalSpecialists: SpecialistItem[] =
    activeSpecialists.length > 0
      ? activeSpecialists
      : [
          {
            id: 'owner-default-col',
            businessId: currentBiz?.id || 'biz-owner-zero',
            slug: 'owner-col',
            fullName: currentBiz?.ownerName || currentBiz?.name || 'مدیر سالن',
            roleTitle: 'پذیرش اصلی سالن',
            experienceYears: 1,
            rating: 5.0,
            reviewCount: 0,
            specialties: [],
            bio: '',
            isIndependent: false,
            isActive: true,
          },
        ];

  return (
    <>
      {currentBiz &&
      currentBiz.type === BusinessType.IndependentSpecialist ? (
        <SpecialistDashboardInviteBanner specialistBusiness={currentBiz} />
      ) : null}

      {currentBiz && isHostCenterBusiness(currentBiz) ? (
        <div className="mb-4">
          <HostTeamDashboardSummaryCard hostBusiness={currentBiz} />
        </div>
      ) : null}

      {overdueOpenAppointments.length > 0 ? (
        <Link
          to="/app/appointments?overdue=1"
          data-testid="dashboard-overdue-appointments-alert"
          className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] hover:bg-[#FEF3C7] px-4 py-3 text-xs transition-colors"
        >
          <span className="flex items-center gap-2 font-extrabold text-[#92400E] min-w-0">
            <AlertCircle className="w-4 h-4 text-[#D97706] shrink-0" />
            <span className="truncate">
              {toPersianDigits(overdueOpenAppointments.length)} نوبت گذشته هنوز تعیین تکلیف نشده‌اند (تکمیل، غیبت یا لغو)
            </span>
          </span>
          <span className="font-black text-[#B45309] whitespace-nowrap shrink-0">
            بررسی نوبت‌ها ←
          </span>
        </Link>
      ) : null}

      <BusinessDashboardOverview
        currentBiz={currentBiz}
        appointments={appointments}
        services={services}
        specialists={specialists}
        affiliations={affiliations}
        gallery={gallery}
        plans={plans}
        customers={customers}
        dailyIncomeLogs={dailyIncomeLogs}
        discountCodes={discountCodes}
        pendingWorkshopRegsCount={pendingWorkshopRegsCount}
        pendingAffiliationCount={pendingAffiliationCount}
        activePlanId={activePlanId}
        onOpenManualBooking={() => setManualModalOpen(true)}
        onShowToast={showToast}
      />

      <ManualAppointmentModal
        isOpen={manualModalOpen}
        onClose={() => setManualModalOpen(false)}
        business={currentBiz}
        services={bizServicesList}
        specialists={manualModalSpecialists}
        customers={bizCustomersList}
        appointments={bizAppointments}
        onCreateManualAppointment={createManualAppointment}
      />
    </>
  );
};


/** ۲. تقویم نوبت‌ها (/app/calendar) */
export const BusinessCalendarPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    currentBusiness,
    affiliations,
    appointments,
    services,
    specialists,
    customers,
    businesses,
    updateAppointmentStatus,
    createManualAppointment,
    settleAppointmentInPerson,
    showToast,
  } = usePrototypeData();
  const currentBiz = currentBusiness;
  const [monthOffset, setMonthOffset] = useState(0);
  const [selectedSheetDayKey, setSelectedSheetDayKey] = useState<string | null>(
    null
  );
  const [selectedApt, setSelectedApt] = useState<AppointmentItem | null>(null);
  const [calendarConfirmStatus, setCalendarConfirmStatus] =
    useState<AppointmentStatus | null>(null);
  const [settlingApt, setSettlingApt] = useState<AppointmentItem | null>(null);
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [manualPrefill, setManualPrefill] =
    useState<ManualAppointmentPrefill | null>(null);

  const bizServicesList = currentBiz
    ? services.filter((s) => s.businessId === currentBiz.id)
    : [];
  const bizCustomersList = useMemo(
    () =>
      buildUnifiedSalonCustomers({
        business: currentBiz,
        customers,
        appointments,
      }),
    [currentBiz, customers, appointments]
  );

  const activeHostAffiliations = useMemo(
    () =>
      currentBiz
        ? affiliations.filter(
            (a) => a.hostBusinessId === currentBiz.id && a.status === 'ACTIVE'
          )
        : [],
    [affiliations, currentBiz]
  );

  const bizAppointments = useMemo(
    () =>
      currentBiz
        ? appointments.filter(
            (a) =>
              a.businessId === currentBiz.id ||
              a.businessSlug === currentBiz.slug ||
              (currentBiz.name && a.businessName === currentBiz.name) ||
              a.hostBusinessId === currentBiz.id ||
              (a.affiliationId &&
                activeHostAffiliations.some((aff) => aff.id === a.affiliationId))
          )
        : [],
    [appointments, currentBiz, activeHostAffiliations]
  );

  const bizSpecialistsRaw = currentBiz
    ? specialists.filter((s) => s.businessId === currentBiz.id)
    : [];
  const affiliatedCalendarCols: SpecialistItem[] = activeHostAffiliations
    .map((aff) => {
      const specBiz = aff.specialistBusinessId
        ? businesses.find((b) => b.id === aff.specialistBusinessId)
        : undefined;
      if (!specBiz) return null;
      return {
        id: `aff-spec-${specBiz.id}`,
        businessId: currentBiz?.id || '',
        slug: specBiz.slug,
        fullName: specBiz.ownerName || specBiz.name || aff.specialistName,
        roleTitle: `${aff.roleTitle || specBiz.typeLabel || 'متخصص همکار'} (مستقل)`,
        experienceYears: 3,
        rating: specBiz.rating || 5,
        reviewCount: specBiz.reviewCount || 0,
        specialties: aff.allowedCategorySlugs || [],
        bio: specBiz.shortDescription || '',
        avatarUrl: specBiz.avatarUrl,
        isIndependent: true,
        isActive: true,
        linkedSpecialistBusinessId: specBiz.id,
      } as SpecialistItem;
    })
    .filter((item): item is SpecialistItem => Boolean(item));

  const mergedCalendarSpecialists: SpecialistItem[] = [
    ...bizSpecialistsRaw,
    ...affiliatedCalendarCols.filter(
      (ac) =>
        !bizSpecialistsRaw.some(
          (sp) =>
            sp.linkedSpecialistBusinessId &&
            sp.linkedSpecialistBusinessId === ac.linkedSpecialistBusinessId
        )
    ),
  ];

  const calendarStaffList: SpecialistItem[] =
    mergedCalendarSpecialists.length > 0
      ? mergedCalendarSpecialists
      : [
          {
            id: 'owner-default-col',
            businessId: currentBiz?.id || 'biz-owner-zero',
            slug: 'owner-col',
            fullName: currentBiz?.ownerName || currentBiz?.name || 'مدیر سالن',
            roleTitle: 'پذیرش اصلی سالن',
            experienceYears: 1,
            rating: 5.0,
            reviewCount: 0,
            specialties: [],
            bio: '',
            isIndependent: false,
            isActive: true,
          },
        ];

  const monthGrid = useMemo(
    () => getJalaliMonthCalendarGrid(monthOffset),
    [monthOffset]
  );

  const appointmentsByDateKey = useMemo(() => {
    const map = new Map<string, AppointmentItem[]>();
    for (const apt of bizAppointments) {
      const key = normalizeJalaliDateKey(apt.dateJalali);
      if (!key) continue;
      const list = map.get(key) ?? [];
      list.push(apt);
      map.set(key, list);
    }
    for (const [, list] of map) {
      list.sort(
        (a, b) => parseTimeToMinutes(a.timeSlot) - parseTimeToMinutes(b.timeSlot)
      );
    }
    return map;
  }, [bizAppointments]);

  const selectedSheetDay: JalaliMonthCalendarDay | null = useMemo(() => {
    if (!selectedSheetDayKey) return null;
    return (
      monthGrid.days.find((d) => d.englishDateKey === selectedSheetDayKey) ?? null
    );
  }, [selectedSheetDayKey, monthGrid.days]);

  const sheetDayAppointments = useMemo(() => {
    if (!selectedSheetDay) return [];
    return appointmentsByDateKey.get(selectedSheetDay.englishDateKey) ?? [];
  }, [selectedSheetDay, appointmentsByDateKey]);

  const sheetPendingCount = useMemo(
    () =>
      sheetDayAppointments.filter(
        (a) => a.status === AppointmentStatus.Pending
      ).length,
    [sheetDayAppointments]
  );

  const weekdayLabels = [
    'شنبه',
    'یکشنبه',
    'دوشنبه',
    'سه‌شنبه',
    'چهارشنبه',
    'پنج‌شنبه',
    'جمعه',
  ];

  return (
    <div className="pb-20 lg:pb-8">
      <PageHeader
        kicker="تقویم سالن"
        title="تقویم ماهانه"
        routePattern="/app/calendar"
        breadcrumbs={[
          { label: 'پنل کسب‌وکار', href: '/app' },
          { label: 'تقویم ماهانه' },
        ]}
      />

      <Card
        className="!p-3 sm:!p-5 rounded-3xl border border-[#E2E8F0] bg-white shadow-[0_4px_20px_-6px_rgba(6,17,56,0.06)]"
        data-testid="calendar-monthly-grid"
      >
        {/* نوار جابجایی بین ماه‌های شمسی */}
        <div className="flex items-center justify-between gap-2 pb-4">
          <button
            type="button"
            onClick={() => setMonthOffset((m) => m - 1)}
            aria-label="ماه قبل"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#64748B] hover:text-[#061138] hover:bg-[#F3F6FC] transition-colors cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => setMonthOffset(0)}
            title={monthOffset !== 0 ? 'بازگشت به ماه جاری' : undefined}
            className={`px-3 py-1.5 rounded-xl text-sm sm:text-base font-extrabold transition-colors ${
              monthOffset !== 0
                ? 'text-[#0057FF] hover:bg-[#EFF6FF] cursor-pointer'
                : 'text-[#64748B] cursor-default'
            }`}
          >
            {monthGrid.monthNamePersian} {monthGrid.yearPersian}
          </button>

          <button
            type="button"
            onClick={() => setMonthOffset((m) => m + 1)}
            aria-label="ماه بعد"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#64748B] hover:text-[#061138] hover:bg-[#F3F6FC] transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        </div>

        {/* سرستون ایام هفته (شنبه تا جمعه) */}
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5 pb-2.5 text-center">
          {weekdayLabels.map((wd) => (
            <span
              key={wd}
              className="text-[11px] sm:text-xs font-extrabold text-[#475569] truncate"
            >
              {wd}
            </span>
          ))}
        </div>

        {/* شبکه شماتیک روزهای ماه */}
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5">
          {Array.from({ length: monthGrid.firstDayWeekdayOffset }).map(
            (_, blankIdx) => (
              <div
                key={`blank-${monthGrid.year}-${monthGrid.month}-${blankIdx}`}
                aria-hidden="true"
                className="min-h-[60px] sm:min-h-[70px]"
              />
            )
          )}

          {monthGrid.days.map((day) => {
            const allDayApts =
              appointmentsByDateKey.get(day.englishDateKey) ?? [];
            const activeCount = allDayApts.filter(
              (a) => a.status !== AppointmentStatus.Cancelled
            ).length;
            const hasPending = allDayApts.some(
              (a) => a.status === AppointmentStatus.Pending
            );
            const isSheetSelected =
              selectedSheetDayKey === day.englishDateKey;
            const isHighlighted =
              isSheetSelected || (!selectedSheetDayKey && day.isToday);

            return (
              <button
                key={day.englishDateKey}
                type="button"
                onClick={() => setSelectedSheetDayKey(day.englishDateKey)}
                aria-label={`${day.fullDatePersian}، ${toPersianDigits(activeCount)} رزرو`}
                className={`relative rounded-2xl p-1.5 sm:p-2 min-h-[60px] sm:min-h-[70px] flex flex-col items-center justify-between gap-1 transition-all cursor-pointer select-none ${
                  isHighlighted
                    ? 'bg-[#061138] text-white shadow-md shadow-[#061138]/20'
                    : day.isToday
                      ? 'bg-[#EFF6FF] border border-[#0057FF]/35 text-[#061138] hover:bg-[#DBEAFE]/70'
                      : day.isPast
                        ? 'bg-[#F8FAFC] text-[#94A3B8] hover:bg-[#F1F5F9]'
                        : 'bg-[#F3F6FC] text-[#334155] hover:bg-[#E8EFFB]'
                }`}
              >
                <span
                  className={`w-full rounded-lg py-0.5 text-[11px] sm:text-xs font-extrabold tabular-nums text-center leading-tight ${
                    isHighlighted
                      ? 'bg-white text-[#061138]'
                      : activeCount > 0
                        ? 'bg-white text-[#0057FF] shadow-2xs ring-1 ring-[#0057FF]/15'
                        : day.isPast
                          ? 'bg-white/75 text-[#94A3B8]'
                          : 'bg-white text-[#334155]'
                  }`}
                >
                  {toPersianDigits(activeCount)}
                </span>

                <span
                  className={`text-xs sm:text-sm font-extrabold tabular-nums leading-none pb-0.5 ${
                    isHighlighted
                      ? 'text-white'
                      : activeCount > 0
                        ? 'text-[#061138]'
                        : day.isPast
                          ? 'text-[#94A3B8]'
                          : 'text-[#64748B]'
                  }`}
                >
                  {day.dayNumberPersian}
                </span>

                {hasPending && !isHighlighted ? (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-1 left-1 w-1.5 h-1.5 rounded-full bg-[#0057FF]"
                  />
                ) : null}
              </button>
            );
          })}
        </div>
      </Card>

      {/* دکمه شناور ثبت نوبت دستی در پایین سمت چپ صفحه */}
      <button
        type="button"
        onClick={() => {
          setManualPrefill({
            dateJalali:
              selectedSheetDay?.dateJalali ?? monthGrid.todayDateJalali,
            specialistId: calendarStaffList[0]?.id,
          });
          setManualModalOpen(true);
        }}
        className="fixed bottom-[88px] left-4 lg:bottom-8 lg:left-8 z-30 h-12 px-5 rounded-full bg-[#061138] hover:bg-[#0057FF] active:scale-[0.98] text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 shadow-[0_12px_28px_-6px_rgba(6,17,56,0.45)] transition-all cursor-pointer whitespace-nowrap"
      >
        <Plus className="w-4 h-4 shrink-0" />
        <span>ثبت نوبت دستی</span>
      </button>

      {/* کشوی اطلاعات روز انتخاب‌شده + انتقال مستقیم به لیست رزروها و تایید نوبت */}
      {selectedSheetDay ? (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#061138]/40 backdrop-blur-[2px]"
          onClick={() => setSelectedSheetDayKey(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={selectedSheetDay.fullDatePersian}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border-t sm:border border-[#E2E8F0] px-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] max-h-[82vh] flex flex-col"
          >
            <div className="w-10 h-1 rounded-full bg-[#E2E8F0] mx-auto mb-3 sm:hidden" />

            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#F1F5F9]">
              <div className="text-right">
                <h3 className="text-base sm:text-lg font-black text-[#061138]">
                  {selectedSheetDay.fullDatePersian}
                </h3>
                <p className="text-xs font-bold text-[#64748B] mt-0.5 tabular-nums">
                  {toPersianDigits(sheetDayAppointments.length)} رزرو
                  {sheetPendingCount > 0 ? (
                    <span className="mr-2 text-[#0057FF]">
                      ({toPersianDigits(sheetPendingCount)} در انتظار تایید)
                    </span>
                  ) : null}
                </p>
              </div>
              <button
                type="button"
                aria-label="بستن"
                onClick={() => setSelectedSheetDayKey(null)}
                className="w-8 h-8 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] text-[#64748B] hover:text-[#061138] flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 min-h-[120px]">
              {sheetDayAppointments.length === 0 ? (
                <div className="py-8 text-center">
                  <p className="text-xs sm:text-sm font-medium text-[#94A3B8]">
                    برای این روز رزروی نیست.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {sheetDayAppointments.map((apt) => {
                    const stMeta = getAppointmentStatusMeta(apt.status);
                    return (
                      <button
                        key={apt.id}
                        type="button"
                        onClick={() => {
                          setSelectedSheetDayKey(null);
                          setSelectedApt(apt);
                        }}
                        className="w-full text-right p-3 rounded-2xl bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#E2E8F0] hover:border-[#BFDBFE] transition-all cursor-pointer space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs sm:text-sm font-extrabold text-[#061138] truncate">
                            {apt.customerName}
                          </span>
                          <StatusBadge
                            label={stMeta.label}
                            tone={stMeta.tone}
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px] text-[#64748B]">
                          <span className="truncate font-bold text-[#475569]">
                            {apt.serviceTitle}
                            {apt.specialistName ? ` · ${apt.specialistName}` : ''}
                          </span>
                          <span className="font-extrabold text-[#0057FF] tabular-nums shrink-0">
                            ساعت {toPersianDigits(apt.timeSlot)}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[#F1F5F9]">
              <button
                type="button"
                onClick={() => {
                  const targetDate = selectedSheetDay.englishDateKey;
                  setSelectedSheetDayKey(null);
                  navigate(
                    `/app/appointments?date=${encodeURIComponent(targetDate)}`
                  );
                }}
                className="w-full h-12 rounded-2xl bg-[#061138] hover:bg-[#0057FF] text-white text-sm font-extrabold flex items-center justify-center transition-colors cursor-pointer"
              >
                مشاهده روز
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* کشوی جزئیات کامل نوبت در تقویم (Bottom Sheet / Modal) */}
      <Modal
        isOpen={Boolean(selectedApt)}
        onClose={() => {
          setCalendarConfirmStatus(null);
          setSelectedApt(null);
        }}
        title="جزئیات، تسویه حضوری و تغییر وضعیت نوبت"
        description={selectedApt?.referenceCode}
        footer={
          selectedApt ? (
            <div className="w-full space-y-2.5">
              {calendarConfirmStatus ? (
                <div className="p-3 rounded-2xl bg-[#FEF2F2] border border-[#FCA5A5] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <p className="font-extrabold text-[#991B1B]">
                    {calendarConfirmStatus === AppointmentStatus.Cancelled
                      ? `آیا از لغو نوبت «${selectedApt.customerName}» و عودت کامل بیعانه به کیف پول مشتری مطمئن هستید؟`
                      : calendarConfirmStatus === AppointmentStatus.Confirmed
                        ? `آیا از تایید نهایی نوبت «${selectedApt.customerName}» مطمئن هستید؟`
                        : `آیا از ثبت وضعیت «انجام‌شده» برای نوبت «${selectedApt.customerName}» مطمئن هستید؟`}
                  </p>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      variant={
                        calendarConfirmStatus === AppointmentStatus.Cancelled
                          ? 'danger'
                          : 'primary'
                      }
                      size="sm"
                      onClick={() => {
                        updateAppointmentStatus(
                          selectedApt.id,
                          calendarConfirmStatus,
                          calendarConfirmStatus === AppointmentStatus.Cancelled
                            ? 'BUSINESS_OWNER'
                            : undefined
                        );
                        setCalendarConfirmStatus(null);
                        setSelectedApt(null);
                      }}
                    >
                      بله، اعمال شود
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCalendarConfirmStatus(null)}
                    >
                      انصراف
                    </Button>
                  </div>
                </div>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-2 w-full">
                <div className="flex flex-wrap gap-2">
                  {selectedApt.status === AppointmentStatus.Pending ? (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() =>
                        setCalendarConfirmStatus(AppointmentStatus.Confirmed)
                      }
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>تایید نهایی نوبت</span>
                    </Button>
                  ) : null}
                  {!selectedApt.inPersonSettled &&
                  selectedApt.status !== AppointmentStatus.Cancelled ? (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        const target = selectedApt;
                        setCalendarConfirmStatus(null);
                        setSelectedApt(null);
                        setSettlingApt(target);
                      }}
                    >
                      <span>+ ثبت دریافتی حضوری (تعیین مبلغ نهایی)</span>
                    </Button>
                  ) : null}
                  {selectedApt.status !== AppointmentStatus.Cancelled ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const target = selectedApt;
                        setCalendarConfirmStatus(null);
                        setSelectedApt(null);
                        setManualPrefill({
                          customerName: target.customerName,
                          customerPhone:
                            target.customerPhone || target.customerPhoneMasked,
                          serviceId: target.serviceId,
                          serviceTitle: target.serviceTitle,
                          specialistId: target.specialistId,
                          durationMinutes: target.durationMinutes,
                          priceToman: target.priceToman,
                          dayOffset: 7,
                          modeTitle: `رزرو جلسه بعدی برای ${target.customerName}`,
                        });
                        setManualModalOpen(true);
                      }}
                    >
                      <CalendarPlus className="w-3.5 h-3.5" />
                      <span>رزرو جلسه بعدی</span>
                    </Button>
                  ) : null}
                  {selectedApt.status !== AppointmentStatus.Completed &&
                  selectedApt.status !== AppointmentStatus.Cancelled ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setCalendarConfirmStatus(AppointmentStatus.Completed)
                      }
                    >
                      ثبت انجام‌شده
                    </Button>
                  ) : null}
                </div>
                {selectedApt.status !== AppointmentStatus.Cancelled ? (
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() =>
                      setCalendarConfirmStatus(AppointmentStatus.Cancelled)
                    }
                  >
                    لغو نوبت
                  </Button>
                ) : null}
              </div>
            </div>
          ) : null
        }
      >
        {selectedApt ? (
          <div className="space-y-3 text-xs">
            {selectedApt.status === AppointmentStatus.Pending ? (
              <div className="p-2.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[#B45309] font-extrabold text-[11px]">
                {getPendingAppointmentSlaMeta(selectedApt.createdAtMs).label}
              </div>
            ) : null}
            <div className="flex items-center justify-between py-1.5 border-b border-[#E6E0F5]">
              <span className="text-[#6B6480]">مشتری و تماس مستقیم:</span>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-[#1E1B2E]">
                  {selectedApt.customerName}
                </span>
                <a
                  href={`tel:${toEnglishDigitsClient(selectedApt.customerPhone || selectedApt.customerPhoneMasked)}`}
                  dir="ltr"
                  className="px-2.5 py-0.5 rounded-lg bg-[#EFF6FF] text-[#0057FF] border border-[#BFDBFE] font-mono font-bold hover:bg-[#DBEAFE]"
                >
                  📞 {selectedApt.customerPhone || selectedApt.customerPhoneMasked}
                </a>
              </div>
            </div>
            <div className="flex justify-between py-1.5 border-b border-[#E6E0F5]">
              <span className="text-[#6B6480]">خدمت و مدت زمان:</span>
              <span className="font-bold text-[#1E1B2E]">
                {selectedApt.serviceTitle} (
                {formatDurationMinutes(selectedApt.durationMinutes || 45)})
                {selectedApt.bookingSource === 'MANUAL' ? ' · ثبت دستی حضوری' : ''}
              </span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-[#E6E0F5]">
              <span className="text-[#6B6480]">متخصص:</span>
              <span className="font-bold text-[#1E1B2E]">
                {selectedApt.specialistName}
              </span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-[#E6E0F5]">
              <span className="text-[#6B6480]">زمان مراجعه:</span>
              <span className="font-bold tabular-nums text-[#1E1B2E]">
                {selectedApt.dateJalali} ساعت {selectedApt.timeSlot}
              </span>
            </div>
            {(() => {
              const reminderText = buildAppointmentReminderText({
                customerName: selectedApt.customerName,
                businessName: currentBiz?.name,
                serviceTitle: selectedApt.serviceTitle,
                dateJalali: selectedApt.dateJalali,
                timeSlot: selectedApt.timeSlot,
              });
              const shareLinks = buildOwnerShareMessageLinks(
                selectedApt.customerPhone || selectedApt.customerPhoneMasked,
                reminderText
              );
              return (
                <div className="p-2.5 rounded-xl bg-[#F8FAFF] border border-[#BFDBFE] space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#1E40AF] min-w-0">
                    <BellRing className="w-3.5 h-3.5 text-[#0057FF] shrink-0" />
                    <span className="truncate">ارسال دستی یادآور از گوشی یا واتساپ شما</span>
                  </div>
                  {selectedApt.status !== AppointmentStatus.Cancelled &&
                  selectedApt.status !== AppointmentStatus.Completed ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard
                            ?.writeText(reminderText)
                            .then(() => showToast('متن یادآوری نوبت کپی شد ✓'))
                            .catch(() => showToast('امکان کپی خودکار وجود نداشت.', 'info'));
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#EFF6FF] border border-[#93C5FD] text-[10.5px] font-extrabold text-[#0057FF] cursor-pointer whitespace-nowrap"
                      >
                        <Copy className="w-3 h-3" />
                        <span>کپی متن یادآور</span>
                      </button>
                      {shareLinks.isValidMobile ? (
                        <>
                          <a
                            href={shareLinks.smsHref}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0057FF] hover:bg-[#0044CC] text-[10.5px] font-extrabold text-white whitespace-nowrap"
                          >
                            <MessageSquare className="w-3 h-3" />
                            <span>پیامک گوشی</span>
                          </a>
                          <a
                            href={shareLinks.whatsappHref}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-[10.5px] font-extrabold text-white whitespace-nowrap"
                          >
                            <span>واتساپ</span>
                          </a>
                        </>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })()}
            {(() => {
              const fin = resolveAppointmentFinancialBreakdown({
                appointment: selectedApt,
                business: currentBiz,
              });
              return (
                <>
                  <div className="flex justify-between py-1.5 border-b border-[#E6E0F5]">
                    <span className="text-[#6B6480]">مبلغ کل خدمت:</span>
                    <span className="font-extrabold text-[#1E1B2E] tabular-nums">
                      {formatPriceToman(fin.totalServicePriceToman)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-[#E6E0F5]">
                    <span className="text-[#6B6480]">
                      {selectedApt.bookingSource === 'MANUAL'
                        ? 'بیعانه ثبت‌شده حضوری:'
                        : 'بیعانه پرداختی آنلاین (۱۰۰٪ در کیف پول سالن):'}
                    </span>
                    <span className="font-extrabold text-[#10B981] tabular-nums">
                      {formatPriceToman(fin.baseDepositToman)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-[#6B6480]">مانده دریافتی حضوری در سالن:</span>
                    <span className="font-extrabold text-[#8B5CF6] tabular-nums">
                      {selectedApt.inPersonSettled
                        ? `تسویه حضوری شد (${formatPriceToman(selectedApt.inPersonSettledAmountToman || fin.remainingInSalonToman)}) ✓`
                        : formatPriceToman(fin.remainingInSalonToman)}
                    </span>
                  </div>
                </>
              );
            })()}
          </div>
        ) : null}
      </Modal>

      <InPersonSettlementModal
        appointment={settlingApt}
        business={currentBiz ?? undefined}
        matchedService={bizServicesList.find(
          (s) =>
            s.id === settlingApt?.serviceId ||
            s.title === settlingApt?.serviceTitle
        )}
        onClose={() => setSettlingApt(null)}
        onConfirmSettle={(aptId, remToman, finalPriceToman) =>
          settleAppointmentInPerson(aptId, remToman, finalPriceToman)
        }
      />

      <ManualAppointmentModal
        isOpen={manualModalOpen}
        onClose={() => {
          setManualModalOpen(false);
          setManualPrefill(null);
        }}
        business={currentBiz}
        services={bizServicesList}
        specialists={calendarStaffList}
        customers={bizCustomersList}
        appointments={bizAppointments}
        prefill={manualPrefill}
        onCreateManualAppointment={createManualAppointment}
        onSuccess={(created) => {
          const normCreatedKey = normalizeJalaliDateKey(created.dateJalali);
          if (normCreatedKey) {
            setSelectedSheetDayKey(normCreatedKey);
          }
        }}
      />
    </div>
  );
};

/** ۳. مدیریت نوبت‌ها (/app/appointments) */
export const BusinessAppointmentsPage: React.FC = () => {
  const {
    currentBusiness,
    businesses,
    affiliations,
    appointments,
    services,
    specialists,
    customers,
    updateAppointmentStatus,
    createManualAppointment,
    settleAppointmentInPerson,
    dataMode,
    showToast,
  } = usePrototypeData();
  const currentBiz = currentBusiness;
  const [searchParams, setSearchParams] = useSearchParams();
  const initialDateParam = normalizeJalaliDateKey(
    searchParams.get('date') || ''
  );
  const [statusFilter, setStatusFilter] = useState<AppointmentStatus | 'ALL'>(
    'ALL'
  );
  const [showOverdueOnly, setShowOverdueOnly] = useState<boolean>(
    searchParams.get('overdue') === '1'
  );
  const [staffFilter, setStaffFilter] = useState<string>('ALL');
  const [dateFilter, setDateFilter] = useState<string>(
    initialDateParam || 'ALL'
  );

  useEffect(() => {
    const param = normalizeJalaliDateKey(searchParams.get('date') || '');
    setDateFilter(param || 'ALL');
    setShowOverdueOnly(searchParams.get('overdue') === '1');
  }, [searchParams]);
  const [detailApt, setDetailApt] = useState<AppointmentItem | null>(null);
  const [pendingDetailStatus, setPendingDetailStatus] = useState<{
    status: AppointmentStatus;
    label: string;
  } | null>(null);
  const [pendingRowAction, setPendingRowAction] = useState<{
    appointment: AppointmentItem;
    nextStatus: AppointmentStatus;
  } | null>(null);
  const [settlingApt, setSettlingApt] = useState<AppointmentItem | null>(null);
  const [expandedAppointmentId, setExpandedAppointmentId] = useState<
    string | null
  >(null);
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [flashOfferModalOpen, setFlashOfferModalOpen] = useState(false);
  const [manualPrefill, setManualPrefill] =
    useState<ManualAppointmentPrefill | null>(null);
  const bizServicesList = currentBiz
    ? services.filter((s) => s.businessId === currentBiz.id)
    : [];
  const bizCustomersList = useMemo(
    () =>
      buildUnifiedSalonCustomers({
        business: currentBiz,
        customers,
        appointments,
      }),
    [currentBiz, customers, appointments]
  );

  const activeHostAffs = useMemo(
    () =>
      currentBiz
        ? affiliations.filter(
            (a) => a.hostBusinessId === currentBiz.id && a.status === 'ACTIVE'
          )
        : [],
    [affiliations, currentBiz]
  );

  // ایزوله‌سازی کامل چندمستاجری + همگام‌سازی نوبت‌های متخصصان همکار ثبت‌شده تحت این مجموعه
  const bizAppointments = useMemo(
    () =>
      currentBiz
        ? appointments.filter(
            (a) =>
              a.businessId === currentBiz.id ||
              a.businessSlug === currentBiz.slug ||
              (currentBiz.name && a.businessName === currentBiz.name) ||
              a.hostBusinessId === currentBiz.id ||
              (a.affiliationId &&
                activeHostAffs.some((aff) => aff.id === a.affiliationId))
          )
        : [],
    [appointments, currentBiz, activeHostAffs]
  );

  const bizSpecialists = useMemo(() => {
    if (!currentBiz) return [];
    const internal = specialists.filter((sp) => sp.businessId === currentBiz.id);
    const affiliated = activeHostAffs
      .map((aff) => {
        const specBiz = aff.specialistBusinessId
          ? businesses.find((b) => b.id === aff.specialistBusinessId)
          : undefined;
        if (!specBiz) return null;
        return {
          id: `aff-spec-${specBiz.id}`,
          businessId: currentBiz.id,
          slug: specBiz.slug,
          fullName: specBiz.ownerName || specBiz.name || aff.specialistName,
          roleTitle: aff.roleTitle || 'متخصص همکار',
          experienceYears: 3,
          rating: specBiz.rating || 5,
          reviewCount: specBiz.reviewCount || 0,
          specialties: aff.allowedCategorySlugs || [],
          bio: '',
          isIndependent: true,
          isActive: true,
          linkedSpecialistBusinessId: specBiz.id,
        } as SpecialistItem;
      })
      .filter((x): x is SpecialistItem => Boolean(x));
    return [
      ...internal,
      ...affiliated.filter(
        (af) =>
          !internal.some(
            (sp) => sp.fullName.trim() === af.fullName.trim()
          )
      ),
    ];
  }, [specialists, currentBiz, activeHostAffs, businesses]);

  const overdueAppointments = useMemo(
    () => findOverdueOpenAppointments(bizAppointments),
    [bizAppointments]
  );
  const overdueIdSet = useMemo(
    () => new Set(overdueAppointments.map((a) => a.id)),
    [overdueAppointments]
  );

  const uniqueDates = Array.from(
    new Set(bizAppointments.map((a) => a.dateJalali).filter(Boolean))
  );

  const filtered = bizAppointments
    .filter((a) => {
      if (showOverdueOnly && !overdueIdSet.has(a.id)) {
        return false;
      }
      const matchStatus = statusFilter === 'ALL' || a.status === statusFilter;
      const matchedSpec =
        staffFilter === 'ALL'
          ? null
          : bizSpecialists.find(
              (sp) => sp.fullName === staffFilter || sp.id === staffFilter
            );
      const matchStaff =
        staffFilter === 'ALL' ||
        a.specialistName === staffFilter ||
        a.specialistId === staffFilter ||
        (matchedSpec?.linkedSpecialistBusinessId &&
          a.businessId === matchedSpec.linkedSpecialistBusinessId);
      const matchDate =
        dateFilter === 'ALL' ||
        normalizeJalaliDateKey(a.dateJalali) === normalizeJalaliDateKey(dateFilter);
      return matchStatus && matchStaff && matchDate;
    })
    .sort((a, b) => {
      const dateCmp = normalizeJalaliDateKey(b.dateJalali).localeCompare(
        normalizeJalaliDateKey(a.dateJalali)
      );
      if (dateCmp !== 0) return dateCmp;
      return parseTimeToMinutes(a.timeSlot) - parseTimeToMinutes(b.timeSlot);
    });

  const dateSelectOptions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const d of uniqueDates) {
      const norm = normalizeJalaliDateKey(d);
      if (norm && !seen.has(norm)) {
        seen.set(norm, toPersianDigits(norm));
      }
    }
    if (dateFilter !== 'ALL') {
      const normActive = normalizeJalaliDateKey(dateFilter);
      if (normActive && !seen.has(normActive)) {
        seen.set(normActive, toPersianDigits(normActive));
      }
    }
    return [
      { value: 'ALL', label: 'همه تاریخ‌ها' },
      ...Array.from(seen.entries()).map(([value, label]) => ({
        value,
        label,
      })),
    ];
  }, [uniqueDates, dateFilter]);

  const handleDateFilterChange = (nextDate: string) => {
    const norm =
      nextDate === 'ALL' ? 'ALL' : normalizeJalaliDateKey(nextDate) || 'ALL';
    setDateFilter(norm);
    const nextParams = new URLSearchParams(searchParams);
    if (norm === 'ALL') {
      nextParams.delete('date');
    } else {
      nextParams.set('date', norm);
    }
    setSearchParams(nextParams, { replace: true });
  };

  return (
    <div>
      <PageHeader
        kicker="فعالیت روزانه · فهرست نوبت‌ها"
        title="مدیریت نوبت‌ها"
        subtitle="بررسی، تایید یا لغو نوبت‌های ثبت‌شده مشتریان و ثبت نوبت دستی حضوری با یادآور قابل ارسال از گوشی شما"
        routePattern="/app/appointments"
        breadcrumbs={[
          { label: 'پنل کسب‌وکار', href: '/app' },
          { label: 'مدیریت نوبت‌ها' },
        ]}
        actions={
          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              variant="outline"
              size="sm"
              className="whitespace-nowrap shrink-0"
              onClick={() => setFlashOfferModalOpen(true)}
            >
              <Hourglass className="w-4 h-4" />
              <span>ارسال ساعت خالی</span>
            </Button>
            <Button
              variant="primary"
              size="sm"
              className="whitespace-nowrap shrink-0"
              onClick={() => {
                setManualPrefill(
                  dateFilter !== 'ALL'
                    ? { dateJalali: toPersianDigits(dateFilter) }
                    : null
                );
                setManualModalOpen(true);
              }}
            >
              <CalendarPlus className="w-4 h-4" />
              <span>ثبت نوبت دستی</span>
            </Button>
          </div>
        }
      />

      {overdueAppointments.length > 0 ? (
        <div className="mb-4 rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <span className="inline-flex items-center gap-2 font-extrabold text-[#92400E]">
            <AlertCircle className="w-4 h-4 text-[#D97706] shrink-0" />
            <span>
              {toPersianDigits(overdueAppointments.length)} نوبت گذشته هنوز در وضعیت باز مانده است — تکمیل، غیبت یا لغو آن را ثبت کنید.
            </span>
          </span>
          <button
            type="button"
            data-testid="appointments-overdue-filter-btn"
            onClick={() => {
              const next = !showOverdueOnly;
              setShowOverdueOnly(next);
              if (next) {
                setStatusFilter('ALL');
                handleDateFilterChange('ALL');
              }
              const nextParams = new URLSearchParams(searchParams);
              if (next) nextParams.set('overdue', '1');
              else nextParams.delete('overdue');
              setSearchParams(nextParams, { replace: true });
            }}
            className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold cursor-pointer transition-colors whitespace-nowrap ${
              showOverdueOnly
                ? 'bg-[#B45309] text-white'
                : 'bg-white border border-[#FCD34D] text-[#92400E] hover:bg-[#FEF3C7]'
            }`}
          >
            {showOverdueOnly ? 'نمایش همه نوبت‌ها' : 'فیلتر نوبت‌های گذشته'}
          </button>
        </div>
      ) : null}

      <Card className="mb-4 sm:mb-6 !p-3 sm:!p-5 space-y-2.5 sm:space-y-4">
        {/* نوار وضعیت سریع — تک‌خطی و اسکرول‌پذیر در موبایل */}
        <div className="flex items-center gap-1.5 sm:gap-2 pb-2 sm:pb-3 border-b border-[#E6E0F5] overflow-x-auto no-scrollbar sm:flex-wrap">
          {[
            { id: 'ALL', label: 'همه', fullLabel: 'همه نوبت‌ها', count: bizAppointments.length },
            {
              id: AppointmentStatus.Pending,
              label: 'در انتظار تایید',
              fullLabel: 'در انتظار تایید سالن',
              count: bizAppointments.filter(
                (a) => a.status === AppointmentStatus.Pending
              ).length,
            },
            {
              id: AppointmentStatus.Confirmed,
              label: 'تاییدشده',
              fullLabel: 'تاییدشده',
              count: bizAppointments.filter(
                (a) => a.status === AppointmentStatus.Confirmed
              ).length,
            },
            {
              id: AppointmentStatus.Completed,
              label: 'انجام‌شده',
              fullLabel: 'انجام‌شده',
              count: bizAppointments.filter(
                (a) => a.status === AppointmentStatus.Completed
              ).length,
            },
            {
              id: AppointmentStatus.Cancelled,
              label: 'لغوشده',
              fullLabel: 'لغوشده',
              count: bizAppointments.filter(
                (a) => a.status === AppointmentStatus.Cancelled
              ).length,
            },
          ].map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() =>
                  setStatusFilter(tab.id as AppointmentStatus | 'ALL')
                }
                className={`px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#8B5CF6] text-white'
                    : 'bg-[#FAF8FF] text-[#6B6480] border border-[#E6E0F5] hover:text-[#1E1B2E]'
                }`}
              >
                <span className="sm:hidden">{tab.label}</span>
                <span className="hidden sm:inline">{tab.fullLabel}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] sm:text-[11px] tabular-nums ${
                    active ? 'bg-white/20 text-white' : 'bg-[#E6E0F5]'
                  }`}
                >
                  {toPersianDigits(tab.count)}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-3">
          <div className="hidden sm:block">
            <FormField id="apt-status-filter" label="فیلتر وضعیت">
              <Select
                id="apt-status-filter"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as AppointmentStatus | 'ALL')
                }
                options={[
                  { value: 'ALL', label: 'همه وضعیت‌ها' },
                  { value: AppointmentStatus.Pending, label: 'در انتظار تایید' },
                  { value: AppointmentStatus.Confirmed, label: 'تاییدشده' },
                  { value: AppointmentStatus.Completed, label: 'انجام‌شده' },
                  { value: AppointmentStatus.Cancelled, label: 'لغوشده' },
                ]}
              />
            </FormField>
          </div>

          <FormField id="apt-staff-filter" label="متخصص">
            <Select
              id="apt-staff-filter"
              value={staffFilter}
              onChange={(e) => setStaffFilter(e.target.value)}
              className="!py-1.5 sm:!py-2.5 !text-xs sm:!text-sm"
              options={[
                { value: 'ALL', label: 'همه متخصصان' },
                ...bizSpecialists.map((sp) => ({
                  value: sp.fullName,
                  label: sp.fullName,
                })),
              ]}
            />
          </FormField>

          <FormField id="apt-date-filter" label="تاریخ مراجعه">
            <Select
              id="apt-date-filter"
              value={
                dateFilter === 'ALL'
                  ? 'ALL'
                  : normalizeJalaliDateKey(dateFilter)
              }
              onChange={(e) => handleDateFilterChange(e.target.value)}
              className="!py-1.5 sm:!py-2.5 !text-xs sm:!text-sm"
              options={dateSelectOptions}
            />
          </FormField>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          title="نوبتی با این فیلترها در کسب‌وکار شما یافت نشد"
          onAction={() => {
            setStatusFilter('ALL');
            setStaffFilter('ALL');
            handleDateFilterChange('ALL');
          }}
        />
      ) : (
        <div className="rounded-3xl border border-[#E6E0F5] bg-white shadow-[0_4px_20px_-4px_rgba(139,92,246,0.06)] divide-y divide-[#EEF2F7] overflow-hidden">
          {filtered.map((r) => {
            const isExpanded = expandedAppointmentId === r.id;
            const meta = getAppointmentStatusMeta(r.status);
            const fin = resolveAppointmentFinancialBreakdown({
              appointment: r,
              business: currentBiz,
            });
            const displayPhone = toPersianDigits(
              r.customerPhone || r.customerPhoneMasked
            );
            const formatCompactToman = (amount: number) =>
              toPersianDigits(
                Math.max(0, Math.round(amount || 0)).toLocaleString('en-US')
              );

            return (
              <div
                key={r.id}
                className={`transition-colors ${
                  isExpanded ? 'bg-[#F8FAFF]' : 'bg-white hover:bg-[#FAF8FF]'
                }`}
              >
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() =>
                    setExpandedAppointmentId((prev) =>
                      prev === r.id ? null : r.id
                    )
                  }
                  className="w-full px-3.5 py-3 sm:px-4 sm:py-3.5 flex items-center justify-between gap-2.5 text-right cursor-pointer"
                >
                  <div className="min-w-0 flex-1 overflow-hidden">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-xs sm:text-sm font-extrabold text-[#1E1B2E] truncate">
                        {r.customerName}
                      </span>
                      {r.bookingSource === 'MANUAL' ? (
                        <span className="text-[10px] sm:text-[11px] font-extrabold text-[#0057FF] shrink-0 whitespace-nowrap">
                          · ثبت دستی
                        </span>
                      ) : null}
                      <span className="hidden sm:inline text-[#CBD5E1] shrink-0">·</span>
                      <span className="hidden sm:inline text-xs font-bold text-[#6B6480] truncate">
                        {r.serviceTitle}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] sm:text-xs text-[#64748B] mt-1 min-w-0">
                      <span className="tabular-nums font-bold text-[#475569] whitespace-nowrap">
                        {toPersianDigits(r.dateJalali)}
                      </span>
                      <span className="text-[#CBD5E1]">·</span>
                      <span className="tabular-nums whitespace-nowrap">
                        ساعت {toPersianDigits(r.timeSlot)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <StatusBadge label={meta.label} tone={meta.tone} />
                    <ChevronDown
                      className={`w-4 h-4 text-[#64748B] transition-transform duration-200 ${
                        isExpanded ? 'rotate-180 text-[#7C3AED]' : ''
                      }`}
                    />
                  </div>
                </button>

                {isExpanded ? (
                  <div className="px-3.5 pb-3.5 sm:px-4 sm:pb-4 pt-2 border-t border-[#E6E0F5]/80 space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      <div className="rounded-2xl bg-white border border-[#E2E8F0] px-3 py-2">
                        <span className="text-[10px] font-bold text-[#64748B] block">
                          خدمت و متخصص
                        </span>
                        <p className="font-extrabold text-[#1E1B2E] mt-0.5 truncate">
                          {r.serviceTitle}
                        </p>
                        <p className="text-[11px] text-[#6B6480] mt-0.5 tabular-nums">
                          {r.specialistName} ·{' '}
                          {formatDurationMinutes(r.durationMinutes || 45)}
                        </p>
                      </div>

                      <div className="rounded-2xl bg-white border border-[#E2E8F0] px-3 py-2 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-[#64748B] shrink-0">
                          شماره تماس مشتری
                        </span>
                        {r.customerPhone ? (
                          <a
                            href={`tel:${r.customerPhone}`}
                            dir="ltr"
                            className="inline-block font-mono text-xs font-extrabold text-[#0057FF] bg-[#EFF6FF] hover:bg-[#DBEAFE] px-2.5 py-1 rounded-lg border border-[#BFDBFE] tabular-nums transition-colors"
                          >
                            {displayPhone}
                          </a>
                        ) : (
                          <span
                            dir="ltr"
                            className="inline-block font-mono text-xs font-extrabold text-[#0057FF] bg-[#EFF6FF] px-2.5 py-1 rounded-lg border border-[#BFDBFE] tabular-nums"
                          >
                            {displayPhone}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-2xl bg-white border border-[#E2E8F0] px-2 py-1.5">
                        <span className="text-[10px] font-bold text-[#64748B] block">
                          مبلغ کل
                        </span>
                        <span className="text-xs sm:text-sm font-extrabold text-[#1E1B2E] tabular-nums block mt-0.5">
                          {formatCompactToman(fin.totalServicePriceToman)}
                        </span>
                        <span className="text-[10px] font-bold text-[#94A3B8] block">
                          تومان
                        </span>
                      </div>

                      <div className="rounded-2xl bg-white border border-[#E2E8F0] px-2 py-1.5">
                        <span className="text-[10px] font-bold text-[#64748B] block">
                          بیعانه
                        </span>
                        <span className="text-xs sm:text-sm font-extrabold text-[#059669] tabular-nums block mt-0.5">
                          {formatCompactToman(fin.baseDepositToman)}
                        </span>
                        <span className="text-[10px] font-bold text-[#94A3B8] block">
                          تومان
                        </span>
                      </div>

                      <div className="rounded-2xl bg-white border border-[#E2E8F0] px-2 py-1.5">
                        <span className="text-[10px] font-bold text-[#64748B] block">
                          مانده حضوری
                        </span>
                        <span className="text-xs sm:text-sm font-extrabold text-[#7C3AED] tabular-nums block mt-0.5">
                          {formatCompactToman(fin.remainingInSalonToman)}
                        </span>
                        <span className="text-[10px] font-bold text-[#94A3B8] block">
                          {r.inPersonSettled ? 'تسویه‌شده' : 'تومان'}
                        </span>
                      </div>
                    </div>

                    {(() => {
                      const reminderText = buildAppointmentReminderText({
                        customerName: r.customerName,
                        businessName: currentBiz?.name,
                        serviceTitle: r.serviceTitle,
                        dateJalali: r.dateJalali,
                        timeSlot: r.timeSlot,
                      });
                      const shareLinks = buildOwnerShareMessageLinks(
                        r.customerPhone || r.customerPhoneMasked,
                        reminderText
                      );
                      return (
                        <div className="rounded-xl bg-[#F8FAFF] border border-[#DBEAFE] px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <span className="font-bold text-[#1E40AF] inline-flex items-center gap-1.5 min-w-0 truncate">
                            <BellRing className="w-3.5 h-3.5 text-[#0057FF] shrink-0" />
                            <span className="truncate">
                              یادآوری دستی به مشتری
                            </span>
                          </span>
                          {r.status !== AppointmentStatus.Cancelled &&
                          r.status !== AppointmentStatus.Completed ? (
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  void navigator.clipboard
                                    ?.writeText(reminderText)
                                    .then(() => showToast('متن یادآوری نوبت کپی شد ✓'))
                                    .catch(() => showToast('امکان کپی خودکار وجود نداشت.', 'info'));
                                }}
                                className="text-[10.5px] font-extrabold text-[#0057FF] hover:underline whitespace-nowrap cursor-pointer"
                              >
                                کپی متن
                              </button>
                              {shareLinks.isValidMobile ? (
                                <>
                                  <a
                                    href={shareLinks.smsHref}
                                    className="text-[10.5px] font-extrabold text-[#0057FF] hover:underline whitespace-nowrap"
                                  >
                                    پیامک گوشی
                                  </a>
                                  <a
                                    href={shareLinks.whatsappHref}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-[10.5px] font-extrabold text-[#059669] hover:underline whitespace-nowrap"
                                  >
                                    واتساپ
                                  </a>
                                </>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                      );
                    })()}

                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {r.status === AppointmentStatus.Pending ? (
                        <>
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() =>
                              setPendingRowAction({
                                appointment: r,
                                nextStatus: AppointmentStatus.Confirmed,
                              })
                            }
                          >
                            <span>تایید نوبت</span>
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() =>
                              setPendingRowAction({
                                appointment: r,
                                nextStatus: AppointmentStatus.Cancelled,
                              })
                            }
                          >
                            <span>رد نوبت</span>
                          </Button>
                        </>
                      ) : null}
                      {!r.inPersonSettled &&
                      r.status !== AppointmentStatus.Cancelled ? (
                        <button
                          type="button"
                          onClick={() => setSettlingApt(r)}
                          className="px-2.5 py-1.5 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-extrabold transition-colors cursor-pointer"
                        >
                          + ثبت دریافتی حضوری
                        </button>
                      ) : null}
                      {r.status !== AppointmentStatus.Cancelled ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setManualPrefill({
                              customerName: r.customerName,
                              customerPhone:
                                r.customerPhone || r.customerPhoneMasked,
                              serviceId: r.serviceId,
                              serviceTitle: r.serviceTitle,
                              specialistId: r.specialistId,
                              durationMinutes: r.durationMinutes,
                              priceToman: r.priceToman,
                              dayOffset: 7,
                              modeTitle: `رزرو جلسه بعدی برای ${r.customerName}`,
                            });
                            setManualModalOpen(true);
                          }}
                        >
                          <CalendarPlus className="w-3.5 h-3.5" />
                          <span>رزرو جلسه بعدی</span>
                        </Button>
                      ) : null}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setPendingDetailStatus(null);
                          setDetailApt(r);
                        }}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>جزئیات و وضعیت</span>
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      <ConfirmationDialog
        isOpen={Boolean(pendingRowAction)}
        onClose={() => setPendingRowAction(null)}
        onConfirm={() => {
          if (!pendingRowAction) return;
          updateAppointmentStatus(
            pendingRowAction.appointment.id,
            pendingRowAction.nextStatus,
            pendingRowAction.nextStatus === AppointmentStatus.Cancelled
              ? 'BUSINESS_OWNER'
              : undefined
          );
          setPendingRowAction(null);
        }}
        title={
          pendingRowAction?.nextStatus === AppointmentStatus.Cancelled
            ? 'تایید لغو نوبت و عودت بیعانه'
            : 'تایید نهایی نوبت'
        }
        message={
          pendingRowAction?.nextStatus === AppointmentStatus.Cancelled
            ? `آیا از رد و لغو نوبت «${pendingRowAction.appointment.customerName}» مطمئن هستید؟ کل بیعانه پرداختی به کیف پول مشتری عودت داده می‌شود.`
            : `آیا از تایید نهایی نوبت «${pendingRowAction?.appointment.customerName || ''}» مطمئن هستید؟`
        }
        confirmLabel={
          pendingRowAction?.nextStatus === AppointmentStatus.Cancelled
            ? 'بله، نوبت لغو شود'
            : 'بله، تایید شود'
        }
      />

      <Modal
        isOpen={Boolean(detailApt)}
        onClose={() => {
          setPendingDetailStatus(null);
          setDetailApt(null);
        }}
        title="مدیریت و جزئیات کامل نوبت"
        description={detailApt?.referenceCode}
      >
        {detailApt ? (
          <div className="space-y-4">
            {detailApt.status === AppointmentStatus.Pending ? (
              <div className="p-2.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[#B45309] font-extrabold text-[11px]">
                {getPendingAppointmentSlaMeta(detailApt.createdAtMs).label}
              </div>
            ) : null}
            {(() => {
              const fin = resolveAppointmentFinancialBreakdown({
                appointment: detailApt,
                business: currentBiz,
              });
              return (
                <div className="p-4 rounded-xl bg-[#FAF8FF] border border-[#E6E0F5] space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#6B6480]">مشتری و شماره تماس:</span>
                    <span className="font-extrabold text-[#1E1B2E]">
                      {detailApt.customerName} (
                      {detailApt.customerPhone || detailApt.customerPhoneMasked})
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#6B6480]">خدمت و متخصص:</span>
                    <span className="font-bold text-[#1E1B2E]">
                      {detailApt.serviceTitle} · {detailApt.specialistName}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#6B6480]">تاریخ و ساعت مراجعه:</span>
                    <span className="font-extrabold text-[#1E1B2E] tabular-nums">
                      {detailApt.dateJalali} ساعت {detailApt.timeSlot} (
                      {formatDurationMinutes(detailApt.durationMinutes || 45)})
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-[#E6E0F5]">
                    <span className="text-[#6B6480]">مبلغ کل خدمت:</span>
                    <span className="font-extrabold text-[#1E1B2E] tabular-nums">
                      {formatPriceToman(fin.totalServicePriceToman)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#6B6480]">بیعانه پرداختی آنلاین:</span>
                    <span className="font-extrabold text-[#10B981] tabular-nums">
                      {formatPriceToman(fin.baseDepositToman)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#6B6480]">مانده دریافتی حضوری در سالن:</span>
                    <span className="font-extrabold text-[#8B5CF6] tabular-nums">
                      {detailApt.inPersonSettled
                        ? `تسویه حضوری شد (${formatPriceToman(detailApt.inPersonSettledAmountToman || fin.remainingInSalonToman)}) ✓`
                        : formatPriceToman(fin.remainingInSalonToman)}
                    </span>
                  </div>
                  {detailApt.notes ? (
                    <p className="text-[#6B6480] pt-1 border-t border-[#E6E0F5]">
                      یادداشت مشتری: {detailApt.notes}
                    </p>
                  ) : null}
                </div>
              );
            })()}

            {!detailApt.inPersonSettled &&
            detailApt.status !== AppointmentStatus.Cancelled ? (
              <Button
                variant="primary"
                size="sm"
                className="w-full justify-center"
                onClick={() => {
                  const target = detailApt;
                  setDetailApt(null);
                  setSettlingApt(target);
                }}
              >
                <span>+ ثبت دریافتی حضوری و تعیین مبلغ نهایی خدمت</span>
              </Button>
            ) : null}

            <div className="space-y-2.5">
              <p className="text-xs font-extrabold text-[#1E1B2E]">
                تغییر وضعیت نوبت:
              </p>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { st: AppointmentStatus.Confirmed, label: 'تایید نهایی نوبت' },
                  { st: AppointmentStatus.Pending, label: 'در انتظار تایید' },
                  { st: AppointmentStatus.Completed, label: 'انجام‌شده' },
                  { st: AppointmentStatus.NoShow, label: 'عدم حضور (غیبت)' },
                  { st: AppointmentStatus.Cancelled, label: 'لغو و عودت بیعانه' },
                ].map((opt) => (
                  <Button
                    key={opt.st}
                    variant={
                      pendingDetailStatus?.status === opt.st
                        ? opt.st === AppointmentStatus.Cancelled
                          ? 'danger'
                          : 'primary'
                        : detailApt.status === opt.st
                          ? 'primary'
                          : 'outline'
                    }
                    size="sm"
                    disabled={detailApt.status === opt.st}
                    onClick={() => {
                      if (detailApt.status === opt.st) return;
                      setPendingDetailStatus({
                        status: opt.st,
                        label: opt.label,
                      });
                    }}
                  >
                    {opt.label}
                  </Button>
                ))}
              </div>

              {pendingDetailStatus ? (
                <div
                  role="alertdialog"
                  aria-label="تایید تغییر وضعیت نوبت"
                  className={`p-3.5 rounded-2xl border space-y-2.5 text-xs ${
                    pendingDetailStatus.status === AppointmentStatus.Cancelled
                      ? 'bg-[#FEF2F2] border-[#FCA5A5] text-[#991B1B]'
                      : 'bg-[#EFF6FF] border-[#93C5FD] text-[#061138]'
                  }`}
                >
                  <p className="font-extrabold leading-relaxed">
                    آیا از تغییر وضعیت نوبت «{detailApt.customerName}» به «
                    {pendingDetailStatus.label}» مطمئن هستید؟
                  </p>
                  {pendingDetailStatus.status === AppointmentStatus.Cancelled ? (
                    <p className="text-[11px] font-semibold">
                      در صورت تایید، نوبت لغو شده و کل بیعانه پرداختی مشتری به کیف پول او عودت داده می‌شود.
                    </p>
                  ) : null}
                  <div className="flex items-center gap-2">
                    <Button
                      variant={
                        pendingDetailStatus.status === AppointmentStatus.Cancelled
                          ? 'danger'
                          : 'primary'
                      }
                      size="sm"
                      onClick={() => {
                        updateAppointmentStatus(
                          detailApt.id,
                          pendingDetailStatus.status,
                          pendingDetailStatus.status ===
                            AppointmentStatus.Cancelled
                            ? 'BUSINESS_OWNER'
                            : undefined
                        );
                        setDetailApt({
                          ...detailApt,
                          status: pendingDetailStatus.status,
                        });
                        setPendingDetailStatus(null);
                      }}
                    >
                      بله، اعمال شود
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPendingDetailStatus(null)}
                    >
                      انصراف
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </Modal>

      <InPersonSettlementModal
        appointment={settlingApt}
        business={currentBiz ?? undefined}
        matchedService={bizServicesList.find(
          (s) =>
            s.id === settlingApt?.serviceId ||
            s.title === settlingApt?.serviceTitle
        )}
        onClose={() => setSettlingApt(null)}
        onConfirmSettle={(aptId, remToman, finalPriceToman) =>
          settleAppointmentInPerson(aptId, remToman, finalPriceToman)
        }
      />

      <ManualAppointmentModal
        isOpen={manualModalOpen}
        onClose={() => {
          setManualModalOpen(false);
          setManualPrefill(null);
        }}
        business={currentBiz}
        services={bizServicesList}
        specialists={
          bizSpecialists.length > 0
            ? bizSpecialists
            : [
                {
                  id: 'owner-default-col',
                  businessId: currentBiz?.id || 'biz-owner-zero',
                  slug: 'owner-col',
                  fullName:
                    currentBiz?.ownerName || currentBiz?.name || 'مدیر سالن',
                  roleTitle: 'پذیرش اصلی سالن',
                  experienceYears: 1,
                  rating: 5.0,
                  reviewCount: 0,
                  specialties: [],
                  bio: '',
                  isIndependent: false,
                  isActive: true,
                },
              ]
        }
        customers={bizCustomersList}
        appointments={bizAppointments}
        prefill={manualPrefill}
        onCreateManualAppointment={createManualAppointment}
      />

      <FlashSlotOffersModal
        isOpen={flashOfferModalOpen}
        onClose={() => setFlashOfferModalOpen(false)}
        business={currentBiz}
        services={bizServicesList}
        specialists={bizSpecialists}
        appointments={bizAppointments}
        customers={bizCustomersList}
        workingHours={currentBiz?.workingHours ?? []}
        dataMode={dataMode}
        showToast={showToast}
      />
    </div>
  );
};

/** ۴. خدمات و تعرفه‌ها (/app/services) — مجهز به ۳ مدل قیمت‌گذاری، شخصی‌سازی کامل پکیج و خدمت، و نمایش کیت آماده فقط متناسب با حوزه تخصصی کسب‌وکار */
export const BusinessServicesPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    isLoadingInitialData,
    currentBusiness,
    businesses,
    services,
    specialists,
    affiliations,
    categories,
    addService,
    updateService,
    deleteService,
    addSpecialist,
    updateSpecialist,
    updateAffiliationSettings,
    reorderBusinessServices,
    updateBusinessProfile,
    setIsBusinessServicesOverview,
    showToast,
  } = usePrototypeData();
  const currentBiz = currentBusiness;
  const [serviceViewMode, setServiceViewMode] = useState<'GUIDED' | 'ADVANCED'>(
    'GUIDED'
  );
  const [isGuidedOverview, setIsGuidedOverview] = useState<boolean>(true);

  useEffect(() => {
    setIsBusinessServicesOverview(
      serviceViewMode === 'GUIDED' && isGuidedOverview
    );
  }, [serviceViewMode, isGuidedOverview, setIsBusinessServicesOverview]);

  useEffect(() => {
    return () => {
      setIsBusinessServicesOverview(true);
    };
  }, [setIsBusinessServicesOverview]);

  // تشخیص دقیق و انحصاری حوزه‌ها و لاین‌های انتخاب‌شده خود کسب‌وکار (بدون نمایش حوزه‌های نامرتبط)
  const resolvedDomainKit = React.useMemo(
    () => resolveBusinessDomainKitCategories(currentBiz),
    [currentBiz]
  );
  const detectedPrimaryCategory = resolvedDomainKit.primaryCategory;
  const availableKitCategories = resolvedDomainKit.allowedCategories;

  const [selectedKitCategory, setSelectedKitCategory] = useState<string>(
    detectedPrimaryCategory
  );
  useEffect(() => {
    if (!availableKitCategories.includes(selectedKitCategory)) {
      setSelectedKitCategory(availableKitCategories[0] || detectedPrimaryCategory);
    }
  }, [availableKitCategories, detectedPrimaryCategory, selectedKitCategory]);

  const activeKitCategory = selectedKitCategory || detectedPrimaryCategory;

  // صفحه در ابتدا تمیز و بسته باشد؛ کیت فقط با کلیک کاربر باز شود
  const [kitPanelOpen, setKitPanelOpen] = useState<boolean>(false);
  const [selectedCat, setSelectedCat] = useState<string>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<ServiceItem | null>(
    null
  );
  const [deleteTarget, setDeleteTarget] = useState<ServiceItem | null>(null);
  const [confirmClearAllOpen, setConfirmClearAllOpen] = useState(false);
  const [quickPriceDrafts, setQuickPriceDrafts] = useState<
    Record<string, { price?: string; maxPrice?: string }>
  >({});
  const quickPriceTimersRef = useRef<
    Record<string, ReturnType<typeof setTimeout>>
  >({});

  useEffect(() => {
    return () => {
      Object.values(quickPriceTimersRef.current).forEach((timerId) =>
        clearTimeout(timerId)
      );
      quickPriceTimersRef.current = {};
    };
  }, []);

  const commitQuickPrice = (
    service: ServiceItem,
    field: 'price' | 'maxPrice',
    rawValue: string
  ) => {
    const timerKey = `${service.id}:${field}`;
    if (quickPriceTimersRef.current[timerKey]) {
      clearTimeout(quickPriceTimersRef.current[timerKey]);
      delete quickPriceTimersRef.current[timerKey];
    }
    const parsed = parseNumericInput(rawValue);
    setQuickPriceDrafts((prev) => {
      const entry = prev[service.id];
      if (!entry) return prev;
      const nextEntry = { ...entry };
      delete nextEntry[field];
      const next = { ...prev };
      if (nextEntry.price === undefined && nextEntry.maxPrice === undefined) {
        delete next[service.id];
      } else {
        next[service.id] = nextEntry;
      }
      return next;
    });
    if (parsed < 0) return;
    if (field === 'price' && parsed !== service.priceToman) {
      updateService(service.id, { priceToman: parsed });
    } else if (
      field === 'maxPrice' &&
      parsed !== (service.maxPriceToman ?? service.priceToman)
    ) {
      updateService(service.id, { maxPriceToman: parsed });
    }
  };

  const scheduleQuickPriceChange = (
    service: ServiceItem,
    field: 'price' | 'maxPrice',
    rawValue: string
  ) => {
    const cleanedDigits = toEnglishDigitsClient(rawValue).replace(/\D/g, '');
    setQuickPriceDrafts((prev) => ({
      ...prev,
      [service.id]: {
        ...prev[service.id],
        [field]: cleanedDigits,
      },
    }));
    const timerKey = `${service.id}:${field}`;
    if (quickPriceTimersRef.current[timerKey]) {
      clearTimeout(quickPriceTimersRef.current[timerKey]);
    }
    quickPriceTimersRef.current[timerKey] = setTimeout(() => {
      commitQuickPrice(service, field, cleanedDigits);
    }, 550);
  };

  const [selectedLaserDevice, setSelectedLaserDevice] = useState<string>(
    currentBiz?.laserDeviceModel || LASER_DEVICE_PRESETS[0]
  );
  const [laserFilterTab, setLaserFilterTab] = useState<
    'WOMEN_PACKAGES' | 'WOMEN_SINGLE' | 'MEN_PACKAGES' | 'MEN_SINGLE'
  >('WOMEN_PACKAGES');
  const [facialFilterTab, setFacialFilterTab] = useState<
    'FACIAL_PACKAGES' | 'THERAPY_PACKAGES' | 'SINGLE_FACIAL'
  >('FACIAL_PACKAGES');

  // استیت‌های فرم شخصی‌سازی کامل خدمت و پکیج
  const [serviceMode, setServiceMode] = useState<'SINGLE' | 'PACKAGE'>(
    'PACKAGE'
  );
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(detectedPrimaryCategory);
  const [durationMinutes, setDurationMinutes] = useState('60');
  const [pricingType, setPricingType] = useState<
    'FIXED' | 'RANGE' | 'STARTING_FROM'
  >('RANGE');
  const [priceToman, setPriceToman] = useState('650000');
  const [maxPriceToman, setMaxPriceToman] = useState('950000');
  const [selectedPackageStages, setSelectedPackageStages] = useState<string[]>(
    []
  );
  const [customStageInput, setCustomStageInput] = useState('');
  const [serviceAddons, setServiceAddons] = useState<ServiceAddonItem[]>([]);
  const [addonTitleInput, setAddonTitleInput] = useState('');
  const [addonPriceInput, setAddonPriceInput] = useState('');
  const [addonDurationInput, setAddonDurationInput] = useState('');
  const [description, setDescription] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [stagesPickerOpen, setStagesPickerOpen] = useState(false);
  const [notesPickerOpen, setNotesPickerOpen] = useState(false);
  const [presetCategorySlug, setPresetCategorySlug] = useState<string | null>(
    null
  );

  const [draggedServiceId, setDraggedServiceId] = useState<string | null>(null);
  const [dragOverServiceId, setDragOverServiceId] = useState<string | null>(
    null
  );
  const [expandedServiceId, setExpandedServiceId] = useState<string | null>(
    null
  );

  const bizServices = currentBiz
    ? services.filter((s) =>
        doesServiceBelongToBusiness(s, currentBiz, { includeInactive: true })
      )
    : [];
  const uniqueCats = Array.from(new Set(bizServices.map((s) => s.category)));
  const visibleServices =
    selectedCat === 'ALL'
      ? bizServices
      : bizServices.filter((s) => s.category === selectedCat);
  const resolvedChecklistKey = CATEGORY_PACKAGE_STAGE_CHECKLISTS[category]
    ? category
    : category.includes('ناخن')
      ? 'کاشت و طراحی ناخن'
      : category.includes('میکاپ') || category.includes('عروس')
        ? 'میکاپ و عروس'
        : category.includes('مو') ||
            category.includes('کوتاهی') ||
            category.includes('استایل') ||
            category.includes('رنگ') ||
            category.includes('احیا') ||
            category.includes('اکستنشن')
          ? 'مو و رنگ'
          : category.includes('مژه') ||
              category.includes('ابرو') ||
              category.includes('اصلاح') ||
              category.includes('آرایش دائم')
            ? 'مژه و ابرو'
            : category.includes('لیزر')
              ? 'لیزر موهای زائد'
              : category.includes('مردانه') || category.includes('پیرایش')
                ? 'پیرایش و استایل مردانه'
                : 'پوست و فیشیال';
  const currentChecklist =
    CATEGORY_PACKAGE_STAGE_CHECKLISTS[resolvedChecklistKey] ??
    CATEGORY_PACKAGE_STAGE_CHECKLISTS['پوست و فیشیال'];

  const moveServiceRelativeTo = (sourceId: string, targetId: string) => {
    if (!currentBiz || !sourceId || !targetId || sourceId === targetId) return;
    const currentOrderIds = bizServices.map((s) => s.id);
    const fromIdx = currentOrderIds.indexOf(sourceId);
    const toIdx = currentOrderIds.indexOf(targetId);
    if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return;
    const nextOrderIds = [...currentOrderIds];
    const [moved] = nextOrderIds.splice(fromIdx, 1);
    nextOrderIds.splice(toIdx, 0, moved);
    reorderBusinessServices(currentBiz.id, nextOrderIds);
  };

  const handleMoveServiceStep = (
    serviceId: string,
    direction: 'UP' | 'DOWN'
  ) => {
    if (!currentBiz) return;
    const visibleIdx = visibleServices.findIndex((s) => s.id === serviceId);
    if (visibleIdx < 0) return;
    const targetVisibleIdx =
      direction === 'UP' ? visibleIdx - 1 : visibleIdx + 1;
    if (
      targetVisibleIdx < 0 ||
      targetVisibleIdx >= visibleServices.length
    ) {
      return;
    }
    const targetService = visibleServices[targetVisibleIdx];
    if (!targetService) return;
    moveServiceRelativeTo(serviceId, targetService.id);
    showToast(
      direction === 'UP'
        ? 'خدمت یک ردیف بالاتر منتقل شد ✓'
        : 'خدمت یک ردیف پایین‌تر منتقل شد ✓'
    );
  };

  const handleClearAllServices = () => {
    if (bizServices.length === 0) return;
    bizServices.forEach((srv) => {
      deleteService(srv.id);
    });
    setSelectedCat('ALL');
    setConfirmClearAllOpen(false);
    showToast('تمام خدمات سالن با موفقیت پاک شدند.');
  };

  // باز کردن مودال شخصی‌سازی با اطلاعات پیش‌فرض یک آیتم از کیت آماده
  const openCustomizePresetModal = (preset: {
    title: string;
    category: string;
    durationMinutes: number;
    pricingType: 'FIXED' | 'RANGE' | 'STARTING_FROM';
    priceToman: number;
    maxPriceToman?: number;
    packageIncludes?: string[];
    description: string;
  }) => {
    setEditingService(null);
    setTitle(preset.title);
    setCategory(preset.category);
    setPresetCategorySlug(null);
    setDurationMinutes(String(preset.durationMinutes));
    setPricingType(preset.pricingType);
    setPriceToman(formatNumericInputWithCommas(String(preset.priceToman)));
    setMaxPriceToman(
      formatNumericInputWithCommas(
        String(
          preset.maxPriceToman || Math.round((preset.priceToman || 500000) * 1.4)
        )
      )
    );
    const stages = preset.packageIncludes ?? [];
    setSelectedPackageStages(stages);
    setServiceMode(stages.length > 0 ? 'PACKAGE' : 'SINGLE');
    setCustomStageInput('');
    setDescription(preset.description);
    setFormErrors({});
    setModalOpen(true);
  };

  const handleBulkAddFacialPresets = (
    group: 'FACIAL_PACKAGES' | 'THERAPY_PACKAGES' | 'SINGLE_FACIAL' | 'ALL'
  ) => {
    if (!currentBiz) return;
    const presets =
      group === 'ALL'
        ? FACIAL_SERVICE_PRESETS
        : FACIAL_SERVICE_PRESETS.filter((p) => p.group === group);
    const existingTitles = new Set(bizServices.map((s) => s.title.trim()));
    let addedCount = 0;

    presets.forEach((preset) => {
      if (!existingTitles.has(preset.title.trim())) {
        addService({
          businessId: currentBiz.id,
          categorySlug: 'skincare-facial',
          title: preset.title,
          category: 'پوست و فیشیال',
          durationMinutes: preset.durationMinutes,
          pricingType: preset.pricingType,
          priceToman: preset.priceToman,
          maxPriceToman: preset.maxPriceToman,
          packageIncludes: preset.packageIncludes,
          description: preset.description,
          isActive: true,
        });
        addedCount += 1;
      }
    });

    if (addedCount > 0) {
      showToast(
        `${toPersianDigits(addedCount)} پکیج و خدمت تخصصی «پوست و فیشیال» همراه با مراحل پکیج و بازه قیمتی اضافه شد ✓`
      );
    } else {
      showToast('تمام پکیج‌های این بخش قبلاً به لیست خدمات شما اضافه شده‌اند.');
    }
  };

  const handleAddSingleFacialPreset = (
    preset: (typeof FACIAL_SERVICE_PRESETS)[number]
  ) => {
    if (!currentBiz) return;
    const exists = bizServices.some(
      (s) => s.title.trim() === preset.title.trim()
    );
    if (exists) {
      showToast('این پکیج یا خدمت فیشیال قبلاً ثبت شده است.');
      return;
    }
    addService({
      businessId: currentBiz.id,
      categorySlug: 'skincare-facial',
      title: preset.title,
      category: 'پوست و فیشیال',
      durationMinutes: preset.durationMinutes,
      pricingType: preset.pricingType,
      priceToman: preset.priceToman,
      maxPriceToman: preset.maxPriceToman,
      packageIncludes: preset.packageIncludes,
      description: preset.description,
      isActive: true,
    });
    showToast(`«${preset.title}» با مراحل پکیج و بازه قیمت اضافه شد ✓`);
  };

  const handleAddOtherDomainPreset = (
    preset: (typeof OTHER_DOMAIN_SERVICE_PRESETS)[number]
  ) => {
    if (!currentBiz) return;
    const exists = bizServices.some(
      (s) => s.title.trim() === preset.title.trim()
    );
    if (exists) {
      showToast('این پکیج یا خدمت قبلاً در لیست شما ثبت شده است.');
      return;
    }
    addService({
      businessId: currentBiz.id,
      categorySlug: preset.categorySlug,
      title: preset.title,
      category: preset.domainCategory,
      durationMinutes: preset.durationMinutes,
      pricingType: preset.pricingType,
      priceToman: preset.priceToman,
      maxPriceToman: preset.maxPriceToman,
      packageIncludes: preset.packageIncludes,
      description: preset.description,
      isActive: true,
    });
    showToast(`«${preset.title}» با موفقیت به لیست خدمات شما اضافه شد ✓`);
  };

  const CLINIC_EXTRA_PRESETS: Array<(typeof OTHER_DOMAIN_SERVICE_PRESETS)[number]> = [
    {
      domainCategory: 'تزریقات زیبایی و فیلر',
      categorySlug: 'injectables-filler',
      title: 'تزریق بوتاکس پیشانی و دور چشم (مصپورت / دیسپورت)',
      durationMinutes: 30,
      priceToman: 1800000,
      maxPriceToman: 2600000,
      pricingType: 'RANGE',
      packageIncludes: ['مشاوره پزشک', 'تزریق تخصصی با برند معتبر', 'ترمیم ۱۴ روزه'],
      description: 'رفع خطوط اخم، پیشانی و پنجه کلاغی توسط پزشک کلینیک.',
    },
    {
      domainCategory: 'تزریقات زیبایی و فیلر',
      categorySlug: 'injectables-filler',
      title: 'تزریق فیلر لب (روسی / نچرال) — هر سی‌سی',
      durationMinutes: 45,
      priceToman: 3200000,
      maxPriceToman: 4800000,
      pricingType: 'RANGE',
      packageIncludes: ['بی‌حسی موضعی', 'فیلر دارای مجوز بهداشت', 'پک مراقبت پس از تزریق'],
      description: 'حجم‌دهی و فرم‌دهی طبیعی لب با فیلرهای معتبر اروپایی و کره‌ای.',
    },
    {
      domainCategory: 'جوانسازی و هایفو',
      categorySlug: 'rejuvenation-hifu',
      title: 'هایفوتراپی کل صورت و غبغب (دستگاه ۷ بعدی)',
      durationMinutes: 60,
      priceToman: 4500000,
      maxPriceToman: 6500000,
      pricingType: 'RANGE',
      packageIncludes: ['آنالیز افتادگی پوست', 'لیفت غیرجراحی کل صورت و غبغب', 'ماسک آرام‌بخش'],
      description: 'لیفت و جوانسازی عمیق پوست بدون جراحی و دوران نقاهت.',
    },
    {
      domainCategory: 'جوانسازی و هایفو',
      categorySlug: 'rejuvenation-hifu',
      title: 'آر‌اف فرکشنال و مزونیدلینگ جوانساز',
      durationMinutes: 50,
      priceToman: 2400000,
      maxPriceToman: 3400000,
      pricingType: 'RANGE',
      packageIncludes: ['بی‌حسی کرمی', 'کارتریج استریل شخصی', 'سرم ترمیم‌کننده'],
      description: 'بستن منافذ باز، درمان جای جوش و تحریک کلاژن‌سازی.',
    },
    {
      domainCategory: 'کاشت و تقویت مو',
      categorySlug: 'hair-transplant',
      title: 'مزوتراپی تخصصی تقویت مو و ضدریزش',
      durationMinutes: 35,
      priceToman: 1600000,
      maxPriceToman: 2500000,
      pricingType: 'RANGE',
      packageIncludes: ['معاینه ریشه مو', 'تزریق کوکتل تقویتی', 'مشاوره روتین خانگی'],
      description: 'تغذیه مستقیم فولیکول مو برای توقف ریزش و افزایش ضخامت تار مو.',
    },
    {
      domainCategory: 'کاشت و تقویت مو',
      categorySlug: 'hair-transplant',
      title: 'پی‌آر‌پی (PRP) تخصصی مو با کیت استاندارد',
      durationMinutes: 45,
      priceToman: 2200000,
      maxPriceToman: 3200000,
      pricingType: 'RANGE',
      packageIncludes: ['خون‌گیری و سانتریفیوژ استریل', 'تزریق پلاسمای غنی از پلاکت'],
      description: 'بازسازی طبیعی ریشه مو و افزایش تراکم در نواحی کم‌پشت.',
    },
  ];

  const handleBulkAddOtherDomainPresets = (domainCat: string) => {
    if (!currentBiz) return;
    const list = [
      ...OTHER_DOMAIN_SERVICE_PRESETS,
      ...CLINIC_EXTRA_PRESETS,
    ].filter((p) => p.domainCategory === domainCat);
    const existingTitles = new Set(bizServices.map((s) => s.title.trim()));
    let addedCount = 0;
    list.forEach((preset) => {
      if (!existingTitles.has(preset.title.trim())) {
        addService({
          businessId: currentBiz.id,
          categorySlug: preset.categorySlug,
          title: preset.title,
          category: preset.domainCategory,
          durationMinutes: preset.durationMinutes,
          pricingType: preset.pricingType,
          priceToman: preset.priceToman,
          maxPriceToman: preset.maxPriceToman,
          packageIncludes: preset.packageIncludes,
          description: preset.description,
          isActive: true,
        });
        addedCount += 1;
      }
    });
    if (addedCount > 0) {
      showToast(
        `${toPersianDigits(addedCount)} پکیج تخصصی «${domainCat}» یکجا اضافه شد ✓`
      );
    } else {
      showToast('تمام پکیج‌های این بخش قبلاً اضافه شده‌اند.');
    }
  };

  const handleBulkAddLaserPresets = (
    group: 'WOMEN_PACKAGES' | 'WOMEN_SINGLE' | 'MEN_PACKAGES' | 'MEN_SINGLE'
  ) => {
    if (!currentBiz) return;
    const deviceLabel =
      selectedLaserDevice.trim() || LASER_DEVICE_PRESETS[0];
    const presets = LASER_SERVICE_PRESETS.filter((p) => p.group === group);
    const existingTitles = new Set(bizServices.map((s) => s.title.trim()));
    let addedCount = 0;

    presets.forEach((preset) => {
      if (!existingTitles.has(preset.title.trim())) {
        addService({
          businessId: currentBiz.id,
          categorySlug: 'laser-hair-removal',
          title: preset.title,
          category: 'لیزر موهای زائد',
          durationMinutes: preset.durationMinutes,
          pricingType: 'FIXED',
          priceToman: preset.priceToman,
          description: `${preset.categoryLabel} · ${preset.description} — دستگاه: ${deviceLabel}`,
          isActive: true,
        });
        addedCount += 1;
      }
    });

    updateBusinessProfile(currentBiz.id, {
      categorySlug: 'laser-hair-removal',
      targetGender: 'BOTH',
      laserDeviceModel: deviceLabel,
    });

    if (addedCount > 0) {
      showToast(
        `${toPersianDigits(addedCount)} خدمت در دسته‌بندی «لیزر موهای زائد» با دستگاه «${deviceLabel}» یکجا اضافه شد ✓`
      );
    } else {
      showToast('تمام موارد این بسته قبلاً به لیست خدمات شما اضافه شده‌اند.');
    }
  };

  const handleAddSingleLaserPreset = (
    preset: (typeof LASER_SERVICE_PRESETS)[number]
  ) => {
    if (!currentBiz) return;
    const deviceLabel =
      selectedLaserDevice.trim() || LASER_DEVICE_PRESETS[0];
    const exists = bizServices.some(
      (s) => s.title.trim() === preset.title.trim()
    );
    if (exists) {
      showToast('این ناحیه یا پکیج قبلاً در فهرست خدمات شما ثبت شده است.');
      return;
    }
    addService({
      businessId: currentBiz.id,
      categorySlug: 'laser-hair-removal',
      title: preset.title,
      category: 'لیزر موهای زائد',
      durationMinutes: preset.durationMinutes,
      pricingType: 'FIXED',
      priceToman: preset.priceToman,
      description: `${preset.categoryLabel} · ${preset.description} — دستگاه: ${deviceLabel}`,
      isActive: true,
    });
    showToast(`«${preset.title}» در دسته لیزر موهای زائد اضافه شد ✓`);
  };

  const openAddModal = (
    initialMode: 'SINGLE' | 'PACKAGE' = 'PACKAGE',
    presetCatTitle?: string,
    presetCatSlug?: string
  ) => {
    const resolvedTitle =
      presetCatTitle?.trim() || activeKitCategory || detectedPrimaryCategory;
    setEditingService(null);
    setServiceMode(initialMode);
    setTitle('');
    setCategory(resolvedTitle);
    setPresetCategorySlug(presetCatSlug?.trim() || null);
    setDurationMinutes('60');
    setPricingType(
      resolvedTitle === 'پوست و فیشیال' ||
        resolvedTitle === 'مو و رنگ' ||
        initialMode === 'PACKAGE'
        ? 'RANGE'
        : 'FIXED'
    );
    setPriceToman(formatNumericInputWithCommas('650000'));
    setMaxPriceToman(formatNumericInputWithCommas('980000'));
    setSelectedPackageStages([]);
    setCustomStageInput('');
    setServiceAddons([]);
    setAddonTitleInput('');
    setAddonPriceInput('');
    setAddonDurationInput('');
    setDescription('');
    setFormErrors({});
    setStagesPickerOpen(false);
    setNotesPickerOpen(false);
    setModalOpen(true);
  };

  const openEditModal = (srv: ServiceItem) => {
    setEditingService(srv);
    const stages = srv.packageIncludes ?? [];
    setServiceMode(stages.length > 0 ? 'PACKAGE' : 'SINGLE');
    setTitle(srv.title);
    setCategory(srv.category?.trim() || activeKitCategory || detectedPrimaryCategory);
    setPresetCategorySlug(srv.categorySlug || null);
    setDurationMinutes(String(srv.durationMinutes || 45));
    setPricingType(srv.pricingType || 'FIXED');
    setPriceToman(
      srv.priceToman > 0
        ? formatNumericInputWithCommas(String(srv.priceToman))
        : ''
    );
    setMaxPriceToman(
      srv.maxPriceToman && srv.maxPriceToman > srv.priceToman
        ? formatNumericInputWithCommas(String(srv.maxPriceToman))
        : srv.priceToman > 0
          ? formatNumericInputWithCommas(String(Math.round(srv.priceToman * 1.4)))
          : ''
    );
    setSelectedPackageStages(stages);
    setCustomStageInput('');
    setServiceAddons(srv.addons ? [...srv.addons] : []);
    setAddonTitleInput('');
    setAddonPriceInput('');
    setAddonDurationInput('');
    setDescription(getMeaningfulServiceDescription(srv));
    setFormErrors({});
    setStagesPickerOpen(false);
    setNotesPickerOpen(false);
    setModalOpen(true);
  };

  const handleToggleStageInModal = (stageText: string) => {
    setSelectedPackageStages((prev) =>
      prev.includes(stageText)
        ? prev.filter((item) => item !== stageText)
        : [...prev, stageText]
    );
  };

  const handleAddCustomStageInModal = () => {
    const clean = customStageInput.trim();
    if (!clean) return;
    if (!selectedPackageStages.includes(clean)) {
      setSelectedPackageStages((prev) => [...prev, clean]);
    }
    setCustomStageInput('');
  };

  const handleAddAddonInModal = () => {
    const cleanTitle = addonTitleInput.trim();
    const numericAddonPrice = parseNumericInput(addonPriceInput);
    const numericAddonDuration = parseNumericInput(addonDurationInput);
    if (!cleanTitle) {
      showToast('لطفاً عنوان خدمت جانبی (مثلاً شست‌وشوی سر یا وکس) را وارد کنید.', 'warning');
      return;
    }
    setServiceAddons((prev) => [
      ...prev,
      {
        id: `addon-${Date.now()}-${prev.length + 1}`,
        title: cleanTitle,
        priceToman: Math.max(0, numericAddonPrice),
        ...(numericAddonDuration > 0
          ? { durationMinutes: Math.min(240, numericAddonDuration) }
          : {}),
      },
    ]);
    setAddonTitleInput('');
    setAddonPriceInput('');
    setAddonDurationInput('');
  };

  const handleRemoveAddonInModal = (addonId: string) => {
    setServiceAddons((prev) => prev.filter((ad) => ad.id !== addonId));
  };

  const handleSaveService = (e: React.FormEvent) => {
    e.preventDefault();
    const numericPrice = parseNumericInput(priceToman);
    const numericMaxPrice = parseNumericInput(maxPriceToman);
    const rawDurationTrimmed = String(durationMinutes ?? '').trim();
    const numericDuration =
      rawDurationTrimmed.length > 0 ? parseNumericInput(rawDurationTrimmed) : 0;
    const finalCategory = (
      category.trim() || activeKitCategory || detectedPrimaryCategory
    ).trim();
    const validation = validateServiceForm({
      title,
      category: finalCategory,
      durationMinutes: numericDuration,
      priceToman: numericPrice,
    });
    if (!validation.isValid) {
      setFormErrors(validation.errors);
      const firstErr =
        validation.errors.title ||
        validation.errors.category ||
        validation.errors.priceToman ||
        validation.errors.durationMinutes ||
        'لطفاً فیلدهای خالی (عنوان و قیمت) را تکمیل کنید.';
      showToast(firstErr, 'warning');
      return;
    }

    if (
      serviceMode === 'PACKAGE' &&
      selectedPackageStages.map((s) => s.trim()).filter(Boolean).length === 0
    ) {
      showToast(
        'برای ساخت پکیج چندمرحله‌ای، هنوز هیچ مرحله‌ای انتخاب نشده است! لطفاً حداقل یک مرحله از چک‌لیست انتخاب کنید یا به حالت «خدمت تکی» تغییر دهید.',
        'warning'
      );
      return;
    }

    const finalStages =
      serviceMode === 'PACKAGE'
        ? selectedPackageStages.map((s) => s.trim()).filter(Boolean)
        : [];

    const matchedCat = (
      categories.length > 0 ? categories : SAMPLE_CATEGORIES
    ).find((c) => c.title === finalCategory);
    const resolvedCategorySlug =
      presetCategorySlug ||
      matchedCat?.slug ||
      (finalCategory.includes('لیزر')
        ? 'laser-hair-removal'
        : finalCategory.includes('ماساژ') || finalCategory.includes('اسپا')
        ? 'massage-spa'
        : finalCategory.includes('پوست') || finalCategory.includes('فیشیال')
        ? 'skincare-facial'
        : finalCategory.includes('ناخن')
        ? 'nail-care'
        : finalCategory.includes('میکاپ') || finalCategory.includes('عروس')
        ? 'makeup-bridal'
        : finalCategory.includes('مژه') || finalCategory.includes('ابرو')
        ? 'eyelash-eyebrow'
        : finalCategory.includes('مردانه') || finalCategory.includes('پیرایش')
        ? 'men-barbershop'
        : editingService?.category === finalCategory && editingService?.categorySlug
        ? buildSafeServiceCategorySlug(finalCategory, editingService.categorySlug)
        : buildSafeServiceCategorySlug(finalCategory));

    const resolvedMaxPrice =
      pricingType === 'RANGE'
        ? Math.max(
            numericPrice + 50000,
            numericMaxPrice || numericPrice + 200000
          )
        : undefined;

    const finalAddons =
      serviceMode === 'SINGLE'
        ? sanitizeServiceAddons(serviceAddons)
        : undefined;
    const cleanOptionalDesc = description.trim();

    if (editingService) {
      updateService(editingService.id, {
        categorySlug: resolvedCategorySlug,
        title: title.trim(),
        category: finalCategory,
        durationMinutes: numericDuration,
        pricingType,
        priceToman: numericPrice,
        maxPriceToman: resolvedMaxPrice,
        requiresConsultation: false,
        packageIncludes: finalStages.length > 0 ? finalStages : undefined,
        addons: finalAddons,
        description: cleanOptionalDesc,
        isActive: true,
      });
    } else {
      const createdSrv: ServiceItem = {
        id: `temp-${Date.now()}`,
        businessId: currentBiz?.id ?? 'biz-owner-zero',
        categorySlug: resolvedCategorySlug,
        title: title.trim(),
        category: finalCategory,
        durationMinutes: numericDuration,
        pricingType,
        priceToman: numericPrice,
        maxPriceToman: resolvedMaxPrice,
        requiresConsultation: false,
        packageIncludes: finalStages.length > 0 ? finalStages : undefined,
        addons: finalAddons,
        description: cleanOptionalDesc,
        isActive: true,
      };
      const addedSuccessfully = addService({
        businessId: createdSrv.businessId,
        categorySlug: createdSrv.categorySlug,
        title: createdSrv.title,
        category: createdSrv.category,
        durationMinutes: createdSrv.durationMinutes,
        pricingType: createdSrv.pricingType,
        priceToman: createdSrv.priceToman,
        maxPriceToman: createdSrv.maxPriceToman,
        packageIncludes: createdSrv.packageIncludes,
        addons: createdSrv.addons,
        description: createdSrv.description,
        isActive: true,
      });
      if (!addedSuccessfully) {
        return;
      }

      const updatedCompletion = computeBusinessProfileCompletion({
        business: currentBiz,
        services: [...services, createdSrv],
        specialists,
        affiliations,
      });
      if (updatedCompletion.isReadyForPublicShowcase) {
        try {
          if (currentBiz?.id) {
            window.localStorage.setItem(`timeto_biz_ready_v1_${currentBiz.id}`, '1');
          }
        } catch {
          // ignore
        }
        showToast('تبریک! پروفایل کسب‌وکار شما ۱۰۰٪ تکمیل شد ✓');
      }
    }
    setModalOpen(false);
  };

  const activeLaserPresets = LASER_SERVICE_PRESETS.filter(
    (p) => p.group === laserFilterTab
  );
  const activeFacialPresets = FACIAL_SERVICE_PRESETS.filter(
    (p) => p.group === facialFilterTab
  );
  const activeOtherDomainPresets = [
    ...OTHER_DOMAIN_SERVICE_PRESETS,
    ...CLINIC_EXTRA_PRESETS,
  ].filter((p) => p.domainCategory === activeKitCategory);

  if (isLoadingInitialData && (!currentBiz || bizServices.length === 0)) {
    return (
      <div
        className="space-y-4 py-2 animate-pulse"
        aria-label="در حال بارگذاری خدمات و تعرفه‌ها"
      >
        <div className="h-16 rounded-2xl bg-white border border-[#E2E8F0]" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="h-28 rounded-2xl bg-white border border-[#E2E8F0]"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {serviceViewMode === 'GUIDED' ? (
        <BusinessServicesGuidedFlow
          currentBiz={currentBiz}
          bizServices={bizServices}
          allServices={services}
          allBusinesses={businesses}
          affiliations={affiliations}
          specialists={specialists}
          onAddService={addService}
          onUpdateService={updateService}
          onDeleteService={deleteService}
          onAddSpecialist={addSpecialist}
          onUpdateSpecialist={updateSpecialist}
          onUpdateAffiliationSettings={updateAffiliationSettings}
          onUpdateBusinessProfile={updateBusinessProfile}
          onOpenAdvancedList={() => setServiceViewMode('ADVANCED')}
          onOpenCustomServiceModal={(catTitle) => {
            openAddModal('SINGLE', catTitle);
          }}
          onOpenProEditService={(srv) => openEditModal(srv)}
          onOpenProAddService={(catTitle, catSlug, mode) =>
            openAddModal(mode, catTitle, catSlug)
          }
          onOverviewModeChange={setIsGuidedOverview}
          onShowToast={showToast}
        />
      ) : (
        <>
          <PageHeader
            title="خدمات و تعرفه‌های سالن"
            subtitle={`حوزه تخصصی: «${detectedPrimaryCategory}»`}
            actions={
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 w-full sm:w-auto">
                <Button
                  variant="outline"
                  size="sm"
                  className="!px-2.5 !py-1.5 !text-[11px] sm:!text-xs border-[#061138]/30 text-[#061138]"
                  onClick={() => setServiceViewMode('GUIDED')}
                >
                  <span>نمای ساده و مرحله‌ای</span>
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  className="!px-2.5 !py-1.5 !text-[11px] sm:!text-xs"
                  onClick={() => openAddModal('SINGLE')}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>افزودن خدمت تکی</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="!px-2.5 !py-1.5 !text-[11px] sm:!text-xs border-[#0057FF]/40 text-[#0057FF]"
                  onClick={() => openAddModal('PACKAGE')}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span className="sm:hidden">پکیج جدید</span>
                  <span className="hidden sm:inline">ساخت پکیج چندمرحله‌ای</span>
                </Button>
                <Link
                  to="/app/discounts"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] sm:text-xs font-extrabold text-rose-700 hover:bg-rose-100 transition-colors"
                >
                  <Tag className="w-3.5 h-3.5" />
                  <span>کدهای تخفیف</span>
                </Link>
                <Button
                  variant={kitPanelOpen ? 'secondary' : 'outline'}
                  size="sm"
                  className="!px-2.5 !py-1.5 !text-[11px] sm:!text-xs"
                  onClick={() => setKitPanelOpen((prev) => !prev)}
                >
                  <span className="sm:hidden">
                    {kitPanelOpen ? 'بستن کیت' : '✨ کیت آماده'}
                  </span>
                  <span className="hidden sm:inline">
                    {kitPanelOpen
                      ? `بستن کیت آماده «${activeKitCategory}»`
                      : `✨ کیت آماده «${activeKitCategory}»`}
                  </span>
                </Button>
                {bizServices.length > 0 ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setConfirmClearAllOpen(true)}
                    className="!px-2.5 !py-1.5 !text-[11px] sm:!text-xs text-[#EF4444] border-[#FECACA] hover:bg-[#FEF2F2]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>
                      پاک کردن همه ({toPersianDigits(bizServices.length)})
                    </span>
                  </Button>
                ) : null}
              </div>
            }
          />

      {/* تایید حذف یکجای همه خدمات */}
      {confirmClearAllOpen ? (
        <div className="p-4 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-xs sm:text-sm font-extrabold text-[#991B1B]">
              آیا از پاک کردن تمام {toPersianDigits(bizServices.length)} خدمت ثبت‌شده مطمئن هستید؟
            </p>
            <p className="text-[11px] text-[#B91C1C]">
              با تایید این گزینه، کل لیست خدمات فعلی پاک می‌شود تا بتوانید از نو خدمات را ثبت کنید.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setConfirmClearAllOpen(false)}
            >
              انصراف
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={handleClearAllServices}
            >
              بله، همه خدمات پاک شود
            </Button>
          </div>
        </div>
      ) : null}

      {/* کیت هوشمند اختصاصی — فقط کیت مربوط به حوزه فعالیت سالن نمایش داده می‌شود (با قابلیت تغییر لاین برای سالن‌های چندلاینی) */}
      {kitPanelOpen ? (
        <Card className="border-2 border-[#8B5CF6]/30 bg-gradient-to-br from-[#FAF8FF] via-white to-[#F0FDFA] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#061138] text-[#00E5FF] text-[11px] font-black">
                  ✨ کیت اختصاصی لاین «{activeKitCategory}»
                </span>
                <span className="text-[11px] text-[#64748B] font-bold">
                  (فقط خدمات و پکیج‌های مرتبط با حوزه انتخابی شما نمایش داده می‌شود)
                </span>
              </div>
              <h2 className="text-sm sm:text-base font-black text-[#061138]">
                افزودن سریع یا «شخصی‌سازی کامل مراحل و قیمت» قبل از ثبت در منوی سالن
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setKitPanelOpen(false)}
              >
                <span>بستن کیت آماده</span>
              </Button>
            </div>
          </div>

          {availableKitCategories.length > 1 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-bold text-slate-600 ml-1">
                انتخاب لاین فعال شما:
              </span>
              {availableKitCategories.map((kitCat) => (
                <button
                  key={kitCat}
                  type="button"
                  onClick={() => setSelectedKitCategory(kitCat)}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-extrabold transition cursor-pointer whitespace-nowrap ${
                    activeKitCategory === kitCat
                      ? 'border-[#0057FF] bg-[#0057FF] text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-[#0057FF]'
                  }`}
                >
                  {kitCat}
                </button>
              ))}
            </div>
          ) : null}

          {/* حالت ۱: اگر حوزه فعلی «پوست و فیشیال» است */}
          {activeKitCategory === 'پوست و فیشیال' ? (
            <div className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleBulkAddFacialPresets('FACIAL_PACKAGES')}
                  className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-black shadow-2xs transition-all cursor-pointer"
                >
                  <span>+ افزودن ۴ پکیج اصلی فیشیال</span>
                  <span className="px-2 py-0.5 rounded-lg bg-white/20 text-[10px]">
                    کلاسیک، هیدروفیشیال، VIP
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleBulkAddFacialPresets('THERAPY_PACKAGES')}
                  className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-black shadow-2xs transition-all cursor-pointer"
                >
                  <span>+ افزودن ۴ پکیج درمانی پوست</span>
                  <span className="px-2 py-0.5 rounded-lg bg-white/20 text-[10px]">
                    اسیدتراپی، کربوکسی، پلاژن
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleBulkAddFacialPresets('SINGLE_FACIAL')}
                  className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#0057FF] hover:bg-[#0046CC] text-white text-xs font-black shadow-2xs transition-all cursor-pointer"
                >
                  <span>+ افزودن ۳ خدمت مکمل و آنالیز</span>
                  <span className="px-2 py-0.5 rounded-lg bg-white/20 text-[10px]">
                    دور چشم، مینی‌فیشیال، مشاوره
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleBulkAddFacialPresets('ALL')}
                  className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#061138] hover:bg-[#1E293B] text-white text-xs font-black shadow-2xs transition-all cursor-pointer"
                >
                  <span>+ افزودن کامل هر ۱۱ پکیج پوست</span>
                  <span className="px-2 py-0.5 rounded-lg bg-white/20 text-[10px]">
                    کامل‌ترین منو
                  </span>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0]">
                <span className="text-xs font-bold text-[#065F46]">
                  می‌توانید هر پکیج را مستقیم اضافه کنید یا با دکمه «⚙️ شخصی‌سازی» مراحل و قیمت آن را تغییر دهید:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'FACIAL_PACKAGES', label: 'پکیج‌های جامع فیشیال (۴)' },
                    { id: 'THERAPY_PACKAGES', label: 'اسیدتراپی، کربوکسی و درمانی (۴)' },
                    { id: 'SINGLE_FACIAL', label: 'خدمات تکی و آنالیز پوست (۳)' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() =>
                        setFacialFilterTab(
                          tab.id as
                            | 'FACIAL_PACKAGES'
                            | 'THERAPY_PACKAGES'
                            | 'SINGLE_FACIAL'
                        )
                      }
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer transition-all ${
                        facialFilterTab === tab.id
                          ? 'bg-[#061138] text-white'
                          : 'bg-white border border-[#A7F3D0] text-[#065F46]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-80 overflow-y-auto p-1">
                {activeFacialPresets.map((preset) => {
                  const alreadyAdded = bizServices.some(
                    (s) => s.title.trim() === preset.title.trim()
                  );
                  return (
                    <div
                      key={preset.title}
                      className="p-3 rounded-xl bg-white border border-[#A7F3D0] text-xs space-y-2 flex flex-col justify-between"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-extrabold text-[#061138]">
                            {preset.title}
                          </p>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                openCustomizePresetModal({
                                  title: preset.title,
                                  category: 'پوست و فیشیال',
                                  durationMinutes: preset.durationMinutes,
                                  pricingType: preset.pricingType,
                                  priceToman: preset.priceToman,
                                  maxPriceToman: preset.maxPriceToman,
                                  packageIncludes: preset.packageIncludes,
                                  description: preset.description,
                                })
                              }
                              className="px-2 py-1 rounded-lg bg-[#F8FAFC] hover:bg-[#E0ECFF] text-[#0057FF] border border-[#CBD5E1] text-[10px] font-extrabold cursor-pointer transition-colors"
                              title="ویرایش مراحل پکیج، مواد مصرفی و قیمت قبل از ثبت"
                            >
                              ⚙️ شخصی‌سازی
                            </button>
                            <button
                              type="button"
                              disabled={alreadyAdded}
                              onClick={() => handleAddSingleFacialPreset(preset)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer transition-colors ${
                                alreadyAdded
                                  ? 'bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]'
                                  : 'bg-[#059669] hover:bg-[#047857] text-white'
                              }`}
                            >
                              {alreadyAdded ? 'ثبت‌شده ✓' : '+ افزودن'}
                            </button>
                          </div>
                        </div>
                        <p className="text-[11px] text-[#059669] font-extrabold tabular-nums">
                          {formatServicePriceDisplay(preset)} ·{' '}
                          {toPersianDigits(preset.durationMinutes)} دقیقه
                        </p>
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {preset.packageIncludes.map((stepItem) => (
                            <span
                              key={stepItem}
                              className="px-2 py-0.5 rounded-md bg-[#F0FDFA] border border-[#CCFBF1] text-[10px] font-bold text-[#0F766E]"
                            >
                              ✓ {stepItem}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : activeKitCategory === 'لیزر موهای زائد' ? (
            /* حالت ۲: اگر حوزه فعلی «لیزر موهای زائد» است */
            <div className="space-y-3.5">
              <div className="space-y-2">
                <label className="text-xs font-extrabold text-[#1E1B2E] block">
                  ۱. مدل دستگاه لیزر مرکز خود را انتخاب یا تایپ کنید:
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {LASER_DEVICE_PRESETS.map((devTitle) => {
                    const active = selectedLaserDevice === devTitle;
                    return (
                      <button
                        key={devTitle}
                        type="button"
                        onClick={() => setSelectedLaserDevice(devTitle)}
                        className={`text-right p-2.5 rounded-xl border transition-all cursor-pointer ${
                          active
                            ? 'bg-[#1E1B2E] text-white border-[#1E1B2E] shadow-sm'
                            : 'bg-white text-[#1E1B2E] border-[#E6E0F5] hover:border-[#8B5CF6]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-black">{devTitle}</span>
                          {active ? (
                            <Check className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
                          ) : null}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleBulkAddLaserPresets('WOMEN_PACKAGES')}
                  className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-black shadow-sm transition-all cursor-pointer"
                >
                  <span>+ افزودن ۱۲ پکیج بانوان</span>
                  <span className="px-2 py-0.5 rounded-lg bg-white/20 text-[10px]">
                    توتال، فول، اقتصادی
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleBulkAddLaserPresets('WOMEN_SINGLE')}
                  className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#EC4899] hover:bg-[#DB2777] text-white text-xs font-black shadow-sm transition-all cursor-pointer"
                >
                  <span>+ افزودن ۱۲ ناحیه تکی بانوان</span>
                  <span className="px-2 py-0.5 rounded-lg bg-white/20 text-[10px]">
                    صورت، بیکینی، پا...
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleBulkAddLaserPresets('MEN_PACKAGES')}
                  className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#0057FF] hover:bg-[#0046CC] text-white text-xs font-black shadow-sm transition-all cursor-pointer"
                >
                  <span>+ افزودن ۱۱ پکیج آقایان</span>
                  <span className="px-2 py-0.5 rounded-lg bg-white/20 text-[10px]">
                    توتال، بالاتنه، تلفیقی
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleBulkAddLaserPresets('MEN_SINGLE')}
                  className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-black shadow-sm transition-all cursor-pointer"
                >
                  <span>+ افزودن ۱۰ ناحیه تکی آقایان</span>
                  <span className="px-2 py-0.5 rounded-lg bg-white/20 text-[10px]">
                    خط ریش، کمر، دست...
                  </span>
                </button>
              </div>

              <div className="pt-2 border-t border-[#E6E0F5] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#6B6480]">
                    انتخاب تکی یا شخصی‌سازی نواحی هر پکیج لیزر:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: 'WOMEN_PACKAGES', label: 'پکیج‌های بانوان (۱۲)' },
                      { id: 'WOMEN_SINGLE', label: 'نواحی تکی بانوان (۱۲)' },
                      { id: 'MEN_PACKAGES', label: 'پکیج‌های آقایان (۱۱)' },
                      { id: 'MEN_SINGLE', label: 'نواحی تکی آقایان (۱۰)' },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() =>
                          setLaserFilterTab(
                            tab.id as
                              | 'WOMEN_PACKAGES'
                              | 'WOMEN_SINGLE'
                              | 'MEN_PACKAGES'
                              | 'MEN_SINGLE'
                          )
                        }
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer transition-all ${
                          laserFilterTab === tab.id
                            ? 'bg-[#1E1B2E] text-white'
                            : 'bg-white border border-[#E6E0F5] text-[#6B6480]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-60 overflow-y-auto p-1">
                  {activeLaserPresets.map((preset) => {
                    const alreadyAdded = bizServices.some(
                      (s) => s.title.trim() === preset.title.trim()
                    );
                    return (
                      <div
                        key={preset.title}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-[#E6E0F5] text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-extrabold text-[#1E1B2E] truncate">
                            {preset.title}
                          </p>
                          <p className="text-[11px] text-[#8B5CF6] font-bold tabular-nums mt-0.5">
                            {formatPriceToman(preset.priceToman)} ·{' '}
                            {toPersianDigits(preset.durationMinutes)} دقیقه
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              openCustomizePresetModal({
                                title: preset.title,
                                category: 'لیزر موهای زائد',
                                durationMinutes: preset.durationMinutes,
                                pricingType: 'FIXED',
                                priceToman: preset.priceToman,
                                packageIncludes: [preset.description],
                                description: `${preset.categoryLabel} · دستگاه: ${selectedLaserDevice}`,
                              })
                            }
                            className="px-2 py-1 rounded-lg bg-[#F8FAFC] hover:bg-[#E0ECFF] text-[#0057FF] border border-[#CBD5E1] text-[10px] font-extrabold cursor-pointer"
                          >
                            ⚙️ شخصی‌سازی
                          </button>
                          <button
                            type="button"
                            disabled={alreadyAdded}
                            onClick={() => handleAddSingleLaserPreset(preset)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer transition-colors ${
                              alreadyAdded
                                ? 'bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0] cursor-default'
                                : 'bg-[#F5F3FF] hover:bg-[#8B5CF6] text-[#8B5CF6] hover:text-white border border-[#DDD6FE]'
                            }`}
                          >
                            {alreadyAdded ? 'ثبت‌شده ✓' : '+ افزودن'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            /* حالت ۳: سایر حوزه‌های تخصصی و لاین‌های دلخواه ثبت‌شده توسط کسب‌وکار */
            <div className="space-y-3">
              {activeOtherDomainPresets.length > 0 ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#334155]">
                    پکیج‌ها و خدمات پیشنهادی ویژه لاین «{activeKitCategory}»:
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      handleBulkAddOtherDomainPresets(activeKitCategory)
                    }
                    className="px-3 py-1.5 rounded-xl bg-[#0057FF] hover:bg-[#0046CC] text-white text-xs font-extrabold cursor-pointer transition-colors"
                  >
                    + افزودن یکجای همه پکیج‌های «{activeKitCategory}»
                  </button>
                </div>
              ) : (
                <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF]/70 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-xs sm:text-sm font-black text-[#061138]">
                      لاین اختصاصی «{activeKitCategory}»
                    </p>
                    <p className="text-[11px] text-[#475569]">
                      این لاین را به صورت دلخواه تعریف کرده‌اید؛ می‌توانید خدمات و تعرفه‌های اختصاصی آن را مستقیماً اضافه کنید.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      openAddModal('SINGLE');
                      setCategory(activeKitCategory);
                    }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ افزودن خدمت در لاین «{activeKitCategory}»</span>
                  </Button>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {activeOtherDomainPresets.map((preset) => {
                  const alreadyAdded = bizServices.some(
                    (s) => s.title.trim() === preset.title.trim()
                  );
                  return (
                    <div
                      key={preset.title}
                      className="p-3 rounded-xl bg-white border border-[#CBD5E1] text-xs space-y-2 flex flex-col justify-between"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-extrabold text-[#061138]">
                            {preset.title}
                          </p>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                openCustomizePresetModal({
                                  title: preset.title,
                                  category: preset.domainCategory,
                                  durationMinutes: preset.durationMinutes,
                                  pricingType: preset.pricingType,
                                  priceToman: preset.priceToman,
                                  maxPriceToman: preset.maxPriceToman,
                                  packageIncludes: preset.packageIncludes,
                                  description: preset.description,
                                })
                              }
                              className="px-2 py-1 rounded-lg bg-[#F8FAFC] hover:bg-[#E0ECFF] text-[#0057FF] border border-[#CBD5E1] text-[10px] font-extrabold cursor-pointer"
                            >
                              ⚙️ شخصی‌سازی
                            </button>
                            <button
                              type="button"
                              disabled={alreadyAdded}
                              onClick={() => handleAddOtherDomainPreset(preset)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer transition-colors ${
                                alreadyAdded
                                  ? 'bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]'
                                  : 'bg-[#0057FF] hover:bg-[#0046CC] text-white'
                              }`}
                            >
                              {alreadyAdded ? 'ثبت‌شده ✓' : '+ افزودن'}
                            </button>
                          </div>
                        </div>
                        <p className="text-[11px] text-[#0057FF] font-extrabold tabular-nums">
                          {formatServicePriceDisplay(preset)} ·{' '}
                          {toPersianDigits(preset.durationMinutes)} دقیقه
                        </p>
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {preset.packageIncludes.map((st) => (
                            <span
                              key={st}
                              className="px-2 py-0.5 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] text-[10px] font-bold text-[#334155]"
                            >
                              ✓ {st}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </Card>
      ) : null}

      {bizServices.length === 0 && !kitPanelOpen ? (
        <Card className="p-6 sm:p-8 text-center space-y-4 border-2 border-dashed border-[#CBD5E1] bg-[#F8FAFC]/60">
          <div className="space-y-1.5 max-w-xl mx-auto">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EFF6FF] text-[#0057FF] text-xs font-extrabold">
              حوزه تخصصی شما: {activeKitCategory}
            </span>
            <h2 className="text-base sm:text-lg font-black text-[#061138]">
              هنوز خدمتی در منوی رزرو شما ثبت نشده است
            </h2>
            <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
              برای شروع، یکی از ۳ روش زیر را انتخاب کنید تا آیتم‌های مربوط به حوزه تخصصی «{activeKitCategory}» نمایش داده شوند:
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Button
              variant="secondary"
              size="md"
              onClick={() => setKitPanelOpen(true)}
            >
              <span>✨ مشاهده کیت آماده «{activeKitCategory}»</span>
            </Button>
            <Button
              variant="outline"
              size="md"
              onClick={() => openAddModal('SINGLE')}
            >
              <Plus className="w-4 h-4" />
              <span>تعریف خدمت تکی</span>
            </Button>
            <Button
              variant="primary"
              size="md"
              onClick={() => openAddModal('PACKAGE')}
            >
              <Plus className="w-4 h-4" />
              <span>ساخت پکیج سفارشی / چندمرحله‌ای</span>
            </Button>
          </div>
        </Card>
      ) : null}

      {bizServices.length > 0 ? (
        <>

          {/* فیلتر دسته‌بندی خدمات — اسکرول افقی نرم در موبایل و چندخطی در دسکتاپ */}
          <div
            data-no-swipe="true"
            data-services-category-filters
            className="flex flex-nowrap sm:flex-wrap items-center gap-2 overflow-x-auto sm:overflow-visible no-scrollbar pb-1 sm:pb-0 -mx-1 px-1"
          >
            <button
              type="button"
              onClick={() => setSelectedCat('ALL')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all whitespace-nowrap shrink-0 ${
                selectedCat === 'ALL'
                  ? 'bg-[#8B5CF6] text-white'
                  : 'bg-white border border-[#E6E0F5] text-[#6B6480] hover:text-[#1E1B2E]'
              }`}
            >
              همه خدمات ({toPersianDigits(bizServices.length)})
            </button>
            {uniqueCats.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCat(cat)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all whitespace-nowrap shrink-0 ${
                  selectedCat === cat
                    ? 'bg-[#8B5CF6] text-white'
                    : 'bg-white border border-[#E6E0F5] text-[#6B6480] hover:text-[#1E1B2E]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* نوار مینیمال وضعیت لیست خدمات + آیکون راهنمای قیمت‌گذاری و ترتیب نمایش */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569]">
            <div className="flex items-center gap-2">
              <span className="text-xs font-extrabold text-[#061138]">
                چیدمان و تعرفه خدمات ({toPersianDigits(visibleServices.length)} خدمت فعال)
              </span>
              <ClickPopover
                iconOnly
                wide
                title="راهنمای قیمت‌گذاری (ثابت / بازه‌ای / پایه) و تغییر ترتیب خدمات"
                tone="violet"
              >
                <div className="space-y-2">
                  <ul className="space-y-1.5 list-disc pr-4">
                    <li>
                      <strong>قیمت ثابت (قطعی):</strong> مبلغ دقیق خدمت مشخص است (مثلاً ۶۵۰,۰۰۰ تومان).
                    </li>
                    <li>
                      <strong>قیمت بازه‌ای (از ... تا ...):</strong> مناسب خدماتی که بسته به حجم مو یا مواد متغیرند (بیعانه بر اساس کف قیمت محاسبه می‌شود).
                    </li>
                    <li>
                      <strong>قیمت پایه (شروع از ...):</strong> کف قیمت نمایش داده می‌شود و مابقی پس از مشاوره حضوری در سالن تعیین می‌گردد.
                    </li>
                  </ul>
                  <p className="pt-1.5 border-t border-[#E2E8F0]">
                    <strong>تغییر ترتیب در منوی رزرو:</strong> دستگیره سمت راست کارت را بکشید یا از دکمه‌های <strong>↑ ↓</strong> استفاده کنید؛ ترتیب جدید بلافاصله در پروفایل عمومی ذخیره می‌شود.
                  </p>
                </div>
              </ClickPopover>
            </div>
          </div>

          {/* لیست آکاردئونی و منظم خدمات با قابلیت کشیدن (Drag) و مشاهده جزئیات با کلیک */}
          <div className="space-y-2.5">
            {visibleServices.map((s, idx) => {
              const isDragging = draggedServiceId === s.id;
              const isDragOver =
                dragOverServiceId === s.id && draggedServiceId !== s.id;
              const isFirst = idx === 0;
              const isLast = idx === visibleServices.length - 1;
              const isExpanded = expandedServiceId === s.id;
              const isActiveService = s.isActive !== false;
              const meaningfulDesc = getMeaningfulServiceDescription(s);
              const hasStages = Boolean(
                s.packageIncludes && s.packageIncludes.length > 0
              );
              const hasAddons = Boolean(s.addons && s.addons.length > 0);

              return (
                <div
                  key={s.id}
                  data-service-reorder-id={s.id}
                  draggable
                  onDragStart={(e) => {
                    setDraggedServiceId(s.id);
                    setDragOverServiceId(s.id);
                    e.dataTransfer.effectAllowed = 'move';
                    try {
                      e.dataTransfer.setData('text/plain', s.id);
                    } catch {
                      // ignore
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (draggedServiceId && draggedServiceId !== s.id) {
                      setDragOverServiceId(s.id);
                      moveServiceRelativeTo(draggedServiceId, s.id);
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const sourceId =
                      draggedServiceId || e.dataTransfer.getData('text/plain');
                    if (sourceId && sourceId !== s.id) {
                      moveServiceRelativeTo(sourceId, s.id);
                    }
                    setDraggedServiceId(null);
                    setDragOverServiceId(null);
                    showToast('جایگاه خدمت در لیست بروزرسانی شد ✓');
                  }}
                  onDragEnd={() => {
                    if (draggedServiceId) {
                      setDraggedServiceId(null);
                      setDragOverServiceId(null);
                    }
                  }}
                  className={`rounded-2xl border bg-white overflow-hidden transition-all ${
                    isDragging
                      ? 'border-[#0057FF] ring-2 ring-[#0057FF]/25 bg-[#EFF6FF]/60 shadow-lg scale-[1.01] z-10'
                      : isDragOver
                        ? 'border-[#8B5CF6] bg-[#F5F3FF]/50'
                        : isExpanded
                          ? 'border-[#BFDBFE] shadow-sm'
                          : 'border-[#E2E8F0] hover:border-[#CBD5E1] shadow-2xs'
                  } ${!isActiveService ? 'opacity-75' : ''}`}
                >
                  {/* ردیف خلاصه آکاردئون — خلوت، تراز و قابل اسکن */}
                  <div className="flex items-center gap-2 sm:gap-3 px-3 py-3 sm:px-4 sm:py-3.5">
                    {/* دستگیره تغییر ترتیب با لمس یا ماوس */}
                    <div
                      role="button"
                      tabIndex={0}
                      aria-label={`نگه دارید و برای تغییر جایگاه «${s.title}» به بالا یا پایین بکشید`}
                      title="برای تغییر ترتیب نگه دارید و بکشید"
                      onClick={(e) => e.stopPropagation()}
                      onTouchStart={(e) => {
                        e.stopPropagation();
                        setDraggedServiceId(s.id);
                        setDragOverServiceId(s.id);
                      }}
                      onTouchMove={(e) => {
                        if (!draggedServiceId) return;
                        const touch = e.touches[0];
                        if (!touch) return;
                        const targetEl = document.elementFromPoint(
                          touch.clientX,
                          touch.clientY
                        );
                        const rowEl = targetEl?.closest(
                          '[data-service-reorder-id]'
                        ) as HTMLElement | null;
                        const overId = rowEl?.getAttribute(
                          'data-service-reorder-id'
                        );
                        if (overId && overId !== draggedServiceId) {
                          setDragOverServiceId(overId);
                          moveServiceRelativeTo(draggedServiceId, overId);
                        }
                      }}
                      onTouchEnd={() => {
                        if (draggedServiceId) {
                          setDraggedServiceId(null);
                          setDragOverServiceId(null);
                          showToast('جایگاه خدمت در لیست بروزرسانی شد ✓');
                        }
                      }}
                      onTouchCancel={() => {
                        setDraggedServiceId(null);
                        setDragOverServiceId(null);
                      }}
                      className="w-8 h-8 rounded-xl bg-[#F8FAFC] hover:bg-[#EFF6FF] active:bg-[#DBEAFE] border border-[#E2E8F0] text-[#94A3B8] hover:text-[#0057FF] flex items-center justify-center cursor-grab active:cursor-grabbing touch-none select-none shrink-0 transition-colors"
                    >
                      <GripVertical className="w-4 h-4" />
                    </div>

                    {/* دکمه اصلی باز و بسته کردن آکاردئون */}
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() =>
                        setExpandedServiceId((prev) =>
                          prev === s.id ? null : s.id
                        )
                      }
                      className="flex-1 min-w-0 flex items-center justify-between gap-2.5 text-right cursor-pointer"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="inline-flex items-center justify-center min-w-5 h-5 px-1 rounded-md bg-[#F1F5F9] text-[#64748B] text-[10px] font-black tabular-nums shrink-0">
                            {toPersianDigits(idx + 1)}
                          </span>
                          <p className="font-extrabold text-[#061138] text-xs sm:text-sm truncate">
                            {s.title}
                          </p>
                          {!isActiveService ? (
                            <span className="rounded-md bg-slate-100 border border-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 shrink-0">
                              غیرفعال
                            </span>
                          ) : null}
                        </div>

                        <div className="flex items-center gap-1.5 text-[11px] text-[#64748B] truncate">
                          <span className="font-semibold text-[#475569] truncate">
                            {s.category}
                          </span>
                          <span className="text-[#CBD5E1]">•</span>
                          <span className="inline-flex items-center gap-1 tabular-nums shrink-0">
                            <Clock className="w-3 h-3 text-[#94A3B8]" />
                            {formatDurationMinutes(s.durationMinutes)}
                          </span>
                          {hasStages ? (
                            <>
                              <span className="text-[#CBD5E1] hidden sm:inline">•</span>
                              <span className="hidden sm:inline text-[#059669] font-bold shrink-0">
                                پکیج {toPersianDigits(s.packageIncludes!.length)} مرحله‌ای
                              </span>
                            </>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs sm:text-sm font-black text-[#0057FF] tabular-nums whitespace-nowrap">
                          {formatServicePriceShort(s)}
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-[#64748B] transition-transform duration-200 ${
                            isExpanded ? 'rotate-180 text-[#0057FF]' : ''
                          }`}
                        />
                      </div>
                    </button>
                  </div>

                  {/* بدنه بازشده آکاردئون: جزئیات، ویرایش سریع تعرفه و عملیات */}
                  {isExpanded ? (
                    <div className="px-3.5 pb-3.5 sm:px-4 sm:pb-4 pt-3 border-t border-[#EEF2F7] bg-[#FAFBFD] space-y-3.5">
                      {/* بخش ۱: توضیحات، مراحل پکیج و افزودنی‌ها (در صورت وجود) */}
                      {meaningfulDesc || hasStages || hasAddons ? (
                        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-3 space-y-2.5">
                          {meaningfulDesc ? (
                            <p className="text-xs text-[#475569] leading-relaxed">
                              {meaningfulDesc}
                            </p>
                          ) : null}

                          {hasStages ? (
                            <div className="space-y-1.5">
                              <span className="text-[11px] font-extrabold text-[#059669] block">
                                مراحل پکیج ({toPersianDigits(s.packageIncludes!.length)} مرحله):
                              </span>
                              <div className="flex flex-wrap gap-1.5">
                                {s.packageIncludes!.map((inc) => (
                                  <span
                                    key={inc}
                                    className="px-2 py-0.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] font-semibold text-[#334155]"
                                  >
                                    • {inc}
                                  </span>
                                ))}
                              </div>
                            </div>
                          ) : null}

                          {hasAddons ? (
                            <div className="space-y-1.5 pt-1 border-t border-[#F1F5F9]">
                              <span className="text-[11px] font-extrabold text-[#0057FF] block">
                                افزودنی‌های پیشنهادی:
                              </span>
                              <div className="flex flex-wrap gap-1.5">
                                {s.addons!.map((ad) => (
                                  <span
                                    key={ad.id}
                                    className="px-2 py-0.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[11px] font-bold text-[#061138] tabular-nums"
                                  >
                                    +{ad.title} ({formatPriceToman(ad.priceToman)})
                                  </span>
                                ))}
                              </div>
                            </div>
                          ) : null}
                        </div>
                      ) : null}

                      {/* بخش ۲: کنترل سریع نوع قیمت‌گذاری، مبلغ و وضعیت فعال بودن */}
                      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-3 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-extrabold text-[#334155]">
                            تنظیم سریع تعرفه و وضعیت
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateService(s.id, {
                                isActive: !isActiveService,
                              })
                            }
                            className="cursor-pointer"
                          >
                            <StatusBadge
                              label={isActiveService ? 'فعال در رزرو' : 'غیرفعال'}
                              tone={isActiveService ? 'success' : 'neutral'}
                            />
                          </button>
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                          <div className="inline-flex items-center gap-1 rounded-xl bg-[#F1F5F9] p-1 self-start">
                            {(
                              [
                                { id: 'FIXED', label: 'ثابت' },
                                { id: 'RANGE', label: 'بازه‌ای' },
                                { id: 'STARTING_FROM', label: 'پایه از...' },
                              ] as const
                            ).map((modeOpt) => {
                              const activeMode =
                                (s.pricingType || 'FIXED') === modeOpt.id;
                              return (
                                <button
                                  key={modeOpt.id}
                                  type="button"
                                  onClick={() =>
                                    updateService(s.id, {
                                      pricingType: modeOpt.id,
                                      maxPriceToman:
                                        modeOpt.id === 'RANGE'
                                          ? s.maxPriceToman &&
                                            s.maxPriceToman > s.priceToman
                                            ? s.maxPriceToman
                                            : Math.round(s.priceToman * 1.5)
                                          : undefined,
                                    })
                                  }
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer transition-all ${
                                    activeMode
                                      ? 'bg-white text-[#0057FF] shadow-2xs'
                                      : 'text-[#64748B] hover:text-[#061138]'
                                  }`}
                                >
                                  {modeOpt.label}
                                </button>
                              );
                            })}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <input
                              type="text"
                              dir="ltr"
                              inputMode="numeric"
                              aria-label={`قیمت پایه ${s.title}`}
                              value={formatNumericInputWithCommas(
                                quickPriceDrafts[s.id]?.price ??
                                  String(s.priceToman)
                              )}
                              onChange={(e) => {
                                scheduleQuickPriceChange(
                                  s,
                                  'price',
                                  e.target.value
                                );
                              }}
                              onBlur={() => {
                                const draft = quickPriceDrafts[s.id]?.price;
                                if (draft !== undefined) {
                                  commitQuickPrice(s, 'price', draft);
                                }
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.currentTarget.blur();
                                }
                              }}
                              className="w-28 px-2.5 py-1.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] focus:bg-white focus:border-[#0057FF] text-xs font-black text-[#061138] tabular-nums text-left outline-none transition-colors"
                            />
                            {s.pricingType === 'RANGE' ? (
                              <>
                                <span className="text-[11px] font-bold text-[#64748B]">
                                  تا
                                </span>
                                <input
                                  type="text"
                                  dir="ltr"
                                  inputMode="numeric"
                                  aria-label={`سقف قیمت ${s.title}`}
                                  value={formatNumericInputWithCommas(
                                    quickPriceDrafts[s.id]?.maxPrice ??
                                      String(s.maxPriceToman || s.priceToman)
                                  )}
                                  onChange={(e) => {
                                    scheduleQuickPriceChange(
                                      s,
                                      'maxPrice',
                                      e.target.value
                                    );
                                  }}
                                  onBlur={() => {
                                    const draft =
                                      quickPriceDrafts[s.id]?.maxPrice;
                                    if (draft !== undefined) {
                                      commitQuickPrice(s, 'maxPrice', draft);
                                    }
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.currentTarget.blur();
                                    }
                                  }}
                                  className="w-28 px-2.5 py-1.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] focus:bg-white focus:border-[#0057FF] text-xs font-black text-[#061138] tabular-nums text-left outline-none transition-colors"
                                />
                              </>
                            ) : null}
                            <span className="text-[11px] font-bold text-[#64748B]">
                              تومان
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* بخش ۳: نوار پایین — تغییر ترتیب و دکمه‌های ویرایش و حذف */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-bold text-[#64748B]">
                            ترتیب نمایش:
                          </span>
                          <button
                            type="button"
                            disabled={isFirst}
                            onClick={() => handleMoveServiceStep(s.id, 'UP')}
                            aria-label={`انتقال ${s.title} به بالا`}
                            title="انتقال به بالا"
                            className={`w-7 h-7 rounded-xl border flex items-center justify-center transition-colors ${
                              isFirst
                                ? 'border-[#E2E8F0] text-[#CBD5E1] cursor-not-allowed'
                                : 'border-[#CBD5E1] bg-white hover:bg-[#EFF6FF] text-[#334155] hover:text-[#0057FF] cursor-pointer'
                            }`}
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isLast}
                            onClick={() => handleMoveServiceStep(s.id, 'DOWN')}
                            aria-label={`انتقال ${s.title} به پایین`}
                            title="انتقال به پایین"
                            className={`w-7 h-7 rounded-xl border flex items-center justify-center transition-colors ${
                              isLast
                                ? 'border-[#E2E8F0] text-[#CBD5E1] cursor-not-allowed'
                                : 'border-[#CBD5E1] bg-white hover:bg-[#EFF6FF] text-[#334155] hover:text-[#0057FF] cursor-pointer'
                            }`}
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openEditModal(s)}
                            aria-label={`ویرایش ${s.title}`}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>ویرایش کامل</span>
                          </Button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(s)}
                            aria-label={`حذف ${s.title}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-rose-200 bg-white text-xs font-bold text-rose-600 hover:bg-rose-50 cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>حذف</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </>
      ) : null}
        </>
      )}

      {/* مودال ساده، تمیز و کاربردی ویرایش و شخصی‌سازی خدمت / پکیج */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editingService
            ? `ویرایش ${serviceMode === 'PACKAGE' ? 'پکیج' : 'خدمت'}${category ? ` · ${category}` : ''}`
            : `افزودن ${serviceMode === 'PACKAGE' ? 'پکیج چندمرحله‌ای' : 'خدمت جدید'}${category ? ` · ${category}` : ''}`
        }
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              variant="outline"
              size="sm"
              className="flex-1 sm:flex-none"
              onClick={() => setModalOpen(false)}
            >
              انصراف
            </Button>
            <Button
              type="submit"
              form="service-customize-form"
              variant="primary"
              size="sm"
              className="flex-1 sm:flex-none"
            >
              {editingService ? 'ذخیره تغییرات' : 'ثبت خدمت'}
            </Button>
          </div>
        }
      >
        <form
          id="service-customize-form"
          onSubmit={handleSaveService}
          className="space-y-3.5"
          noValidate
        >
          {/* ۱. انتخاب ساده نوع خدمت (پکیج یا تکی) */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#F1F5F9] border border-[#E2E8F0]">
            <button
              type="button"
              onClick={() => setServiceMode('PACKAGE')}
              className={`py-1.5 px-2.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap ${
                serviceMode === 'PACKAGE'
                  ? 'bg-[#061138] text-[#00E5FF] shadow-2xs'
                  : 'text-[#475569] hover:text-[#061138]'
              }`}
            >
              📦 پکیج چندمرحله‌ای
            </button>
            <button
              type="button"
              onClick={() => setServiceMode('SINGLE')}
              className={`py-1.5 px-2.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap ${
                serviceMode === 'SINGLE'
                  ? 'bg-[#061138] text-white shadow-2xs'
                  : 'text-[#475569] hover:text-[#061138]'
              }`}
            >
              ✂️ خدمت تکی
            </button>
          </div>

          {/* ۲. عنوان خدمت / پکیج (دسته‌بندی به‌صورت خودکار روی دسته فعلی قفل است) */}
          <FormField
            id="srv-form-title"
            label={serviceMode === 'PACKAGE' ? 'عنوان پکیج' : 'عنوان خدمت'}
            required
            error={formErrors.title}
          >
            <Input
              id="srv-form-title"
              value={title}
              hasError={Boolean(formErrors.title)}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                serviceMode === 'PACKAGE'
                  ? 'مثلاً: پکیج لیزر فول‌بادی یا فیشیال VIP'
                  : 'نام خدمت را وارد کنید'
              }
            />
          </FormField>

              {/* ۳. مدل قیمت‌گذاری و مبلغ + مدت زمان (دم‌دست و بدون اسکرول اضافه) */}
              <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC]/80 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#061138]">
                    تعرفه و مدت زمان
                  </span>
                  <ClickPopover
                    iconOnly
                    tone="blue"
                    title="مدل‌های نمایش قیمت به مشتری"
                  >
                    <ul className="list-disc pr-4 space-y-1">
                      <li>
                        <strong>مقطوع:</strong> یک مبلغ ثابت و دقیق نمایش داده می‌شود.
                      </li>
                      <li>
                        <strong>بازه‌ای:</strong> حداقل تا حداکثر قیمت (مناسب خدمات وابسته به حجم کار یا مواد).
                      </li>
                      <li>
                        <strong>از پایه:</strong> شروع قیمت پایه از حداقل تعرفه انتخابی شما.
                      </li>
                    </ul>
                  </ClickPopover>
                </div>

                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white border border-[#E2E8F0]">
                  {[
                    { id: 'FIXED' as const, label: 'مقطوع' },
                    { id: 'RANGE' as const, label: 'بازه‌ای' },
                    { id: 'STARTING_FROM' as const, label: 'از پایه' },
                  ].map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setPricingType(mode.id)}
                      className={`py-1.5 rounded-lg text-[11px] sm:text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap ${
                        pricingType === mode.id
                          ? 'bg-[#0057FF] text-white shadow-2xs'
                          : 'text-[#475569] hover:text-[#061138]'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>

                {pricingType === 'RANGE' ? (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-2.5">
                      <FormField
                        id="srv-form-price"
                        label="از (تومان)"
                        required
                        error={formErrors.priceToman}
                      >
                        <Input
                          id="srv-form-price"
                          dir="ltr"
                          type="text"
                          inputMode="numeric"
                          value={priceToman}
                          onChange={(e) =>
                            setPriceToman(
                              formatNumericInputWithCommas(e.target.value)
                            )
                          }
                          placeholder="650,000"
                        />
                      </FormField>
                      <FormField
                        id="srv-form-max-price"
                        label="تا (تومان)"
                        required
                      >
                        <Input
                          id="srv-form-max-price"
                          dir="ltr"
                          type="text"
                          inputMode="numeric"
                          value={maxPriceToman}
                          onChange={(e) =>
                            setMaxPriceToman(
                              formatNumericInputWithCommas(e.target.value)
                            )
                          }
                          placeholder="950,000"
                        />
                      </FormField>
                    </div>
                    <FormField
                      id="srv-form-dur"
                      label="مدت زمان (دقیقه)"
                      required
                      error={formErrors.durationMinutes}
                    >
                      <Input
                        id="srv-form-dur"
                        dir="ltr"
                        type="number"
                        min={10}
                        max={600}
                        hasError={Boolean(formErrors.durationMinutes)}
                        value={durationMinutes}
                        onChange={(e) => setDurationMinutes(e.target.value)}
                      />
                    </FormField>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5">
                    <FormField
                      id="srv-form-price"
                      label={
                        pricingType === 'STARTING_FROM'
                          ? 'شروع از (تومان)'
                          : 'قیمت (تومان)'
                      }
                      required
                      error={formErrors.priceToman}
                    >
                      <Input
                        id="srv-form-price"
                        dir="ltr"
                        type="text"
                        inputMode="numeric"
                        value={priceToman}
                        onChange={(e) =>
                          setPriceToman(
                            formatNumericInputWithCommas(e.target.value)
                          )
                        }
                        placeholder="650,000"
                      />
                    </FormField>
                    <FormField
                      id="srv-form-dur"
                      label="مدت (دقیقه)"
                      required
                      error={formErrors.durationMinutes}
                    >
                      <Input
                        id="srv-form-dur"
                        dir="ltr"
                        type="number"
                        min={10}
                        max={600}
                        hasError={Boolean(formErrors.durationMinutes)}
                        value={durationMinutes}
                        onChange={(e) => setDurationMinutes(e.target.value)}
                      />
                    </FormField>
                  </div>
                )}
              </div>

              {/* ۴. مراحل پکیج (فقط در حالت پکیج — جمع‌وجور و با چک‌لیست بازشو) */}
              {serviceMode === 'PACKAGE' ? (
                <div className="rounded-2xl bg-[#F0FDFA]/80 border border-[#99F6E4] p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-xs font-extrabold text-[#065F46]">
                        مراحل پکیج
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#059669] text-white text-[10px] font-black tabular-nums whitespace-nowrap">
                        {toPersianDigits(selectedPackageStages.length)} مورد
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStagesPickerOpen((v) => !v)}
                      className="text-[11px] font-extrabold text-[#0F766E] bg-white border border-[#99F6E4] px-2.5 py-1 rounded-lg hover:bg-[#CCFBF1]/50 cursor-pointer whitespace-nowrap"
                    >
                      {stagesPickerOpen ? 'بستن لیست ▴' : '+ چک‌لیست آماده'}
                    </button>
                  </div>

                  {selectedPackageStages.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {selectedPackageStages.map((st, idx) => (
                        <span
                          key={`${st}-${idx}`}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-[#059669]/35 text-[11px] font-bold text-[#061138]"
                        >
                          <span className="text-[#059669] tabular-nums font-extrabold">
                            {toPersianDigits(idx + 1)}.
                          </span>
                          <span>{st}</span>
                          <button
                            type="button"
                            onClick={() => handleToggleStageInModal(st)}
                            aria-label={`حذف مرحله ${st}`}
                            className="text-rose-500 hover:text-rose-700 font-black cursor-pointer mr-0.5"
                          >
                            ✕
                          </button>
                        </span>
                      ))}
                    </div>
                  ) : null}

                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={customStageInput}
                      onChange={(e) => setCustomStageInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddCustomStageInModal();
                        }
                      }}
                      placeholder="افزودن مرحله دلخواه (مثلاً: ماسک آبرسان)..."
                      className="flex-1 min-w-0 h-8 rounded-xl border border-[#A7F3D0] bg-white px-2.5 text-xs font-bold text-[#061138] focus:border-[#059669] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomStageInModal}
                      className="h-8 px-3 rounded-xl bg-[#059669] text-white text-xs font-extrabold hover:bg-[#047857] cursor-pointer whitespace-nowrap shrink-0"
                    >
                      + افزودن
                    </button>
                  </div>

                  {stagesPickerOpen ? (
                    <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pt-2 border-t border-[#99F6E4]">
                      {currentChecklist.stages.map((st) => {
                        const isChecked = selectedPackageStages.includes(st);
                        return (
                          <button
                            key={st}
                            type="button"
                            onClick={() => handleToggleStageInModal(st)}
                            className={`px-2 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer inline-flex items-center gap-1 ${
                              isChecked
                                ? 'bg-[#059669] text-white border-[#059669]'
                                : 'bg-white text-[#064E3B] border-[#A7F3D0] hover:border-[#059669]'
                            }`}
                          >
                            <span>{isChecked ? '✓' : '+'}</span>
                            <span>{st}</span>
                          </button>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              ) : (
                /* ۴.۵. افزودنی‌های پیشنهادی همراه این خدمت (فقط در حالت خدمت تکی — اختیاری) */
                <div className="rounded-2xl bg-[#EFF6FF]/60 border border-[#BFDBFE] p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <span className="text-xs font-extrabold text-[#061138] block">
                        خدمات جانبی پیشنهادی (افزودنی‌ها — اختیاری)
                      </span>
                      <span className="text-[10px] text-[#475569] block">
                        هنگام انتخاب این خدمت توسط مشتری، این موارد با مبلغشان زیر آن پیشنهاد می‌شوند تا در صورت تمایل اضافه کند.
                      </span>
                    </div>
                    {serviceAddons.length > 0 ? (
                      <span className="px-2 py-0.5 rounded-full bg-[#0057FF] text-white text-[10px] font-black tabular-nums whitespace-nowrap shrink-0">
                        {toPersianDigits(serviceAddons.length)} مورد
                      </span>
                    ) : null}
                  </div>

                  {serviceAddons.length > 0 ? (
                    <div className="space-y-1.5">
                      {serviceAddons.map((ad) => (
                        <div
                          key={ad.id}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white border border-[#BFDBFE] text-xs"
                        >
                          <div className="min-w-0 flex items-center gap-2">
                            <span className="font-bold text-[#061138] truncate">
                              {ad.title}
                            </span>
                            <span className="text-[11px] font-extrabold text-[#0057FF] tabular-nums shrink-0">
                              +{formatPriceToman(ad.priceToman)}
                            </span>
                            {ad.durationMinutes ? (
                              <span className="text-[10px] text-[#64748B] tabular-nums shrink-0">
                                ({toPersianDigits(ad.durationMinutes)} دقیقه)
                              </span>
                            ) : null}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveAddonInModal(ad.id)}
                            aria-label={`حذف افزودنی ${ad.title}`}
                            className="text-rose-500 hover:text-rose-700 font-black cursor-pointer shrink-0 px-1"
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : null}

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 items-center">
                    <input
                      type="text"
                      value={addonTitleInput}
                      onChange={(e) => setAddonTitleInput(e.target.value)}
                      placeholder="عنوان (مثلاً: شست‌وشوی سر، وکس)"
                      className="sm:col-span-5 h-8 rounded-xl border border-[#BFDBFE] bg-white px-2.5 text-xs font-bold text-[#061138] focus:border-[#0057FF] focus:outline-none"
                    />
                    <input
                      type="text"
                      dir="ltr"
                      inputMode="numeric"
                      value={addonPriceInput}
                      onChange={(e) =>
                        setAddonPriceInput(
                          formatNumericInputWithCommas(e.target.value)
                        )
                      }
                      placeholder="مبلغ (تومان)"
                      className="sm:col-span-3 h-8 rounded-xl border border-[#BFDBFE] bg-white px-2.5 text-xs font-bold text-[#061138] tabular-nums focus:border-[#0057FF] focus:outline-none"
                    />
                    <input
                      type="number"
                      dir="ltr"
                      value={addonDurationInput}
                      onChange={(e) => setAddonDurationInput(e.target.value)}
                      placeholder="دقیقه (اختیاری)"
                      className="sm:col-span-2 h-8 rounded-xl border border-[#BFDBFE] bg-white px-2 text-xs font-bold text-[#061138] tabular-nums focus:border-[#0057FF] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddAddonInModal}
                      className="sm:col-span-2 h-8 px-2.5 rounded-xl bg-[#0057FF] text-white text-xs font-extrabold hover:bg-[#0044CC] cursor-pointer whitespace-nowrap"
                    >
                      + افزودن
                    </button>
                  </div>
                </div>
              )}

              {/* ۵. توضیحات کوتاه (کاملاً اختیاری — اگر خالی بماند دکمه توضیحات به مشتری نمایش داده نمی‌شود) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="srv-form-desc"
                    className="text-xs font-extrabold text-[#1E1B2E]"
                  >
                    توضیحات خدمت{' '}
                    <span className="font-normal text-[#64748B]">
                      (اختیاری — در صورت خالی بودن به مشتری نمایش داده نمی‌شود)
                    </span>
                  </label>
                  {currentChecklist.materialsAndNotes.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => setNotesPickerOpen((v) => !v)}
                      className="text-[11px] font-bold text-[#0057FF] hover:underline cursor-pointer shrink-0"
                    >
                      {notesPickerOpen ? 'بستن تگ‌ها ▴' : '+ تگ آماده'}
                    </button>
                  ) : null}
                </div>
                <Input
                  id="srv-form-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="فقط در صورت نیاز (مثلاً برند مواد، دستگاه یا نکات مهم) بنویسید..."
                />
                {notesPickerOpen ? (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {currentChecklist.materialsAndNotes.map((note) => (
                      <button
                        key={note}
                        type="button"
                        onClick={() =>
                          setDescription((prev) =>
                            prev.includes(note)
                              ? prev
                              : prev.trim()
                              ? `${prev.trim()} · ${note}`
                              : note
                          )
                        }
                        className="px-2 py-1 rounded-lg bg-[#F8FAFC] hover:bg-[#E0ECFF] border border-[#CBD5E1] text-[10px] font-bold text-[#334155] hover:text-[#0057FF] cursor-pointer transition-colors"
                      >
                        + {note}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
        </form>
      </Modal>

      {/* دیالوگ تایید حذف خدمت */}
      <ConfirmationDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteService(deleteTarget.id);
        }}
        title="تایید حذف خدمت"
        message={`آیا از حذف خدمت «${deleteTarget?.title ?? ''}» از فهرست خدمات سالن اطمینان دارید؟`}
      />
    </div>
  );
};

/** ۵. متخصصان و پرسنل (/app/staff) */
export const BusinessStaffPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    currentBusiness,
    businesses,
    affiliations,
    services,
    specialists,
    appointments,
    plans,
    activePlanId,
    setActivePlanId,
    addSpecialist,
    updateSpecialist,
    deleteSpecialist,
    updateService,
    updateAffiliationSettings,
    updateBusinessProfile,
    showToast,
  } = usePrototypeData();
  const currentBiz = currentBusiness;
  const isCurrentHostCenter = Boolean(
    currentBiz && isHostCenterBusiness(currentBiz)
  );
  const matchesCurrentHost = (a: BusinessSpecialistAffiliation): boolean =>
    Boolean(
      currentBiz &&
        (a.hostBusinessId === currentBiz.id ||
          (Boolean(currentBiz.slug) &&
            (a.hostBusinessId === currentBiz.slug ||
              a.hostBusinessSlug === currentBiz.slug)))
    );
  const incomingAffRequestsCount = useMemo(
    () =>
      currentBiz
        ? affiliations.filter(
            (a) =>
              matchesCurrentHost(a) &&
              a.status === 'REQUESTED_BY_SPECIALIST'
          ).length
        : 0,
    [affiliations, currentBiz]
  );
  const hostAffiliatedActiveCount = useMemo(
    () =>
      currentBiz
        ? affiliations.filter(
            (a) => matchesCurrentHost(a) && a.status === 'ACTIVE'
          ).length
        : 0,
    [affiliations, currentBiz]
  );
  const hostAffiliatedPendingInviteCount = useMemo(
    () =>
      currentBiz
        ? affiliations.filter(
            (a) => matchesCurrentHost(a) && a.status === 'INVITED_BY_HOST'
          ).length
        : 0,
    [affiliations, currentBiz]
  );
  const [staffHubTab, setStaffHubTab] = useState<'affiliated' | 'internal'>(
    () =>
      isCurrentHostCenter &&
      (incomingAffRequestsCount > 0 ||
        hostAffiliatedActiveCount > 0 ||
        hostAffiliatedPendingInviteCount > 0)
        ? 'affiliated'
        : 'internal'
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [inviteSpecialistModalOpen, setInviteSpecialistModalOpen] =
    useState(false);
  const [editingStaff, setEditingStaff] = useState<SpecialistItem | null>(null);
  const [staffDeleteTarget, setStaffDeleteTarget] =
    useState<SpecialistItem | null>(null);
  const [fullName, setFullName] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [specialtiesText, setSpecialtiesText] = useState('');
  const [selectedInternalLineSlugs, setSelectedInternalLineSlugs] = useState<
    string[]
  >([]);
  const [staffAvatarUrl, setStaffAvatarUrl] = useState('');
  const [staffBio, setStaffBio] = useState('');
  const [staffExperienceYears, setStaffExperienceYears] = useState('4');
  const [useCustomStaffSchedule, setUseCustomStaffSchedule] = useState(false);
  const [customStaffHours, setCustomStaffHours] = useState<WorkingHourItem[]>(
    () => buildDefaultStaffWorkingHours(currentBiz?.workingHours)
  );
  const [showAdvancedStaffFields, setShowAdvancedStaffFields] = useState(false);
  const [upgradeModalPlan, setUpgradeModalPlan] =
    useState<CheckoutItemPayload | null>(null);
  const [staffLimitPromptOpen, setStaffLimitPromptOpen] = useState(false);

  const hostLineOptionsForInternal = useMemo(() => {
    if (!currentBiz) return [];
    const activeLines = buildBusinessServiceLineOptions(currentBiz, services);
    if (activeLines.length > 0) return activeLines;
    return ALL_SERVICE_LINE_OPTIONS.slice(0, 6).map((opt) => ({
      categorySlug: opt.categorySlug,
      label: opt.label,
      isCustom: false,
    }));
  }, [currentBiz, services]);

  const staffQuotaStatus = useMemo(
    () =>
      resolveBusinessSubscriptionQuotaStatus({
        business: currentBiz,
        appointments,
        activePlanId,
      }),
    [currentBiz, appointments, activePlanId]
  );
  const staffLimitCount = staffQuotaStatus.staffLimitCount;
  const recommendedStaffUpgrade = useMemo(
    () => getRecommendedUpgradePackage(staffQuotaStatus, 'STAFF'),
    [staffQuotaStatus]
  );
  const bizSpecialistsList = currentBiz
    ? specialists.filter(
        (s) =>
          (s.businessId === currentBiz.id ||
            (Boolean(currentBiz.slug) && s.businessId === currentBiz.slug)) &&
          !(
            s.id === `spec-ind-${currentBiz.id}` &&
            currentBiz.type !== BusinessType.IndependentSpecialist
          )
      )
    : [];
  const effectiveStaffList = bizSpecialistsList;
  const activeInternalStaffCount = countActiveInternalSpecialistsForQuota(
    currentBiz,
    specialists
  );
  const isLimitReached = activeInternalStaffCount >= staffLimitCount;
  const isOverPlanStaffLimit = activeInternalStaffCount > staffLimitCount;

  const openAdd = (prefillName?: string, prefillLineSlug?: string) => {
    if (isLimitReached) {
      setStaffLimitPromptOpen(true);
      return;
    }
    setEditingStaff(null);
    setFullName(typeof prefillName === 'string' ? prefillName : '');
    setRoleTitle(
      prefillLineSlug ? `متخصص ${getServiceLineLabel(prefillLineSlug)}` : ''
    );
    setSpecialtiesText('');
    setSelectedInternalLineSlugs(
      prefillLineSlug
        ? [prefillLineSlug]
        : hostLineOptionsForInternal.length === 1
          ? [hostLineOptionsForInternal[0].categorySlug]
          : []
    );
    setStaffAvatarUrl('');
    setStaffBio('');
    setStaffExperienceYears('');
    setUseCustomStaffSchedule(false);
    setCustomStaffHours(buildDefaultStaffWorkingHours(currentBiz?.workingHours));
    setShowAdvancedStaffFields(false);
    setModalOpen(true);
  };

  const openEdit = (sp: SpecialistItem) => {
    setEditingStaff(sp);
    setFullName(sp.fullName);
    setRoleTitle(sp.roleTitle);
    const matchedSlugs = hostLineOptionsForInternal
      .filter((opt) =>
        sp.specialties.some(
          (item) =>
            item.trim() === opt.label.trim() ||
            item.trim() === opt.categorySlug.trim() ||
            areServiceLineSlugsEquivalent(item, opt.categorySlug)
        )
      )
      .map((o) => o.categorySlug);
    setSelectedInternalLineSlugs(matchedSlugs);
    setSpecialtiesText(
      sp.specialties
        .filter(
          (s) =>
            !hostLineOptionsForInternal.some(
              (o) =>
                o.label.trim() === s.trim() ||
                o.categorySlug.trim() === s.trim() ||
                areServiceLineSlugsEquivalent(s, o.categorySlug)
            ) &&
            !ALL_SERVICE_LINE_OPTIONS.some(
              (o) => o.label === s || o.categorySlug === s
            )
        )
        .join('، ')
    );
    setStaffAvatarUrl(sp.avatarUrl || currentBiz?.avatarUrl || '');
    setStaffBio(sp.bio || '');
    setStaffExperienceYears(String(sp.experienceYears || 4));
    const hasCustom =
      Array.isArray(sp.customWorkingHours) && sp.customWorkingHours.length > 0;
    setUseCustomStaffSchedule(hasCustom);
    setCustomStaffHours(
      hasCustom
        ? buildDefaultStaffWorkingHours(sp.customWorkingHours)
        : buildDefaultStaffWorkingHours(currentBiz?.workingHours)
    );
    setShowAdvancedStaffFields(hasCustom);
    setModalOpen(true);
  };

  const handleSaveStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      showToast('لطفاً نام و نام خانوادگی متخصص را وارد کنید.', 'warning');
      return;
    }
    if (!roleTitle.trim()) {
      showToast('لطفاً سمت یا تخصص (مثلاً میکاپ آرتیست) را وارد کنید.', 'warning');
      return;
    }
    const lineLabels = selectedInternalLineSlugs.map((slug) =>
      isCustomServiceLineSlug(slug) ? slug : getServiceLineLabel(slug)
    );
    const customSpecs = specialtiesText
      .split(/[,،]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const specs = Array.from(new Set([...lineLabels, ...customSpecs]));
    const parsedExp = Math.max(
      1,
      Math.min(60, Number(toEnglishDigitsClient(staffExperienceYears)) || 4)
    );
    const resolvedAvatar =
      staffAvatarUrl.trim() || currentBiz?.avatarUrl?.trim() || undefined;
    const resolvedCustomHours = useCustomStaffSchedule
      ? customStaffHours
      : undefined;

    if (editingStaff) {
      updateSpecialist(editingStaff.id, {
        fullName: fullName.trim(),
        roleTitle: roleTitle.trim(),
        avatarUrl: resolvedAvatar,
        experienceYears: parsedExp,
        bio: staffBio.trim() || editingStaff.bio,
        specialties: specs,
        customWorkingHours: resolvedCustomHours ?? [],
      });
      if (currentBiz) {
        services
          .filter(
            (srv) =>
              srv.businessId === currentBiz.id &&
              Array.isArray(srv.assignedSpecialistIds)
          )
          .forEach((srv) => {
            const matchesSelectedLine = selectedInternalLineSlugs.some(
              (lineSlug) =>
                areServiceLineSlugsEquivalent(srv.categorySlug, lineSlug) ||
                srv.category.trim() === getServiceLineLabel(lineSlug).trim()
            );
            const curIds = srv.assignedSpecialistIds || [];
            const nextIds = matchesSelectedLine
              ? Array.from(new Set([...curIds, editingStaff.id]))
              : curIds.filter((id) => id !== editingStaff.id);
            if (nextIds.length !== curIds.length) {
              updateService(srv.id, { assignedSpecialistIds: nextIds });
            }
          });
      }
      setModalOpen(false);
    } else {
      if (isLimitReached) {
        setModalOpen(false);
        setStaffLimitPromptOpen(true);
        return;
      }
      if (!currentBiz?.id) {
        showToast('اطلاعات سالن هنوز بارگذاری نشده است؛ لطفاً چند لحظه صبر کنید و دوباره تلاش کنید.', 'warning');
        return;
      }
      const createdSpec: SpecialistItem = {
        id: `temp-staff-${Date.now()}`,
        businessId: currentBiz.id,
        slug: `staff-${Date.now()}`,
        fullName: fullName.trim(),
        roleTitle: roleTitle.trim(),
        avatarUrl: resolvedAvatar,
        experienceYears: parsedExp,
        rating: 4.9,
        reviewCount: 12,
        specialties: specs.length ? specs : ['خدمات تخصصی زیبایی'],
        bio: staffBio.trim() || 'عضو تیم تخصصی مجموعه.',
        isIndependent: false,
        isActive: true,
        ...(resolvedCustomHours
          ? { customWorkingHours: resolvedCustomHours }
          : {}),
      };
      addSpecialist(createdSpec);
      setModalOpen(false);

      const updatedCompletion = computeBusinessProfileCompletion({
        business: currentBiz,
        services,
        specialists: [...specialists, createdSpec],
        affiliations,
      });
      if (updatedCompletion.isReadyForPublicShowcase) {
        showToast('متخصص ثبت شد و در حال نهایی‌سازی پروفایل کسب‌وکار هستید ✓');
      }
    }
  };

  return (
    <div className="max-w-[920px] mx-auto space-y-4">
      {/* نوار بالای صفحه: سوییچ ساده تب‌ها + یک دکمه اقدام اصلی */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {isCurrentHostCenter && currentBiz ? (
          <div
            data-testid="staff-mode-selector"
            role="tablist"
            aria-label="بخش‌های مدیریت تیم"
            className="inline-flex items-center p-1 rounded-2xl bg-[#EEF3FA] border border-[#E2E8F0] gap-1 max-w-full"
          >
            <button
              type="button"
              role="tab"
              aria-selected={staffHubTab === 'internal'}
              data-testid="staff-tab-internal"
              onClick={() => setStaffHubTab('internal')}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer tabular-nums ${
                staffHubTab === 'internal'
                  ? 'bg-white text-[#061138] shadow-xs'
                  : 'text-[#475569] hover:text-[#061138]'
              }`}
            >
              پرسنل داخلی ({toPersianDigits(effectiveStaffList.length)})
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={staffHubTab === 'affiliated'}
              data-testid="staff-tab-affiliated"
              onClick={() => setStaffHubTab('affiliated')}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer inline-flex items-center gap-1.5 tabular-nums ${
                staffHubTab === 'affiliated'
                  ? 'bg-white text-[#061138] shadow-xs'
                  : 'text-[#475569] hover:text-[#061138]'
              }`}
            >
              <span>
                همکاران مستقل ({toPersianDigits(hostAffiliatedActiveCount)})
              </span>
              {hostAffiliatedPendingInviteCount > 0 ? (
                <span className="px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-black leading-none">
                  {toPersianDigits(hostAffiliatedPendingInviteCount)} در انتظار
                </span>
              ) : null}
              {incomingAffRequestsCount > 0 ? (
                <span className="px-1.5 py-0.5 rounded-md bg-[#0057FF] text-white text-[10px] font-black leading-none">
                  +{toPersianDigits(incomingAffRequestsCount)}
                </span>
              ) : null}
            </button>
          </div>
        ) : (
          <h1 className="text-sm sm:text-base font-black text-[#061138] tabular-nums">
            متخصصان و پرسنل ({toPersianDigits(effectiveStaffList.length)} نفر)
          </h1>
        )}

        {isCurrentHostCenter && staffHubTab === 'affiliated' ? (
          <Button
            type="button"
            variant="primary"
            size="sm"
            data-testid="open-invite-specialist-icon-btn"
            onClick={() => setInviteSpecialistModalOpen(true)}
            className="whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            <span>دعوت همکار</span>
          </Button>
        ) : (
          <Button
            type="button"
            variant="primary"
            size="sm"
            data-testid="open-add-internal-staff-icon-btn"
            onClick={() => openAdd()}
            className="whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            <span>افزودن پرسنل</span>
          </Button>
        )}
      </div>

      {isCurrentHostCenter && currentBiz ? (
        <ServiceLineAssignmentCard
          defaultCollapsed
          business={currentBiz}
          services={services.filter((s) => s.businessId === currentBiz.id)}
          internalSpecialists={effectiveStaffList}
          affiliations={affiliations}
          allBusinesses={businesses}
          onOpenAddStaffForLine={(lineSlug) => {
            setStaffHubTab('internal');
            openAdd(undefined, lineSlug);
          }}
          onToggleInternalSpecialistLine={(sp, lineSlug, lineLabel) => {
            const { hasLineBefore, nextSpecialties } =
              computeNextSpecialtiesForLineToggle(sp, lineSlug, lineLabel);
            updateSpecialist(sp.id, { specialties: nextSpecialties });

            services
              .filter(
                (srv) =>
                  srv.businessId === currentBiz.id &&
                  (areServiceLineSlugsEquivalent(srv.categorySlug, lineSlug) ||
                    srv.category.trim() === lineLabel.trim())
              )
              .forEach((srv) => {
                if (Array.isArray(srv.assignedSpecialistIds)) {
                  const nextIds = hasLineBefore
                    ? srv.assignedSpecialistIds.filter((id) => id !== sp.id)
                    : Array.from(new Set([...srv.assignedSpecialistIds, sp.id]));
                  updateService(srv.id, { assignedSpecialistIds: nextIds });
                }
              });

            showToast(
              hasLineBefore
                ? `لاین «${lineLabel}» از ${sp.fullName} برداشته شد.`
                : `لاین «${lineLabel}» به ${sp.fullName} اختصاص یافت ✓`
            );
          }}
          onToggleAffiliatedSpecialistLine={(aff, lineSlug) => {
            const cur = aff.allowedCategorySlugs || [];
            const hasLine = cur.some(
              (s) => s === lineSlug || areServiceLineSlugsEquivalent(s, lineSlug)
            );
            const nextAllowed = hasLine
              ? cur.filter(
                  (s) =>
                    s !== lineSlug && !areServiceLineSlugsEquivalent(s, lineSlug)
                )
              : [...cur, lineSlug];
            void updateAffiliationSettings({
              affiliationId: aff.id,
              actorBusinessId: currentBiz.id,
              patch: { allowedCategorySlugs: nextAllowed },
            });
            showToast(
              hasLine
                ? `لاین «${getServiceLineLabel(lineSlug)}» از ${aff.specialistName} برداشته شد.`
                : `لاین «${getServiceLineLabel(lineSlug)}» به ${aff.specialistName} اختصاص یافت ✓`
            );
          }}
          onAddCustomLineToBusiness={(newSlug, label) => {
            const existing = getBusinessAllCategorySlugs(currentBiz);
            if (existing.includes(newSlug)) {
              showToast(`لاین «${label}» قبلاً در لیست شما وجود دارد.`, 'warning');
              return;
            }
            const normalized = normalizeBusinessCategorySlugs(
              currentBiz.categorySlug,
              [...existing, newSlug]
            );
            updateBusinessProfile(currentBiz.id, {
              categorySlug: normalized.primaryCategorySlug,
              categorySlugs: normalized.categorySlugs,
            });
            showToast(`لاین دلخواه «${label}» اضافه شد ✓`);
          }}
        />
      ) : null}

      {currentBiz?.id ? (
        <EasyCheckoutModal
          isOpen={Boolean(upgradeModalPlan)}
          onClose={() => setUpgradeModalPlan(null)}
          item={upgradeModalPlan}
          businessId={currentBiz.id}
          businessName={currentBiz.name || 'سالن زیبایی شما'}
          onPaymentSuccess={() => {
            if (upgradeModalPlan?.itemId) {
              setActivePlanId(upgradeModalPlan.itemId);
            }
            setUpgradeModalPlan(null);
          }}
        />
      ) : null}

      {/* مودال ارتقای پلن هنگام تکمیل ظرفیت متخصصین */}
      <Modal
        isOpen={staffLimitPromptOpen}
        onClose={() => setStaffLimitPromptOpen(false)}
        title="تکمیل ظرفیت متخصصین در پلن فعلی"
      >
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-3.5 flex items-start gap-2.5 text-xs text-[#92400E]">
            <Lock className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
            <div className="space-y-1 leading-6">
              <p className="font-black text-[#78350F]">
                ظرفیت مجاز متخصصین ({toPersianDigits(effectiveStaffList.length)} از{' '}
                {toPersianDigits(staffLimitCount)} نفر) در «
                {staffQuotaStatus.isFreeTrial
                  ? 'دوره هدیه ۷ روزه'
                  : staffQuotaStatus.planTitle}
                » تکمیل شده است.
              </p>
              <p className="font-semibold">
                {isOverPlanStaffLimit
                  ? 'متخصصین ثبت‌شده قبلی شما حفظ شده‌اند، اما برای افزودن متخصص جدید باید پلن اشتراک خود را ارتقا دهید.'
                  : 'برای افزودن متخصص جدید با تقویم اختصاصی، کافی است پلن اشتراک خود را ارتقا دهید.'}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border-2 border-[#0057FF]/25 bg-gradient-to-br from-[#F5F9FF] to-white p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-[#061138]">
                پیشنهاد برای شما: {recommendedStaffUpgrade.name}
              </span>
              <span className="text-xs font-black text-[#0057FF] tabular-nums">
                {formatPriceToman(recommendedStaffUpgrade.monthlyPriceToman)} / ماه
              </span>
            </div>
            <ul className="space-y-1 text-[11px] font-bold text-[#475569]">
              <li>• {recommendedStaffUpgrade.staffLimitLabel}</li>
              <li>• {recommendedStaffUpgrade.monthlyBookingCapLabel}</li>
              {recommendedStaffUpgrade.canPublishStories ? (
                <li>• فعال‌سازی انتشار استوری بالای پروفایل</li>
              ) : null}
              {recommendedStaffUpgrade.freeMarketingSmsMonthly > 0 ? (
                <li>
                  • {toPersianDigits(recommendedStaffUpgrade.freeMarketingSmsMonthly)}{' '}
                  پیامک تبلیغاتی هدیه ماهانه
                </li>
              ) : null}
            </ul>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <Link
              to="/app/subscription?tab=plans"
              onClick={() => setStaffLimitPromptOpen(false)}
              className="px-3.5 py-2 rounded-xl border border-[#CBD5E1] text-xs font-extrabold text-[#334155] hover:bg-[#F8FAFC]"
            >
              مقایسه همه پلن‌ها
            </Link>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => {
                setStaffLimitPromptOpen(false);
                setUpgradeModalPlan({
                  itemType: 'PLAN',
                  itemId: recommendedStaffUpgrade.id,
                  itemTitle: `${recommendedStaffUpgrade.name} (اشتراک ۱ ماهه)`,
                  baseAmountToman: recommendedStaffUpgrade.monthlyPriceToman,
                });
              }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>ارتقا به {recommendedStaffUpgrade.code === 'VIP' ? 'پکیج VIP' : 'پکیج حرفه‌ای'}</span>
            </Button>
          </div>
        </div>
      </Modal>

      {isCurrentHostCenter && currentBiz && staffHubTab === 'affiliated' ? (
        <HostAffiliatedTeamHub
          hostBusiness={currentBiz}
          isInviteModalOpen={inviteSpecialistModalOpen}
          onOpenInviteModal={() => setInviteSpecialistModalOpen(true)}
          onCloseInviteModal={() => setInviteSpecialistModalOpen(false)}
          onSwitchToInternalAdd={(prefillName) => {
            setInviteSpecialistModalOpen(false);
            setStaffHubTab('internal');
            openAdd(prefillName);
          }}
        />
      ) : (
        <>
          <div
            data-testid="staff-plan-limit-banner"
            className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
              isLimitReached
                ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
                : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]'
            }`}
          >
            <span className="font-bold tabular-nums">
              {isOverPlanStaffLimit
                ? `تعداد متخصصین فعال (${toPersianDigits(activeInternalStaffCount)} نفر) بیش از سقف پلن فعلی (${toPersianDigits(staffLimitCount)} متخصص) است — متخصصین قبلی حفظ شده‌اند؛ برای افزودن جدید پلن را ارتقا دهید.`
                : isLimitReached
                  ? `ظرفیت متخصصین فعال ${staffQuotaStatus.isFreeTrial ? 'دوره هدیه' : staffQuotaStatus.planTitle} (${toPersianDigits(activeInternalStaffCount)} از ${toPersianDigits(staffLimitCount)} متخصص فعال) تکمیل است`
                  : staffQuotaStatus.isFreeTrial
                    ? `دوره هدیه ۷ روزه فعال: ${toPersianDigits(activeInternalStaffCount)} از ${toPersianDigits(staffLimitCount)} متخصص فعال (${toPersianDigits(FREE_TRIAL_STAFF_LIMIT)} متخصص در دوره هدیه باز است)`
                    : `سهمیه ${staffQuotaStatus.planTitle}: ${toPersianDigits(activeInternalStaffCount)} از ${toPersianDigits(staffLimitCount)} متخصص فعال`}
            </span>
            {isLimitReached ? (
              <button
                type="button"
                onClick={() => setStaffLimitPromptOpen(true)}
                className="font-extrabold text-[#0057FF] hover:underline whitespace-nowrap cursor-pointer"
              >
                ارتقای پلن ←
              </button>
            ) : (
              <Link
                to="/app/subscription?tab=plans"
                className="font-extrabold text-[#0057FF] hover:underline whitespace-nowrap"
              >
                مشاهده پلن‌ها ←
              </Link>
            )}
          </div>

          {effectiveStaffList.length === 0 ? (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#F1F5F9]">
                <p className="text-xs sm:text-sm font-extrabold text-[#061138]">
                  خودتان خدمات را انجام می‌دهید؟
                </p>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    if (!currentBiz) return;
                    const ownerSpec: SpecialistItem = {
                      id: `temp-owner-${Date.now()}`,
                      businessId: currentBiz.id,
                      slug: `staff-owner-${Date.now()}`,
                      fullName:
                        currentBiz.ownerName?.trim() ||
                        currentBiz.name?.trim() ||
                        'متخصص اصلی سالن',
                      roleTitle: 'متخصص و مدیر مجموعه',
                      avatarUrl: currentBiz.avatarUrl || undefined,
                      experienceYears: 5,
                      rating: 5,
                      reviewCount: 1,
                      specialties: ['خدمات تخصصی زیبایی'],
                      bio:
                        currentBiz.shortDescription ||
                        'ارائه خدمات تخصصی با وقت قبلی.',
                      isIndependent: false,
                      isActive: true,
                    };
                    addSpecialist(ownerSpec);
                    const updatedCompletion = computeBusinessProfileCompletion({
                      business: currentBiz,
                      services,
                      specialists: [...specialists, ownerSpec],
                      affiliations,
                    });
                    if (updatedCompletion.isReadyForPublicShowcase) {
                      showToast('شما به‌عنوان متخصص ثبت شدید ✓');
                      setTimeout(() => navigate('/app'), 250);
                    } else {
                      showToast('شما به عنوان متخصص ثبت شدید ✓');
                    }
                  }}
                >
                  <Check className="w-4 h-4" />
                  <span>ثبت خودم به‌عنوان متخصص</span>
                </Button>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs font-medium text-[#64748B]">
                  هنوز پرسنل داخلی ثبت نشده است.
                </p>
                <Button variant="outline" size="sm" onClick={() => openAdd()}>
                  <Plus className="w-4 h-4" />
                  <span>افزودن با فرم</span>
                </Button>
              </div>
            </div>
          ) : (
            <>
              {activeInternalStaffCount === 0 && hostAffiliatedActiveCount === 0 ? (
                <div className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-bold text-amber-900">
                  همه متخصصان داخلی این مجموعه غیرفعال هستند؛ برای تکمیل مرحله «معرفی متخصصان» در پیشخوان، حداقل یک متخصص را فعال کنید.
                </div>
              ) : null}
              <div className="rounded-2xl border border-[#E2E8F0] bg-white divide-y divide-[#F1F5F9] overflow-hidden">
              {effectiveStaffList.map((sp) => {
                const effectiveAvatar =
                  sp.avatarUrl?.trim() || currentBiz?.avatarUrl?.trim() || undefined;
                const schedSummary = getStaffScheduleSummaryLabel(sp);
                const isActive = sp.isActive !== false;
                const shownSpecs = sp.specialties.slice(0, 3);
                const extraSpecsCount = sp.specialties.length - shownSpecs.length;

                return (
                  <div
                    key={sp.id}
                    className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F8FAFF]/60 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar
                        name={sp.fullName}
                        imageUrl={effectiveAvatar}
                        showPhoto
                        size="md"
                        tone="violet"
                      />
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h2 className="text-sm font-extrabold text-[#061138] truncate">
                            {sp.fullName}
                          </h2>
                          <span className="text-[#CBD5E1]" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-xs font-bold text-[#0057FF] truncate">
                            {sp.roleTitle}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-medium text-[#64748B] tabular-nums">
                          <span>{schedSummary.label}</span>
                          <span aria-hidden="true">·</span>
                          <span>{toPersianDigits(sp.experienceYears)} سال سابقه</span>
                          {shownSpecs.length > 0 ? (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate max-w-[260px] sm:max-w-[340px]">
                                {shownSpecs.join('، ')}
                                {extraSpecsCount > 0
                                  ? ` (+${toPersianDigits(extraSpecsCount)})`
                                  : ''}
                              </span>
                            </>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={() => {
                          if (!isActive && isLimitReached) {
                            setStaffLimitPromptOpen(true);
                            return;
                          }
                          updateSpecialist(sp.id, {
                            isActive: !isActive,
                          });
                        }}
                        className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          isActive
                            ? 'border-emerald-200 bg-emerald-50/70 text-emerald-700 hover:bg-emerald-100/70'
                            : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100'
                        }`}
                      >
                        {isActive ? 'فعال' : 'غیرفعال'}
                      </button>

                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEdit(sp)}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>ویرایش</span>
                      </Button>

                      <button
                        type="button"
                        data-testid={`delete-staff-btn-${sp.id}`}
                        title={`حذف ${sp.fullName}`}
                        aria-label={`حذف ${sp.fullName}`}
                        onClick={() => setStaffDeleteTarget(sp)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-rose-200 bg-white text-[11px] font-bold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>حذف</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            </>
          )}
        </>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingStaff ? 'ویرایش مشخصات متخصص' : 'افزودن پرسنل جدید'}
      >
        <form onSubmit={handleSaveStaff} className="space-y-4">
          <div className="space-y-2">
            <ProfilePhotoUploader
              value={staffAvatarUrl}
              businessName={fullName || currentBiz?.name}
              shape="round"
              label="عکس پروفایل متخصص"
              onChange={(url) => setStaffAvatarUrl(url)}
            />
            {currentBiz?.avatarUrl &&
            staffAvatarUrl !== currentBiz.avatarUrl ? (
              <button
                type="button"
                onClick={() => setStaffAvatarUrl(currentBiz.avatarUrl || '')}
                className="text-xs font-extrabold text-[#0057FF] hover:underline cursor-pointer inline-flex items-center gap-1"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>استفاده از عکس سالن</span>
              </button>
            ) : null}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField id="stf-name" label="نام و نام خانوادگی" required>
              <Input
                id="stf-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </FormField>
            <FormField id="stf-role" label="سمت / تخصص" required>
              <Input
                id="stf-role"
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
              />
            </FormField>
          </div>

          {isCurrentHostCenter && hostLineOptionsForInternal.length > 0 ? (
            <div className="space-y-1.5">
              <label className="block text-xs font-extrabold text-[#061138]">
                لاین‌های خدماتی
              </label>
              <div className="flex flex-wrap gap-1.5">
                {hostLineOptionsForInternal.map((opt) => {
                  const active = selectedInternalLineSlugs.includes(
                    opt.categorySlug
                  );
                  return (
                    <button
                      key={opt.categorySlug}
                      type="button"
                      onClick={() =>
                        setSelectedInternalLineSlugs((prev) =>
                          prev.includes(opt.categorySlug)
                            ? prev.filter((s) => s !== opt.categorySlug)
                            : [...prev, opt.categorySlug]
                        )
                      }
                      className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition cursor-pointer ${
                        active
                          ? 'border-[#0057FF] bg-[#EFF6FF] text-[#0057FF]'
                          : 'border-slate-200 bg-slate-50 text-slate-600'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* بخش جمع‌شونده تنظیمات فرعی و ساعات حضور اختصاصی */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowAdvancedStaffFields((prev) => !prev)}
              aria-expanded={showAdvancedStaffFields}
              className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-right cursor-pointer hover:bg-[#EFF6FF]/50 transition-colors"
            >
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[#061138]">
                  تنظیمات تکمیلی و ساعات حضور
                </p>
                <p className="text-[11px] text-[#64748B] truncate">
                  سابقه، مهارت‌های بیشتر، معرفی کوتاه و برنامه اختصاصی
                </p>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-[#64748B] shrink-0 transition-transform ${
                  showAdvancedStaffFields ? 'rotate-180 text-[#0057FF]' : ''
                }`}
              />
            </button>

            {showAdvancedStaffFields ? (
              <div className="px-3.5 pb-3.5 pt-2 border-t border-[#E2E8F0] space-y-3 bg-white">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <FormField id="stf-exp" label="سابقه کار (سال)">
                    <Input
                      id="stf-exp"
                      type="number"
                      min={1}
                      max={60}
                      value={staffExperienceYears}
                      onChange={(e) => setStaffExperienceYears(e.target.value)}
                    />
                  </FormField>
                  <div className="sm:col-span-2">
                    <FormField
                      id="stf-specs"
                      label="مهارت‌های بیشتر (با ویرگول جدا کنید)"
                    >
                      <Input
                        id="stf-specs"
                        value={specialtiesText}
                        onChange={(e) => setSpecialtiesText(e.target.value)}
                      />
                    </FormField>
                  </div>
                </div>

                <FormField id="stf-bio" label="معرفی کوتاه (اختیاری)">
                  <Textarea
                    id="stf-bio"
                    rows={2}
                    value={staffBio}
                    onChange={(e) => setStaffBio(e.target.value)}
                    placeholder="توضیح کوتاه درباره تخصص..."
                  />
                </FormField>

                {/* برنامه حضور اختصاصی پرسنل داخلی */}
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2.5">
                  <p className="text-xs font-extrabold text-[#061138] flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#0057FF]" />
                    <span>ساعات حضور پرسنل</span>
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setUseCustomStaffSchedule(false)}
                      className={`rounded-xl border px-3 py-2 text-[11px] font-extrabold transition cursor-pointer ${
                        !useCustomStaffSchedule
                          ? 'border-[#0057FF] bg-[#EFF6FF] text-[#0057FF]'
                          : 'border-[#CBD5E1] bg-white text-[#475569]'
                      }`}
                    >
                      هم‌زمان با سالن
                    </button>
                    <button
                      type="button"
                      data-testid="staff-custom-schedule-toggle"
                      onClick={() => setUseCustomStaffSchedule(true)}
                      className={`rounded-xl border px-3 py-2 text-[11px] font-extrabold transition cursor-pointer ${
                        useCustomStaffSchedule
                          ? 'border-[#0057FF] bg-[#EFF6FF] text-[#0057FF]'
                          : 'border-[#CBD5E1] bg-white text-[#475569]'
                      }`}
                    >
                      برنامه اختصاصی
                    </button>
                  </div>

                  {useCustomStaffSchedule ? (
                    <div className="space-y-1.5 pt-1">
                      {customStaffHours.map((day, idx) => (
                        <div
                          key={day.dayName}
                          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-xs ${
                            day.isOpen
                              ? 'border-[#CBD5E1] bg-white'
                              : 'border-[#E2E8F0] bg-[#F1F5F9]/70 opacity-75'
                          }`}
                        >
                          <label className="inline-flex items-center gap-2 font-extrabold text-[#061138] cursor-pointer min-w-[82px]">
                            <input
                              type="checkbox"
                              checked={day.isOpen}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setCustomStaffHours((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, isOpen: checked } : item
                                  )
                                );
                              }}
                              className="rounded border-slate-300 text-[#0057FF] focus:ring-[#0057FF]"
                            />
                            <span>{day.dayName}</span>
                          </label>

                          {day.isOpen ? (
                            <div className="flex items-center gap-1.5 tabular-nums">
                              <select
                                aria-label={`ساعت شروع ${day.dayName}`}
                                value={day.openTime}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setCustomStaffHours((prev) =>
                                    prev.map((item, i) =>
                                      i === idx ? { ...item, openTime: val } : item
                                    )
                                  );
                                }}
                                className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2 py-1 text-[11px] font-extrabold text-[#061138] focus:border-[#0057FF] focus:bg-white focus:outline-none cursor-pointer"
                              >
                                {!STANDARD_WORKING_TIME_OPTIONS.includes(day.openTime) ? (
                                  <option value={day.openTime}>{day.openTime}</option>
                                ) : null}
                                {STANDARD_WORKING_TIME_OPTIONS.map((t) => (
                                  <option key={`staff-open-${day.dayName}-${t}`} value={t}>
                                    {t}
                                  </option>
                                ))}
                              </select>
                              <span className="text-[11px] font-bold text-[#64748B]">تا</span>
                              <select
                                aria-label={`ساعت پایان ${day.dayName}`}
                                value={day.closeTime}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setCustomStaffHours((prev) =>
                                    prev.map((item, i) =>
                                      i === idx ? { ...item, closeTime: val } : item
                                    )
                                  );
                                }}
                                className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2 py-1 text-[11px] font-extrabold text-[#061138] focus:border-[#0057FF] focus:bg-white focus:outline-none cursor-pointer"
                              >
                                {!STANDARD_WORKING_TIME_OPTIONS.includes(day.closeTime) ? (
                                  <option value={day.closeTime}>{day.closeTime}</option>
                                ) : null}
                                {STANDARD_WORKING_TIME_OPTIONS.map((t) => (
                                  <option key={`staff-close-${day.dayName}-${t}`} value={t}>
                                    {t}
                                  </option>
                                ))}
                              </select>
                            </div>
                          ) : (
                            <span className="text-[11px] font-bold text-[#94A3B8]">
                              عدم حضور
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>

          <div className="flex items-center justify-between gap-2 pt-2">
            {editingStaff ? (
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  setStaffDeleteTarget(editingStaff);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-rose-200 bg-rose-50/60 text-xs font-bold text-rose-600 hover:bg-rose-100 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>حذف متخصص</span>
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setModalOpen(false)}
              >
                انصراف
              </Button>
              <Button type="submit" variant="primary" size="sm">
                ذخیره اطلاعات
              </Button>
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmationDialog
        isOpen={Boolean(staffDeleteTarget)}
        onClose={() => setStaffDeleteTarget(null)}
        onConfirm={() => {
          if (staffDeleteTarget) {
            void deleteSpecialist(staffDeleteTarget.id);
          }
          setStaffDeleteTarget(null);
        }}
        title="تایید حذف متخصص"
        message={`آیا از حذف «${staffDeleteTarget?.fullName ?? ''}» از لیست پرسنل سالن اطمینان دارید؟ (در صورت داشتن نوبت فعال، ابتدا باید نوبت‌ها لغو یا منتقل شوند)`}
      />
    </div>
  );
};

/** ۶. پرونده مشتریان (/app/customers) — ثبت دستی تکی، ورود سریع گروهی مشتریان قبلی، ویرایش و ارسال پیامک */
export const BusinessCustomersPage: React.FC = () => {
  const {
    customers,
    appointments,
    services,
    specialists,
    currentBusiness,
    activePlanId,
    businesses,
    addCustomer,
    addCustomersBulk,
    updateCustomer,
    deleteCustomer,
    deletedCustomerKeys,
    createManualAppointment,
    showToast,
  } = usePrototypeData();
  const [searchParams, setSearchParams] = useSearchParams();
  const currentBiz = currentBusiness;

  const bizServices = React.useMemo(() => {
    const list = currentBiz
      ? services.filter(
          (s) => s.businessId === currentBiz.id && s.isActive !== false
        )
      : [];
    return list.length > 0 ? list : services.slice(0, 6);
  }, [currentBiz, services]);

  const bizSpecialistsList = React.useMemo(() => {
    const list = currentBiz
      ? specialists.filter(
          (sp) =>
            (sp.businessId === currentBiz.id ||
              sp.businessId === currentBiz.slug) &&
            sp.isActive !== false
        )
      : [];
    if (list.length > 0) return list;
    return [
      {
        id: 'owner-default-col',
        businessId: currentBiz?.id || 'biz-owner-zero',
        slug: 'owner-col',
        fullName: currentBiz?.ownerName || currentBiz?.name || 'مدیر سالن',
        roleTitle: 'پذیرش اصلی سالن',
        experienceYears: 1,
        rating: 5.0,
        reviewCount: 0,
        specialties: [],
        bio: '',
        isIndependent: false,
        isActive: true,
      },
    ];
  }, [currentBiz, specialists]);

  const bizAppointmentsList = React.useMemo(
    () =>
      currentBiz
        ? appointments.filter(
            (a) =>
              a.businessId === currentBiz.id ||
              a.businessSlug === currentBiz.slug ||
              (currentBiz.name && a.businessName === currentBiz.name)
          )
        : [],
    [appointments, currentBiz]
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCustomer, setSelectedCustomer] =
    useState<CustomerRecord | null>(null);
  const [customerModalTab, setCustomerModalTab] = useState<'overview' | 'sms'>(
    'overview'
  );
  const [expandedCustomerId, setExpandedCustomerId] = useState<string | null>(
    null
  );
  const [showSingleExtraFields, setShowSingleExtraFields] = useState(false);
  const [selectedLoyaltyTier, setSelectedLoyaltyTier] =
    useState<LoyaltyTier | null>(null);
  const [customerStatusFilter, setCustomerStatusFilter] = useState<
    'ALL' | 'AT_RISK' | 'BLOCKED'
  >('ALL');
  const [isTierSmsModalOpen, setIsTierSmsModalOpen] = useState(false);
  const [tierSmsText, setTierSmsText] = useState('');
  const [manualBookingCustomerPrefill, setManualBookingCustomerPrefill] =
    useState<ManualAppointmentPrefill | null>(null);

  const openManualBookingForCustomer = (r: CustomerRecord) => {
    const check = canCreateManualBookingForCustomer(r);
    if (!check.allowed) {
      showToast(
        check.reason ||
          'این مشتری مسدود شده است؛ ابتدا از لیست مشتریان رفع مسدودیت کنید.',
        'warning'
      );
      return;
    }
    const cleanPhone11 = extractCustomerMobile11(r.phone, r.phoneMasked);
    setManualBookingCustomerPrefill({
      customerName: r.fullName,
      customerPhone: cleanPhone11 || undefined,
      modeTitle: `ثبت نوبت دستی برای ${r.fullName}`,
    });
  };

  // تجمیع یکتا و بدون تکرار مشتریان دستی + رزرو آنلاین فقط بر اساس شماره موبایل ۱۱ رقمی یکسان
  const mergedBusinessCustomers = React.useMemo(
    () =>
      buildUnifiedSalonCustomers({
        business: currentBiz,
        customers,
        appointments,
        deletedCustomerKeys,
      }),
    [customers, appointments, currentBiz, deletedCustomerKeys]
  );

  // مودال افزودن / ویرایش تکی مشتری
  const [isSingleModalOpen, setIsSingleModalOpen] = useState(false);
  const [editingCustomerId, setEditingCustomerId] = useState<string | null>(
    null
  );
  const [formFullName, setFormFullName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formFavoriteService, setFormFavoriteService] = useState('');
  const [formTotalVisits, setFormTotalVisits] = useState('1');
  const [formTotalSpent, setFormTotalSpent] = useState('0');
  const [formNotes, setFormNotes] = useState('');

  // منوی شناور پایین سمت چپ صفحه مشتریان (مخاطبین گوشی + مشتری جدید)
  const [isAddMenuOpen, setIsAddMenuOpen] = useState(false);
  const addMenuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isAddMenuOpen) return;
    const handleOutside = (ev: MouseEvent | TouchEvent) => {
      if (
        addMenuContainerRef.current &&
        !addMenuContainerRef.current.contains(ev.target as Node)
      ) {
        setIsAddMenuOpen(false);
      }
    };
    const handleKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setIsAddMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [isAddMenuOpen]);

  // تب داخلی مودال افزودن مشتری (تکی یا گروهی با کپی و جای‌گذاری) + مودال پشتیبان فایل مخاطبین برای آیفون/دسکتاپ
  const [addModalTab, setAddModalTab] = useState<'SINGLE' | 'PASTE'>('SINGLE');
  const [isContactsFallbackModalOpen, setIsContactsFallbackModalOpen] =
    useState(false);
  const [importedContacts, setImportedContacts] = useState<
    ImportedPhoneContact[]
  >([]);
  const [selectedContactPhones, setSelectedContactPhones] = useState<string[]>(
    []
  );
  const [contactsSearchQuery, setContactsSearchQuery] = useState('');
  const [isPickingContacts, setIsPickingContacts] = useState(false);
  const [contactsImportInfo, setContactsImportInfo] = useState('');
  const bulkVcfInputRef = useRef<HTMLInputElement | null>(null);
  const nativeContactsSupported = useMemo(
    () => isNativeContactPickerSupported(),
    []
  );

  const existingCustomerPhonesSet = useMemo(() => {
    const set = new Set<string>();
    for (const c of mergedBusinessCustomers) {
      const clean = normalizeIranMobileInput(c.phone || '');
      if (isValidIranMobile(clean)) set.add(clean);
    }
    return set;
  }, [mergedBusinessCustomers]);

  const mergeImportedContacts = (incoming: ImportedPhoneContact[]) => {
    setImportedContacts((prev) => {
      const map = new Map<string, ImportedPhoneContact>();
      for (const item of prev) map.set(item.phone, item);
      for (const item of incoming) {
        map.set(item.phone, {
          ...item,
          isDuplicate: existingCustomerPhonesSet.has(item.phone),
        });
      }
      return Array.from(map.values());
    });
    setSelectedContactPhones((prev) => {
      const next = new Set(prev);
      for (const item of incoming) {
        if (!existingCustomerPhonesSet.has(item.phone)) {
          next.add(item.phone);
        }
      }
      return Array.from(next);
    });
  };

  // اتصال مستقیم به دفترچه تلفن گوشی با گرفتن مجوز مرورگر و افزودن فوری مخاطب(ها)
  const handleQuickAddFromPhoneContacts = async () => {
    setIsAddMenuOpen(false);
    setContactsImportInfo('');
    if (!nativeContactsSupported) {
      setIsContactsFallbackModalOpen(true);
      return;
    }

    setIsPickingContacts(true);
    try {
      const res = await pickContactsFromDevice({
        multiple: true,
        existingPhones: existingCustomerPhonesSet,
      });
      if (!res.ok) {
        if (res.error) {
          setContactsImportInfo(res.error);
        }
        setIsContactsFallbackModalOpen(true);
        return;
      }
      if (res.cancelled) return;
      if (res.contacts.length === 0) {
        showToast(
          'شماره موبایل معتبر ۱۱ رقمی در مخاطب انتخاب‌شده یافت نشد.',
          'warning'
        );
        return;
      }

      const freshContacts = res.contacts.filter((c) => !c.isDuplicate);
      if (freshContacts.length === 0) {
        showToast(
          'مخاطب انتخاب‌شده از قبل در لیست مشتریان ثبت شده است.',
          'info'
        );
        return;
      }

      const importRes = addCustomersBulk(
        freshContacts.map((c) => ({
          fullName: c.fullName,
          phone: c.phone,
          favoriteService: bizServices[0]?.title || undefined,
        })),
        currentBiz?.id
      );

      if (importRes.addedCount === 1 && freshContacts.length === 1) {
        showToast(`«${freshContacts[0].fullName}» به مشتریان اضافه شد ✓`);
      } else if (importRes.addedCount > 0 || importRes.updatedCount > 0) {
        showToast(
          `${toPersianDigits(importRes.addedCount + importRes.updatedCount)} مخاطب از دفترچه تلفن به مشتریان اضافه شد ✓`
        );
      }
    } finally {
      setIsPickingContacts(false);
    }
  };

  const handleVcfFileImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseVcardContactsText(text, existingCustomerPhonesSet);
      if (parsed.contacts.length === 0) {
        showToast(
          'در فایل انتخاب‌شده شماره موبایل معتبر ۱۱ رقمی یافت نشد.',
          'warning'
        );
        return;
      }
      mergeImportedContacts(parsed.contacts);
      setContactsImportInfo(
        `${toPersianDigits(parsed.contacts.length)} مخاطب از فایل vCard استخراج شد.`
      );
    } catch {
      showToast('خطا در خواندن فایل مخاطبین (.vcf).', 'danger');
    }
  };

  const filteredImportedContacts = useMemo(() => {
    const q = contactsSearchQuery.trim().toLowerCase();
    if (!q) return importedContacts;
    return importedContacts.filter(
      (c) => c.fullName.toLowerCase().includes(q) || c.phone.includes(q)
    );
  }, [importedContacts, contactsSearchQuery]);

  const selectedContactsToImport = useMemo(() => {
    const selectedSet = new Set(selectedContactPhones);
    return importedContacts
      .filter((c) => selectedSet.has(c.phone))
      .map((c) => ({
        fullName: c.fullName,
        phone: c.phone,
        favoriteService: bizServices[0]?.title || undefined,
      }));
  }, [importedContacts, selectedContactPhones, bizServices]);

  const [bulkPasteText, setBulkPasteText] = useState('');

  // ارسال پیامک سریع به مشتری داخل مودال پرونده
  const [quickSmsText, setQuickSmsText] = useState('');

  // باز شدن خودکار مودال ثبت مشتری در صورت وجود ?add=1
  useEffect(() => {
    if (searchParams.get('add') === '1') {
      openAddSingleModal();
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('add');
      setSearchParams(nextParams, { replace: true });
    }
  }, [searchParams]);

  const openAddSingleModal = () => {
    setEditingCustomerId(null);
    setAddModalTab('SINGLE');
    setBulkPasteText('');
    setFormFullName('');
    setFormPhone('');
    setFormFavoriteService(bizServices[0]?.title || '');
    setFormTotalVisits('1');
    setFormTotalSpent('0');
    setFormNotes('');
    setShowSingleExtraFields(false);
    setIsSingleModalOpen(true);
  };

  const openEditSingleModal = (record: CustomerRecord) => {
    setEditingCustomerId(record.id);
    setFormFullName(record.fullName);
    setFormPhone(record.phone || '');
    setFormFavoriteService(record.favoriteService || '');
    setFormTotalVisits(String(record.totalVisits ?? 1));
    setFormTotalSpent(String(record.totalSpentToman ?? 0));
    setFormNotes(record.notes || '');
    setShowSingleExtraFields(
      Boolean(
        record.notes?.trim() ||
          (record.totalSpentToman ?? 0) > 0 ||
          (record.totalVisits ?? 0) > 1
      )
    );
    setSelectedCustomer(null);
    setIsSingleModalOpen(true);
  };

  const handleSaveSingleCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = normalizeIranMobileInput(formPhone);
    const visitsNum = Math.max(
      0,
      Number(toEnglishDigitsClient(formTotalVisits)) || 0
    );
    const spentNum = Math.max(
      0,
      Number(toEnglishDigitsClient(formTotalSpent)) || 0
    );

    if (editingCustomerId) {
      if (!formFullName.trim()) return;
      updateCustomer(editingCustomerId, {
        fullName: formFullName.trim(),
        phone: cleanPhone || undefined,
        favoriteService: formFavoriteService.trim() || 'خدمات عمومی سالن',
        totalVisits: visitsNum,
        totalSpentToman: spentNum,
        notes: formNotes.trim(),
      });
      setIsSingleModalOpen(false);
      return;
    }

    const created = addCustomer({
      fullName: formFullName,
      phone: cleanPhone,
      city: currentBiz?.city || 'اصفهان',
      favoriteService: formFavoriteService.trim() || 'خدمات عمومی سالن',
      totalVisits: visitsNum,
      totalSpentToman: spentNum,
      notes: formNotes.trim(),
      businessId: currentBiz?.id,
    });
    if (created) {
      setIsSingleModalOpen(false);
    }
  };

  // پردازش متن کپی‌شده برای ورود گروهی مشتریان (پشتیبانی از «نام - 0913...» یا «0913... نام»)
  const parsedPasteItems = React.useMemo(() => {
    const lines = bulkPasteText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const results: Array<{
      fullName: string;
      phone: string;
      favoriteService?: string;
      notes?: string;
    }> = [];

    for (const line of lines) {
      const normalizedLine = toEnglishDigitsClient(line);
      const phoneMatch = normalizedLine.match(/(?:09|\+989|989|9)\d{9}/);
      if (!phoneMatch) continue;

      const rawPhone = phoneMatch[0];
      const cleanPhone = normalizeIranMobileInput(rawPhone);
      if (!isValidIranMobile(cleanPhone)) continue;

      const restText = normalizedLine
        .replace(rawPhone, '')
        .replace(/^[\s\-_,،:|/]+|[\s\-_,،:|/]+$/g, '')
        .trim();

      const parts = restText
        .split(/[\-_,،|/]/)
        .map((p) => p.trim())
        .filter(Boolean);

      const fullName = parts[0] || 'مشتری سالن';
      const favoriteService = parts[1] || undefined;
      const notes = parts.slice(2).join(' - ') || undefined;

      results.push({
        fullName,
        phone: cleanPhone,
        favoriteService,
        notes,
      });
    }
    return results;
  }, [bulkPasteText]);

  const handlePasteBulkSubmit = () => {
    if (parsedPasteItems.length === 0) return;
    const res = addCustomersBulk(parsedPasteItems, currentBiz?.id);
    if (res.addedCount > 0 || res.updatedCount > 0) {
      setIsSingleModalOpen(false);
      setBulkPasteText('');
      setAddModalTab('SINGLE');
    }
  };

  const handleVcfContactsSubmit = () => {
    if (selectedContactsToImport.length === 0) return;
    const res = addCustomersBulk(selectedContactsToImport, currentBiz?.id);
    if (res.addedCount > 0 || res.updatedCount > 0) {
      setIsContactsFallbackModalOpen(false);
      setImportedContacts([]);
      setSelectedContactPhones([]);
      setContactsImportInfo('');
    }
  };

  const atRiskCustomersCount = React.useMemo(
    () =>
      mergedBusinessCustomers.filter(
        (c) => !c.isBlocked && (c.totalVisits || 0) <= 1
      ).length,
    [mergedBusinessCustomers]
  );

  const blockedCustomersCount = React.useMemo(
    () => mergedBusinessCustomers.filter((c) => Boolean(c.isBlocked)).length,
    [mergedBusinessCustomers]
  );

  const handleToggleBlockCustomer = (record: CustomerRecord) => {
    const nextBlocked = !record.isBlocked;
    const existsInStore = customers.some((c) => c.id === record.id);
    if (existsInStore) {
      updateCustomer(record.id, {
        isBlocked: nextBlocked,
        blockedAtJalali: nextBlocked ? 'امروز' : undefined,
      });
    } else if (record.phone) {
      const created = addCustomer({
        businessId: currentBiz?.id,
        fullName: record.fullName,
        phone: record.phone,
        city: record.city,
        favoriteService: record.favoriteService,
        totalVisits: record.totalVisits,
        totalSpentToman: record.totalSpentToman,
        lastVisitJalali: record.lastVisitJalali,
        notes: record.notes,
      });
      if (created) {
        updateCustomer(created.id, {
          isBlocked: nextBlocked,
          blockedAtJalali: nextBlocked ? 'امروز' : undefined,
        });
      }
    }
    showToast(
      nextBlocked
        ? `مشتری «${record.fullName}» در لیست مسدودشده‌ها قرار گرفت و امکان رزرو آنلاین ندارد.`
        : `مسدودیت «${record.fullName}» برطرف شد و دوباره می‌تواند نوبت بگیرد.`,
      nextBlocked ? 'warning' : 'success'
    );
  };

  const tierFilteredCustomers = React.useMemo(
    () =>
      filterCustomersByLoyaltyTier(
        mergedBusinessCustomers,
        selectedLoyaltyTier
      ),
    [mergedBusinessCustomers, selectedLoyaltyTier]
  );

  const filtered = tierFilteredCustomers.filter((c) => {
    if (customerStatusFilter === 'BLOCKED' && !c.isBlocked) return false;
    if (
      customerStatusFilter === 'AT_RISK' &&
      (c.isBlocked || (c.totalVisits || 0) > 1)
    ) {
      return false;
    }
    const q = searchQuery.trim();
    if (!q) return true;
    const qEn = toEnglishDigitsClient(q);
    return (
      c.fullName.includes(q) ||
      c.favoriteService.includes(q) ||
      (c.phone && c.phone.includes(qEn)) ||
      c.phoneMasked.includes(q) ||
      (c.notes && c.notes.includes(q))
    );
  });

  const openTierSmsModal = (tier: LoyaltyTier) => {
    const bizName = currentBiz?.name || 'سالن زیبایی ما';
    const defaultPreset = LOYALTY_TIER_META[tier].presets[0];
    setTierSmsText(defaultPreset ? defaultPreset.buildText(bizName) : '');
    setIsTierSmsModalOpen(true);
  };

  const handleCopyTierPhones = async (
    phones: string[],
    tierShortLabel: string
  ) => {
    if (phones.length === 0) {
      showToast(
        `شماره موبایل معتبری در دسته ${tierShortLabel} ثبت نشده است.`,
        'warning'
      );
      return;
    }
    try {
      await navigator.clipboard.writeText(phones.join('\n'));
      showToast(
        `شماره موبایل ${toPersianDigits(phones.length)} مشتری ${tierShortLabel} کپی شد.`
      );
    } catch {
      showToast(
        'امکان کپی خودکار در این مرورگر نبود؛ از دکمه خروجی اکسل استفاده کنید.',
        'warning'
      );
    }
  };

  const handleExportCustomersCsv = () => {
    const targetList = filtered.length > 0 ? filtered : mergedBusinessCustomers;
    if (targetList.length === 0) {
      showToast('هنوز مشتری در لیست شما ثبت نشده است.', 'warning');
      return;
    }

    const escapeCsvCell = (val: unknown): string => {
      const str = String(val ?? '').replace(/"/g, '""');
      return `"${str}"`;
    };

    const headers = [
      'ردیف',
      'نام و نام خانوادگی',
      'شماره موبایل',
      'شهر',
      'تعداد مراجعات',
      'آخرین مراجعه',
      'مجموع پرداختی (تومان)',
      'خدمت دریافتی / مورد علاقه',
      'یادداشت پرونده',
    ];

    const rows = targetList.map((c, idx) => {
      const cleanPhone =
        normalizeIranMobileInput(c.phone || c.phoneMasked || '') ||
        toEnglishDigitsClient(c.phone || c.phoneMasked || '');
      return [
        idx + 1,
        c.fullName,
        cleanPhone,
        c.city || currentBiz?.city || 'اصفهان',
        c.totalVisits ?? 1,
        c.lastVisitJalali || '',
        c.totalSpentToman ?? 0,
        c.favoriteService || '',
        c.notes || '',
      ]
        .map(escapeCsvCell)
        .join(',');
    });

    // افزودن UTF-8 BOM (\uFEFF) برای نمایش صحیح حروف فارسی در Microsoft Excel
    const csvContent = '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeBizSlug = (currentBiz?.slug || 'customers').replace(/[^a-zA-Z0-9-_]/g, '-');
    link.href = url;
    link.setAttribute('download', `timeto-customers-${safeBizSlug}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast(
      `فایل اکسل (CSV) شامل اطلاعات و شماره موبایل ${toPersianDigits(targetList.length)} مشتری با موفقیت دانلود شد.`
    );
  };

  const handleCopyAllCustomerPhones = async () => {
    const targetList = filtered.length > 0 ? filtered : mergedBusinessCustomers;
    const phones = Array.from(
      new Set(
        targetList
          .map(
            (c) =>
              normalizeIranMobileInput(c.phone || c.phoneMasked || '') ||
              toEnglishDigitsClient(c.phone || c.phoneMasked || '').trim()
          )
          .filter(Boolean)
      )
    );

    if (phones.length === 0) {
      showToast('شماره موبایلی برای کپی یافت نشد.', 'warning');
      return;
    }

    try {
      await navigator.clipboard.writeText(phones.join('\n'));
      showToast(
        `شماره موبایل ${toPersianDigits(phones.length)} مشتری به صورت یکجا کپی شد.`
      );
    } catch {
      showToast('امکان کپی خودکار در این مرورگر نبود؛ از دکمه دانلود اکسل استفاده کنید.', 'warning');
    }
  };

  return (
    <div className="space-y-3 sm:space-y-4 pb-20 lg:pb-16">
      <PageHeader
        kicker="مشتریان · باشگاه و پرونده مراجعان سالن"
        title="مدیریت مشتریان"
        subtitle="مشتریان حضوری و آنلاین خود را مدیریت کنید"
        routePattern="/app/customers"
        breadcrumbs={[
          { label: 'پنل کسب‌وکار', href: '/app' },
          { label: 'پرونده مشتریان' },
        ]}
      />

      <div className="hidden lg:flex items-center justify-between gap-3 pb-2.5 border-b border-[#E2E8F0] dark:border-slate-800">
        <div className="min-w-0">
          <h1 className="text-base font-black text-[#061138] dark:text-white">
            مدیریت مشتریان
          </h1>
          <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
            مشتریان حضوری و آنلاین خود را مدیریت کنید
          </p>
        </div>
      </div>

      {/* نوار جمع‌وجور آمار کل + وفادار و جست‌وجوی سریع مشتریان */}
      <div className="grid grid-cols-2 md:grid-cols-12 gap-2 sm:gap-3 items-stretch">
        <div className="md:col-span-3 rounded-2xl bg-white border border-[#E2E8F0] px-3 py-2 sm:py-2.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="text-[10px] sm:text-[11px] text-[#64748B] font-bold block truncate">
              کل پرونده‌ها
            </span>
            <span className="text-sm sm:text-lg font-black text-[#061138] tabular-nums">
              {toPersianDigits(mergedBusinessCustomers.length)}{' '}
              <span className="text-[10px] font-bold text-[#64748B]">نفر</span>
            </span>
          </div>
          <ClickPopover
            iconOnly
            tone="slate"
            title="پرونده‌های ثبت‌شده سالن"
          >
            <p>
              شامل تمام مشتریان نوبت آنلاین و مشتریان حضوری است که به‌صورت دستی یا گروهی وارد کرده‌اید.
            </p>
          </ClickPopover>
        </div>

        <div className="md:col-span-3 rounded-2xl bg-[#FAF8FF] border border-[#DDD6FE] px-3 py-2 sm:py-2.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="text-[10px] sm:text-[11px] text-[#6D28D9] font-bold block truncate">
              وفادار (۳+ مراجعه)
            </span>
            <span className="text-sm sm:text-lg font-black text-[#7C3AED] tabular-nums">
              {toPersianDigits(
                mergedBusinessCustomers.filter((c) => c.totalVisits >= 3).length
              )}{' '}
              <span className="text-[10px] font-bold text-[#6D28D9]">نفر</span>
            </span>
          </div>
          <Link
            to="/app/sms"
            className="text-[10px] font-extrabold text-[#0057FF] bg-white border border-[#BFDBFE] px-2 py-1 rounded-lg hover:bg-[#EFF6FF] shrink-0"
          >
            پیامک ←
          </Link>
        </div>

        <div className="col-span-2 md:col-span-6 rounded-2xl bg-white border border-[#CBD5E1] px-3 py-1.5 sm:py-2 flex items-center gap-2">
          <Input
            id="cust-search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="جست‌وجوی نام، موبایل، خدمت یا یادداشت..."
            className="!border-0 !p-0 !h-7 sm:!h-8 !min-h-0 !shadow-none !bg-transparent !text-xs sm:!text-sm focus:!ring-0"
          />
        </div>
      </div>

      {/* باشگاه مشتریان و سطوح وفاداری — با فیلتر تعاملی برنزی، نقره‌ای و طلایی و ارسال پیامک هدفمند */}
      {(() => {
        const bronzeCustomers = filterCustomersByLoyaltyTier(
          mergedBusinessCustomers,
          'BRONZE'
        );
        const silverCustomers = filterCustomersByLoyaltyTier(
          mergedBusinessCustomers,
          'SILVER'
        );
        const goldCustomers = filterCustomersByLoyaltyTier(
          mergedBusinessCustomers,
          'GOLD'
        );
        const totalLoyaltyPoints = mergedBusinessCustomers.reduce(
          (sum, c) => sum + (c.totalVisits || 0) * 150,
          0
        );

        const toggleTier = (tier: LoyaltyTier) => {
          setExpandedCustomerId(null);
          setSelectedLoyaltyTier((prev) => (prev === tier ? null : tier));
        };

        const activeTierMeta = selectedLoyaltyTier
          ? LOYALTY_TIER_META[selectedLoyaltyTier]
          : null;
        const activeTierList = selectedLoyaltyTier
          ? filterCustomersByLoyaltyTier(
              mergedBusinessCustomers,
              selectedLoyaltyTier
            )
          : [];
        const activeTierValidPhones =
          extractValidRecipientPhones(activeTierList);

        return (
          <Card className="!p-3 sm:!p-4 border border-[#8B5CF6]/30 bg-gradient-to-br from-[#FAF8FF] via-white to-[#EFF6FF] space-y-2.5 sm:space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-xs sm:text-sm font-black text-[#061138] truncate">
                  🏆 باشگاه وفاداری مشتریان
                </span>
                <ClickPopover
                  iconOnly
                  wide
                  tone="violet"
                  title="نحوه محاسبه امتیاز و سطح‌بندی باشگاه مشتریان"
                >
                  <div className="space-y-1.5">
                    <p>
                      مشتریان با هر رزرو آنلاین یا ثبت مراجعه، به‌صورت خودکار <strong>۱۵۰ امتیاز وفاداری</strong> و نشان عضویت در حساب شخصی خود می‌گیرند. روی هر سطح کلیک کنید تا مشتریان آن دسته فیلتر شوند:
                    </p>
                    <ul className="list-disc pr-4 space-y-1">
                      <li><strong>🥉 برنزی:</strong> ۱ تا ۲ مراجعه (مشتریان جدید)</li>
                      <li><strong>🥈 نقره‌ای:</strong> ۳ تا ۴ مراجعه (۴۵۰ تا ۶۰۰ امتیاز)</li>
                      <li><strong>🥇 طلایی VIP:</strong> ۵ مراجعه و بیشتر (۷۵۰+ امتیاز)</li>
                    </ul>
                  </div>
                </ClickPopover>
              </div>
              <Link to="/app/discounts" className="shrink-0">
                <Button variant="primary" size="sm" className="!px-2.5 !py-1 !text-[11px]">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>ارسال کد تخفیف ←</span>
                </Button>
              </Link>
            </div>

            <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5 text-center tabular-nums">
              <button
                type="button"
                aria-pressed={selectedLoyaltyTier === 'BRONZE'}
                aria-label={`فیلتر مشتریان برنزی (${toPersianDigits(bronzeCustomers.length)} نفر)`}
                data-loyalty-tier="BRONZE"
                onClick={() => toggleTier('BRONZE')}
                className={`px-2 py-2 rounded-xl border text-center transition-all cursor-pointer ${
                  selectedLoyaltyTier === 'BRONZE'
                    ? 'bg-[#FFFBEB] border-[#D97706] ring-2 ring-[#D97706]/20 shadow-xs'
                    : 'bg-white border-[#E2E8F0] hover:border-[#D97706]/60 hover:bg-[#FFFDF7]'
                }`}
              >
                <span className="text-[10px] font-extrabold text-[#B45309] block truncate">
                  🥉 برنزی
                </span>
                <p className="text-xs sm:text-base font-black text-[#061138] mt-0.5">
                  {toPersianDigits(bronzeCustomers.length)}
                </p>
              </button>

              <button
                type="button"
                aria-pressed={selectedLoyaltyTier === 'SILVER'}
                aria-label={`فیلتر مشتریان نقره‌ای (${toPersianDigits(silverCustomers.length)} نفر)`}
                data-loyalty-tier="SILVER"
                onClick={() => toggleTier('SILVER')}
                className={`px-2 py-2 rounded-xl border text-center transition-all cursor-pointer ${
                  selectedLoyaltyTier === 'SILVER'
                    ? 'bg-[#F1F5F9] border-[#475569] ring-2 ring-[#475569]/20 shadow-xs'
                    : 'bg-white border-[#CBD5E1] hover:border-[#475569]/70 hover:bg-[#F8FAFC]'
                }`}
              >
                <span className="text-[10px] font-extrabold text-[#475569] block truncate">
                  🥈 نقره‌ای
                </span>
                <p className="text-xs sm:text-base font-black text-[#061138] mt-0.5">
                  {toPersianDigits(silverCustomers.length)}
                </p>
              </button>

              <button
                type="button"
                aria-pressed={selectedLoyaltyTier === 'GOLD'}
                aria-label={`فیلتر مشتریان طلایی VIP (${toPersianDigits(goldCustomers.length)} نفر)`}
                data-loyalty-tier="GOLD"
                onClick={() => toggleTier('GOLD')}
                className={`px-2 py-2 rounded-xl border text-center transition-all cursor-pointer ${
                  selectedLoyaltyTier === 'GOLD'
                    ? 'bg-amber-100/90 border-amber-500 ring-2 ring-amber-400/35 shadow-xs'
                    : 'bg-amber-50 border-amber-300 hover:border-amber-500 hover:bg-amber-100/60'
                }`}
              >
                <span className="text-[10px] font-extrabold text-amber-900 block truncate">
                  🥇 طلایی VIP
                </span>
                <p className="text-xs sm:text-base font-black text-amber-950 mt-0.5">
                  {toPersianDigits(goldCustomers.length)}
                </p>
              </button>

              <div className="px-2 py-2 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE]">
                <span className="text-[10px] font-extrabold text-[#0057FF] block truncate">
                  ⭐ امتیاز کل
                </span>
                <p className="text-xs sm:text-base font-black text-[#0057FF] mt-0.5">
                  {toPersianDigits(totalLoyaltyPoints)}
                </p>
              </div>
            </div>

            {selectedLoyaltyTier && activeTierMeta ? (
              <div
                data-active-loyalty-bar={selectedLoyaltyTier}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2.5 border-t border-[#8B5CF6]/15"
              >
                <div className="flex items-center justify-between sm:justify-start gap-2 min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-xs font-extrabold text-[#061138] truncate">
                      {activeTierMeta.emoji} {activeTierMeta.fullLabel}
                    </span>
                    <span className="rounded-lg bg-white border border-[#E2E8F0] px-2 py-0.5 text-[11px] font-black text-[#6D28D9] tabular-nums shrink-0">
                      {toPersianDigits(activeTierList.length)} نفر
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedLoyaltyTier(null)}
                    className="sm:hidden inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-[#64748B] hover:text-[#061138] hover:bg-white/80 cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>نمایش همه</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  <button
                    type="button"
                    data-tier-sms-trigger
                    disabled={activeTierList.length === 0}
                    onClick={() => openTierSmsModal(selectedLoyaltyTier)}
                    className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0057FF] px-3 py-1.5 text-[11px] font-extrabold text-white shadow-xs hover:bg-[#0046CC] disabled:opacity-45 disabled:cursor-not-allowed transition cursor-pointer whitespace-nowrap"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>
                      ارسال پیامک به این دسته ({toPersianDigits(activeTierValidPhones.length)})
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={activeTierValidPhones.length === 0}
                    onClick={() =>
                      void handleCopyTierPhones(
                        activeTierValidPhones,
                        activeTierMeta.shortLabel
                      )
                    }
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-[11px] font-extrabold text-[#334155] hover:border-[#0057FF] hover:text-[#0057FF] disabled:opacity-45 disabled:cursor-not-allowed transition cursor-pointer whitespace-nowrap"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>کپی شماره‌ها</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedLoyaltyTier(null)}
                    className="hidden sm:inline-flex items-center gap-1 rounded-xl border border-transparent px-2 py-1.5 text-[11px] font-bold text-[#64748B] hover:text-[#061138] hover:bg-white cursor-pointer whitespace-nowrap"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>حذف فیلتر</span>
                  </button>
                </div>
              </div>
            ) : null}
          </Card>
        );
      })()}

      {/* فیلتر وضعیت عملیاتی مشتریان (همه / در معرض ریزش / مسدودشده‌ها) */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            {
              id: 'ALL' as const,
              label: `همه مشتریان (${toPersianDigits(mergedBusinessCustomers.length)})`,
            },
            {
              id: 'AT_RISK' as const,
              label: `در معرض ریزش / مراجعه‌اول (${toPersianDigits(atRiskCustomersCount)})`,
            },
            {
              id: 'BLOCKED' as const,
              label: `مسدودشده‌ها (${toPersianDigits(blockedCustomersCount)})`,
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            data-testid={`customer-status-filter-${tab.id}`}
            onClick={() => setCustomerStatusFilter(tab.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-colors cursor-pointer tabular-nums ${
              customerStatusFilter === tab.id
                ? tab.id === 'BLOCKED'
                  ? 'bg-rose-600 text-white border-rose-600'
                  : 'bg-[#0057FF] text-white border-[#0057FF]'
                : 'bg-white text-[#475569] border-[#E2E8F0] hover:border-[#CBD5E1]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        selectedLoyaltyTier ? (
          <EmptyState
            title={`مشتری در سطح ${LOYALTY_TIER_META[selectedLoyaltyTier].shortLabel} یافت نشد`}
            description={`در حال حاضر پرونده‌ای با ${LOYALTY_TIER_META[selectedLoyaltyTier].visitRangeLabel} مطابق فیلتر فعلی وجود ندارد.`}
            actionLabel="نمایش همه مشتریان"
            onAction={() => {
              setSelectedLoyaltyTier(null);
              setSearchQuery('');
            }}
          />
        ) : (
          <EmptyState
            title="مشتری با این مشخصات یافت نشد"
            description="می‌توانید مشتریان حضوری یا قبلی سالن خود را به صورت تکی یا گروهی در چند ثانیه اضافه کنید."
            actionLabel="+ افزودن اولین مشتری دستی"
            onAction={openAddSingleModal}
          />
        )
      ) : (
        <div className="rounded-3xl border border-[#E6E0F5] bg-white shadow-[0_4px_20px_-4px_rgba(139,92,246,0.06)] divide-y divide-[#EEF2F7] overflow-hidden">
          {filtered.map((r) => {
            const isExpanded = expandedCustomerId === r.id;
            const displayPhone = r.phone
              ? toPersianDigits(r.phone)
              : r.phoneMasked;
            return (
              <div
                key={r.id}
                className={`transition-colors ${
                  isExpanded ? 'bg-[#F8FAFF]' : 'bg-white hover:bg-[#FAF8FF]'
                }`}
              >
                <div className="px-3.5 py-3 sm:px-4 sm:py-3.5 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() =>
                      setExpandedCustomerId((prev) => (prev === r.id ? null : r.id))
                    }
                    className="flex-1 min-w-0 flex items-center justify-between gap-2.5 text-right cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar
                        name={r.fullName}
                        size="sm"
                        tone="slate"
                        showPhoto={false}
                        fallbackIcon="user"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs sm:text-sm font-extrabold text-[#1E1B2E] truncate">
                            {r.fullName}
                          </span>
                          {r.sourceLabel === 'MANUAL' ||
                          r.sourceLabel === 'BULK_IMPORT' ? (
                            <span className="rounded-md bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 shrink-0">
                              ثبت دستی
                            </span>
                          ) : null}
                          {r.isBlocked ? (
                            <span className="rounded-md bg-rose-50 border border-rose-200 px-1.5 py-0.5 text-[10px] font-extrabold text-rose-700 shrink-0 inline-flex items-center gap-1">
                              <Ban className="w-3 h-3" />
                              مسدودشده
                            </span>
                          ) : null}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#64748B] mt-0.5 tabular-nums">
                          <span dir="ltr" className="font-mono">
                            {displayPhone}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#0057FF]">
                            {toPersianDigits(r.totalVisits)} مراجعه
                          </span>
                        </div>
                      </div>
                    </div>

                    <ChevronDown
                      className={`w-4 h-4 text-[#64748B] shrink-0 transition-transform duration-200 ${
                        isExpanded ? 'rotate-180 text-[#0057FF]' : ''
                      }`}
                    />
                  </button>

                  <button
                    type="button"
                    data-testid={`customer-quick-book-${r.id}`}
                    disabled={Boolean(r.isBlocked)}
                    title={
                      r.isBlocked
                        ? 'این مشتری مسدود شده است؛ ابتدا رفع مسدودیت کنید'
                        : `ثبت نوبت جدید برای ${r.fullName}`
                    }
                    aria-label={
                      r.isBlocked
                        ? `امکان ثبت نوبت برای ${r.fullName} مسدود است`
                        : `ثبت نوبت جدید برای ${r.fullName}`
                    }
                    onClick={() => openManualBookingForCustomer(r)}
                    className={`shrink-0 min-h-[36px] px-2.5 py-1.5 rounded-xl border text-[11px] font-extrabold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                      r.isBlocked
                        ? 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
                        : 'border-[#BFDBFE] bg-[#EFF6FF] hover:bg-[#0057FF] text-[#0057FF] hover:text-white hover:border-[#0057FF] cursor-pointer'
                    }`}
                  >
                    <CalendarPlus className="w-3.5 h-3.5 shrink-0" />
                    <span className="hidden sm:inline">
                      {r.isBlocked ? 'مسدود شده' : 'ثبت نوبت'}
                    </span>
                  </button>
                </div>

                {isExpanded ? (
                  <div className="px-3.5 pb-3.5 sm:px-4 sm:pb-4 pt-1 border-t border-[#E6E0F5]/80 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2 text-xs">
                      <div className="rounded-2xl bg-white border border-[#E2E8F0] px-3 py-2">
                        <span className="text-[10px] font-bold text-[#64748B] block">
                          خدمت محبوب
                        </span>
                        <p className="font-extrabold text-[#061138] mt-0.5 truncate">
                          {r.favoriteService || 'ثبت نشده'}
                        </p>
                      </div>

                      <div className="rounded-2xl bg-white border border-[#E2E8F0] px-3 py-2 flex items-center justify-between gap-2">
                        <div>
                          <span className="text-[10px] font-bold text-[#64748B] block">
                            تعداد مراجعات
                          </span>
                          <p className="font-extrabold text-[#061138] mt-0.5 tabular-nums">
                            {toPersianDigits(r.totalVisits)} مراجعه
                          </p>
                        </div>
                        <button
                          type="button"
                          title="افزودن ۱ مراجعه حضوری جدید"
                          aria-label="افزودن یک مراجعه جدید"
                          onClick={(e) => {
                            e.stopPropagation();
                            updateCustomer(r.id, {
                              totalVisits: (r.totalVisits || 0) + 1,
                              lastVisitJalali: 'امروز',
                            });
                          }}
                          className="w-7 h-7 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#EFF6FF] hover:border-[#0057FF] text-[#0057FF] text-sm font-black inline-flex items-center justify-center cursor-pointer transition-colors shrink-0"
                        >
                          +
                        </button>
                      </div>

                      <div className="rounded-2xl bg-white border border-[#E2E8F0] px-3 py-2">
                        <span className="text-[10px] font-bold text-[#64748B] block">
                          مجموع تراکنش‌ها
                        </span>
                        <p className="font-extrabold text-[#8B5CF6] mt-0.5 tabular-nums">
                          {formatPriceToman(r.totalSpentToman)}
                        </p>
                      </div>

                      <div className="rounded-2xl bg-white border border-[#E2E8F0] px-3 py-2">
                        <span className="text-[10px] font-bold text-[#64748B] block">
                          آخرین مراجعه
                        </span>
                        <p className="font-extrabold text-[#061138] mt-0.5 tabular-nums">
                          {r.lastVisitJalali || 'ثبت نشده'}
                        </p>
                      </div>
                    </div>

                    {r.notes ? (
                      <div className="rounded-2xl bg-white border border-[#E2E8F0] px-3 py-2 text-xs">
                        <span className="text-[10px] font-bold text-[#64748B] block">
                          یادداشت پرونده
                        </span>
                        <p className="text-[#334155] font-medium mt-0.5 leading-relaxed">
                          {r.notes}
                        </p>
                      </div>
                    ) : null}

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={Boolean(r.isBlocked)}
                        title={
                          r.isBlocked
                            ? 'این مشتری مسدود شده است؛ ابتدا رفع مسدودیت کنید'
                            : undefined
                        }
                        onClick={() => openManualBookingForCustomer(r)}
                      >
                        <CalendarPlus className="w-3.5 h-3.5" />
                        <span>{r.isBlocked ? 'مسدود (ثبت نوبت غیرفعال)' : 'ثبت نوبت'}</span>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setCustomerModalTab('overview');
                          setSelectedCustomer(r);
                          setQuickSmsText(
                            `سلام ${r.fullName} عزیز، از همراهی شما با ${currentBiz?.name || 'سالن زیبایی ما'} سپاسگزاریم. برای رزرو نوبت بعدی در خدمتتان هستیم.`
                          );
                        }}
                      >
                        پرونده و پیامک
                      </Button>
                      <button
                        type="button"
                        data-testid={`toggle-block-customer-${r.id}`}
                        onClick={() => handleToggleBlockCustomer(r)}
                        title={
                          r.isBlocked
                            ? 'رفع مسدودیت و باز کردن امکان رزرو آنلاین'
                            : 'مسدودسازی شماره مشتری از رزرو آنلاین'
                        }
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-extrabold cursor-pointer transition-colors ${
                          r.isBlocked
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                        }`}
                      >
                        <Ban className="w-3.5 h-3.5" />
                        <span>{r.isBlocked ? 'رفع مسدودیت' : 'مسدود کردن'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditSingleModal(r)}
                        title="ویرایش مشخصات و یادداشت مشتری"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>ویرایش</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          deleteCustomer(r.id, r.phone || r.phoneMasked)
                        }
                        title="حذف پرونده مشتری"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-rose-200 bg-white text-xs font-bold text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>حذف</span>
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      {/* بخش پشتیبان‌گیری و خروجی لیست مشتریان (انتقال‌یافته به انتهای صفحه برای خلوت ماندن بالای پنل) */}
      {mergedBusinessCustomers.length > 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-[#64748B]">
            پشتیبان‌گیری و خروجی ({toPersianDigits(mergedBusinessCustomers.length)} مشتری)
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleExportCustomersCsv}
              className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#BFDBFE] bg-white px-2.5 py-1.5 text-[11px] font-extrabold text-[#0057FF] hover:bg-[#EFF6FF] transition cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>خروجی اکسل</span>
            </button>
            <button
              type="button"
              onClick={() => void handleCopyAllCustomerPhones()}
              className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-[11px] font-extrabold text-[#061138] hover:border-[#0057FF] hover:text-[#0057FF] transition cursor-pointer whitespace-nowrap"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>کپی شماره‌ها</span>
            </button>
          </div>
        </div>
      ) : null}

      {/* دکمه شناور پایین سمت چپ (همراه با اسکرول) شامل ۲ گزینه: مخاطبین گوشی و مشتری جدید */}
      <div
        ref={addMenuContainerRef}
        className="fixed left-4 bottom-[86px] lg:left-6 lg:bottom-6 z-40"
      >
        {isAddMenuOpen ? (
          <div
            role="menu"
            aria-label="گزینه‌های افزودن مشتری"
            className="absolute left-0 bottom-full mb-2.5 w-52 rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl p-1.5 space-y-0.5"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setIsAddMenuOpen(false);
                openAddSingleModal();
              }}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl text-right text-xs font-extrabold text-[#061138] hover:bg-[#F8FAFC] flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#0057FF] shrink-0" />
              <span>مشتری جدید</span>
            </button>
            <button
              type="button"
              role="menuitem"
              disabled={isPickingContacts}
              onClick={() => void handleQuickAddFromPhoneContacts()}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl text-right text-xs font-extrabold text-[#061138] hover:bg-[#FAF8FF] flex items-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
            >
              <BookUser className="w-4 h-4 text-[#6D28D9] shrink-0" />
              <span>
                {isPickingContacts ? 'در حال باز کردن...' : 'مخاطبین گوشی'}
              </span>
            </button>
          </div>
        ) : null}

        <button
          type="button"
          aria-label="افزودن مشتری"
          aria-expanded={isAddMenuOpen}
          aria-haspopup="menu"
          title="افزودن مشتری"
          onClick={() => setIsAddMenuOpen((prev) => !prev)}
          className="w-12 h-12 rounded-2xl bg-[#0057FF] text-white shadow-[0_12px_28px_-6px_rgba(0,87,255,0.55)] hover:bg-[#0046CC] active:scale-95 transition-all flex items-center justify-center cursor-pointer"
        >
          {isAddMenuOpen ? (
            <X className="w-5 h-5" />
          ) : (
            <UserPlus className="w-5 h-5" />
          )}
        </button>
      </div>

      {/* مودال ۱: افزودن / ویرایش مشتری (در حالت افزودن دارای ۲ تب: مشتری جدید و افزودن گروهی کپی و جای‌گذاری) */}
      <Modal
        isOpen={isSingleModalOpen}
        onClose={() => setIsSingleModalOpen(false)}
        title={editingCustomerId ? 'ویرایش پرونده مشتری' : 'افزودن مشتری جدید'}
      >
        {!editingCustomerId ? (
          <div
            className="grid grid-cols-2 gap-1 rounded-2xl bg-[#F4F0FC] border border-[#E6E0F5] p-1 mb-4"
            role="tablist"
            aria-label="نحوه افزودن مشتری"
          >
            <button
              type="button"
              role="tab"
              aria-selected={addModalTab === 'SINGLE'}
              onClick={() => setAddModalTab('SINGLE')}
              className={`rounded-xl py-2 px-2 text-xs font-extrabold transition-all cursor-pointer ${
                addModalTab === 'SINGLE'
                  ? 'bg-white text-[#1E1433] shadow-xs'
                  : 'text-[#6E5C8A] hover:text-[#1E1433]'
              }`}
            >
              مشتری جدید
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={addModalTab === 'PASTE'}
              onClick={() => setAddModalTab('PASTE')}
              className={`rounded-xl py-2 px-2 text-xs font-extrabold transition-all cursor-pointer ${
                addModalTab === 'PASTE'
                  ? 'bg-white text-[#1E1433] shadow-xs'
                  : 'text-[#6E5C8A] hover:text-[#1E1433]'
              }`}
            >
              افزودن گروهی
            </button>
          </div>
        ) : null}

        {!editingCustomerId && addModalTab === 'PASTE' ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="bulk-paste-input"
                  className="text-xs font-extrabold text-[#1E1433]"
                >
                  کپی و جای‌گذاری لیست (هر نفر در یک خط)
                </label>
                <ClickPopover
                  iconOnly
                  tone="blue"
                  title="نمونه فرمت قابل قبول"
                >
                  <p className="mb-1.5">
                    لیست نام و شماره موبایل را اینجا جای‌گذاری کنید؛ نام و شماره خودکار جدا می‌شوند:
                  </p>
                  <pre
                    dir="rtl"
                    className="rounded-xl bg-[#FAF8FF] border border-[#E6E0F5] p-2 text-[11px] font-mono text-[#4C3B69] leading-5"
                  >
                    {`سارا احمدی - 09131112233\nمریم رضایی، 09132223344\nنازنین کریمی 09123334455`}
                  </pre>
                </ClickPopover>
              </div>
              <span className="text-[11px] font-extrabold text-[#059669] tabular-nums shrink-0">
                {toPersianDigits(parsedPasteItems.length)} شناسایی شد
              </span>
            </div>

            <Textarea
              id="bulk-paste-input"
              rows={6}
              value={bulkPasteText}
              onChange={(e) => setBulkPasteText(e.target.value)}
              placeholder={`سارا احمدی - 09131112233\nمریم رضایی - 09132223344\nنازنین کریمی 09123334455`}
            />

            <div className="grid grid-cols-[auto_1fr] sm:flex sm:items-center sm:justify-end gap-2 pt-3 border-t border-[#F0EBF9]">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setIsSingleModalOpen(false)}
              >
                انصراف
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={parsedPasteItems.length === 0}
                onClick={handlePasteBulkSubmit}
              >
                <Check className="w-4 h-4" />
                <span>
                  ثبت گروهی ({toPersianDigits(parsedPasteItems.length)} نفر)
                </span>
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSaveSingleCustomer} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField id="single-cust-name" label="نام مشتری" required>
                <Input
                  id="single-cust-name"
                  value={formFullName}
                  onChange={(e) => setFormFullName(e.target.value)}
                  placeholder="مثلاً: سارا محمدی"
                  required
                />
              </FormField>

              <FormField
                id="single-cust-phone"
                label={
                  formPhone.length > 0 && formPhone.length < 11
                    ? `شماره موبایل (${toPersianDigits(formPhone.length)}/۱۱)`
                    : 'شماره موبایل'
                }
                required
              >
                <Input
                  id="single-cust-phone"
                  dir="ltr"
                  inputMode="tel"
                  value={formPhone}
                  onChange={(e) =>
                    setFormPhone(normalizeIranMobileInput(e.target.value))
                  }
                  placeholder="09131234567"
                  maxLength={11}
                  required
                />
              </FormField>
            </div>

            <FormField id="single-cust-service" label="خدمت محبوب (اختیاری)">
              <Input
                id="single-cust-service"
                value={formFavoriteService}
                onChange={(e) => setFormFavoriteService(e.target.value)}
                placeholder="مثلاً: رنگ و مش، فیشیال، کاشت ناخن..."
              />
              {bizServices.length > 0 ? (
                <div className="mt-2 flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                  {bizServices.slice(0, 6).map((srv) => {
                    const isSelected = formFavoriteService === srv.title;
                    return (
                      <button
                        key={srv.id}
                        type="button"
                        onClick={() =>
                          setFormFavoriteService(isSelected ? '' : srv.title)
                        }
                        className={`rounded-xl border px-2.5 py-1 text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                          isSelected
                            ? 'border-[#6D28D9] bg-[#FAF8FF] text-[#5B21B6]'
                            : 'border-[#E6E0F5] bg-white text-[#4C3B69] hover:border-[#C4B5FD]'
                        }`}
                      >
                        {srv.title}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </FormField>

            {/* بخش کشویی جزئیات تکمیلی (سابقه و یادداشت) تا فرم اولیه خلوت بماند */}
            <div className="rounded-2xl border border-[#EDE8F8] bg-[#FCFBFF]">
              <button
                type="button"
                data-single-extra-toggle="true"
                aria-expanded={showSingleExtraFields}
                onClick={() => setShowSingleExtraFields((prev) => !prev)}
                className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-right cursor-pointer"
              >
                <span className="text-xs font-extrabold text-[#4C3B69]">
                  جزئیات تکمیلی (سابقه مراجعه و یادداشت پرونده)
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-[#8B7AA8] shrink-0 transition-transform duration-200 ${
                    showSingleExtraFields ? 'rotate-180 text-[#6D28D9]' : ''
                  }`}
                />
              </button>

              {showSingleExtraFields ? (
                <div className="px-3.5 pb-3.5 pt-2 border-t border-[#F0EBF9] space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <FormField id="single-cust-visits" label="تعداد مراجعات">
                      <Input
                        id="single-cust-visits"
                        type="number"
                        min={0}
                        value={formTotalVisits}
                        onChange={(e) => setFormTotalVisits(e.target.value)}
                      />
                    </FormField>

                    <FormField
                      id="single-cust-spent"
                      label="مجموع پرداختی (تومان)"
                    >
                      <Input
                        id="single-cust-spent"
                        type="number"
                        min={0}
                        step={50000}
                        value={formTotalSpent}
                        onChange={(e) => setFormTotalSpent(e.target.value)}
                      />
                    </FormField>
                  </div>

                  <FormField id="single-cust-notes" label="یادداشت پرونده">
                    <Textarea
                      id="single-cust-notes"
                      rows={2}
                      value={formNotes}
                      onChange={(e) => setFormNotes(e.target.value)}
                      placeholder="فرمول رنگ، حساسیت پوستی یا سلیقه مشتری..."
                    />
                  </FormField>
                </div>
              ) : null}
            </div>

            <div className="grid grid-cols-[auto_1fr] sm:flex sm:items-center sm:justify-end gap-2 pt-3 border-t border-[#F0EBF9]">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setIsSingleModalOpen(false)}
              >
                انصراف
              </Button>
              <Button type="submit" variant="primary" size="sm">
                <Check className="w-4 h-4" />
                <span>{editingCustomerId ? 'ذخیره تغییرات' : 'ثبت مشتری'}</span>
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* مودال پشتیبان مخاطبین گوشی (.vcf) ویژه مرورگرهایی که دسترسی مستقیم به دفترچه تلفن را مسدود می‌کنند (مثل آیفون/دسکتاپ) */}
      <Modal
        isOpen={isContactsFallbackModalOpen}
        onClose={() => setIsContactsFallbackModalOpen(false)}
        title="مخاطبین گوشی"
      >
        <div className="space-y-4">
          <input
            ref={bulkVcfInputRef}
            type="file"
            accept=".vcf,text/vcard"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              void handleVcfFileImport(f);
            }}
          />

          <div className="rounded-2xl border border-[#DDD6FE] bg-[#FAF8FF] p-3.5 space-y-2.5">
            <Button
              type="button"
              variant="primary"
              size="sm"
              className="min-h-[42px] w-full sm:w-auto"
              onClick={() => bulkVcfInputRef.current?.click()}
            >
              <Upload className="w-4 h-4" />
              <span>انتخاب فایل مخاطبین (.vcf)</span>
            </Button>
            <p className="text-[11px] font-medium text-[#6E5C8A] leading-relaxed">
              در مرورگرهای موبایل اندروید (Chrome/Edge) دسترسی مستقیم به دفترچه تلفن فعال است؛ در آیفون یا کامپیوتر می‌توانید فایل مخاطبین (.vcf) را انتخاب کنید.
            </p>
            {contactsImportInfo ? (
              <p className="text-[11px] font-extrabold text-[#5B21B6]">
                {contactsImportInfo}
              </p>
            ) : null}
          </div>

          {importedContacts.length > 0 ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="relative flex-1 min-w-[160px]">
                  <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={contactsSearchQuery}
                    onChange={(e) => setContactsSearchQuery(e.target.value)}
                    placeholder="جستجو بین مخاطبین..."
                    className="w-full h-9 rounded-xl border border-[#E6E0F5] bg-white pr-8 pl-3 text-xs text-[#1E1433] focus:border-[#6D28D9] focus:outline-none"
                  />
                </div>
                <div className="flex items-center gap-2 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedContactPhones(
                        importedContacts
                          .filter((c) => !c.isDuplicate)
                          .map((c) => c.phone)
                      )
                    }
                    className="text-[#6D28D9] hover:underline cursor-pointer"
                  >
                    انتخاب جدیدها
                  </button>
                  <span className="text-[#CBD5E1]">·</span>
                  <button
                    type="button"
                    onClick={() => setSelectedContactPhones([])}
                    className="text-[#64748B] hover:underline cursor-pointer"
                  >
                    لغو انتخاب
                  </button>
                </div>
              </div>

              <div className="max-h-60 overflow-y-auto divide-y divide-[#F1ECF9] rounded-2xl border border-[#E6E0F5] bg-white">
                {filteredImportedContacts.map((contact) => {
                  const isChecked = selectedContactPhones.includes(
                    contact.phone
                  );
                  return (
                    <label
                      key={contact.phone}
                      className="flex items-center justify-between gap-2 px-3 py-2.5 hover:bg-[#FAF8FF] cursor-pointer min-h-[44px]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() =>
                            setSelectedContactPhones((prev) =>
                              isChecked
                                ? prev.filter((p) => p !== contact.phone)
                                : [...prev, contact.phone]
                            )
                          }
                          className="w-4 h-4 accent-[#6D28D9] rounded"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-[#1E1433] truncate">
                            {contact.fullName}
                          </div>
                          {contact.isDuplicate ? (
                            <div className="text-[10px] font-bold text-amber-700">
                              ثبت‌شده قبلی در لیست مشتریان
                            </div>
                          ) : null}
                        </div>
                      </div>
                      <span
                        dir="ltr"
                        className="text-[11px] font-semibold text-[#64748B] tabular-nums shrink-0"
                      >
                        {contact.phone}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="grid grid-cols-[auto_1fr] sm:flex sm:items-center sm:justify-end gap-2 pt-3 border-t border-[#F0EBF9]">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setIsContactsFallbackModalOpen(false)}
            >
              بستن
            </Button>
            {importedContacts.length > 0 ? (
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={selectedContactsToImport.length === 0}
                onClick={handleVcfContactsSubmit}
              >
                <Check className="w-4 h-4" />
                <span>
                  افزودن ({toPersianDigits(selectedContactsToImport.length)} نفر)
                </span>
              </Button>
            ) : null}
          </div>
        </div>
      </Modal>

      {/* مودال ۳: مشاهده پرونده کامل، سوابق و ارسال پیامک مستقیم (طراحی خلوت و تب‌بندی‌شده) */}
      <Modal
        isOpen={Boolean(selectedCustomer)}
        onClose={() => setSelectedCustomer(null)}
        title={selectedCustomer?.fullName ?? 'پرونده مشتری'}
      >
        {selectedCustomer ? (() => {
          const customerPhone11 = normalizeIranPhone11(selectedCustomer.phone || '');
          const customerAppointments = appointments.filter((a) => {
            if (currentBiz && a.businessId !== currentBiz.id && a.businessId !== currentBiz.slug) {
              return false;
            }
            const aptPhone11 = normalizeIranPhone11(a.customerPhone || '');
            if (customerPhone11 && aptPhone11 && customerPhone11 === aptPhone11) {
              return true;
            }
            return a.customerName.trim() === selectedCustomer.fullName.trim();
          });

          const displayPhone = selectedCustomer.phone
            ? toPersianDigits(selectedCustomer.phone)
            : selectedCustomer.phoneMasked;

          const smsPresets = [
            {
              id: 'thanks',
              label: 'تشکر از مراجعه',
              text: `سلام ${selectedCustomer.fullName} عزیز، از همراهی شما با ${currentBiz?.name || 'سالن زیبایی ما'} سپاسگزاریم. برای رزرو نوبت بعدی در خدمتتان هستیم.`,
            },
            {
              id: 'reminder',
              label: 'یادآوری ترمیم',
              text: `سلام ${selectedCustomer.fullName} عزیز، وقت ترمیم ${selectedCustomer.favoriteService || 'خدمات'} شما نزدیک است. برای هماهنگی نوبت در ${currentBiz?.name || 'سالن ما'} می‌توانید آنلاین رزرو کنید.`,
            },
            {
              id: 'gift',
              label: 'هدیه وفاداری',
              text: `سلام ${selectedCustomer.fullName} عزیز، به پاس همراهی شما یک پیشنهاد ویژه برای نوبت بعدی در ${currentBiz?.name || 'سالن ما'} برایتان در نظر گرفته‌ایم.`,
            },
          ];

          return (
            <div className="space-y-4">
              {/* نوار خلاصه هویت مشتری و دسترسی سریع ویرایش */}
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar
                    name={selectedCustomer.fullName}
                    size="sm"
                    tone="slate"
                    showPhoto={false}
                    fallbackIcon="user"
                  />
                  <div className="min-w-0">
                    <span
                      dir="ltr"
                      className="text-xs sm:text-sm font-mono font-extrabold text-[#061138] tabular-nums block text-right"
                    >
                      {displayPhone}
                    </span>
                    {selectedCustomer.favoriteService ? (
                      <p className="text-[11px] text-[#64748B] truncate mt-0.5">
                        {selectedCustomer.favoriteService}
                      </p>
                    ) : null}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const target = selectedCustomer;
                      setSelectedCustomer(null);
                      openManualBookingForCustomer(target);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-1.5 text-xs font-extrabold text-[#0057FF] hover:bg-[#0057FF] hover:text-white transition-colors cursor-pointer shrink-0"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" />
                    <span>ثبت نوبت</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditSingleModal(selectedCustomer)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-bold text-[#334155] hover:border-[#0057FF] hover:text-[#0057FF] transition-colors cursor-pointer shrink-0"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>ویرایش</span>
                  </button>
                </div>
              </div>

              {/* نوار تب‌های خلوت: پرونده و سوابق / ارسال پیامک */}
              <div className="grid grid-cols-2 gap-1 rounded-2xl bg-[#F1F5F9] p-1">
                <button
                  type="button"
                  onClick={() => setCustomerModalTab('overview')}
                  className={`rounded-xl py-2 text-xs font-extrabold transition-all cursor-pointer ${
                    customerModalTab === 'overview'
                      ? 'bg-white text-[#061138] shadow-xs'
                      : 'text-[#64748B] hover:text-[#061138]'
                  }`}
                >
                  خلاصه و سوابق ({toPersianDigits(customerAppointments.length)})
                </button>
                <button
                  type="button"
                  onClick={() => setCustomerModalTab('sms')}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition-all cursor-pointer ${
                    customerModalTab === 'sms'
                      ? 'bg-white text-[#0057FF] shadow-xs'
                      : 'text-[#64748B] hover:text-[#061138]'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>ارسال پیامک</span>
                </button>
              </div>

              {customerModalTab === 'overview' ? (
                <div className="space-y-4">
                  {/* ۳ شاخص کلیدی در یک ردیف آرام و خوانا */}
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-2xl border border-[#E2E8F0] bg-white px-2 py-2.5">
                      <span className="text-[10px] font-bold text-[#64748B] block">
                        تعداد مراجعات
                      </span>
                      <p className="text-sm font-black text-[#061138] tabular-nums mt-1">
                        {toPersianDigits(selectedCustomer.totalVisits)}
                      </p>
                      <span className="text-[10px] font-bold text-[#64748B] block">
                        مراجعه
                      </span>
                    </div>
                    <div className="rounded-2xl border border-[#E2E8F0] bg-white px-2 py-2.5">
                      <span className="text-[10px] font-bold text-[#64748B] block">
                        مجموع پرداختی
                      </span>
                      <p className="text-xs sm:text-sm font-black text-[#0057FF] tabular-nums mt-1 whitespace-nowrap">
                        {toPersianDigits(
                          Math.round(
                            Number(selectedCustomer.totalSpentToman) || 0
                          ).toLocaleString('en-US')
                        )}
                      </p>
                      <span className="text-[10px] font-bold text-[#64748B] block">
                        تومان
                      </span>
                    </div>
                    <div className="rounded-2xl border border-[#E2E8F0] bg-white px-2 py-2.5 flex flex-col justify-between">
                      <span className="text-[10px] font-bold text-[#64748B] block">
                        آخرین مراجعه
                      </span>
                      <p className="text-[11px] sm:text-xs font-extrabold text-[#061138] tabular-nums my-auto pt-1 whitespace-nowrap">
                        {selectedCustomer.lastVisitJalali || 'ثبت نشده'}
                      </p>
                    </div>
                  </div>

                  {/* یادداشت تخصصی (فقط در صورت وجود متن نمایش داده می‌شود) */}
                  {selectedCustomer.notes?.trim() ? (
                    <div className="rounded-2xl border border-[#E2E8F0] bg-[#FAF8FF] px-3.5 py-3 space-y-1">
                      <span className="text-[11px] font-bold text-[#64748B] block">
                        یادداشت پرونده
                      </span>
                      <p className="text-xs text-[#1E1B2E] leading-relaxed">
                        {selectedCustomer.notes}
                      </p>
                    </div>
                  ) : null}

                  {/* لیست جمع‌وجور سوابق نوبت‌ها */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-extrabold text-[#061138]">
                        سوابق نوبت‌ها
                      </h3>
                      {customerAppointments.length > 0 ? (
                        <span className="text-[11px] font-bold text-[#64748B] tabular-nums">
                          {toPersianDigits(customerAppointments.length)} نوبت
                        </span>
                      ) : null}
                    </div>

                    {customerAppointments.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 py-5 text-center text-xs text-[#64748B]">
                        هنوز نوبت آنلاینی برای این مشتری ثبت نشده است.
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-[#E2E8F0] bg-white divide-y divide-[#F1F5F9] max-h-56 overflow-y-auto">
                        {customerAppointments.map((apt) => (
                          <div
                            key={apt.id}
                            className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-bold text-[#061138] truncate">
                                {apt.serviceTitle}
                              </p>
                              <span className="text-[11px] text-[#64748B] tabular-nums">
                                {apt.dateJalali}
                                {apt.timeSlot ? ` · ساعت ${toPersianDigits(apt.timeSlot)}` : ''}
                              </span>
                            </div>
                            <div className="text-left shrink-0">
                              <span className="font-extrabold text-[#061138] tabular-nums block">
                                {formatPriceToman(apt.priceToman)}
                              </span>
                              {apt.discountCode && (apt.discountAmountToman ?? 0) > 0 ? (
                                <span className="text-[10px] font-bold text-emerald-700 block">
                                  کد {apt.discountCode} (-{formatPriceToman(apt.discountAmountToman!)})
                                </span>
                              ) : null}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                /* تب ارسال پیامک مستقیم با قالب‌های آماده */
                <div className="space-y-3">
                  {selectedCustomer.phone ? (
                    <>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {smsPresets.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => setQuickSmsText(preset.text)}
                            className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#0057FF] hover:bg-[#EFF6FF] hover:text-[#0057FF] px-2.5 py-1 text-[11px] font-bold text-[#475569] transition-colors cursor-pointer"
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>

                      <Textarea
                        id="quick-cust-sms"
                        rows={4}
                        value={quickSmsText}
                        onChange={(e) => setQuickSmsText(e.target.value)}
                        placeholder="متن پیامک برای مشتری را بنویسید..."
                      />

                      <p className="text-[11px] leading-5 text-[#64748B]">
                        پیامک خودکار پلتفرم فعلاً فعال نیست؛ متن را کپی کنید یا مستقیم از پیامک گوشی و واتساپ خودتان بفرستید.
                      </p>

                      {(() => {
                        const directLinks = buildOwnerShareMessageLinks(
                          selectedCustomer.phone,
                          quickSmsText
                        );
                        return (
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <span className="text-[11px] text-[#64748B] tabular-nums">
                              گیرنده: <strong dir="ltr">{displayPhone}</strong>
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={!quickSmsText.trim()}
                                onClick={() => {
                                  void navigator.clipboard
                                    ?.writeText(quickSmsText)
                                    .then(() => showToast('متن پیام کپی شد ✓'))
                                    .catch(() => showToast('امکان کپی خودکار وجود نداشت.', 'info'));
                                }}
                              >
                                <Copy className="w-3.5 h-3.5" />
                                <span>کپی متن</span>
                              </Button>
                              {directLinks.isValidMobile ? (
                                <>
                                  <a
                                    href={directLinks.smsHref}
                                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-full bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-extrabold transition-colors"
                                  >
                                    <MessageSquare className="w-3.5 h-3.5" />
                                    <span>پیامک گوشی</span>
                                  </a>
                                  <a
                                    href={directLinks.whatsappHref}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-full bg-[#059669] hover:bg-[#047857] text-white text-xs font-extrabold transition-colors"
                                  >
                                    <span>واتساپ</span>
                                  </a>
                                </>
                              ) : null}
                            </div>
                          </div>
                        );
                      })()}
                    </>
                  ) : (
                    <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 py-6 text-center text-xs text-[#64748B]">
                      شماره موبایل کاملی برای این مشتری ثبت نشده است. از دکمه «ویرایش» شماره را وارد کنید.
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })() : null}
      </Modal>

      {/* مودال ۴: ارسال پیامک هدفمند به دسته انتخابی باشگاه وفاداری (برنزی / نقره‌ای / طلایی) */}
      <Modal
        isOpen={isTierSmsModalOpen && Boolean(selectedLoyaltyTier)}
        onClose={() => setIsTierSmsModalOpen(false)}
        title={
          selectedLoyaltyTier
            ? `پیامک به ${LOYALTY_TIER_META[selectedLoyaltyTier].fullLabel}`
            : 'ارسال پیامک گروهی'
        }
      >
        {selectedLoyaltyTier ? (() => {
          const tierMeta = LOYALTY_TIER_META[selectedLoyaltyTier];
          const bizName = currentBiz?.name || 'سالن زیبایی ما';
          const tierCustomers = filterCustomersByLoyaltyTier(
            mergedBusinessCustomers,
            selectedLoyaltyTier
          );
          const recipientPhones = extractValidRecipientPhones(tierCustomers);
          const missingPhoneCount = Math.max(
            0,
            tierCustomers.length - recipientPhones.length
          );
          const cleanPhonesForCopy = extractUniqueValidPhonesForCopy(recipientPhones);

          return (
            <div className="space-y-4">
              {/* خلاصه گیرندگان برای کپی و ارسال دستی */}
              <div className="rounded-2xl border border-[#E6E0F5] bg-[#FAF8FF] p-3 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-extrabold text-[#061138]">
                    {tierMeta.emoji} شماره‌های آماده کپی:{' '}
                    <span className="text-[#0057FF] tabular-nums">
                      {toPersianDigits(cleanPhonesForCopy.length)} نفر
                    </span>
                  </span>
                </div>

                {tierCustomers.length > 0 ? (
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                    {tierCustomers.slice(0, 6).map((c) => (
                      <span
                        key={c.id}
                        className="shrink-0 rounded-lg bg-white border border-[#E2E8F0] px-2 py-0.5 text-[11px] font-bold text-[#334155]"
                      >
                        {c.fullName}
                      </span>
                    ))}
                    {tierCustomers.length > 6 ? (
                      <span className="shrink-0 text-[11px] font-bold text-[#64748B] tabular-nums">
                        +{toPersianDigits(tierCustomers.length - 6)} نفر دیگر
                      </span>
                    ) : null}
                  </div>
                ) : null}

                {missingPhoneCount > 0 ? (
                  <p className="text-[11px] text-[#64748B]">
                    {toPersianDigits(missingPhoneCount)} پرونده در این دسته شماره موبایل کامل ۱۱ رقمی ندارد.
                  </p>
                ) : null}

                <p className="text-[11px] leading-5 text-[#475569] pt-1 border-t border-[#E6E0F5]">
                  ارسال خودکار گروهی هنوز فعال نشده است؛ متن و شماره‌ها را کپی کنید و از گوشی یا پنل پیامکی خودتان ارسال نمایید.
                </p>
              </div>

              {cleanPhonesForCopy.length > 0 ? (
                <>
                  {/* قالب‌های آماده متناسب با سطح وفاداری */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-bold text-[#64748B] block">
                      متن‌های پیشنهادی سطح {tierMeta.shortLabel}
                    </span>
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                      {tierMeta.presets.map((preset) => {
                        const presetText = preset.buildText(bizName);
                        const isSelected = tierSmsText.trim() === presetText.trim();
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => setTierSmsText(presetText)}
                            className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                              isSelected
                                ? 'border-[#0057FF] bg-[#EFF6FF] text-[#0057FF]'
                                : 'border-[#E2E8F0] bg-white text-[#334155] hover:border-[#0057FF] hover:text-[#0057FF]'
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="tier-bulk-sms-text"
                        className="text-xs font-extrabold text-[#061138]"
                      >
                        متن پیام
                      </label>
                      <span className="text-[11px] font-bold text-[#64748B] tabular-nums">
                        {toPersianDigits(tierSmsText.length)} کاراکتر
                      </span>
                    </div>
                    <Textarea
                      id="tier-bulk-sms-text"
                      rows={4}
                      value={tierSmsText}
                      onChange={(e) => setTierSmsText(e.target.value)}
                      placeholder={`متن پیام برای ${tierMeta.fullLabel} را بنویسید...`}
                    />
                  </div>
                </>
              ) : (
                <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 py-5 text-center text-xs text-[#64748B]">
                  هیچ مشتری با شماره موبایل کامل ۱۱ رقمی در دسته {tierMeta.shortLabel} ثبت نشده است.
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-[#F0EBF9]">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsTierSmsModalOpen(false)}
                >
                  بستن
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={cleanPhonesForCopy.length === 0}
                  onClick={() => {
                    void navigator.clipboard
                      ?.writeText(cleanPhonesForCopy.join('\n'))
                      .then(() =>
                        showToast(
                          `${toPersianDigits(cleanPhonesForCopy.length)} شماره موبایل کپی شد ✓`
                        )
                      )
                      .catch(() => showToast('امکان کپی خودکار وجود نداشت.', 'info'));
                  }}
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>کپی شماره‌ها ({toPersianDigits(cleanPhonesForCopy.length)})</span>
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={!tierSmsText.trim()}
                  onClick={() => {
                    void navigator.clipboard
                      ?.writeText(tierSmsText)
                      .then(() => showToast('متن پیام کپی شد ✓'))
                      .catch(() => showToast('امکان کپی خودکار وجود نداشت.', 'info'));
                  }}
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>کپی متن پیام</span>
                </Button>
              </div>
            </div>
          );
        })() : null}
      </Modal>

      <ManualAppointmentModal
        isOpen={Boolean(manualBookingCustomerPrefill)}
        onClose={() => setManualBookingCustomerPrefill(null)}
        business={currentBiz}
        services={bizServices}
        specialists={bizSpecialistsList}
        customers={mergedBusinessCustomers}
        appointments={bizAppointmentsList}
        prefill={manualBookingCustomerPrefill}
        onCreateManualAppointment={createManualAppointment}
      />
    </div>
  );
};

/** ۷. گالری نمونه کارها و استوری‌های ویژه VIP (/app/gallery) */
export const BusinessGalleryPage: React.FC = () => {
  const {
    currentBusiness,
    appointments,
    services,
    activePlanId,
    gallery,
    addGalleryItem,
    removeGalleryItem,
    businessStories,
    addBusinessStory,
    deleteBusinessStory,
    showToast,
  } = usePrototypeData();
  const currentBiz = currentBusiness;
  const [title, setTitle] = useState('');
  const [categoryLabel, setCategoryLabel] = useState('پوست و فیشیال');
  const [galleryImageUrl, setGalleryImageUrl] = useState('');
  const [galleryImageSizeKb, setGalleryImageSizeKb] = useState<
    number | undefined
  >(undefined);

  // استیت‌های فرم انتشار استوری (فقط برای پلن‌های مجاز حرفه‌ای و VIP)
  const [storyTitle, setStoryTitle] = useState('');
  const [storyBadge, setStoryBadge] = useState('نوبت خالی امروز');
  const [storyCaption, setStoryCaption] = useState('');
  const [storyImageUrl, setStoryImageUrl] = useState(DEFAULT_STORY_COVER_URL);
  const [storyLinkedServiceId, setStoryLinkedServiceId] = useState('');
  const [storyCtaLabel, setStoryCtaLabel] = useState(
    'رزرو آنلاین این پیشنهاد ←'
  );
  const [previewGalleryStoryIdx, setPreviewGalleryStoryIdx] = useState<
    number | null
  >(null);

  const quotaStatus = resolveBusinessSubscriptionQuotaStatus({
    business: currentBiz,
    appointments,
    activePlanId,
  });
  const canPublishStories = quotaStatus.canPublishStories;

  const bizServices = currentBiz
    ? services.filter((s) => s.businessId === currentBiz.id)
    : [];
  const bizStories = currentBiz
    ? businessStories.filter((st) => st.businessId === currentBiz.id)
    : [];
  const bizGallery = currentBiz
    ? gallery.filter((g) => g.businessId === currentBiz.id)
    : [];

  const handleAddRealPortfolioPhoto = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentBiz) {
      showToast('اطلاعات کسب‌وکار هنوز بارگذاری نشده است؛ لطفاً لحظه‌ای صبر کنید.', 'warning');
      return;
    }
    if (!galleryImageUrl) {
      showToast(
        'لطفاً ابتدا تصویر نمونه‌کار را انتخاب کرده و کادر آن را تایید کنید.',
        'warning'
      );
      return;
    }
    const cleanTitle = title.trim() || `${categoryLabel} — نمونه‌کار ${toPersianDigits(bizGallery.length + 1)}`;
    addGalleryItem({
      businessId: currentBiz.id,
      title: cleanTitle,
      categoryLabel,
      theme: 'violet',
      imageUrl: galleryImageUrl,
      compressedSizeKb: galleryImageSizeKb,
    });
    setTitle('');
    setGalleryImageUrl('');
    setGalleryImageSizeKb(undefined);
  };

  const handlePublishStory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentBiz) return;
    if (!canPublishStories) {
      showToast(
        'انتشار استوری بالای پروفایل مخصوص پلن‌های حرفه‌ای و VIP است.',
        'warning'
      );
      return;
    }
    if (!storyTitle.trim()) {
      showToast(
        'لطفاً عنوان کوتاه استوری (مثلاً تخفیف فیشیال یا نوبت خالی امروز) را وارد کنید.'
      );
      return;
    }
    addBusinessStory({
      businessId: currentBiz.id,
      title: storyTitle.trim(),
      badgeLabel: storyBadge,
      caption:
        storyCaption.trim() ||
        `${storyTitle.trim()} در ${currentBiz.name} — جهت رزرو آنلاین روی دکمه زیر کلیک کنید.`,
      imageUrl: storyImageUrl || DEFAULT_STORY_COVER_URL,
      ctaLabel: storyCtaLabel.trim() || 'رزرو آنلاین این پیشنهاد ←',
      linkedServiceId: storyLinkedServiceId || undefined,
    });
    setStoryTitle('');
    setStoryCaption('');
    setStoryImageUrl(DEFAULT_STORY_COVER_URL);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="کسب‌وکار · گالری نمونه‌کارها"
        title={canPublishStories ? 'گالری نمونه‌کارها و استوری پروفایل' : 'گالری نمونه‌کارهای پروفایل'}
        routePattern="/app/gallery"
        breadcrumbs={[
          { label: 'پنل کسب‌وکار', href: '/app' },
          { label: 'گالری نمونه‌کارها' },
        ]}
      />

      {/* بخش ۱: آپلود عکس واقعی در گالری نمونه‌کارهای پروفایل (کادر افقی ۱۶:۹ هماهنگ با اسلایدر) */}
      <Card className="border-2 border-[#0057FF]/25 bg-white space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm sm:text-base font-extrabold text-[#061138]">
              افزودن تصویر به گالری نمونه‌کارها
            </h2>
            <ClickPopover
              iconOnly
              title="نکات انتخاب عکس نمونه‌کار"
            >
              چون گالری نمونه‌کارها به صورت کاروسل عریض (۱۶:۹) نمایش داده می‌شود، ابزار ویرایشگر تصویر شما را دقیقاً در کادر ۱۶:۹ با امکان برش، زوم، چرخش ۹۰ درجه و قرینه‌سازی آماده می‌کند.
            </ClickPopover>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0] text-[11px] font-extrabold">
            {toPersianDigits(bizGallery.length)} تصویر ثبت‌شده
          </span>
        </div>

        <form onSubmit={handleAddRealPortfolioPhoto} className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-6">
              <ProfilePhotoUploader
                value={galleryImageUrl}
                businessName={currentBiz?.name}
                aspectRatio="16:9"
                shape="banner"
                label="تصویر نمونه‌کار (کادر ۱۶:۹ کاروسل)"
                helperText=""
                onChange={(url, sizeKb) => {
                  setGalleryImageUrl(url);
                  setGalleryImageSizeKb(sizeKb);
                }}
              />
            </div>

            <div className="lg:col-span-6 space-y-3.5">
              <FormField
                id="gal-title"
                label="عنوان نمونه‌کار"
                required
              >
                <Input
                  id="gal-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثلاً: بالیاژ و لایت مو / فیشیال VIP / ماساژ ریلکسی..."
                />
              </FormField>

              <FormField id="gal-cat" label="دسته‌بندی نمونه‌کار">
                <Select
                  id="gal-cat"
                  value={categoryLabel}
                  onChange={(e) => setCategoryLabel(e.target.value)}
                  options={[
                    { value: 'محیط سالن و دکوراسیون', label: 'محیط سالن و دکوراسیون' },
                    { value: 'پوست و فیشیال', label: 'پوست و فیشیال' },
                    { value: 'تزریق ژل، فیلر و بوتاکس', label: 'تزریق ژل، فیلر و بوتاکس' },
                    { value: 'جوانسازی، هایفو و مزوتراپی', label: 'جوانسازی، هایفو و مزوتراپی' },
                    { value: 'لیزر موهای زائد', label: 'لیزر موهای زائد' },
                    { value: 'کاشت مو و ابرو', label: 'کاشت مو و ابرو' },
                    { value: 'کوتاهی و استایل مو', label: 'کوتاهی و استایل مو' },
                    { value: 'مو و رنگ', label: 'مو، رنگ و بالیاژ' },
                    { value: 'کراتین، پروتئین و احیای مو', label: 'کراتین، پروتئین و احیای مو' },
                    { value: 'شینیون و بافت مو', label: 'شینیون و بافت مو' },
                    { value: 'اکستنشن مو', label: 'اکستنشن مو' },
                    { value: 'کاشت و طراحی ناخن', label: 'کاشت و طراحی ناخن' },
                    { value: 'مانیکور و پدیکور VIP', label: 'مانیکور و پدیکور VIP' },
                    { value: 'میکاپ و عروس', label: 'میکاپ و گریم عروس' },
                    { value: 'مژه و ابرو', label: 'مژه، ابرو و لیفت' },
                    { value: 'آرایش دائم و پیگمنتیشن', label: 'آرایش دائم، فیبروز و شیدینگ' },
                    { value: 'اصلاح صورت و وکس', label: 'اصلاح صورت و وکس' },
                    { value: 'ماساژ و مراقبت بدن', label: 'ماساژ، اسپا و مراقبت بدن' },
                    { value: 'پیرایش و استایل مردانه', label: 'پیرایش و استایل مردانه' },
                    { value: 'آنکادر ریش و گریم داماد', label: 'آنکادر ریش و گریم داماد' },
                    { value: 'سایر نمونه‌کارها', label: 'سایر نمونه‌کارها' },
                  ]}
                />
              </FormField>

              <div className="pt-1 flex items-center justify-end">
                <Button type="submit" variant="primary" disabled={!galleryImageUrl}>
                  <Plus className="w-4 h-4" />
                  <span>افزودن به گالری</span>
                </Button>
              </div>
            </div>
          </div>
        </form>

        {/* شبکه عکس‌های واقعی آپلودشده در گالری سالن (کادر ۱۶:۹ هماهنگ با اسلایدر پروفایل) */}
        <div className="pt-3 border-t border-[#E2E8F0]">
          {bizGallery.length === 0 ? (
            <EmptyState
              title="هنوز تصویری در گالری ثبت نشده است"
              description="اولین نمونه‌کار واقعی خود را از کادر بالا انتخاب، برش و منتشر کنید."
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {bizGallery.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] overflow-hidden flex flex-col justify-between shadow-2xs"
                >
                  <div className="relative aspect-video bg-[#E2E8F0] overflow-hidden">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <VisualMediaIllustration
                        theme={item.theme}
                        categoryLabel={item.categoryLabel}
                        title={item.title}
                        city={currentBiz?.city || 'اصفهان'}
                      />
                    )}
                    {item.compressedSizeKb ? (
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/70 text-[#10B981] text-[10px] font-extrabold">
                        WebP · {toPersianDigits(item.compressedSizeKb)} KB
                      </span>
                    ) : null}
                    <span className="absolute top-2 right-2 px-2.5 py-0.5 rounded-full bg-[#061138]/80 text-white text-[10px] font-bold">
                      {item.categoryLabel}
                    </span>
                  </div>
                  <div className="p-3 flex items-center justify-between gap-2 text-xs bg-white">
                    <p className="font-extrabold text-[#1E1B2E] truncate min-w-0">
                      {item.title}
                    </p>
                    <button
                      type="button"
                      onClick={() => removeGalleryItem(item.id)}
                      className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 font-extrabold text-[11px] cursor-pointer shrink-0"
                    >
                      حذف
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>

      {/* بخش ۲: مدیریت استوری و هایلایت بالای پروفایل (فقط برای پلن‌های مجاز حرفه‌ای و VIP) */}
      {canPublishStories ? (
        <Card
          id="story-publisher-section"
          className="border-2 border-[#8B5CF6]/35 bg-gradient-to-br from-[#FAF8FF] via-white to-[#FDF4FF] space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E0F5] pb-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-l from-[#061138] to-[#7C3AED] text-[#00E5FF] text-xs font-black">
                ✨ استوری و هایلایت بالای پروفایل
              </span>
              <ClickPopover
                iconOnly
                title="نحوه نمایش استوری در پروفایل شما"
              >
                استوری‌های شما در بالای صفحه پروفایل عمومی به صورت حلقه استوری (مشابه اینستاگرام) نمایش داده می‌شوند و مشتریان می‌توانند مستقیم روی دکمه رزرو آن کلیک کنند.
              </ClickPopover>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]">
              {quotaStatus.isFreeTrial ? 'باز در دوره هدیه ۷ روزه ✓' : 'فعال در پلن شما ✓'}
            </span>
          </div>

          <form onSubmit={handlePublishStory} className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div className="lg:col-span-5 space-y-3">
                <div className="space-y-1.5">
                  <span className="text-xs font-extrabold text-[#061138] block">
                    ۱. کاور آماده استوری (یا آپلود عکس دلخواه):
                  </span>
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {STORY_COVER_PRESETS.map((preset) => {
                      const isPicked = storyImageUrl === preset.url;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setStoryImageUrl(preset.url)}
                          className="flex flex-col items-center gap-1 shrink-0 cursor-pointer"
                        >
                          <div
                            className={`p-[2px] rounded-full ${
                              isPicked
                                ? 'bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF]'
                                : 'bg-[#E2E8F0]'
                            }`}
                          >
                            <div className="w-12 h-12 rounded-full p-[2px] bg-white">
                              <img
                                src={preset.url}
                                alt={preset.label}
                                className="w-full h-full rounded-full object-cover"
                              />
                            </div>
                          </div>
                          <span className="text-[10px] font-bold text-[#475569] max-w-[56px] truncate">
                            {preset.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <ProfilePhotoUploader
                  value={storyImageUrl}
                  businessName={currentBiz?.name}
                  aspectRatio="1:1"
                  label="تصویر اختصاصی استوری"
                  helperText=""
                  onChange={(url) =>
                    setStoryImageUrl(url || DEFAULT_STORY_COVER_URL)
                  }
                />
              </div>

              <div className="lg:col-span-7 space-y-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-extrabold text-[#061138] block">
                    ۲. انتخاب برچسب بالای استوری:
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      '🔥 نوبت خالی امروز',
                      '🎁 تخفیف ویژه امروز',
                      '✨ نمونه‌کار جدید VIP',
                      '💆‍♀️ پکیج ویژه فیشیال',
                      '⚡ پیشنهاد لحظه‌آخری',
                    ].map((b) => (
                      <button
                        key={b}
                        type="button"
                        onClick={() => setStoryBadge(b)}
                        className={`px-2.5 py-1 rounded-xl text-xs font-extrabold border cursor-pointer transition-all ${
                          storyBadge === b
                            ? 'bg-[#7C3AED] text-white border-[#7C3AED]'
                            : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#7C3AED]'
                        }`}
                      >
                        {b}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FormField
                    id="story-title"
                    label="۳. عنوان کوتاه زیر دایره استوری"
                    required
                  >
                    <Input
                      id="story-title"
                      value={storyTitle}
                      onChange={(e) => setStoryTitle(e.target.value)}
                      placeholder="مثلاً: ۲۰٪ تخفیف فیشیال فردا"
                    />
                  </FormField>

                  <FormField
                    id="story-service"
                    label="۴. اتصال دکمه رزرو استوری به خدمت"
                  >
                    <Select
                      id="story-service"
                      value={storyLinkedServiceId}
                      onChange={(e) => setStoryLinkedServiceId(e.target.value)}
                      options={[
                        {
                          value: '',
                          label: 'صفحه اصلی رزرو سالن (همه خدمات)',
                        },
                        ...bizServices.map((s) => ({
                          value: s.id,
                          label: `${s.title} (${formatServicePriceShort(s)})`,
                        })),
                      ]}
                    />
                  </FormField>
                </div>

                <FormField
                  id="story-caption"
                  label="۵. متن توضیحات داخل استوری برای مشتری"
                >
                  <Textarea
                    id="story-caption"
                    rows={2}
                    value={storyCaption}
                    onChange={(e) => setStoryCaption(e.target.value)}
                    placeholder="توضیح کوتاه درباره تخفیف، ظرفیت خالی یا جزئیات نمونه‌کار..."
                  />
                </FormField>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-[#475569] font-bold">متن دکمه رزرو:</span>
                    <input
                      type="text"
                      value={storyCtaLabel}
                      onChange={(e) => setStoryCtaLabel(e.target.value)}
                      className="rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-extrabold text-[#7C3AED]"
                    />
                  </div>
                  <Button type="submit" variant="primary" size="sm">
                    <Plus className="w-4 h-4" />
                    <span>انتشار استوری در بالای پروفایل</span>
                  </Button>
                </div>
              </div>
            </div>
          </form>

          {/* لیست استوری‌های فعال سالن به صورت دایره‌های اینستاگرامی قابل کلیک */}
          {bizStories.length > 0 ? (
            <div className="pt-3 border-t border-[#E6E0F5] space-y-3">
              <span className="text-xs font-extrabold text-[#1E1B2E] block">
                پیش‌نمایش استوری‌های فعال شما ({toPersianDigits(bizStories.length)} استوری · برای مشاهده یا حذف روی دایره‌ها کلیک کنید):
              </span>
              <div className="flex items-start gap-4 overflow-x-auto pb-1">
                {bizStories.map((st, idx) => (
                  <InstagramStoryCircle
                    key={st.id}
                    size="md"
                    title={st.title}
                    imageUrl={st.imageUrl}
                    fallbackAvatar={currentBiz?.avatarUrl || DEFAULT_STORY_COVER_URL}
                    onClick={() => setPreviewGalleryStoryIdx(idx)}
                  />
                ))}
              </div>
              {currentBiz ? (
                <InstagramStoryViewerModal
                  stories={bizStories}
                  activeIndex={previewGalleryStoryIdx}
                  onChangeIndex={setPreviewGalleryStoryIdx}
                  displayName={currentBiz.name}
                  avatarUrl={currentBiz.avatarUrl || DEFAULT_STORY_COVER_URL}
                  businessSlug={currentBiz.slug}
                  canDelete
                  onDeleteStory={deleteBusinessStory}
                />
              ) : null}
            </div>
          ) : null}
        </Card>
      ) : (
        <Card
          data-testid="story-upgrade-gate-card"
          className="border border-[#E2E8F0] bg-gradient-to-br from-[#F8FAFC] to-white space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-2xl bg-[#EEF2FF] text-[#4F46E5] flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </span>
              <div className="space-y-1">
                <h2 className="text-sm font-black text-[#061138]">
                  انتشار استوری بالای پروفایل در پلن‌های حرفه‌ای و VIP فعال است
                </h2>
                <p className="text-xs text-[#475569] leading-6">
                  {quotaStatus.isFreeTrial
                    ? 'مهلت دوره هدیه ۷ روزه شما به پایان رسیده است. برای انتشار استوری جدید و نمایش تخفیف‌های روز در بالای پروفایل، پلن حرفه‌ای یا VIP تهیه کنید.'
                    : 'در پکیج پایه (متخصص مستقل) انتشار استوری جدید قفل است. با ارتقا به پکیج حرفه‌ای (⭐) علاوه بر استوری، ظرفیت ۳ متخصص و ۱۳۰ نوبت ماهانه برای شما باز می‌شود.'}
                </p>
              </div>
            </div>
            <Link
              to="/app/subscription?tab=plans"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-extrabold transition-colors whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>ارتقا به پکیج حرفه‌ای ←</span>
            </Link>
          </div>

          {bizStories.length > 0 ? (
            <div className="pt-3 border-t border-[#E2E8F0] space-y-2.5">
              <span className="text-xs font-bold text-[#64748B] block">
                استوری‌های ثبت‌شده قبلی شما ({toPersianDigits(bizStories.length)} استوری — حفظ شده؛ جهت انتشار استوری جدید پلن را ارتقا دهید):
              </span>
              <div className="flex items-start gap-4 overflow-x-auto pb-1">
                {bizStories.map((st, idx) => (
                  <InstagramStoryCircle
                    key={st.id}
                    size="md"
                    title={st.title}
                    imageUrl={st.imageUrl}
                    fallbackAvatar={currentBiz?.avatarUrl || DEFAULT_STORY_COVER_URL}
                    onClick={() => setPreviewGalleryStoryIdx(idx)}
                  />
                ))}
              </div>
              {currentBiz ? (
                <InstagramStoryViewerModal
                  stories={bizStories}
                  activeIndex={previewGalleryStoryIdx}
                  onChangeIndex={setPreviewGalleryStoryIdx}
                  displayName={currentBiz.name}
                  avatarUrl={currentBiz.avatarUrl || DEFAULT_STORY_COVER_URL}
                  businessSlug={currentBiz.slug}
                  canDelete
                  onDeleteStory={deleteBusinessStory}
                />
              ) : null}
            </div>
          ) : null}
        </Card>
      )}
    </div>
  );
};

/** ۸. اطلاعات سالن (/app/profile) — فرم یکپارچه، خلوت و سریع مشخصات و نشانی سالن با انتقال خودکار به مرحله بعد */
export const BusinessProfileEditPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const cameFromDashboardSetup =
    searchParams.get('from') === 'setup' || searchParams.get('setup') === '1';
  const {
    authUser,
    currentBusiness,
    businesses,
    specialists,
    services,
    affiliations,
    updateBusinessProfile,
    updateSpecialist,
    updateOnboardingDraft,
    setAccountPassword,
    requestOtpLogin,
    resetPasswordWithOtp,
    showToast,
  } = usePrototypeData();
  const currentBiz = currentBusiness;

  const [activeProfileTab, setActiveProfileTab] = useState<'info' | 'security'>(
    () =>
      location.hash === '#security' || searchParams.get('tab') === 'security'
        ? 'security'
        : 'info'
  );

  const [name, setName] = useState(currentBiz?.name ?? '');
  const [profileSlug, setProfileSlug] = useState(currentBiz?.slug ?? '');
  const [businessType, setBusinessType] = useState<BusinessType>(
    currentBiz?.type ?? BusinessType.WomenSalon
  );
  const [selectedCategorySlugs, setSelectedCategorySlugs] = useState<string[]>(
    () =>
      currentBiz
        ? getBusinessAllCategorySlugs(currentBiz)
        : ['hair-color']
  );
  const [medicalLicenseNumber, setMedicalLicenseNumber] = useState(
    currentBiz?.medicalLicenseNumber ?? ''
  );
  const [avatarUrl, setAvatarUrl] = useState(
    () => sanitizeBusinessAvatarUrlPure(currentBiz?.avatarUrl) ?? ''
  );
  const [coverUrl, setCoverUrl] = useState(currentBiz?.coverUrl ?? '');
  const [targetGender, setTargetGender] = useState<'FEMALE' | 'MALE' | 'BOTH'>(
    currentBiz?.targetGender ?? 'FEMALE'
  );
  const [instagramHandle, setInstagramHandle] = useState(
    currentBiz?.instagramHandle ?? ''
  );
  const [address, setAddress] = useState(currentBiz?.address ?? '');
  const [neighborhood, setNeighborhood] = useState(
    currentBiz?.neighborhood ?? ''
  );
  const [mapLat, setMapLat] = useState<number>(currentBiz?.mapLat ?? 32.6288);
  const [mapLng, setMapLng] = useState<number>(currentBiz?.mapLng ?? 51.6621);
  const [shortDesc, setShortDesc] = useState(
    currentBiz?.shortDescription ?? ''
  );
  const [savedNotice, setSavedNotice] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [stepValidationError, setStepValidationError] = useState('');
  const [customLineInput, setCustomLineInput] = useState('');
  const [showInactiveLines, setShowInactiveLines] = useState(false);
  const [isDownloadingPoster, setIsDownloadingPoster] = useState(false);

  const posterEntityLabel = getBusinessTypeDisplayLabel(businessType);

  const existingSlugs = useMemo(
    () => businesses.map((b) => b.slug).filter(Boolean),
    [businesses]
  );

  const slugCheck = useMemo(
    () =>
      checkBusinessSlugAvailability(
        profileSlug,
        existingSlugs,
        currentBiz?.slug
      ),
    [profileSlug, existingSlugs, currentBiz?.slug]
  );

  const isSlugChanged = useMemo(() => {
    const currentNormalized = sanitizeBusinessSlugInput(currentBiz?.slug || '');
    const nextNormalized = sanitizeBusinessSlugInput(profileSlug);
    return Boolean(currentNormalized && nextNormalized !== currentNormalized);
  }, [currentBiz?.slug, profileSlug]);

  const toggleProfileServiceLine = (slug: string) => {
    const isSelected = selectedCategorySlugs.some((item) =>
      areServiceLineSlugsEquivalent(item, slug)
    );
    if (isSelected) {
      if (selectedCategorySlugs.length <= 1) {
        showToast('حداقل یک لاین خدماتی باید فعال بماند.', 'warning');
        return;
      }
      setSelectedCategorySlugs((prev) =>
        prev.filter((item) => !areServiceLineSlugsEquivalent(item, slug))
      );
      return;
    }
    setSelectedCategorySlugs((prev) => [...prev, slug]);
  };

  const handleAddProfileCustomLine = () => {
    const slug = createCustomServiceLineSlug(customLineInput);
    if (!slug) {
      showToast('نام لاین دلخواه باید حداقل ۲ حرف باشد.', 'warning');
      return;
    }
    setSelectedCategorySlugs((prev) =>
      prev.some((item) => areServiceLineSlugsEquivalent(item, slug))
        ? prev
        : [...prev, slug]
    );
    setCustomLineInput('');
  };

  const [securityTab, setSecurityTab] = useState<'set' | 'reset'>('set');
  const [fixedPassword, setFixedPassword] = useState('');
  const [isSavingPass, setIsSavingPass] = useState(false);
  const [resetPhone, setResetPhone] = useState(authUser?.phone || '');
  const [resetOtpCode, setResetOtpCode] = useState('');
  const [resetNewPass, setResetNewPass] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [isResettingPass, setIsResettingPass] = useState(false);

  const handleSetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fixedPassword.trim() || fixedPassword.trim().length < 6) {
      showToast(
        'لطفاً رمز عبور ثابت جدید (حداقل ۶ کاراکتر) را وارد کنید.',
        'warning'
      );
      return;
    }
    setIsSavingPass(true);
    try {
      const ok = await setAccountPassword(fixedPassword);
      if (ok) {
        setFixedPassword('');
      }
    } finally {
      setIsSavingPass(false);
    }
  };

  const handleSendResetOtp = async () => {
    const clean = normalizeIranMobileInput(resetPhone || authUser?.phone || '');
    if (!isValidIranMobile(clean)) {
      showToast('شماره موبایل ۱۱ رقمی معتبر وارد کنید.');
      return;
    }
    setIsResettingPass(true);
    try {
      await requestOtpLogin(clean);
      setResetPhone(clean);
      setOtpSent(true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در ارسال کد تایید.');
    } finally {
      setIsResettingPass(false);
    }
  };

  const handleResetWithOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = normalizeIranMobileInput(resetPhone || authUser?.phone || '');
    const cleanCode = toEnglishDigitsClient(resetOtpCode)
      .replace(/\D/g, '')
      .slice(0, 6);
    setIsResettingPass(true);
    try {
      const ok = await resetPasswordWithOtp(cleanPhone, cleanCode, resetNewPass);
      if (ok) {
        setOtpSent(false);
        setResetOtpCode('');
        setResetNewPass('');
      }
    } finally {
      setIsResettingPass(false);
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (location.hash === '#financial-section') {
      navigate('/app/subscription', { replace: true });
      return;
    }
    if (location.hash === '#security' || searchParams.get('tab') === 'security') {
      setActiveProfileTab('security');
    }
  }, [location.hash, searchParams, navigate]);

  const handleSelectProfileTab = (tab: 'info' | 'security') => {
    setActiveProfileTab(tab);
    if (tab === 'info' && (location.hash === '#security' || searchParams.get('tab') === 'security')) {
      navigate('/app/profile', { replace: true });
    }
  };

  useEffect(() => {
    if (!currentBiz) return;
    setName(currentBiz.name ?? '');
    setProfileSlug(currentBiz.slug ?? '');
    setBusinessType(currentBiz.type ?? BusinessType.WomenSalon);
    setSelectedCategorySlugs(getBusinessAllCategorySlugs(currentBiz));
    setMedicalLicenseNumber(currentBiz.medicalLicenseNumber ?? '');
    setAvatarUrl(sanitizeBusinessAvatarUrlPure(currentBiz.avatarUrl) ?? '');
    setCoverUrl(currentBiz.coverUrl ?? '');
    setTargetGender(currentBiz.targetGender ?? 'FEMALE');
    setInstagramHandle(currentBiz.instagramHandle ?? '');
    setAddress(currentBiz.address ?? '');
    setNeighborhood(currentBiz.neighborhood ?? '');
    setMapLat(currentBiz.mapLat ?? 32.6288);
    setMapLng(currentBiz.mapLng ?? 51.6621);
    setShortDesc(currentBiz.shortDescription || currentBiz.aboutText || '');
  }, [currentBiz?.id]);

  if (!currentBiz) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm font-bold text-[#1E1B2E]">
          کسب‌وکاری برای ویرایش یافت نشد.
        </p>
      </Card>
    );
  }

  const profileCompletion = computeBusinessProfileCompletion({
    business: currentBiz,
    services,
    specialists,
    affiliations,
  });

  const syncPrimarySpecialistAvatar = (nextAvatar: string) => {
    const bizSpecs = specialists.filter(
      (sp) => sp.businessId === currentBiz.id || sp.businessId === currentBiz.slug
    );
    if (bizSpecs.length === 1) {
      updateSpecialist(bizSpecs[0].id, { avatarUrl: nextAvatar });
    } else if (bizSpecs.length > 1) {
      const ownerSp = bizSpecs.find(
        (sp) =>
          (currentBiz.ownerName && sp.fullName === currentBiz.ownerName) ||
          sp.fullName === currentBiz.name ||
          !sp.avatarUrl ||
          sp.avatarUrl.includes('/assets/images/')
      );
      if (ownerSp) {
        updateSpecialist(ownerSp.id, { avatarUrl: nextAvatar });
      }
    }
  };

  const handleDownloadCustomPoster = async () => {
    if (!currentBiz || isDownloadingPoster) return;

    let targetSlug = currentBiz.slug;
    let unsavedSlugPendingSave = false;

    if (isSlugChanged) {
      if (profileSlug.trim().length >= 3 && slugCheck.isAvailable) {
        targetSlug = slugCheck.normalizedSlug;
        unsavedSlugPendingSave = true;
      } else {
        showToast(
          'نام پروفایل جدید هنوز معتبر یا آزاد نیست؛ پوستر با آدرس فعلی پروفایل دانلود می‌شود.',
          'warning'
        );
      }
    }

    setIsDownloadingPoster(true);
    try {
      const ok = await generateAndDownloadPrintablePoster4K({
        businessName: name.trim() || currentBiz.name,
        slug: targetSlug,
        city: currentBiz.city,
        neighborhood: neighborhood.trim() || currentBiz.neighborhood,
        businessType,
        typeLabel: posterEntityLabel,
      });

      if (!ok) {
        showToast('امکان آماده‌سازی پوستر چاپی فراهم نشد.', 'warning');
        return;
      }

      if (unsavedSlugPendingSave) {
        showToast(
          `پوستر چاپی اختصاصی ${posterEntityLabel} دانلود شد. برای فعال شدن آدرس جدید، «ذخیره تغییرات» را بزنید.`,
          'info'
        );
      } else {
        showToast(
          `پوستر چاپی اختصاصی ${posterEntityLabel} با کیفیت چاپ A5 دانلود شد ✓`
        );
      }
    } finally {
      setIsDownloadingPoster(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingProfile) return;
    setStepValidationError('');

    if (!name.trim() || name.trim().length < 2) {
      const msg =
        'لطفاً «نام سالن، کلینیک یا مرکز زیبایی» را وارد کنید.';
      setStepValidationError(msg);
      showToast(msg, 'warning');
      return;
    }
    if (isSlugChanged) {
      if (!slugCheck.isValidFormat) {
        const msg =
          'آدرس اختصاصی پروفایل باید حداقل ۳ کاراکتر انگلیسی (حروف کوچک، عدد یا خط تیره) باشد.';
        setStepValidationError(msg);
        showToast(msg, 'warning');
        return;
      }
      if (!slugCheck.isAvailable) {
        const msg =
          'این آدرس اختصاصی پروفایل قبلاً برای کسب‌وکار دیگری ثبت شده است.';
        setStepValidationError(msg);
        showToast(msg, 'warning');
        return;
      }
    }
    if (!address.trim() || address.trim().length < 4) {
      const msg =
        'لطفاً «نشانی دقیق متنی سالن» را وارد نمایید.';
      setStepValidationError(msg);
      showToast(msg, 'warning');
      return;
    }

    const cleanedInsta = instagramHandle.trim();
    const resolvedNextSlug = isSlugChanged
      ? slugCheck.normalizedSlug
      : currentBiz.slug;
    const resolvedShortDesc =
      shortDesc.trim() ||
      `ارائه خدمات تخصصی زیبایی در ${neighborhood.trim() || 'اصفهان'}`;
    const safeLat = mapLat || 32.6288;
    const safeLng = mapLng || 51.6621;

    const normalizedResult = normalizeBusinessCategorySlugs(
      selectedCategorySlugs[0] || currentBiz.categorySlug,
      selectedCategorySlugs
    );
    const nextTypeLabel =
      businessType === currentBiz.type && currentBiz.typeLabel
        ? currentBiz.typeLabel
        : getBusinessTypeDisplayLabel(businessType);

    const avatarChanged = avatarUrl !== (currentBiz.avatarUrl ?? '');
    const coverChanged = coverUrl !== (currentBiz.coverUrl ?? '');

    const updatedBizSnapshot = {
      ...currentBiz,
      name: name.trim(),
      slug: resolvedNextSlug,
      type: businessType,
      typeLabel: nextTypeLabel,
      categorySlug: normalizedResult.primaryCategorySlug,
      categorySlugs: normalizedResult.categorySlugs,
      medicalLicenseNumber:
        businessType === BusinessType.BeautyClinic
          ? medicalLicenseNumber.trim() || undefined
          : undefined,
      avatarUrl: sanitizeBusinessAvatarUrlPure(avatarUrl),
      coverUrl: coverUrl || undefined,
      targetGender,
      instagramHandle: cleanedInsta,
      neighborhood: neighborhood.trim() || currentBiz.neighborhood,
      address: address.trim(),
      mapLat: safeLat,
      mapLng: safeLng,
      shortDescription: resolvedShortDesc,
      aboutText: resolvedShortDesc,
    };

    setIsSavingProfile(true);
    let savedOk = false;
    try {
      savedOk = await updateBusinessProfile(
        currentBiz.id,
        {
          name: updatedBizSnapshot.name,
          ...(isSlugChanged ? { slug: resolvedNextSlug } : {}),
          type: updatedBizSnapshot.type,
          typeLabel: updatedBizSnapshot.typeLabel,
          categorySlug: updatedBizSnapshot.categorySlug,
          categorySlugs: updatedBizSnapshot.categorySlugs,
          medicalLicenseNumber:
            businessType === BusinessType.BeautyClinic
              ? medicalLicenseNumber.trim()
              : '',
          ...(avatarChanged ? { avatarUrl: avatarUrl || '' } : {}),
          ...(coverChanged ? { coverUrl: coverUrl || '' } : {}),
          targetGender: updatedBizSnapshot.targetGender,
          instagramHandle: updatedBizSnapshot.instagramHandle,
          neighborhood: updatedBizSnapshot.neighborhood,
          address: updatedBizSnapshot.address,
          mapLat: updatedBizSnapshot.mapLat,
          mapLng: updatedBizSnapshot.mapLng,
          shortDescription: updatedBizSnapshot.shortDescription,
          aboutText: updatedBizSnapshot.aboutText,
        },
        { silentToast: true }
      );
    } finally {
      setIsSavingProfile(false);
    }

    if (!savedOk) {
      return;
    }

    if (avatarChanged) {
      syncPrimarySpecialistAvatar(avatarUrl);
    }
    updateOnboardingDraft({
      businessName: updatedBizSnapshot.name,
      slug: resolvedNextSlug,
      avatarUrl,
      instagramHandle: cleanedInsta,
      neighborhood: updatedBizSnapshot.neighborhood,
      address: updatedBizSnapshot.address,
      mapLat: safeLat,
      mapLng: safeLng,
      shortDescription: resolvedShortDesc,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);

    const updatedCompletion = computeBusinessProfileCompletion({
      business: updatedBizSnapshot,
      services,
      specialists,
      affiliations,
    });

    if (updatedCompletion.isReadyForPublicShowcase) {
      try {
        window.localStorage.setItem(`timeto_biz_ready_v1_${currentBiz.id}`, '1');
      } catch {
        // ignore
      }
      if (!profileCompletion.isReadyForPublicShowcase) {
        showToast('تبریک! پروفایل کسب‌وکار شما ۱۰۰٪ تکمیل شد ✓');
        setTimeout(() => navigate('/app'), 250);
        return;
      }
    }

    if (cameFromDashboardSetup) {
      showToast('اطلاعات و نشانی سالن ذخیره شد ✓');
      setTimeout(() => navigate('/app'), 250);
      return;
    }

    showToast('اطلاعات و نشانی سالن با موفقیت ذخیره شد ✓');
  };

  return (
    <div className="space-y-4 max-w-3xl">
      <PageHeader title="مشخصات و نشانی سالن" />

      {/* تب‌های بالای صفحه: تفکیک مشخصات و اطلاعات از بخش امنیت */}
      <div
        role="tablist"
        aria-label="بخش‌های پروفایل و امنیت"
        data-testid="business-profile-tabs"
        className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#EEF3FA] dark:bg-slate-800/80 border border-[#E2E8F0] dark:border-slate-800"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeProfileTab === 'info'}
          onClick={() => handleSelectProfileTab('info')}
          className={`min-h-[42px] px-3 py-2 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
            activeProfileTab === 'info'
              ? 'bg-white dark:bg-slate-900 text-[#0057FF] dark:text-[#38BDF8] shadow-xs'
              : 'text-[#64748B] dark:text-slate-400 hover:text-[#061138] dark:hover:text-white'
          }`}
        >
          <Edit3 className="w-4 h-4 shrink-0" />
          <span>مشخصات و اطلاعات</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeProfileTab === 'security'}
          onClick={() => handleSelectProfileTab('security')}
          className={`min-h-[42px] px-3 py-2 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
            activeProfileTab === 'security'
              ? 'bg-white dark:bg-slate-900 text-[#0057FF] dark:text-[#38BDF8] shadow-xs'
              : 'text-[#64748B] dark:text-slate-400 hover:text-[#061138] dark:hover:text-white'
          }`}
        >
          <Lock className="w-4 h-4 shrink-0" />
          <span>امنیت و رمز عبور</span>
        </button>
      </div>

      {activeProfileTab === 'info' ? (
        <>
          <Card padding="lg">
            <form onSubmit={handleSave} className="space-y-4">
              {stepValidationError ? (
                <div
                  role="alert"
                  className="p-3 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] flex items-start gap-2 text-xs font-extrabold text-[#B91C1C]"
                >
                  <AlertCircle className="w-4 h-4 text-[#EF4444] shrink-0 mt-0.5" />
                  <span>{stepValidationError}</span>
                </div>
              ) : null}

              <ProfilePhotoUploader
                value={avatarUrl}
                businessName={name || currentBiz.name}
                shape="round"
                enableCoverBannerOption={true}
                coverValue={coverUrl}
                onCoverChange={(newCover) => {
                  setCoverUrl(newCover);
                  void updateBusinessProfile(currentBiz.id, {
                    coverUrl: newCover,
                  });
                }}
                onChange={(url) => {
                  setAvatarUrl(url);
                  void updateBusinessProfile(currentBiz.id, {
                    avatarUrl: url,
                  });
                  syncPrimarySpecialistAvatar(url);
                  updateOnboardingDraft({
                    avatarUrl: url,
                  });
                }}
                label="تصویر پروفایل سالن"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <FormField
                  id="prof-name"
                  label="نام سالن، کلینیک یا مرکز زیبایی"
                  required
                >
                  <Input
                    id="prof-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="مثال: سالن زیبایی رویال"
                  />
                </FormField>
                <FormField
                  id="prof-instagram"
                  label="آدرس اینستاگرام (اختیاری)"
                >
                  <Input
                    id="prof-instagram"
                    dir="ltr"
                    value={instagramHandle}
                    onChange={(e) => setInstagramHandle(e.target.value)}
                    placeholder="@salon_name"
                  />
                </FormField>
              </div>

              {/* نام پروفایل (آدرس اختصاصی در تایم‌تو) همراه با دکمه دانلود پوستر چاپی اختصاصی و هشدار تغییر آدرس */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="prof-slug"
                    className="block text-xs font-extrabold text-[#061138] dark:text-slate-100"
                  >
                    نام پروفایل (آدرس اختصاصی در تایم‌تو)
                  </label>

                  <button
                    type="button"
                    onClick={() => void handleDownloadCustomPoster()}
                    disabled={isDownloadingPoster}
                    title={`دانلود پوستر چاپی اختصاصی ${posterEntityLabel}`}
                    aria-label={`دانلود پوستر چاپی اختصاصی ${posterEntityLabel}`}
                    data-testid="download-custom-poster-btn"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[#BFDBFE] dark:border-sky-800/80 bg-[#EFF6FF] dark:bg-sky-950/50 text-[#0057FF] dark:text-[#38BDF8] hover:bg-[#DBEAFE] dark:hover:bg-sky-900/60 text-[11px] font-extrabold transition-colors cursor-pointer disabled:opacity-60 shrink-0"
                  >
                    {isDownloadingPoster ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    ) : (
                      <QrCode className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <Download className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {isDownloadingPoster ? 'در حال آماده‌سازی...' : 'دانلود پوستر چاپی'}
                    </span>
                    <span className="hidden sm:inline text-[10px] font-bold text-[#3B82F6] dark:text-sky-300">
                      ({posterEntityLabel})
                    </span>
                  </button>
                </div>
                <div
                  dir="ltr"
                  className="flex items-center rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/70 focus-within:bg-white dark:focus-within:bg-slate-900 focus-within:border-[#0057FF] focus-within:ring-2 focus-within:ring-[#0057FF]/15 overflow-hidden transition-all"
                >
                  <span className="pl-3 pr-1.5 py-2.5 text-xs font-mono font-bold text-[#64748B] dark:text-slate-400 select-none shrink-0">
                    timeto24.ir/
                  </span>
                  <input
                    id="prof-slug"
                    type="text"
                    dir="ltr"
                    value={profileSlug}
                    onChange={(e) =>
                      setProfileSlug(sanitizeBusinessSlugInput(e.target.value))
                    }
                    placeholder="salonsara"
                    className="w-full py-2.5 pr-3 text-sm font-mono font-extrabold text-[#0057FF] dark:text-[#38BDF8] bg-transparent outline-none"
                  />
                </div>

                {isSlugChanged ? (
                  profileSlug.trim().length < 3 ? (
                    <p className="text-[11px] font-bold text-[#DC2626]">
                      نام پروفایل باید حداقل ۳ کاراکتر انگلیسی (حروف، عدد یا خط تیره) باشد.
                    </p>
                  ) : slugCheck.isAvailable ? (
                    <p className="text-[11px] font-bold text-[#059669] flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        آدرس{' '}
                        <strong dir="ltr">
                          timeto24.ir/{slugCheck.normalizedSlug}
                        </strong>{' '}
                        آزاد است
                      </span>
                    </p>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#B45309] bg-[#FFFBEB] px-3 py-1.5 rounded-xl border border-[#FDE68A]">
                      <span>این آدرس قبلاً ثبت شده؛ پیشنهاد آزاد:</span>
                      {slugCheck.suggestion ? (
                        <button
                          type="button"
                          onClick={() => setProfileSlug(slugCheck.suggestion!)}
                          className="font-mono font-black text-[#0057FF] underline cursor-pointer"
                        >
                          {slugCheck.suggestion}
                        </button>
                      ) : null}
                    </div>
                  )
                ) : null}

                <div
                  className={`rounded-xl border px-3 py-2 flex items-start gap-2 text-[11px] leading-relaxed transition-colors ${
                    isSlugChanged
                      ? 'border-[#F59E0B] bg-[#FFFBEB] dark:bg-amber-950/40 dark:border-amber-600 text-[#92400E] dark:text-amber-200 font-bold'
                      : 'border-[#FDE68A] bg-[#FFFBEB]/70 dark:bg-amber-950/25 dark:border-amber-800/60 text-[#92400E] dark:text-amber-200'
                  }`}
                >
                  <AlertCircle className="w-3.5 h-3.5 text-[#D97706] dark:text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    <strong className="font-extrabold">نکته مهم پوستر چاپی:</strong>{' '}
                    اگر پوستر بارکد (QR) خود را قبلاً چاپ کرده‌اید، با تغییر این نام پروفایل، پوستر قبلی دیگر پروفایل شما را به‌درستی نمایش نمی‌دهد و باید پوستر جدید را دوباره دانلود و چاپ کنید.
                  </span>
                </div>
              </div>

          <div className="space-y-1.5">
            <label className="text-xs font-extrabold text-[#061138] block">
              مخاطب خدمات:
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { value: 'FEMALE' as const, label: 'ویژه بانوان' },
                { value: 'MALE' as const, label: 'ویژه آقایان' },
                { value: 'BOTH' as const, label: 'بانوان و آقایان' },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setTargetGender(opt.value)}
                  className={`py-2 px-2.5 rounded-xl text-xs font-extrabold border transition-all cursor-pointer whitespace-nowrap ${
                    targetGender === opt.value
                      ? 'bg-[#0057FF] text-white border-[#0057FF] shadow-xs'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-[#0057FF]/45 hover:text-[#061138]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-[#E2E8F0]">
            <FormField
              id="prof-neighborhood"
              label="محله یا محدوده فعالیت"
              required
            >
              <Input
                id="prof-neighborhood"
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                placeholder="مثال: چهارباغ بالا، مرداویج..."
              />
            </FormField>

            <FormField
              id="prof-short"
              label="معرفی کوتاه یک‌خطی (اختیاری)"
            >
              <Input
                id="prof-short"
                value={shortDesc}
                onChange={(e) => setShortDesc(e.target.value)}
                placeholder="مثال: مرکز تخصصی رنگ، لایت و فیشیال"
              />
            </FormField>
          </div>

          <FormField
            id="prof-address"
            label="نشانی دقیق متنی (خیابان، کوچه، ساختمان، طبقه و واحد)"
            required
          >
            <Textarea
              id="prof-address"
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="مثال: اصفهان، خیابان چهارباغ بالا، روبه‌روی مجتمع کوثر، ساختمان پارسیان، طبقه ۲"
            />
          </FormField>

          {/* نوع مجموعه و لاین‌های خدماتی فعال (طراحی یکپارچه با انتخاب مستقیم و گزینه‌های متنوع) */}
          <div className="pt-3 border-t border-slate-200">
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/80">
                <div className="space-y-0.5">
                  <span className="text-xs sm:text-sm font-extrabold text-[#061138] block">
                    نوع مجموعه و لاین‌های خدماتی
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 tabular-nums">
                    <span>{getBusinessTypeDisplayLabel(businessType)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-bold text-[#0057FF]">
                      {toPersianDigits(selectedCategorySlugs.length)} لاین فعال
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-extrabold text-[#061138]">
                  نوع مجموعه زیبایی
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { val: BusinessType.WomenSalon, label: 'سالن بانوان' },
                    { val: BusinessType.BeautyClinic, label: 'کلینیک زیبایی' },
                    { val: BusinessType.MenBarbershop, label: 'پیرایش آقایان' },
                    {
                      val: BusinessType.IndependentSpecialist,
                      label: 'متخصص زیبایی',
                    },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setBusinessType(opt.val)}
                      className={`min-h-[38px] rounded-xl border py-2 px-2.5 text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                        businessType === opt.val
                          ? 'border-[#0057FF] bg-[#0057FF] text-white shadow-xs'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-[#0057FF]/45'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-extrabold text-[#061138] dark:text-white">
                    لاین‌های خدماتی فعال مجموعه
                  </label>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                    برای غیرفعال کردن روی هر مورد بزنید
                  </span>
                </div>

                {(() => {
                  const availableOptions =
                    getProfileServiceLineOptions(businessType);
                  const presetMatchesCustom = new Set(
                    availableOptions.map((o) => o.categorySlug)
                  );
                  const activeOptions = availableOptions.filter((lineOpt) =>
                    selectedCategorySlugs.some((slug) =>
                      areServiceLineSlugsEquivalent(slug, lineOpt.categorySlug)
                    )
                  );
                  const inactiveOptions = availableOptions.filter(
                    (lineOpt) =>
                      !selectedCategorySlugs.some((slug) =>
                        areServiceLineSlugsEquivalent(slug, lineOpt.categorySlug)
                      )
                  );
                  const extraSelectedSlugs = selectedCategorySlugs.filter(
                    (slug) =>
                      !presetMatchesCustom.has(slug) &&
                      !availableOptions.some((o) =>
                        areServiceLineSlugsEquivalent(o.categorySlug, slug)
                      )
                  );

                  return (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {activeOptions.map((lineOpt) => (
                          <button
                            key={lineOpt.categorySlug}
                            type="button"
                            aria-pressed="true"
                            onClick={() =>
                              toggleProfileServiceLine(lineOpt.categorySlug)
                            }
                            className="min-h-[44px] flex items-center justify-between gap-2.5 rounded-xl border border-[#0057FF] bg-[#EFF6FF] dark:bg-[#0057FF]/15 py-2.5 px-3 text-xs font-bold text-[#0057FF] dark:text-[#60A5FA] transition-colors cursor-pointer text-right"
                          >
                            <span className="leading-snug flex-1">
                              {lineOpt.label}
                            </span>
                            <span
                              aria-hidden="true"
                              className="w-4 h-4 rounded-md border bg-[#0057FF] border-[#0057FF] text-white flex items-center justify-center shrink-0"
                            >
                              <Check className="w-3 h-3" />
                            </span>
                          </button>
                        ))}

                        {extraSelectedSlugs.map((extraSlug) => (
                          <button
                            key={extraSlug}
                            type="button"
                            aria-pressed="true"
                            onClick={() => toggleProfileServiceLine(extraSlug)}
                            className="min-h-[44px] flex items-center justify-between gap-2.5 rounded-xl border border-[#0057FF] bg-[#EFF6FF] dark:bg-[#0057FF]/15 py-2.5 px-3 text-xs font-bold text-[#0057FF] dark:text-[#60A5FA] transition-colors cursor-pointer text-right"
                          >
                            <span className="leading-snug flex-1">
                              {getServiceLineLabel(extraSlug)}
                            </span>
                            <X className="w-3.5 h-3.5 shrink-0 text-[#0057FF] dark:text-[#60A5FA]" />
                          </button>
                        ))}
                      </div>

                      {inactiveOptions.length > 0 ? (
                        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden">
                          <button
                            type="button"
                            aria-expanded={showInactiveLines}
                            onClick={() => setShowInactiveLines((v) => !v)}
                            className="w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-right hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
                          >
                            <span className="text-xs font-extrabold text-[#061138] dark:text-slate-100 tabular-nums">
                              افزودن از لاین‌های غیرفعال ({toPersianDigits(inactiveOptions.length)} مورد)
                            </span>
                            <ChevronDown
                              className={`w-4 h-4 text-slate-500 dark:text-slate-400 transition-transform duration-200 shrink-0 ${
                                showInactiveLines ? 'rotate-180 text-[#0057FF]' : ''
                              }`}
                            />
                          </button>

                          {showInactiveLines ? (
                            <div className="p-3 pt-2 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                              {inactiveOptions.map((lineOpt) => (
                                <button
                                  key={lineOpt.categorySlug}
                                  type="button"
                                  aria-pressed="false"
                                  onClick={() =>
                                    toggleProfileServiceLine(lineOpt.categorySlug)
                                  }
                                  className="min-h-[44px] flex items-center justify-between gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 py-2.5 px-3 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-[#0057FF]/45 hover:text-[#061138] dark:hover:text-white transition-colors cursor-pointer text-right"
                                >
                                  <span className="leading-snug flex-1">
                                    {lineOpt.label}
                                  </span>
                                  <span
                                    aria-hidden="true"
                                    className="w-4 h-4 rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-500 flex items-center justify-center shrink-0"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </span>
                                </button>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  );
                })()}
              </div>

              {/* افزودن دستی لاین دلخواه */}
              <div className="space-y-1.5 pt-2 border-t border-slate-200/80">
                <label className="block text-xs font-extrabold text-[#061138]">
                  افزودن لاین دلخواه دیگر
                </label>
                <div className="flex items-center gap-2">
                  <Input
                    value={customLineInput}
                    onChange={(e) => setCustomLineInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddProfileCustomLine();
                      }
                    }}
                    placeholder="مثلاً: بافت مو، تتو، اسکالپ سر..."
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAddProfileCustomLine}
                    className="shrink-0 whitespace-nowrap !border-[#0057FF]/40 !text-[#0057FF] hover:!bg-[#EFF6FF]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>افزودن</span>
                  </Button>
                </div>
              </div>

              {businessType === BusinessType.BeautyClinic ? (
                <FormField
                  id="prof-medical-license"
                  label="شماره پروانه بهره‌برداری یا کد نظام پزشکی (اختیاری)"
                >
                  <Input
                    id="prof-medical-license"
                    value={medicalLicenseNumber}
                    onChange={(e) => setMedicalLicenseNumber(e.target.value)}
                    placeholder="در صورت تمایل شماره پروانه یا کد نظام پزشکی را وارد کنید"
                  />
                </FormField>
              ) : null}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
            <Button
              type="submit"
              variant="primary"
              isLoading={isSavingProfile}
              disabled={isSavingProfile}
            >
              <span>ذخیره مشخصات و نشانی سالن ✓</span>
            </Button>
          </div>

          {savedNotice ? (
            <div className="p-2.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-extrabold text-[#059669] text-center">
              اطلاعات مجموعه با موفقیت ذخیره شد ✓
            </div>
          ) : null}
        </form>
      </Card>

      {businessType === BusinessType.IndependentSpecialist ? (
        <SpecialistAffiliationPanel specialistBusiness={currentBiz} />
      ) : null}

      {profileCompletion.isReadyForPublicShowcase ? (
        <BusinessQrCodeCard
          businessName={name || currentBiz.name}
          slug={currentBiz.slug}
          city={currentBiz.city}
          neighborhood={neighborhood || currentBiz.neighborhood}
          businessType={businessType}
          typeLabel={posterEntityLabel}
        />
      ) : null}
        </>
      ) : (
      /* امنیت و رمز عبور حساب کسب‌وکار */
      <section
        id="security"
        className="scroll-mt-24 rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
      >
        <div className="px-4 py-4 sm:px-6 border-b border-[#F1F5F9] dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#F1F5F9] dark:bg-slate-800 text-[#0057FF] flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-sm font-black text-[#061138] dark:text-white">
                امنیت و رمز عبور حساب
              </h2>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5">
                تنظیم رمز ثابت برای ورود سریع بدون کد پیامکی یا بازیابی رمز فراموش‌شده
              </p>
            </div>
          </div>

          <div className="inline-flex items-center p-1 rounded-xl bg-[#F1F5F9] dark:bg-slate-800 self-start sm:self-auto shrink-0">
            <button
              type="button"
              onClick={() => setSecurityTab('set')}
              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors whitespace-nowrap cursor-pointer ${
                securityTab === 'set'
                  ? 'bg-white dark:bg-slate-900 text-[#061138] dark:text-white shadow-xs'
                  : 'text-[#64748B] dark:text-slate-400 hover:text-[#061138] dark:hover:text-white'
              }`}
            >
              تنظیم رمز ثابت
            </button>
            <button
              type="button"
              onClick={() => setSecurityTab('reset')}
              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors whitespace-nowrap cursor-pointer ${
                securityTab === 'reset'
                  ? 'bg-white dark:bg-slate-900 text-[#061138] dark:text-white shadow-xs'
                  : 'text-[#64748B] dark:text-slate-400 hover:text-[#061138] dark:hover:text-white'
              }`}
            >
              بازیابی با پیامک
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6">
          {securityTab === 'set' ? (
            <form
              onSubmit={handleSetPassword}
              className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3"
            >
              <div className="flex-1">
                <FormField
                  id="biz-set-pass"
                  label="رمز عبور ثابت جدید (حداقل ۶ کاراکتر)"
                  required
                >
                  <Input
                    id="biz-set-pass"
                    type="password"
                    dir="ltr"
                    placeholder="حداقل ۶ کاراکتر..."
                    value={fixedPassword}
                    onChange={(e) => setFixedPassword(e.target.value)}
                  />
                </FormField>
              </div>
              <Button
                type="submit"
                variant="primary"
                isLoading={isSavingPass}
                className="whitespace-nowrap shrink-0"
              >
                ذخیره رمز عبور
              </Button>
            </form>
          ) : (
            <form onSubmit={handleResetWithOtp} className="space-y-4">
              <FormField
                id="biz-reset-phone"
                label="شماره موبایل صاحب کسب‌وکار"
                required
              >
                <div className="flex items-center gap-2">
                  <Input
                    id="biz-reset-phone"
                    dir="ltr"
                    maxLength={11}
                    placeholder="09131234567"
                    value={resetPhone}
                    onChange={(e) =>
                      setResetPhone(normalizeIranMobileInput(e.target.value))
                    }
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void handleSendResetOtp()}
                    disabled={isResettingPass}
                    className="whitespace-nowrap shrink-0"
                  >
                    {otpSent ? 'ارسال مجدد کد' : 'دریافت کد'}
                  </Button>
                </div>
              </FormField>

              {otpSent ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    id="biz-reset-code"
                    label="کد ۶ رقمی پیامک‌شده"
                    required
                  >
                    <Input
                      id="biz-reset-code"
                      dir="ltr"
                      maxLength={6}
                      placeholder="123456"
                      value={resetOtpCode}
                      onChange={(e) => setResetOtpCode(e.target.value)}
                    />
                  </FormField>
                  <FormField
                    id="biz-reset-newpass"
                    label="رمز عبور جدید"
                    required
                  >
                    <Input
                      id="biz-reset-newpass"
                      type="password"
                      dir="ltr"
                      placeholder="حداقل ۶ کاراکتر"
                      value={resetNewPass}
                      onChange={(e) => setResetNewPass(e.target.value)}
                    />
                  </FormField>
                  <div className="sm:col-span-2 flex justify-end">
                    <Button
                      type="submit"
                      variant="primary"
                      isLoading={isResettingPass}
                    >
                      تایید کد و ثبت رمز جدید
                    </Button>
                  </div>
                </div>
              ) : null}
            </form>
          )}
        </div>
      </section>
      )}
    </div>
  );
};

/** ۹. ساعات کاری هفتگی (/app/working-hours) — پشتیبانی از یک‌سره یا دو شیفته (استراحت بین روز) */
export const BusinessWorkingHoursPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const cameFromDashboardSetup =
    searchParams.get('from') === 'setup' || searchParams.get('setup') === '1';
  const {
    currentBusiness,
    businesses,
    services,
    specialists,
    affiliations,
    updateBusinessWorkingHours,
    showToast,
  } = usePrototypeData();
  const currentBiz = currentBusiness;
  const FALLBACK_DEFAULT_HOURS = useMemo<BusinessItem['workingHours']>(
    () => [
      { dayName: 'شنبه', isOpen: true, openTime: '۱۰:۰۰', closeTime: '۲۰:۰۰' },
      { dayName: 'یکشنبه', isOpen: true, openTime: '۱۰:۰۰', closeTime: '۲۰:۰۰' },
      { dayName: 'دوشنبه', isOpen: true, openTime: '۱۰:۰۰', closeTime: '۲۰:۰۰' },
      { dayName: 'سه‌شنبه', isOpen: true, openTime: '۱۰:۰۰', closeTime: '۲۰:۰۰' },
      { dayName: 'چهارشنبه', isOpen: true, openTime: '۱۰:۰۰', closeTime: '۲۰:۰۰' },
      { dayName: 'پنج‌شنبه', isOpen: true, openTime: '۱۰:۰۰', closeTime: '۲۰:۰۰' },
      { dayName: 'جمعه', isOpen: false, openTime: '۱۱:۰۰', closeTime: '۱۸:۰۰' },
    ],
    []
  );

  const [hours, setHours] = useState<BusinessItem['workingHours']>(() =>
    currentBiz?.workingHours && currentBiz.workingHours.length > 0
      ? currentBiz.workingHours
      : FALLBACK_DEFAULT_HOURS
  );
  const [isSavingHours, setIsSavingHours] = useState(false);
  const loadedBizIdRef = useRef<string | null>(currentBiz?.id ?? null);
  const hasLocalEditsRef = useRef<boolean>(false);

  useEffect(() => {
    const nextBizId = currentBiz?.id ?? null;
    if (nextBizId !== loadedBizIdRef.current) {
      loadedBizIdRef.current = nextBizId;
      hasLocalEditsRef.current = false;
    }
    if (hasLocalEditsRef.current) return;
    if (currentBiz?.workingHours && currentBiz.workingHours.length > 0) {
      setHours(currentBiz.workingHours);
    } else {
      setHours(FALLBACK_DEFAULT_HOURS);
    }
  }, [currentBiz?.id, currentBiz?.workingHours, FALLBACK_DEFAULT_HOURS]);

  const handleToggleDay = (index: number) => {
    hasLocalEditsRef.current = true;
    setHours((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, isOpen: !item.isOpen } : item
      )
    );
  };

  const handleToggleBreak = (index: number) => {
    hasLocalEditsRef.current = true;
    setHours((prev) =>
      prev.map((item, idx) =>
        idx === index
          ? {
              ...item,
              hasBreak: !item.hasBreak,
              closeTime: !item.hasBreak ? '۱۳:۳۰' : '۱۹:۳۰',
              secondOpenTime: item.secondOpenTime || '۱۶:۰۰',
              secondCloseTime: item.secondCloseTime || '۲۱:۰۰',
            }
          : item
      )
    );
  };

  const handleTimeChange = (
    index: number,
    field: 'openTime' | 'closeTime' | 'secondOpenTime' | 'secondCloseTime',
    val: string
  ) => {
    hasLocalEditsRef.current = true;
    setHours((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, [field]: val } : item
      )
    );
  };

  const handleApplyDayToAllWeek = (sourceIdx: number) => {
    const sourceDay = hours[sourceIdx];
    if (!sourceDay) return;
    hasLocalEditsRef.current = true;
    setHours((prev) =>
      prev.map((item) => ({
        ...item,
        openTime: sourceDay.openTime,
        closeTime: sourceDay.closeTime,
        hasBreak: sourceDay.hasBreak,
        secondOpenTime: sourceDay.secondOpenTime,
        secondCloseTime: sourceDay.secondCloseTime,
      }))
    );
    showToast(
      `برنامه کاری (${formatWorkingHourDisplay(sourceDay)}) روی تمام روزهای هفته اعمال شد.`
    );
  };

  const openDaysCount = hours.filter((h) => h.isOpen).length;

  return (
    <div>
      <PageHeader
        kicker="کسب‌وکار · برنامه پذیرش یک‌سره یا دو شیفته"
        title="تنظیم ساعات کاری هفتگی و استراحت بین روز"
        subtitle="می‌توانید ساعت کاری هر روز را به صورت «یک‌سره» یا «دو شیفته (با استراحت ظهر)» تنظیم کنید؛ ساعات استراحت به‌صورت خودکار از اسلات‌های رزرو مشتریان حذف می‌شوند"
        routePattern="/app/working-hours"
        breadcrumbs={[
          { label: 'پنل کسب‌وکار', href: '/app' },
          { label: 'ساعات کاری هفتگی' },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-3.5">
          {/* تک دکمه اعمال به کل هفته در بالا */}
          {hours.length > 0 ? (
            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={() => handleApplyDayToAllWeek(0)}
                data-testid="working-hours-apply-all-btn"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#EFF6FF] hover:bg-[#0057FF] text-[#0057FF] hover:text-white border border-[#BFDBFE] text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Check className="w-3.5 h-3.5" />
                <span>اعمال به کل هفته</span>
              </button>
            </div>
          ) : null}

          <div className="space-y-3">
            {hours.map((d, idx) => (
              <div
                key={d.dayName}
                data-testid={`working-hours-day-${idx}`}
                className="rounded-[22px] bg-[#EEF3FA] border border-[#E2E8F0]/90 overflow-hidden transition-all"
              >
                {/* ردیف بالای هر کارت: نام روز + تاگل بدون متن باز/تعطیل */}
                <div className="px-4 py-3 flex items-center justify-between gap-3">
                  <span className="text-sm font-black text-[#061138]">
                    {d.dayName}
                  </span>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={d.isOpen}
                    aria-label={d.dayName}
                    onClick={() => handleToggleDay(idx)}
                    className={`relative w-12 h-7 rounded-full transition-colors cursor-pointer shrink-0 ${
                      d.isOpen
                        ? 'bg-[#061138]'
                        : 'bg-[#CBD5E1] hover:bg-[#94A3B8]'
                    }`}
                  >
                    <span
                      className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow-xs transition-all ${
                        d.isOpen ? 'left-1' : 'right-1'
                      }`}
                    />
                  </button>
                </div>

                {d.isOpen ? (
                  <>
                    <div className="px-4 pb-3.5 space-y-2.5">
                      {/* بازه اول */}
                      <div className="flex items-center gap-2.5">
                        <select
                          value={d.openTime}
                          onChange={(e) =>
                            handleTimeChange(idx, 'openTime', e.target.value)
                          }
                          aria-label={`ساعت شروع ${d.dayName}`}
                          className="flex-1 h-11 rounded-2xl bg-white border border-[#E2E8F0] focus:border-[#0057FF] px-3 text-center text-sm font-extrabold text-[#061138] tabular-nums focus:outline-none cursor-pointer shadow-[0_1px_2px_rgba(6,17,56,0.03)] appearance-none"
                        >
                          {STANDARD_WORKING_TIME_OPTIONS.map((t) => (
                            <option key={`open-${d.dayName}-${t}`} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                        <span className="text-xs font-bold text-[#64748B] shrink-0">
                          تا
                        </span>
                        <select
                          value={d.closeTime}
                          onChange={(e) =>
                            handleTimeChange(idx, 'closeTime', e.target.value)
                          }
                          aria-label={`ساعت پایان ${d.dayName}`}
                          className="flex-1 h-11 rounded-2xl bg-white border border-[#E2E8F0] focus:border-[#0057FF] px-3 text-center text-sm font-extrabold text-[#061138] tabular-nums focus:outline-none cursor-pointer shadow-[0_1px_2px_rgba(6,17,56,0.03)] appearance-none"
                        >
                          {STANDARD_WORKING_TIME_OPTIONS.map((t) => (
                            <option key={`close-${d.dayName}-${t}`} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* بازه دوم در صورت فعال بودن */}
                      {d.hasBreak ? (
                        <div className="flex items-center gap-2.5">
                          <select
                            value={d.secondOpenTime || '۱۶:۰۰'}
                            onChange={(e) =>
                              handleTimeChange(
                                idx,
                                'secondOpenTime',
                                e.target.value
                              )
                            }
                            aria-label={`شروع بازه دوم ${d.dayName}`}
                            className="flex-1 h-11 rounded-2xl bg-white border border-[#E2E8F0] focus:border-[#0057FF] px-3 text-center text-sm font-extrabold text-[#061138] tabular-nums focus:outline-none cursor-pointer shadow-[0_1px_2px_rgba(6,17,56,0.03)] appearance-none"
                          >
                            {STANDARD_WORKING_TIME_OPTIONS.map((t) => (
                              <option key={`s2open-${d.dayName}-${t}`} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                          <span className="text-xs font-bold text-[#64748B] shrink-0">
                            تا
                          </span>
                          <select
                            value={d.secondCloseTime || '۲۱:۰۰'}
                            onChange={(e) =>
                              handleTimeChange(
                                idx,
                                'secondCloseTime',
                                e.target.value
                              )
                            }
                            aria-label={`پایان بازه دوم ${d.dayName}`}
                            className="flex-1 h-11 rounded-2xl bg-white border border-[#E2E8F0] focus:border-[#0057FF] px-3 text-center text-sm font-extrabold text-[#061138] tabular-nums focus:outline-none cursor-pointer shadow-[0_1px_2px_rgba(6,17,56,0.03)] appearance-none"
                          >
                            {STANDARD_WORKING_TIME_OPTIONS.map((t) => (
                              <option key={`s2close-${d.dayName}-${t}`} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : null}
                    </div>

                    {/* نوار تمام‌عرض پایین کارت برای افزودن یا حذف بازه دوم */}
                    <button
                      type="button"
                      onClick={() => handleToggleBreak(idx)}
                      className={`w-full py-2.5 text-xs font-extrabold text-center transition-colors cursor-pointer ${
                        d.hasBreak
                          ? 'bg-[#FDF2F2] hover:bg-[#FEE2E2] text-[#DC2626]'
                          : 'bg-[#E5EDF9] hover:bg-[#DCE7F7] text-[#0057FF]'
                      }`}
                    >
                      {d.hasBreak ? 'حذف بازه دوم' : 'افزودن بازه دوم'}
                    </button>
                  </>
                ) : null}
              </div>
            ))}
          </div>

          <div className="pt-1">
            <Button
              variant="primary"
              disabled={!currentBiz || isSavingHours}
              isLoading={isSavingHours}
              className="w-full h-12 rounded-2xl justify-center text-sm font-extrabold bg-[#061138] hover:bg-[#0057FF]"
              onClick={async () => {
                if (!currentBiz) return;
                if (openDaysCount === 0) {
                  showToast(
                    'همه روزهای هفته تعطیل علامت خورده است! لطفاً حداقل یک روز کاری فعال برای سالن انتخاب کنید.',
                    'warning'
                  );
                  return;
                }
                const toMin = (val?: string) => {
                  const clean = toEnglishDigitsClient(String(val || '00:00'));
                  const [hh, mm] = clean.split(':').map((x) => Number(x) || 0);
                  return hh * 60 + mm;
                };
                for (const d of hours) {
                  if (!d.isOpen) continue;
                  if (toMin(d.closeTime) <= toMin(d.openTime)) {
                    showToast(
                      `در روز «${d.dayName}»، ساعت پایان (${d.closeTime}) باید بعد از ساعت شروع (${d.openTime}) باشد.`,
                      'warning'
                    );
                    return;
                  }
                  if (d.hasBreak) {
                    const s2Open = d.secondOpenTime || '۱۶:۰۰';
                    const s2Close = d.secondCloseTime || '۲۱:۰۰';
                    if (toMin(s2Open) < toMin(d.closeTime)) {
                      showToast(
                        `در روز «${d.dayName}»، شروع بازه دوم (${s2Open}) نباید قبل از پایان بازه اول (${d.closeTime}) باشد.`,
                        'warning'
                      );
                      return;
                    }
                    if (toMin(s2Close) <= toMin(s2Open)) {
                      showToast(
                        `در روز «${d.dayName}»، پایان بازه دوم (${s2Close}) باید بعد از شروع بازه دوم (${s2Open}) باشد.`,
                        'warning'
                      );
                      return;
                    }
                  }
                }

                setIsSavingHours(true);
                try {
                  const savedOk = await updateBusinessWorkingHours(
                    currentBiz.id,
                    hours
                  );
                  if (!savedOk) {
                    return;
                  }
                  hasLocalEditsRef.current = false;

                  const updatedBizSnapshot = {
                    ...currentBiz,
                    workingHours: hours,
                    workingHoursConfigured: true,
                  };
                  const updatedCompletion = computeBusinessProfileCompletion({
                    business: updatedBizSnapshot,
                    services,
                    specialists,
                    affiliations,
                  });

                  if (updatedCompletion.isReadyForPublicShowcase) {
                    try {
                      window.localStorage.setItem(
                        `timeto_biz_ready_v1_${currentBiz.id}`,
                        '1'
                      );
                    } catch {
                      // ignore
                    }
                    showToast('ساعات کاری ذخیره شد ✓ پروفایل شما ۱۰۰٪ تکمیل شد!');
                    if (cameFromDashboardSetup) {
                      setTimeout(() => navigate('/app'), 250);
                    }
                  } else if (cameFromDashboardSetup) {
                    showToast('ساعات کاری هفتگی ذخیره شد ✓');
                    setTimeout(() => navigate('/app'), 250);
                  } else {
                    showToast('ساعات کاری هفتگی با موفقیت ذخیره شد ✓');
                  }
                } finally {
                  setIsSavingHours(false);
                }
              }}
            >
              ذخیره ساعات کاری ✓
            </Button>
          </div>
        </div>

        <Card variant="muted" className="lg:col-span-4 space-y-3">
          <p className="text-xs font-extrabold text-[#0057FF]">
            خلاصه برنامه هفتگی
          </p>
          <p className="text-2xl font-extrabold text-[#061138] tabular-nums">
            {toPersianDigits(openDaysCount)} روز کاری فعال در هفته
          </p>
          <p className="text-xs text-[#475569] leading-relaxed">
            ساعات کاری و استراحت بین روز مستقیماً بازه‌های قابل انتخاب در تقویم رزرو آنلاین مشتریان را فیلتر می‌کند تا در ساعت استراحت نوبتی ثبت نشود.
          </p>
        </Card>
      </div>
    </div>
  );
};

/** ۱۰. بخش‌های مجزای کد تخفیف، ارسال پیامک، کمپین تخفیف و تبلیغات ویژه */
export type BusinessMarketingSection =
  | 'DISCOUNTS'
  | 'SMS'
  | 'CAMPAIGNS'
  | 'SPONSORED';

interface MarketingSmsPrefillState {
  prefillTitle?: string;
  prefillMessage?: string;
  targetCustomerIds?: string[];
}

export const BusinessMarketingPage: React.FC<{
  forcedSection?: BusinessMarketingSection;
}> = ({ forcedSection }) => {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const {
    authUser,
    currentBusiness,
    services,
    appointments,
    customers,
    deletedCustomerKeys,
    categories,
    activePlanId,
    campaigns,
    addCampaign,
    discountCodes,
    addDiscountCode,
    updateDiscountCode,
    deleteDiscountCode,
    updateBusinessProfile,
    adPackages,
    paymentOrders,
    smsLogs,
    sendBusinessCustomerSms,
    sendAppointmentReminders,
    showToast,
  } = usePrototypeData();
  const currentBiz = currentBusiness;

  const activeSection: BusinessMarketingSection = useMemo(() => {
    if (forcedSection) return forcedSection;
    const t = String(searchParams.get('tab') || '').toLowerCase();
    if (t === 'discounts') return 'DISCOUNTS';
    if (t === 'campaigns') return 'CAMPAIGNS';
    if (t === 'sponsored') return 'SPONSORED';
    return 'SMS';
  }, [forcedSection, searchParams]);

  const [title, setTitle] = useState('');
  const [discount, setDiscount] = useState('15');
  const [segment, setSegment] = useState('مشتریان وفادار');
  const [showCampaignIdeas, setShowCampaignIdeas] = useState(false);

  const [sponsoredLabelInput, setSponsoredLabelInput] = useState(
    currentBiz?.sponsoredLabel || 'پیشنهاد ویژه · ۲۰٪ تخفیف'
  );
  const [sponsoredTargetCategory, setSponsoredTargetCategory] = useState(
    currentBiz?.sponsoredCategorySlug || currentBiz?.categorySlug || 'ALL'
  );
  const [sponsoredTargetNeighborhood, setSponsoredTargetNeighborhood] =
    useState(currentBiz?.sponsoredNeighborhood || currentBiz?.neighborhood || 'ALL');
  const [checkoutItem, setCheckoutItem] = useState<CheckoutItemPayload | null>(
    null
  );
  const [expandedPromoId, setExpandedPromoId] = useState<
    'SEARCH_TOP' | 'HOME_BANNER' | null
  >(() => (activeSection === 'SPONSORED' ? 'SEARCH_TOP' : null));
  const [showAdOrders, setShowAdOrders] = useState(false);

  const [showSmsPresets, setShowSmsPresets] = useState(false);
  const [showSmsQuota, setShowSmsQuota] = useState(false);
  const [showSmsHistory, setShowSmsHistory] = useState(false);
  const [smsSubView, setSmsSubView] = useState<'compose' | 'auto'>(() =>
    searchParams.get('view') === 'auto' ? 'auto' : 'compose'
  );
  useEffect(() => {
    const v = searchParams.get('view');
    if (v === 'auto') setSmsSubView('auto');
    else if (v === 'compose') setSmsSubView('compose');
  }, [searchParams]);

  const autoSmsStorageKey = `timeto_auto_sms_prefs_${currentBiz?.id || 'default'}`;
  const [autoSmsPrefs, setAutoSmsPrefs] = useState<{
    onBookingConfirm: boolean;
    reminder24h: boolean;
    ownerNewBookingAlert: boolean;
    thankYouAfterService: boolean;
  }>(() => {
    const fallback = {
      onBookingConfirm: true,
      reminder24h: true,
      ownerNewBookingAlert: true,
      thankYouAfterService: false,
    };
    if (typeof window === 'undefined') return fallback;
    try {
      const raw = window.localStorage.getItem(autoSmsStorageKey);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return {
        onBookingConfirm: Boolean(parsed.onBookingConfirm ?? true),
        reminder24h: Boolean(parsed.reminder24h ?? true),
        ownerNewBookingAlert: Boolean(parsed.ownerNewBookingAlert ?? true),
        thankYouAfterService: Boolean(parsed.thankYouAfterService ?? false),
      };
    } catch {
      return fallback;
    }
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.localStorage.getItem(autoSmsStorageKey);
      const parsed = raw ? JSON.parse(raw) : {};
      setAutoSmsPrefs({
        onBookingConfirm: Boolean(parsed.onBookingConfirm ?? true),
        reminder24h:
          currentBiz?.smsReminder24h !== undefined
            ? Boolean(currentBiz.smsReminder24h)
            : Boolean(parsed.reminder24h ?? true),
        ownerNewBookingAlert: Boolean(parsed.ownerNewBookingAlert ?? true),
        thankYouAfterService: Boolean(parsed.thankYouAfterService ?? false),
      });
    } catch {
      // ignore storage errors
    }
  }, [autoSmsStorageKey, currentBiz?.smsReminder24h]);

  const handleToggleAutoSmsPref = (
    key: keyof typeof autoSmsPrefs,
    nextVal: boolean
  ) => {
    setAutoSmsPrefs((prev) => {
      const updated = { ...prev, [key]: nextVal };
      try {
        window.localStorage.setItem(autoSmsStorageKey, JSON.stringify(updated));
      } catch {
        // ignore storage errors
      }
      return updated;
    });
    if (key === 'reminder24h' && currentBiz?.id) {
      updateBusinessProfile(currentBiz.id, { smsReminder24h: nextVal });
    }
  };

  const initialDiscountPreset = (() => {
    const p = String(searchParams.get('preset') || '').toLowerCase();
    if (
      p === 'happy_hour' ||
      p === 'winback' ||
      p === 'instagram' ||
      p === 'new_service'
    ) {
      return p as DiscountQuickPresetId;
    }
    return null;
  })();
  const bizServicesForDiscounts = React.useMemo(
    () =>
      currentBiz
        ? services.filter((s) => s.businessId === currentBiz.id)
        : [],
    [services, currentBiz?.id]
  );
  const bizAppointmentsForDiscounts = React.useMemo(
    () =>
      currentBiz
        ? appointments.filter(
            (a) =>
              a.businessId === currentBiz.id ||
              a.businessSlug === currentBiz.slug
          )
        : [],
    [appointments, currentBiz?.id, currentBiz?.slug]
  );
  const activeDiscountCodesCount = React.useMemo(
    () =>
      currentBiz
        ? discountCodes.filter(
            (c) =>
              c.businessId === currentBiz.id &&
              c.isActive &&
              (!c.isTimeLimited || !c.expiresAtMs || c.expiresAtMs > Date.now()) &&
              (!c.maxTotalUses || c.usedCount < c.maxTotalUses)
          ).length
        : 0,
    [discountCodes, currentBiz?.id]
  );

  const bizCustomers = React.useMemo(() => {
    if (!currentBiz) return customers;
    return buildUnifiedSalonCustomers({
      business: currentBiz,
      customers,
      appointments,
      deletedCustomerKeys,
    }) as CustomerRecord[];
  }, [customers, appointments, currentBiz, deletedCustomerKeys]);

  // استیت پنل ارسال پیامک مستقیم به مشتریان سالن (همگام کامل با باشگاه مشتریان)
  const [selectedCustomerIds, setSelectedCustomerIds] = useState<string[]>(() =>
    bizCustomers.slice(0, 2).map((c) => c.id)
  );
  React.useEffect(() => {
    setSelectedCustomerIds(bizCustomers.slice(0, 2).map((c) => c.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentBiz?.id]);
  React.useEffect(() => {
    const validIds = new Set(bizCustomers.map((c) => c.id));
    setSelectedCustomerIds((prev) => {
      const kept = prev.filter((id) => validIds.has(id));
      if (kept.length > 0 || bizCustomers.length === 0) {
        return kept.length === prev.length ? prev : kept;
      }
      return bizCustomers.slice(0, 2).map((c) => c.id);
    });
  }, [bizCustomers]);
  const [customPhoneInput, setCustomPhoneInput] = useState('');
  const [customRecipients, setCustomRecipients] = useState<
    Array<{ name: string; phone: string }>
  >([]);
  const [smsTemplateTitle, setSmsTemplateTitle] = useState('یادآور و دعوت مراجعه مجدد');
  const [smsMessageText, setSmsMessageText] = useState(
    `مشتری عزیز، از همراهی شما با ${currentBiz?.name || 'سالن زیبایی ما'} سپاسگزاریم. با کد تخفیف ۱۵٪ منتظر دیدار مجدد شما در تایم تو هستیم.`
  );
  const [isSendingSms, setIsSendingSms] = useState(false);
  const [smsPackPickerOpen, setSmsPackPickerOpen] = useState(false);

  useEffect(() => {
    const st = location.state as MarketingSmsPrefillState | null;
    if (!st) return;
    if (st.prefillTitle) setSmsTemplateTitle(st.prefillTitle);
    if (st.prefillMessage) setSmsMessageText(st.prefillMessage);
    if (Array.isArray(st.targetCustomerIds) && st.targetCustomerIds.length > 0) {
      setSelectedCustomerIds(st.targetCustomerIds);
    }
  }, [location.state]);

  const isSponsoredActive = Boolean(currentBiz?.isSponsored);
  const marketingQuotaStatus = resolveBusinessSubscriptionQuotaStatus({
    business: currentBiz,
    appointments,
    activePlanId,
  });
  const smsQuotaStatus = resolveBusinessSmsQuotaStatus({
    business: currentBiz,
    appointments,
    activePlanId,
  });
  const extraSms = smsQuotaStatus.extraSmsBalance;
  const planSmsQuota = smsQuotaStatus.planSmsQuota;
  const planSmsRemaining = smsQuotaStatus.planSmsRemaining;
  const smsSentSoFar = smsQuotaStatus.smsSentSoFar;
  const remainingSms = smsQuotaStatus.remainingSms;

  const smsPresets = [
    {
      label: 'یادآور و دعوت مراجعه مجدد',
      text: `مشتری عزیز، از همراهی شما با ${currentBiz?.name || 'سالن زیبایی ما'} سپاسگزاریم. با کد تخفیف ۱۵٪ منتظر دیدار مجدد شما در تایم تو هستیم.`,
    },
    {
      label: 'تخفیف ویژه آخر هفته',
      text: `پیشنهاد ویژه ${currentBiz?.name || 'سالن ما'}: تا ۲۰٪ تخفیف رزرو آنلاین خدمات زیبایی برای این هفته فعال شد.`,
    },
    {
      label: 'تبریک و هدیه وفاداری',
      text: `مشتری وفادار عزیز، هدیه اعتبار ویژه باشگاه مشتریان در پرونده شما در ${currentBiz?.name || 'سالن'} شارژ شد.`,
    },
    {
      label: 'اطلاع‌رسانی ظرفیت خالی',
      text: `ظرفیت نوبت‌های جدید ${currentBiz?.name || 'سالن زیبایی'} در پلتفرم Timeto باز شد. جهت رزرو سریع به پروفایل ما مراجعه فرمایید.`,
    },
  ];

  const handleToggleCustomerRecipient = (id: string) => {
    setSelectedCustomerIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllCustomers = () => {
    if (selectedCustomerIds.length === bizCustomers.length) {
      setSelectedCustomerIds([]);
    } else {
      setSelectedCustomerIds(bizCustomers.map((c) => c.id));
    }
  };

  const handleAddCustomPhone = () => {
    const clean = normalizeIranMobileInput(customPhoneInput);
    if (!isValidIranMobile(clean)) {
      showToast('شماره موبایل باید ۱۱ رقم معتبر با پیش‌شماره 09 باشد.');
      return;
    }
    if (!customRecipients.some((r) => r.phone === clean)) {
      setCustomRecipients((prev) => [
        ...prev,
        { name: `مشتری (${clean})`, phone: clean },
      ]);
    }
    setCustomPhoneInput('');
  };

  const handleSendCustomerSmsBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosenCustomers = bizCustomers
      .filter((c) => selectedCustomerIds.includes(c.id))
      .map((c) => ({
        name: c.fullName,
        phone: c.phone || c.phoneMasked,
      }));
    const allRecipients = [...chosenCustomers, ...customRecipients];
    if (allRecipients.length === 0) {
      showToast('لطفاً حداقل یک مشتری را از لیست انتخاب کنید یا شماره موبایل وارد نمایید.');
      return;
    }
    if (allRecipients.length > remainingSms) {
      showToast(
        `ظرفیت پیامک باقی‌مانده سالن شما (${toPersianDigits(
          remainingSms
        )} عدد) کمتر از تعداد گیرندگان انتخابی (${toPersianDigits(
          allRecipients.length
        )} نفر) است. لطفاً ابتدا بسته پیامک اضافه تهیه کنید.`
      );
      return;
    }
    setIsSendingSms(true);
    try {
      const ok = await sendBusinessCustomerSms({
        businessId: currentBiz?.id,
        recipientPhones: allRecipients.map((r) => r.phone),
        messageText: smsMessageText,
        templateTitle: smsTemplateTitle,
      });
      if (ok) {
        setCustomRecipients([]);
      }
    } finally {
      setIsSendingSms(false);
    }
  };

  const searchBoostPkg = adPackages.find((p) => p.slot === 'SEARCH_TOP') ?? {
    id: 'ad-search-pin',
    title: 'صدرنشینی در نتایج جست‌وجوی شهر',
    slot: 'SEARCH_TOP' as const,
    durationDays: 30,
    priceToman: 490000,
    weeklyPriceToman: 190000,
    badge: 'پربازده‌ترین جایگاه',
    description:
      'پین شدن کارت سالن شما در ردیف اول نتایج جست‌وجو (/search) با نشان طلایی و آبی «★ آگهی ویژه» و متن تبلیغاتی دلخواه شما.',
  };

  const homeBannerPkg = adPackages.find((p) => p.slot === 'HOME_BANNER') ?? {
    id: 'ad-home-banner',
    title: 'بنر ویژه در صفحه اول تایم تو',
    slot: 'HOME_BANNER' as const,
    durationDays: 30,
    priceToman: 890000,
    weeklyPriceToman: 350000,
    badge: 'ظرفیت محدود (۲ اسلات در شهر)',
    description:
      'نمایش بنر تصویری اختصاصی سالن شما در بخش «پیشنهادهای ویژه رزرو آنلاین» در صفحه اول سایت با دکمه رزرو مستقیم.',
  };

  const smsAddonPkg = adPackages.find((p) => p.slot === 'SMS_ADDON') ?? {
    id: 'ad-sms-200',
    title: 'بسته ۲۰۰ پیامک خدماتی و یادآور اضافه',
    slot: 'SMS_ADDON' as const,
    durationDays: 365,
    priceToman: 180000,
    weeklyPriceToman: 180000,
    badge: 'شارژ فوری بدون انقضا',
    description:
      'اگر سهمیه پیامک ماهانه پلن شما تمام شده یا در پلن رایگان هستید، بدون تغییر پلن می‌توانید بسته ۲۰۰ تایی پیامک یادآور بخرید.',
    smsCount: 200,
  };

  const bizOrders = paymentOrders.filter(
    (o) =>
      o.businessId === currentBiz?.id &&
      (o.itemType === 'AD_PACKAGE' || o.itemType === 'SMS_PACK')
  );

  const handleUpdateActiveLabel = async () => {
    if (!currentBiz) return;
    const savedOk = await updateBusinessProfile(
      currentBiz.id,
      {
        sponsoredLabel:
          sponsoredLabelInput.trim() || 'پیشنهاد ویژه رزرو آنلاین',
        sponsoredCategorySlug:
          sponsoredTargetCategory === 'ALL'
            ? undefined
            : sponsoredTargetCategory,
        sponsoredNeighborhood:
          sponsoredTargetNeighborhood === 'ALL'
            ? undefined
            : sponsoredTargetNeighborhood,
      },
      { silentToast: true }
    );
    if (!savedOk) return;
    showToast(
      'برچسب تبلیغاتی و هدف‌گذاری جایگاه ویژه سالن شما بروزرسانی شد.'
    );
  };

  const handleCreateCampaign = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (!currentBiz?.id) {
      showToast('اطلاعات کسب‌وکار هنوز بارگذاری نشده است.', 'warning');
      return;
    }
    const todayJalali = getUpcomingJalaliDays(1)[0]?.dateJalali || '۱۴۰۵/۱۰/۰۱';
    addCampaign({
      businessId: currentBiz.id,
      title: title.trim(),
      targetSegment: segment,
      discountPercent: Number(discount) || 10,
      channel: 'کمپین پیامکی مشتریان',
      statusLabel: 'فعال',
      createdAtJalali: todayJalali,
    });
    setTitle('');
  };

  const placementNameMap: Record<string, string> = {
    SEARCH_TOP: 'صدر نتایج جست‌وجو (/search)',
    HOME_BANNER: 'بنر ویژه صفحه اول + صدر جست‌وجو',
    HERO_SPOTLIGHT: 'ویترین طلایی بالای صفحه اصلی',
  };

  const totalSelectedRecipients =
    selectedCustomerIds.length + customRecipients.length;
  const bizSmsLogs = smsLogs.filter(
    (l) => !currentBiz || l.businessId === currentBiz.id
  );
  const isSmsLocked = smsQuotaStatus.isExhausted;

  return (
    <div className="space-y-4">
      {/* ۱. بخش مستقل کدهای تخفیف */}
      {activeSection === 'DISCOUNTS' && currentBiz ? (
        <div className="space-y-4" data-testid="marketing-section-discounts">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <h1 className="text-base sm:text-lg font-black text-[#061138] truncate">
                کدهای تخفیف خدمات
              </h1>
              <span className="text-xs font-bold text-[#64748B] tabular-nums whitespace-nowrap">
                · {toPersianDigits(activeDiscountCodesCount)} فعال
              </span>
            </div>
            <Link
              to="/app/analytics"
              className="text-xs font-extrabold text-[#0057FF] hover:underline whitespace-nowrap shrink-0"
            >
              گزارش فروش ←
            </Link>
          </div>

          <DiscountCodesManager
            businessId={currentBiz.id}
            businessName={currentBiz.name}
            services={bizServicesForDiscounts}
            discountCodes={discountCodes}
            appointments={bizAppointmentsForDiscounts}
            initialPresetId={initialDiscountPreset}
            onCreateCode={addDiscountCode}
            onUpdateCode={updateDiscountCode}
            onDeleteCode={deleteDiscountCode}
            onSendCodeViaSms={(codeItem, opts) => {
              const valueLabel =
                codeItem.discountType === 'PERCENT'
                  ? `${toPersianDigits(codeItem.discountValue)}٪`
                  : formatPriceToman(codeItem.discountValue);
              let targetIds: string[] | undefined;
              let nextTitle = `ارسال کد تخفیف ${codeItem.code}`;
              let nextMsg = `مشتری عزیز ${currentBiz.name}، کد تخفیف ${codeItem.code} با ${valueLabel} تخفیف برای رزرو آنلاین خدمات شما در تایم‌تو فعال شد.`;
              if (opts?.targetInactive) {
                const dormantIds = bizCustomers
                  .slice()
                  .sort((a, b) => (a.totalVisits || 0) - (b.totalVisits || 0))
                  .slice(0, Math.max(2, Math.min(8, bizCustomers.length)))
                  .map((c) => c.id);
                if (dormantIds.length > 0) targetIds = dormantIds;
                nextTitle = `دعوت بازگشت با کد ${codeItem.code}`;
                nextMsg = `مشتری گرامی ${currentBiz.name}، دلتنگ دیدار شما هستیم! هدیه ویژه ${valueLabel} تخفیف با کد ${codeItem.code} تا ۴۸ ساعت آینده برای رزرو آنلاین شما در تایم‌تو فعال شد.`;
              }
              navigate('/app/sms', {
                state: {
                  prefillTitle: nextTitle,
                  prefillMessage: nextMsg,
                  targetCustomerIds: targetIds,
                } satisfies MarketingSmsPrefillState,
              });
              showToast(
                opts?.targetInactive
                  ? `پیامک بازگشت با کد ${codeItem.code} آماده شد ✓`
                  : `متن پیامک با کد ${codeItem.code} آماده شد ✓`
              );
            }}
          />
        </div>
      ) : null}

      {/* ۲. بخش مستقل ارسال پیامک مشتریان و تنظیمات پیامک‌های خودکار */}
      {activeSection === 'SMS' ? (
        <div className="space-y-4" data-testid="marketing-section-sms">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="text-base sm:text-lg font-black text-[#061138] dark:text-white truncate">
                پیام‌ها و اعلان‌ها
              </h1>
              <span className="text-xs font-bold text-[#64748B] whitespace-nowrap">
                · آماده کپی و ارسال دستی
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const chosenPhones = extractUniqueValidPhonesForCopy([
                    ...bizCustomers
                      .filter((c) => selectedCustomerIds.includes(c.id))
                      .map((c) => c.phone || c.phoneMasked),
                    ...customRecipients.map((r) => r.phone),
                  ]);
                  if (chosenPhones.length === 0) {
                    showToast('ابتدا حداقل یک مشتری با شماره معتبر انتخاب کنید.', 'info');
                    return;
                  }
                  void navigator.clipboard
                    ?.writeText(chosenPhones.join('\n'))
                    .then(() =>
                      showToast(
                        `${toPersianDigits(chosenPhones.length)} شماره موبایل کپی شد ✓`
                      )
                    )
                    .catch(() => showToast('امکان کپی خودکار وجود نداشت.', 'info'));
                }}
              >
                <Copy className="w-3.5 h-3.5 text-[#0057FF]" />
                <span>کپی شماره‌های انتخابی</span>
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => {
                  void navigator.clipboard
                    ?.writeText(smsMessageText)
                    .then(() => showToast('متن پیام کپی شد ✓'))
                    .catch(() => showToast('امکان کپی خودکار وجود نداشت.', 'info'));
                }}
              >
                <Copy className="w-3.5 h-3.5" />
                <span>کپی متن پیام</span>
              </Button>
            </div>
          </div>

          {/* سوییچر بین ارسال پیامک به مشتریان و پیامک‌های خودکار و اعلان‌ها */}
          <div className="inline-flex items-center p-1 rounded-xl bg-[#F1F5F9] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700">
            <button
              type="button"
              onClick={() => setSmsSubView('compose')}
              className={`px-3.5 py-2 rounded-lg text-xs font-extrabold transition-colors whitespace-nowrap cursor-pointer ${
                smsSubView === 'compose'
                  ? 'bg-white dark:bg-slate-900 text-[#061138] dark:text-white shadow-xs'
                  : 'text-[#64748B] dark:text-slate-400 hover:text-[#061138] dark:hover:text-white'
              }`}
            >
              ارسال پیامک به مشتریان
            </button>
            <button
              type="button"
              onClick={() => setSmsSubView('auto')}
              className={`px-3.5 py-2 rounded-lg text-xs font-extrabold transition-colors whitespace-nowrap cursor-pointer ${
                smsSubView === 'auto'
                  ? 'bg-white dark:bg-slate-900 text-[#061138] dark:text-white shadow-xs'
                  : 'text-[#64748B] dark:text-slate-400 hover:text-[#061138] dark:hover:text-white'
              }`}
            >
              پیامک‌های خودکار و اعلان‌ها
            </button>
          </div>

          {smsSubView === 'auto' ? (
            <div className="max-w-3xl space-y-4">
              <BusinessNotificationPrefsPanel
                businessId={currentBiz?.id}
                onShowToast={showToast}
              />

              <section className="rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                <div className="px-4 py-4 sm:px-5 border-b border-[#F1F5F9] dark:border-slate-800 flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-black text-[#061138] dark:text-white">
                      پیامک‌های خودکار سیستم
                    </h2>
                    <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5">
                      پیامک اطلاع رزرو به مدیر، تایید نهایی نوبت مشتری و یادآورهای ۲۴ و ۳ ساعت قبل (فقط برای نوبت‌های تاییدشده) به‌صورت خودکار توسط سامانه ارسال می‌شوند.
                    </p>
                  </div>
                  <span className="text-[11px] font-extrabold text-[#059669] whitespace-nowrap shrink-0">
                    متصل و فعال ✓
                  </span>
                </div>

                <div className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                  {[
                    {
                      key: 'onBookingConfirm' as const,
                      title: 'پیامک تایید نوبت برای مشتری',
                      desc: 'ارسال نام سالن، زمان مراجعه و کد رهگیری پس از تایید نوبت توسط شما',
                    },
                    {
                      key: 'reminder24h' as const,
                      title: 'پیامک یادآور ۲۴ ساعت قبل از مراجعه',
                      desc: 'کاهش فراموشی نوبت و کنسلی‌های دقیقه نودی',
                    },
                    {
                      key: 'ownerNewBookingAlert' as const,
                      title: 'اطلاع‌رسانی ثبت نوبت جدید به مدیر سالن',
                      desc: `ارسال فوری به شماره ${toPersianDigits(
                        currentBiz?.ownerPhone || authUser?.phone || 'مدیر سالن'
                      )} هنگام ثبت رزرو جدید`,
                    },
                    {
                      key: 'thankYouAfterService' as const,
                      title: 'پیامک تشکر و لینک ثبت نظر پس از انجام خدمت',
                      desc: 'دعوت مشتری به ثبت امتیاز و دیدگاه در پروفایل شما',
                    },
                  ].map((item) => {
                    const checked = autoSmsPrefs[item.key];
                    return (
                      <div
                        key={item.key}
                        className="px-4 py-3.5 sm:px-5 flex items-center justify-between gap-4"
                      >
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-extrabold text-[#061138] dark:text-white">
                            {item.title}
                          </p>
                          <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5">
                            {item.desc}
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={checked}
                          onClick={() => handleToggleAutoSmsPref(item.key, !checked)}
                          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                            checked
                              ? 'bg-[#0057FF]'
                              : 'bg-slate-200 dark:bg-slate-700'
                          }`}
                        >
                          <span
                            className={`inline-block h-4.5 w-4.5 rounded-full bg-white shadow-xs transition-transform ${
                              checked ? '-translate-x-5.5' : '-translate-x-1'
                            }`}
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>

                <div className="px-4 py-3.5 sm:px-5 border-t border-[#F1F5F9] dark:border-slate-800 bg-[#FAFBFD] dark:bg-slate-900/50 flex justify-end">
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      try {
                        window.localStorage.setItem(
                          autoSmsStorageKey,
                          JSON.stringify(autoSmsPrefs)
                        );
                      } catch {
                        // ignore
                      }
                      if (currentBiz?.id) {
                        updateBusinessProfile(currentBiz.id, {
                          smsReminder24h: autoSmsPrefs.reminder24h,
                        });
                      }
                      showToast('تنظیمات پیامک‌های خودکار ذخیره شد ✓');
                    }}
                  >
                    ذخیره تنظیمات پیامک
                  </Button>
                </div>
              </section>
            </div>
          ) : (
            <>
              <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-xs font-semibold text-[#1E3A8A] leading-5">
                تا زمان تعریف پترن پیامکی رسمی، ارسال پیام از سمت شما انجام می‌شود: مخاطبان را انتخاب کنید، شماره‌ها و متن را کپی کنید یا در صورت انتخاب یک مخاطب، مستقیم با پیامک گوشی یا واتساپ بفرستید.
              </div>

              <div className="rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            {/* فرم اصلی ارسال پیامک */}
            <form
              onSubmit={handleSendCustomerSmsBatch}
              className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
            >
              {/* انتخاب گیرندگان */}
              <div className="lg:col-span-5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#061138] tabular-nums">
                    گیرندگان ({toPersianDigits(totalSelectedRecipients)} نفر)
                  </span>
                  {bizCustomers.length > 0 ? (
                    <button
                      type="button"
                      onClick={handleSelectAllCustomers}
                      className="text-[11px] font-extrabold text-[#0057FF] hover:underline cursor-pointer whitespace-nowrap"
                    >
                      {selectedCustomerIds.length === bizCustomers.length
                        ? 'لغو انتخاب همه'
                        : 'انتخاب همه'}
                    </button>
                  ) : null}
                </div>

                <div className="max-h-44 overflow-y-auto divide-y divide-[#F1F5F9] rounded-xl border border-[#E2E8F0] bg-white">
                  {bizCustomers.length === 0 ? (
                    <p className="px-3 py-4 text-center text-xs text-[#64748B]">
                      هنوز مشتری ثبت‌شده‌ای وجود ندارد.
                    </p>
                  ) : (
                    bizCustomers.map((c) => {
                      const checked = selectedCustomerIds.includes(c.id);
                      return (
                        <label
                          key={c.id}
                          className={`flex items-center justify-between gap-2 px-3 py-2.5 text-xs cursor-pointer transition-colors ${
                            checked
                              ? 'bg-[#EFF6FF]/70 text-[#061138]'
                              : 'bg-white hover:bg-[#F8FAFC] text-[#334155]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                handleToggleCustomerRecipient(c.id)
                              }
                              className="accent-[#0057FF] w-4 h-4 rounded shrink-0 cursor-pointer"
                            />
                            <span className="font-bold truncate">
                              {c.fullName}
                            </span>
                          </div>
                          <span
                            dir="ltr"
                            className="font-mono text-[11px] text-[#64748B] tabular-nums shrink-0"
                          >
                            {toPersianDigits(c.phone || c.phoneMasked)}
                          </span>
                        </label>
                      );
                    })
                  )}
                </div>

                <div className="grid grid-cols-[1fr_auto] gap-2">
                  <Input
                    id="sms-custom-phone"
                    dir="ltr"
                    maxLength={11}
                    placeholder="شماره جدید: 09131234567"
                    aria-label="افزودن شماره موبایل جدید"
                    value={customPhoneInput}
                    onChange={(e) =>
                      setCustomPhoneInput(
                        normalizeIranMobileInput(e.target.value)
                      )
                    }
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAddCustomPhone}
                  >
                    + افزودن
                  </Button>
                </div>

                {customRecipients.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569]">
                    {customRecipients.map((r) => (
                      <span
                        key={r.phone}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#F1F5F9] px-2 py-1 text-[11px] font-bold text-[#061138]"
                      >
                        <span dir="ltr" className="tabular-nums">
                          {toPersianDigits(r.phone)}
                        </span>
                        <button
                          type="button"
                          aria-label={`حذف شماره ${r.phone}`}
                          onClick={() =>
                            setCustomRecipients((prev) =>
                              prev.filter((item) => item.phone !== r.phone)
                            )
                          }
                          className="text-[#DC2626] hover:text-[#991B1B] cursor-pointer leading-none"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>

              {/* متن پیامک و ارسال */}
              <div className="lg:col-span-7 space-y-3">
                <FormField id="sms-msg-body" label="متن پیامک ارسالی" required>
                  <Textarea
                    id="sms-msg-body"
                    rows={4}
                    value={smsMessageText}
                    onChange={(e) => setSmsMessageText(e.target.value)}
                  />
                </FormField>

                {(() => {
                  const chosenPhones = extractUniqueValidPhonesForCopy([
                    ...bizCustomers
                      .filter((c) => selectedCustomerIds.includes(c.id))
                      .map((c) => c.phone || c.phoneMasked),
                    ...customRecipients.map((r) => r.phone),
                  ]);
                  const singleLinks =
                    chosenPhones.length === 1
                      ? buildOwnerShareMessageLinks(chosenPhones[0], smsMessageText)
                      : null;
                  return (
                    <div className="pt-2 border-t border-[#F1F5F9] flex flex-wrap items-center justify-between gap-2.5">
                      <span className="text-xs text-[#64748B] tabular-nums">
                        شماره‌های معتبر انتخاب‌شده:{' '}
                        <strong className="text-[#061138]">
                          {toPersianDigits(chosenPhones.length)} نفر
                        </strong>
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={chosenPhones.length === 0}
                          onClick={() => {
                            void navigator.clipboard
                              ?.writeText(chosenPhones.join('\n'))
                              .then(() =>
                                showToast(
                                  `${toPersianDigits(chosenPhones.length)} شماره موبایل کپی شد ✓`
                                )
                              )
                              .catch(() => showToast('امکان کپی خودکار وجود نداشت.', 'info'));
                          }}
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>کپی شماره‌ها</span>
                        </Button>
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          disabled={!smsMessageText.trim()}
                          onClick={() => {
                            void navigator.clipboard
                              ?.writeText(smsMessageText)
                              .then(() => showToast('متن پیام کپی شد ✓'))
                              .catch(() => showToast('امکان کپی خودکار وجود نداشت.', 'info'));
                          }}
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>کپی متن پیام</span>
                        </Button>
                        {singleLinks?.isValidMobile ? (
                          <>
                            <a
                              href={singleLinks.smsHref}
                              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-full bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-extrabold transition-colors"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              <span>پیامک گوشی</span>
                            </a>
                            <a
                              href={singleLinks.whatsappHref}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-full bg-[#059669] hover:bg-[#047857] text-white text-xs font-extrabold transition-colors"
                            >
                              <span>واتساپ</span>
                            </a>
                          </>
                        ) : null}
                      </div>
                    </div>
                  );
                })()}
              </div>
            </form>

            {/* بخش‌های فرعی جمع‌شونده */}
            <div className="divide-y divide-[#EEF2F7] border-t border-[#EEF2F7]">
              {/* الگوهای آماده متن */}
              <div>
                <button
                  type="button"
                  aria-expanded={showSmsPresets}
                  onClick={() => setShowSmsPresets((v) => !v)}
                  className="w-full px-4 py-3 sm:px-5 flex items-center justify-between gap-2 text-right bg-[#FAFBFD] hover:bg-[#F3F6FC] transition-colors cursor-pointer"
                >
                  <span className="text-xs font-extrabold text-[#334155]">
                    الگوهای آماده پیامک ({toPersianDigits(smsPresets.length)})
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#64748B] transition-transform duration-200 ${
                      showSmsPresets ? 'rotate-180 text-[#0057FF]' : ''
                    }`}
                  />
                </button>
                {showSmsPresets ? (
                  <div className="p-4 sm:px-5 bg-white border-t border-[#F1F5F9] flex flex-wrap gap-2">
                    {smsPresets.map((preset) => {
                      const active = smsTemplateTitle === preset.label;
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => {
                            setSmsTemplateTitle(preset.label);
                            setSmsMessageText(preset.text);
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors border whitespace-nowrap ${
                            active
                              ? 'bg-[#0057FF] text-white border-[#0057FF]'
                              : 'bg-white text-[#334155] border-[#E2E8F0] hover:border-[#0057FF]'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>

              {/* جزئیات سهمیه و مصرف */}
              <div>
                <button
                  type="button"
                  aria-expanded={showSmsQuota}
                  onClick={() => setShowSmsQuota((v) => !v)}
                  className="w-full px-4 py-3 sm:px-5 flex items-center justify-between gap-2 text-right bg-[#FAFBFD] hover:bg-[#F3F6FC] transition-colors cursor-pointer"
                >
                  <span className="text-xs font-extrabold text-[#334155]">
                    جزئیات سهمیه و مصرف پیامک
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#64748B] transition-transform duration-200 ${
                      showSmsQuota ? 'rotate-180 text-[#0057FF]' : ''
                    }`}
                  />
                </button>
                {showSmsQuota ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[#F1F5F9] bg-white border-t border-[#F1F5F9] text-center">
                    <div className="px-3 py-3">
                      <span className="text-[11px] text-[#64748B] block">
                        باقی‌مانده
                      </span>
                      <span className="text-sm font-black text-[#0057FF] tabular-nums">
                        {toPersianDigits(remainingSms)} پیامک
                      </span>
                    </div>
                    <div className="px-3 py-3">
                      <span className="text-[11px] text-[#64748B] block">
                        شارژ اضافه
                      </span>
                      <span className="text-sm font-black text-[#059669] tabular-nums">
                        +{toPersianDigits(extraSms)} پیامک
                      </span>
                    </div>
                    <div className="px-3 py-3">
                      <span className="text-[11px] text-[#64748B] block">
                        ارسال‌شده
                      </span>
                      <span className="text-sm font-black text-[#061138] tabular-nums">
                        {toPersianDigits(smsSentSoFar)} پیامک
                      </span>
                    </div>
                    <div className="px-3 py-3">
                      <span className="text-[11px] text-[#64748B] block">
                        پیامک تایید نوبت
                      </span>
                      <span className="text-xs font-extrabold text-[#059669]">
                        رایگان و خودکار
                      </span>
                    </div>
                  </div>
                ) : null}
              </div>

              {/* تاریخچه ارسال‌های اخیر */}
              {bizSmsLogs.length > 0 ? (
                <div>
                  <button
                    type="button"
                    aria-expanded={showSmsHistory}
                    onClick={() => setShowSmsHistory((prev) => !prev)}
                    className="w-full px-4 py-3 sm:px-5 flex items-center justify-between gap-2 text-right bg-[#FAFBFD] hover:bg-[#F3F6FC] transition-colors cursor-pointer"
                  >
                    <span className="text-xs font-extrabold text-[#334155] tabular-nums">
                      تاریخچه ارسال‌های اخیر ({toPersianDigits(bizSmsLogs.length)})
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#64748B] transition-transform duration-200 ${
                        showSmsHistory ? 'rotate-180 text-[#0057FF]' : ''
                      }`}
                    />
                  </button>
                  {showSmsHistory ? (
                    <div className="divide-y divide-[#F1F5F9] max-h-56 overflow-y-auto bg-white border-t border-[#F1F5F9]">
                      {bizSmsLogs.slice(0, 8).map((log) => (
                        <div
                          key={log.id}
                          className="px-4 py-2.5 sm:px-5 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="font-extrabold text-[#061138] truncate">
                                {log.templateTitle}
                              </span>
                              <span className="text-[11px] text-[#64748B] tabular-nums whitespace-nowrap shrink-0">
                                · {toPersianDigits(log.recipientsCount)} گیرنده
                              </span>
                            </div>
                            <p className="text-[11px] text-[#64748B] truncate mt-0.5">
                              {log.messageText}
                            </p>
                          </div>
                          <span className="text-[11px] font-bold text-[#059669] tabular-nums whitespace-nowrap shrink-0">
                            {log.createdAtJalali}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
            </>
          )}
        </div>
      ) : null}

      {/* ۳. بخش مستقل کمپین‌های تخفیف */}
      {activeSection === 'CAMPAIGNS' ? (
        <div className="space-y-4" data-testid="marketing-section-campaigns">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="text-base sm:text-lg font-black text-[#061138] truncate">
                کمپین‌های تخفیف
              </h1>
              <span className="text-xs font-bold text-[#64748B] tabular-nums whitespace-nowrap">
                · {toPersianDigits(campaigns.length)} کمپین
              </span>
            </div>
          </div>

          <form
            onSubmit={handleCreateCampaign}
            className="rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-5 space-y-3.5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-5">
                <FormField id="cmp-title" label="عنوان کمپین" required>
                  <Input
                    id="cmp-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="مثلاً تخفیف ویژه وسط هفته..."
                  />
                </FormField>
              </div>

              <div className="sm:col-span-3">
                <FormField id="cmp-segment" label="جامعه هدف">
                  <Select
                    id="cmp-segment"
                    value={segment}
                    onChange={(e) => setSegment(e.target.value)}
                    options={[
                      { value: 'مشتریان وفادار', label: 'مشتریان وفادار' },
                      {
                        value: 'مشتریان طلایی VIP',
                        label: 'مشتریان طلایی VIP',
                      },
                      {
                        value: 'مشتریان غیرفعال',
                        label: 'مشتریان غیرفعال (۲ ماه)',
                      },
                      {
                        value: 'همه مشتریان',
                        label: 'همه مشتریان پرونده‌دار',
                      },
                    ]}
                  />
                </FormField>
              </div>

              <div className="sm:col-span-2">
                <FormField id="cmp-disc" label="درصد تخفیف">
                  <Input
                    id="cmp-disc"
                    dir="ltr"
                    type="number"
                    min={1}
                    max={90}
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
                  />
                </FormField>
              </div>

              <div className="sm:col-span-2">
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  className="w-full h-10"
                >
                  <Plus className="w-4 h-4" />
                  <span>ایجاد کمپین</span>
                </Button>
              </div>
            </div>

            {/* ایده‌های آماده جمع‌شونده */}
            <div className="border-t border-[#F1F5F9] pt-2.5">
              <button
                type="button"
                aria-expanded={showCampaignIdeas}
                onClick={() => setShowCampaignIdeas((v) => !v)}
                className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#64748B] hover:text-[#061138] cursor-pointer"
              >
                <span>ایده‌های سریع عنوان و درصد تخفیف</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    showCampaignIdeas ? 'rotate-180 text-[#0057FF]' : ''
                  }`}
                />
              </button>

              {showCampaignIdeas ? (
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  {[
                    'تخفیف ویژه وسط هفته',
                    'هدیه بازگشت مشتریان',
                    'پیشنهاد اختصاصی VIP',
                  ].map((idea) => (
                    <button
                      key={idea}
                      type="button"
                      onClick={() => setTitle(idea)}
                      className={`rounded-xl border px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        title === idea
                          ? 'border-[#0057FF] bg-[#EFF6FF] text-[#0057FF]'
                          : 'border-[#E2E8F0] bg-[#FAFBFD] text-[#475569] hover:border-[#0057FF]'
                      }`}
                    >
                      {idea}
                    </button>
                  ))}
                  <span aria-hidden="true" className="text-[#CBD5E1]">
                    |
                  </span>
                  {['10', '15', '20', '25'].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setDiscount(pct)}
                      className={`rounded-lg px-2 py-1 text-[11px] font-extrabold tabular-nums transition-colors cursor-pointer border ${
                        discount === pct
                          ? 'bg-[#0057FF] text-white border-[#0057FF]'
                          : 'bg-white border-[#E2E8F0] text-[#475569] hover:border-[#0057FF]'
                      }`}
                    >
                      {toPersianDigits(pct)}٪
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </form>

          {campaigns.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white px-4 py-8 text-center text-xs text-[#64748B]">
              هنوز کمپین تخفیفی ثبت نشده است.
            </div>
          ) : (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white divide-y divide-[#F1F5F9] overflow-hidden">
              {campaigns.map((cmp) => (
                <div
                  key={cmp.id}
                  className="px-4 py-3.5 sm:px-5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-xs sm:text-sm font-extrabold text-[#061138] truncate">
                        {cmp.title}
                      </h3>
                      <span className="text-[11px] font-bold text-[#059669] whitespace-nowrap shrink-0">
                        · {cmp.statusLabel}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#64748B] mt-1 tabular-nums">
                      <span>{cmp.targetSegment}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-bold text-[#0057FF]">
                        {toPersianDigits(cmp.discountPercent)}٪ تخفیف
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{cmp.createdAtJalali}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    data-campaign-send-sms
                    onClick={() => {
                      const nextMsg = `پیشنهاد ویژه «${cmp.title}» با ${toPersianDigits(
                        cmp.discountPercent
                      )}٪ تخفیف ویژه ${cmp.targetSegment} در ${
                        currentBiz?.name || 'سالن ما'
                      } فعال شد. منتظر حضور شما هستیم.`;
                      navigate('/app/sms', {
                        state: {
                          prefillTitle: cmp.title,
                          prefillMessage: nextMsg,
                        } satisfies MarketingSmsPrefillState,
                      });
                      showToast('متن کمپین در بخش پیامک آماده شد ✓');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] hover:bg-[#DBEAFE] px-3 py-1.5 text-[11px] font-extrabold text-[#0057FF] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <Send className="w-3 h-3" />
                    <span>ارسال پیامک</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {/* ۴. بخش مستقل تبلیغات و جایگاه ویژه (فقط از تنظیمات) */}
      {activeSection === 'SPONSORED' ? (
        <div
          id="sponsored-placement-section"
          className="space-y-4"
          data-testid="marketing-section-sponsored"
        >
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-base sm:text-lg font-black text-[#061138] truncate">
              تبلیغات و جایگاه ویژه
            </h1>
            <Link
              to="/me?cat=all"
              className="text-xs font-extrabold text-[#0057FF] hover:underline whitespace-nowrap shrink-0"
            >
              ویترین جست‌وجو ←
            </Link>
          </div>

          {isSponsoredActive && currentBiz ? (
            <div className="rounded-2xl border border-[#10B981]/50 bg-[#ECFDF5]/60 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2 text-[#065F46] tabular-nums">
                <span className="font-extrabold">★ جایگاه فعال</span>
                <span aria-hidden="true">·</span>
                <span>
                  {placementNameMap[
                    currentBiz.sponsoredPlacement || 'SEARCH_TOP'
                  ] || 'صدر جست‌وجو'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-bold">
                  {toPersianDigits(currentBiz.sponsoredDaysRemaining ?? 30)} روز باقی‌مانده
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {toPersianDigits(currentBiz.sponsoredImpressions ?? 165)} نمایش /{' '}
                  {toPersianDigits(currentBiz.sponsoredClicks ?? 24)} کلیک
                </span>
              </div>
            </div>
          ) : null}

          <div className="rounded-2xl border border-[#E2E8F0] bg-white divide-y divide-[#EEF2F7] overflow-hidden">
            {/* صدرنشینی نتایج جست‌وجو */}
            {(() => {
              const isExpanded = expandedPromoId === 'SEARCH_TOP';
              const weeklyPrice = searchBoostPkg.weeklyPriceToman ?? 590000;
              return (
                <div className={isExpanded ? 'bg-[#F8FAFF]' : 'bg-white'}>
                  <button
                    type="button"
                    data-promo-row="SEARCH_TOP"
                    aria-expanded={isExpanded}
                    onClick={() =>
                      setExpandedPromoId((prev) =>
                        prev === 'SEARCH_TOP' ? null : 'SEARCH_TOP'
                      )
                    }
                    className="w-full px-4 py-3.5 sm:px-5 flex items-center justify-between gap-3 text-right cursor-pointer hover:bg-[#FAFBFD]"
                  >
                    <div className="min-w-0 flex-1">
                      <span className="text-xs sm:text-sm font-extrabold text-[#061138] block truncate">
                        صدرنشینی نتایج جست‌وجو
                      </span>
                      <span className="text-[11px] text-[#64748B] block mt-0.5">
                        ۷ یا ۱۴ روزه{isSponsoredActive ? ' · فعال روی سالن' : ''}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs sm:text-sm font-extrabold text-[#0057FF] tabular-nums whitespace-nowrap">
                        {formatPriceToman(weeklyPrice)}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#64748B] transition-transform duration-200 ${
                          isExpanded ? 'rotate-180 text-[#0057FF]' : ''
                        }`}
                      />
                    </div>
                  </button>

                  {isExpanded ? (
                    <div className="px-4 pb-4 sm:px-5 sm:pb-5 pt-3 border-t border-[#E2E8F0] space-y-3 bg-white">
                      <div className="grid grid-cols-2 gap-2.5 text-center">
                        <div className="rounded-xl border border-[#E2E8F0] px-3 py-2">
                          <span className="text-[11px] text-[#64748B] block">
                            ۷ روزه
                          </span>
                          <span className="text-xs sm:text-sm font-extrabold text-[#061138] tabular-nums">
                            {formatPriceToman(weeklyPrice)}
                          </span>
                        </div>
                        <div className="rounded-xl border border-[#BFDBFE] bg-[#F8FAFF] px-3 py-2">
                          <span className="text-[11px] font-bold text-[#0057FF] block">
                            ۱۴ روزه
                          </span>
                          <span className="text-xs sm:text-sm font-extrabold text-[#0057FF] tabular-nums">
                            {formatPriceToman(searchBoostPkg.priceToman)}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-2.5 pt-1">
                        <div>
                          <label
                            htmlFor="boost-badge-label"
                            className="block text-[11px] font-bold text-[#334155] mb-1"
                          >
                            متن برچسب روی کارت سالن
                          </label>
                          <div className="flex items-center gap-2">
                            <Input
                              id="boost-badge-label"
                              value={sponsoredLabelInput}
                              onChange={(e) =>
                                setSponsoredLabelInput(e.target.value)
                              }
                              placeholder="مثلاً پیشنهاد ویژه · ۲۰٪ تخفیف"
                            />
                            {isSponsoredActive ? (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={handleUpdateActiveLabel}
                              >
                                ثبت
                              </Button>
                            ) : null}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label
                              htmlFor="boost-target-cat"
                              className="block text-[11px] font-bold text-[#475569] mb-1"
                            >
                              اولویت دسته‌بندی
                            </label>
                            <select
                              id="boost-target-cat"
                              value={sponsoredTargetCategory}
                              onChange={(e) =>
                                setSponsoredTargetCategory(e.target.value)
                              }
                              className="w-full rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-2 text-xs font-bold text-[#061138]"
                            >
                              <option value="ALL">همه دسته‌بندی‌ها</option>
                              {categories.map((cat) => (
                                <option key={cat.id} value={cat.slug}>
                                  {cat.title}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label
                              htmlFor="boost-target-nb"
                              className="block text-[11px] font-bold text-[#475569] mb-1"
                            >
                              اولویت محله
                            </label>
                            <select
                              id="boost-target-nb"
                              value={sponsoredTargetNeighborhood}
                              onChange={(e) =>
                                setSponsoredTargetNeighborhood(e.target.value)
                              }
                              className="w-full rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-2 text-xs font-bold text-[#061138]"
                            >
                              <option value="ALL">کل شهر</option>
                              {ISFAHAN_NEIGHBORHOODS.map((nb) => (
                                <option key={nb} value={nb}>
                                  {nb}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>

                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        fullWidth
                        onClick={() =>
                          setCheckoutItem({
                            itemType: 'AD_PACKAGE',
                            itemId: searchBoostPkg.id,
                            itemTitle: searchBoostPkg.title,
                            baseAmountToman: searchBoostPkg.priceToman,
                            weeklyAmountToman: weeklyPrice,
                            defaultPlacement: 'SEARCH_TOP',
                            defaultDurationDays: 14,
                            defaultLabel: sponsoredLabelInput,
                          })
                        }
                      >
                        <CreditCard className="w-4 h-4" />
                        <span>
                          {isSponsoredActive
                            ? 'تمدید جایگاه صدر جست‌وجو'
                            : 'رزرو جایگاه صدر جست‌وجو'}
                        </span>
                      </Button>
                    </div>
                  ) : null}
                </div>
              );
            })()}

            {/* بنر ویژه صفحه اول */}
            {(() => {
              const isExpanded = expandedPromoId === 'HOME_BANNER';
              const weeklyPrice = homeBannerPkg.weeklyPriceToman ?? 890000;
              return (
                <div className={isExpanded ? 'bg-[#F8FAFF]' : 'bg-white'}>
                  <button
                    type="button"
                    data-promo-row="HOME_BANNER"
                    aria-expanded={isExpanded}
                    onClick={() =>
                      setExpandedPromoId((prev) =>
                        prev === 'HOME_BANNER' ? null : 'HOME_BANNER'
                      )
                    }
                    className="w-full px-4 py-3.5 sm:px-5 flex items-center justify-between gap-3 text-right cursor-pointer hover:bg-[#FAFBFD]"
                  >
                    <div className="min-w-0 flex-1">
                      <span className="text-xs sm:text-sm font-extrabold text-[#061138] block truncate">
                        بنر ویژه صفحه اول
                      </span>
                      <span className="text-[11px] text-[#64748B] block mt-0.5">
                        ۷ یا ۱۴ روزه · ویترین صفحه اصلی
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs sm:text-sm font-extrabold text-[#0057FF] tabular-nums whitespace-nowrap">
                        {formatPriceToman(weeklyPrice)}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#64748B] transition-transform duration-200 ${
                          isExpanded ? 'rotate-180 text-[#0057FF]' : ''
                        }`}
                      />
                    </div>
                  </button>

                  {isExpanded ? (
                    <div className="px-4 pb-4 sm:px-5 sm:pb-5 pt-3 border-t border-[#E2E8F0] space-y-3 bg-white">
                      <div className="grid grid-cols-2 gap-2.5 text-center">
                        <div className="rounded-xl border border-[#E2E8F0] px-3 py-2">
                          <span className="text-[11px] text-[#64748B] block">
                            ۷ روزه
                          </span>
                          <span className="text-xs sm:text-sm font-extrabold text-[#061138] tabular-nums">
                            {formatPriceToman(weeklyPrice)}
                          </span>
                        </div>
                        <div className="rounded-xl border border-[#BFDBFE] bg-[#F8FAFF] px-3 py-2">
                          <span className="text-[11px] font-bold text-[#0057FF] block">
                            ۱۴ روزه
                          </span>
                          <span className="text-xs sm:text-sm font-extrabold text-[#0057FF] tabular-nums">
                            {formatPriceToman(homeBannerPkg.priceToman)}
                          </span>
                        </div>
                      </div>

                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        fullWidth
                        onClick={() =>
                          setCheckoutItem({
                            itemType: 'AD_PACKAGE',
                            itemId: homeBannerPkg.id,
                            itemTitle: homeBannerPkg.title,
                            baseAmountToman: homeBannerPkg.priceToman,
                            weeklyAmountToman: weeklyPrice,
                            defaultPlacement: 'HOME_BANNER',
                            defaultDurationDays: 14,
                            defaultLabel:
                              sponsoredLabelInput.trim() || 'بنر ویژه صفحه اول',
                          })
                        }
                      >
                        <CreditCard className="w-4 h-4" />
                        <span>رزرو بنر ویژه صفحه اول</span>
                      </Button>
                    </div>
                  ) : null}
                </div>
              );
            })()}
          </div>

          {bizOrders.length > 0 ? (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden">
              <button
                type="button"
                aria-expanded={showAdOrders}
                onClick={() => setShowAdOrders((v) => !v)}
                className="w-full px-4 py-3 sm:px-5 flex items-center justify-between gap-2 text-right bg-[#FAFBFD] hover:bg-[#F3F6FC] transition-colors cursor-pointer"
              >
                <span className="text-xs font-extrabold text-[#334155] tabular-nums">
                  تاریخچه سفارش‌های تبلیغات و پیامک ({toPersianDigits(bizOrders.length)})
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-[#64748B] transition-transform duration-200 ${
                    showAdOrders ? 'rotate-180 text-[#0057FF]' : ''
                  }`}
                />
              </button>

              {showAdOrders ? (
                <div className="p-3 sm:p-4 border-t border-[#EEF2F7]">
                  <ResponsiveTable
                    keyExtractor={(o) => o.id}
                    data={bizOrders}
                    columns={[
                      {
                        key: 'id',
                        header: 'کد سفارش',
                        render: (o) => (
                          <span className="font-mono text-xs font-bold text-[#0057FF]">
                            {o.id}
                          </span>
                        ),
                      },
                      {
                        key: 'title',
                        header: 'بسته / جایگاه',
                        render: (o) => (
                          <span className="font-bold text-[#061138]">
                            {o.itemTitle}
                          </span>
                        ),
                      },
                      {
                        key: 'amount',
                        header: 'مبلغ',
                        render: (o) => (
                          <span className="font-extrabold text-[#0057FF] tabular-nums">
                            {formatPriceToman(o.amountToman)}
                          </span>
                        ),
                      },
                      {
                        key: 'status',
                        header: 'وضعیت',
                        render: (o) => (
                          <StatusBadge
                            label={
                              o.status === 'APPROVED'
                                ? 'تایید و فعال شد'
                                : o.status === 'REJECTED'
                                  ? 'رد شده'
                                  : 'در انتظار تایید'
                            }
                            tone={
                              o.status === 'APPROVED'
                                ? 'success'
                                : o.status === 'REJECTED'
                                  ? 'danger'
                                  : 'warning'
                            }
                          />
                        ),
                      },
                    ]}
                  />
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* مودال انتخاب بسته شارژ پیامک بدون انقضا (۱۰۰ / ۲۰۰ / ۵۰۰ تایی) */}
      <Modal
        isOpen={smsPackPickerOpen}
        onClose={() => setSmsPackPickerOpen(false)}
        title="انتخاب بسته شارژ پیامک (بدون انقضا)"
      >
        <div className="space-y-3">
          <p className="text-xs text-[#475569] leading-6">
            بسته‌های پیامکی خریداری‌شده <strong>بدون تاریخ انقضا</strong> به حساب شما اضافه می‌شوند و حتی با تغییر یا تمدید پلن نیز حفظ می‌گردند. هنگام ارسال پیامک، ابتدا سهمیه هدیه ماهانه پلن مصرف می‌شود و سپس از اعتبار شارژ کم می‌گردد.
          </p>
          <div className="grid grid-cols-1 gap-2.5">
            {TIMETO_SMS_PACKAGES.map((pack) => (
              <div
                key={pack.id}
                data-testid={`sms-pack-card-${pack.smsCount}`}
                className={`rounded-2xl border p-3.5 flex flex-wrap items-center justify-between gap-3 transition-colors ${
                  pack.isPopular
                    ? 'border-[#0057FF] bg-[#F5F9FF]'
                    : 'border-[#E2E8F0] bg-white hover:border-[#CBD5E1]'
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-black text-[#061138] tabular-nums">
                      {pack.shortTitle}
                    </span>
                    {pack.badge ? (
                      <span
                        className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md ${
                          pack.isPopular
                            ? 'bg-[#0057FF] text-white'
                            : 'bg-[#F1F5F9] text-[#475569]'
                        }`}
                      >
                        {pack.badge}
                      </span>
                    ) : null}
                  </div>
                  <p className="text-[11px] text-[#64748B] leading-5">
                    {pack.description}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-xs font-black text-[#061138] tabular-nums">
                    {formatPriceToman(pack.priceToman)}
                  </span>
                  <Button
                    type="button"
                    variant={pack.isPopular ? 'primary' : 'outline'}
                    size="sm"
                    onClick={() => {
                      setSmsPackPickerOpen(false);
                      setCheckoutItem({
                        itemType: 'SMS_PACK',
                        itemId: pack.id,
                        itemTitle: pack.title,
                        baseAmountToman: pack.priceToman,
                        smsCount: pack.smsCount,
                      });
                    }}
                  >
                    انتخاب و پرداخت
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Modal>

      {currentBiz?.id ? (
        <EasyCheckoutModal
          isOpen={Boolean(checkoutItem)}
          onClose={() => setCheckoutItem(null)}
          item={checkoutItem}
          businessId={currentBiz.id}
          businessName={currentBiz.name || 'سالن زیبایی شما'}
        />
      ) : null}
    </div>
  );
};

/** ۱۱. گزارش‌ها، حسابداری دوحالته دخل روزانه و آمار عملکرد (/app/analytics) */
export const BusinessAnalyticsPage: React.FC = () => {
  const {
    currentBusiness,
    businesses,
    specialists,
    affiliations,
    appointments,
    discountCodes,
    customers,
    reviews,
    replyToReview,
    reportReviewAbuse,
    activePlanId,
    dailyIncomeLogs,
    addDailyIncomeLog,
    deleteDailyIncomeLog,
    settleAppointmentInPerson,
    paymentConfig,
    settlementRequests,
    requestWalletSettlement,
    referralRedemptions,
    showToast,
  } = usePrototypeData();
  const currentBiz = currentBusiness;
  const isFreePlan = isFreeSubscriptionPlan(
    activePlanId,
    currentBiz?.subscriptionPlan
  );

  const [searchParams, setSearchParams] = useSearchParams();
  type AnalyticsMainTab = 'cashbox' | 'payouts' | 'reports' | 'reviews';
  const rawTabParam = searchParams.get('tab');
  const activeAnalyticsTab: AnalyticsMainTab =
    rawTabParam === 'payouts' ||
    rawTabParam === 'reports' ||
    rawTabParam === 'reviews'
      ? rawTabParam
      : 'cashbox';
  const setActiveAnalyticsTab = (nextTab: AnalyticsMainTab) => {
    const next = new URLSearchParams(searchParams);
    if (nextTab === 'cashbox') {
      next.delete('tab');
    } else {
      next.set('tab', nextTab);
    }
    setSearchParams(next, { replace: true });
  };

  // استیت ثبت سریع دخل روزانه یک‌جا (کارت‌خوان / نقد / کارت‌به‌کارت)
  const [bulkIncomeAmount, setBulkIncomeAmount] = React.useState('');
  const [bulkIncomeMethod, setBulkIncomeMethod] = React.useState<
    'POS_CARD' | 'CASH' | 'CARD_TO_CARD'
  >('POS_CARD');
  const [bulkIncomeNote, setBulkIncomeNote] = React.useState('');
  const [showBulkLogs, setShowBulkLogs] = React.useState(false);
  const [showAllBulkLogs, setShowAllBulkLogs] = React.useState(false);
  const [selectedFinanceSpecialistKey, setSelectedFinanceSpecialistKey] =
    React.useState<string>('ALL');
  const [settleStatusFilter, setSettleStatusFilter] = React.useState<
    'ALL' | 'UNSETTLED' | 'SETTLED'
  >('ALL');
  const [settleSearchQuery, setSettleSearchQuery] = React.useState('');
  const [expandedSettleAptId, setExpandedSettleAptId] = React.useState<
    string | null
  >(null);
  const [showAllSettleApts, setShowAllSettleApts] = React.useState(false);

  // استیت پاپ‌آپ تایید شبا هنگام درخواست تسویه در صفحه مالی
  const [showAnalyticsShebaModal, setShowAnalyticsShebaModal] =
    React.useState(false);
  const [dontAskAnalyticsShebaAgain, setDontAskAnalyticsShebaAgain] =
    React.useState(false);

  const [expandedReviewId, setExpandedReviewId] = React.useState<string | null>(
    null
  );
  const [replyingReviewId, setReplyingReviewId] = React.useState<string | null>(
    null
  );
  const [replyDraftText, setReplyDraftText] = React.useState('');
  const [reviewActionNotice, setReviewActionNotice] = React.useState<
    string | null
  >(null);

  const bizReviews = currentBiz
    ? reviews.filter((r) => r.businessId === currentBiz.id)
    : [];

  const specialistFinancialSync = React.useMemo(
    () =>
      currentBiz
        ? computeSpecialistFinancialSync({
            hostBusinessId: currentBiz.id,
            hostBusinessSlug: currentBiz.slug,
            hostBusinessName: currentBiz.name,
            appointments,
            internalSpecialists: specialists,
            affiliations,
            allBusinesses: businesses,
          })
        : { rows: [], syncedAppointments: [] },
    [currentBiz, appointments, specialists, affiliations, businesses]
  );

  // فقط نوبت‌هایی که تسویه بیعانه آن‌ها به حساب خود همین کسب‌وکار است در کیف پول سالن محاسبه می‌شوند
  const bizAppointments = currentBiz
    ? appointments.filter((a) => {
        const belongsDirectly =
          a.businessId === currentBiz.id ||
          a.businessSlug === currentBiz.slug ||
          a.businessName === currentBiz.name;
        const settledToHost =
          a.hostBusinessId === currentBiz.id &&
          a.settlementRecipientBusinessId === currentBiz.id;
        return belongsDirectly || settledToHost;
      })
    : [];
  const bizCustomers = currentBiz
    ? customers.filter((c) => !c.businessId || c.businessId === currentBiz.id)
    : [];
  const bizIncomeLogs = currentBiz
    ? dailyIncomeLogs.filter((l) => l.businessId === currentBiz.id)
    : [];
  const bizSettlements = currentBiz
    ? settlementRequests.filter((s) => s.businessId === currentBiz.id)
    : [];

  const activeOrDoneAppointments = bizAppointments.filter(
    (a) => a.status !== AppointmentStatus.Cancelled
  );
  // استخراج دقیق و بدون خطای بیعانه پرداخت‌شده آنلاین و تفکیک کمیسیون پلتفرم برای تمامی نوبت‌ها
  const onlineDepositsTotalToman = activeOrDoneAppointments.reduce((sum, a) => {
    const bd = resolveAppointmentFinancialBreakdown({
      appointment: a,
      business: currentBiz,
      commissionConfig: paymentConfig,
    });
    return sum + bd.baseDepositToman;
  }, 0);
  const totalPlatformCommissionDeductedToman = activeOrDoneAppointments.reduce(
    (sum, a) => {
      const bd = resolveAppointmentFinancialBreakdown({
        appointment: a,
        business: currentBiz,
        commissionConfig: paymentConfig,
      });
      return sum + bd.platformCommissionToman;
    },
    0
  );
  const netSalonDepositsCreditedToman = Math.max(
    0,
    onlineDepositsTotalToman - totalPlatformCommissionDeductedToman
  );
  const bizReferralRewardsToman = currentBiz
    ? referralRedemptions
        .filter(
          (r) =>
            r.referrerType === 'BUSINESS' && r.referrerEntityId === currentBiz.id
        )
        .reduce((sum, r) => sum + (Number(r.rewardAmountToman) || 0), 0)
    : 0;
  const totalPaidSettlementsToman = bizSettlements
    .filter((s) => s.status === 'PAID')
    .reduce((sum, s) => sum + (Number(s.netPayoutToman) || 0), 0);
  const computedWalletBalanceToman = Math.max(
    0,
    netSalonDepositsCreditedToman +
      bizReferralRewardsToman -
      totalPaidSettlementsToman
  );
  const lockedFutureEscrowToman = activeOrDoneAppointments
    .filter((a) => !isAppointmentEligibleForSettlement(a))
    .reduce((sum, a) => {
      const bd = resolveAppointmentFinancialBreakdown({
        appointment: a,
        business: currentBiz,
        commissionConfig: paymentConfig,
      });
      return sum + bd.salonNetDepositCreditedToman;
    }, 0);
  const releasableWalletToman = Math.max(
    0,
    computedWalletBalanceToman - lockedFutureEscrowToman
  );

  // مجموع الباقی هنوز تسویه‌نشده در سالن
  const remainingUnsettledInSalonToman = activeOrDoneAppointments.reduce(
    (sum, a) => {
      if (a.inPersonSettled) return sum;
      const bd = resolveAppointmentFinancialBreakdown({
        appointment: a,
        business: currentBiz,
        commissionConfig: paymentConfig,
      });
      return sum + bd.remainingInSalonToman;
    },
    0
  );
  const bulkLogsRevenueToman = bizIncomeLogs
    .filter((l) => l.entryType === 'DAILY_BULK')
    .reduce((sum, l) => sum + (l.amountToman || 0), 0);
  const inPersonTotalToman = bizIncomeLogs.reduce(
    (sum, l) => sum + (l.amountToman || 0),
    0
  );
  const totalRevenueToman = netSalonDepositsCreditedToman + inPersonTotalToman;

  const unsettledAppointmentsCount = activeOrDoneAppointments.filter(
    (a) => !a.inPersonSettled
  ).length;
  const settledAppointmentsCount =
    activeOrDoneAppointments.length - unsettledAppointmentsCount;
  const discountFinancialSummary = React.useMemo(
    () =>
      computeDiscountFinancialSummary({
        businessId: currentBiz?.id || '',
        appointments: activeOrDoneAppointments,
        discountCodes,
      }),
    [currentBiz?.id, activeOrDoneAppointments, discountCodes]
  );

  const filteredSettleAppointments = React.useMemo(() => {
    const q = settleSearchQuery.trim().toLowerCase();
    return activeOrDoneAppointments.filter((apt) => {
      if (settleStatusFilter === 'UNSETTLED' && apt.inPersonSettled) {
        return false;
      }
      if (settleStatusFilter === 'SETTLED' && !apt.inPersonSettled) {
        return false;
      }
      if (!q) return true;
      const haystack = `${apt.customerName || ''} ${apt.serviceTitle || ''} ${
        apt.dateJalali || ''
      } ${apt.timeSlot || ''}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [activeOrDoneAppointments, settleStatusFilter, settleSearchQuery]);

  const INITIAL_SETTLE_LIMIT = 6;
  const visibleSettleAppointments = showAllSettleApts
    ? filteredSettleAppointments
    : filteredSettleAppointments.slice(0, INITIAL_SETTLE_LIMIT);

  const INITIAL_BULK_LOGS_LIMIT = 6;
  const visibleBulkLogs = showAllBulkLogs
    ? bizIncomeLogs
    : bizIncomeLogs.slice(0, INITIAL_BULK_LOGS_LIMIT);

  // تجمیع برداشت‌های شبا به تفکیک هر روز (برای گزارش روزانه برداشت‌ها)
  const dailyWithdrawalsSummary = React.useMemo(() => {
    const map = new Map<
      string,
      { dateJalali: string; totalAmount: number; count: number; paidCount: number }
    >();
    for (const item of bizSettlements) {
      const key = item.createdAtJalali || 'امروز';
      const existing = map.get(key) ?? {
        dateJalali: key,
        totalAmount: 0,
        count: 0,
        paidCount: 0,
      };
      existing.totalAmount += item.amountToman || 0;
      existing.count += 1;
      if (item.status === 'PAID') existing.paidCount += 1;
      map.set(key, existing);
    }
    return Array.from(map.values());
  }, [bizSettlements]);

  const handleAddDailyBulkIncome = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentBiz) return;
    const numericAmount = parseNumericInput(bulkIncomeAmount);
    if (!numericAmount || numericAmount <= 0) return;
    addDailyIncomeLog({
      businessId: currentBiz.id,
      dateJalali: getUpcomingJalaliDays(1)[0]?.dateJalali || 'امروز',
      amountToman: numericAmount,
      paymentMethod: bulkIncomeMethod,
      entryType: 'DAILY_BULK',
      note:
        bulkIncomeNote.trim() ||
        'ثبت یک‌جای دخل روزانه حضوری (کارت‌خوان و نقدی)',
    });
    setBulkIncomeAmount('');
    setBulkIncomeNote('');
  };

  const repeatCustomersCount = bizCustomers.filter(
    (c) => (c.totalVisits ?? 0) >= 2
  ).length;
  const repeatRatePct =
    bizCustomers.length > 0
      ? Math.round((repeatCustomersCount / bizCustomers.length) * 100)
      : 0;

  const serviceRevenueMap = new Map<string, number>();
  for (const apt of activeOrDoneAppointments) {
    const prev = serviceRevenueMap.get(apt.serviceTitle) ?? 0;
    const aptBd = resolveAppointmentFinancialBreakdown({
      appointment: apt,
      business: currentBiz,
    });
    const realCollectedForApt =
      aptBd.salonNetDepositCreditedToman +
      (apt.inPersonSettled ? apt.inPersonSettledAmountToman || 0 : 0);
    serviceRevenueMap.set(apt.serviceTitle, prev + realCollectedForApt);
  }
  if (bulkLogsRevenueToman > 0) {
    serviceRevenueMap.set(
      'دخل روزانه حضوری (ثبت یک‌جا)',
      (serviceRevenueMap.get('دخل روزانه حضوری (ثبت یک‌جا)') ?? 0) +
        bulkLogsRevenueToman
    );
  }
  const popularBreakdown = Array.from(serviceRevenueMap.entries()).map(
    ([name, amount]) => ({
      name,
      amount,
      pct:
        totalRevenueToman > 0
          ? Math.max(5, Math.round((amount / totalRevenueToman) * 100))
          : 0,
    })
  );

  const monthlyTrend = [
    { month: 'خرداد', value: 0, label: '۰' },
    { month: 'تیر', value: 0, label: '۰' },
    { month: 'مرداد', value: 0, label: '۰' },
    { month: 'شهریور', value: 0, label: '۰' },
    { month: 'مهر', value: 0, label: '۰' },
    {
      month: 'آبان',
      value: Math.round(totalRevenueToman / 1000000),
      label:
        totalRevenueToman > 0
          ? `${toPersianDigits(Math.round(totalRevenueToman / 100000) / 10)} م`
          : '۰',
    },
  ];

  const triggerAnalyticsShebaPayout = () => {
    if (!currentBiz) return;
    if (!currentBiz.bankShebaNumber && !currentBiz.bankCardNumber) {
      showToast(
        'ابتدا شماره شبا یا شماره کارت خود را در بخش «پروفایل سالن ← شبا و حساب بانکی» ثبت کنید.',
        'warning'
      );
      return;
    }
    if (!currentBiz.contractAccepted) {
      showToast(
        'لطفاً ابتدا در بخش «پروفایل سالن ← شبا و حساب بانکی» تیک تایید مفاد قرارداد همکاری را بزنید.',
        'warning'
      );
      return;
    }
    if (computedWalletBalanceToman <= 0) {
      showToast('موجودی قابل برداشت بیعانه در حال حاضر صفر است.', 'warning');
      return;
    }
    if (releasableWalletToman <= 0) {
      showToast(
        'موجودی فعلی مربوط به نوبت‌های آینده است و پس از انجام نوبت برای تسویه هفتگی شبا آزاد می‌شود.',
        'warning'
      );
      return;
    }
    const cleanDigits = (
      currentBiz.bankShebaNumber ||
      currentBiz.bankCardNumber ||
      ''
    ).replace(/\D/g, '');
    const skipKey = `timeto_skip_sheba_confirm_${currentBiz.id}_${cleanDigits}`;
    if (
      typeof window !== 'undefined' &&
      window.localStorage.getItem(skipKey) === '1'
    ) {
      requestWalletSettlement(currentBiz.id);
    } else {
      setDontAskAnalyticsShebaAgain(false);
      setShowAnalyticsShebaModal(true);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        title="مالی، دخل روزانه و تسویه شبا"
        subtitle="کارمزد ۰٪ روی بیعانه‌ها · تسویه هفتگی شبا (شنبه‌ها)"
        routePattern="/app/analytics"
        breadcrumbs={[
          { label: 'پنل کسب‌وکار', href: '/app' },
          { label: 'مالی و گزارش‌ها' },
        ]}
      />

      {/* نوار ۳ شاخص کلیدی مالی (همیشه در دید بالای صفحه) */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5 sm:gap-4">
        <Card className="!p-3 sm:!p-4 space-y-1">
          <p className="text-[11px] sm:text-xs font-bold text-[#64748B] leading-snug">
            کل دریافتی واقعی سالن
          </p>
          <p className="text-base sm:text-xl font-black text-[#061138] tabular-nums">
            {totalRevenueToman > 0 ? formatPriceToman(totalRevenueToman) : '۰ تومان'}
          </p>
          <p className="text-[10px] sm:text-[11px] text-[#64748B] font-semibold tabular-nums leading-relaxed">
            آنلاین:{' '}
            {netSalonDepositsCreditedToman > 0
              ? formatPriceToman(netSalonDepositsCreditedToman)
              : '۰ تومان'}{' '}
            · حضوری:{' '}
            {inPersonTotalToman > 0
              ? formatPriceToman(inPersonTotalToman)
              : '۰ تومان'}
          </p>
        </Card>

        <Card className="!p-3 sm:!p-4 space-y-1">
          <p className="text-[11px] sm:text-xs font-bold text-[#64748B] leading-snug">
            بیعانه‌های آنلاین واریزی
          </p>
          <p className="text-base sm:text-xl font-black text-[#059669] tabular-nums">
            {onlineDepositsTotalToman > 0
              ? formatPriceToman(onlineDepositsTotalToman)
              : '۰ تومان'}
          </p>
          <p className="text-[10px] sm:text-[11px] text-[#059669] font-bold tabular-nums">
            کارمزد ۰٪ · بازگشت {toPersianDigits(repeatRatePct)}٪
          </p>
        </Card>

        <Card className="col-span-2 md:col-span-1 !p-3 sm:!p-4 flex items-center justify-between gap-2.5">
          <div className="space-y-0.5 min-w-0">
            <p className="text-[11px] sm:text-xs font-bold text-[#64748B]">
              موجودی آزاد قابل تسویه شبا
            </p>
            <p className="text-base sm:text-xl font-black text-[#0057FF] tabular-nums">
              {releasableWalletToman > 0
                ? formatPriceToman(releasableWalletToman)
                : '۰ تومان'}
            </p>
            <span className="text-[10px] sm:text-[11px] text-[#B45309] font-bold tabular-nums block">
              بلوکه نوبت آینده:{' '}
              {lockedFutureEscrowToman > 0
                ? formatPriceToman(lockedFutureEscrowToman)
                : '۰ تومان'}
            </span>
          </div>
          <button
            type="button"
            onClick={triggerAnalyticsShebaPayout}
            className="shrink-0 px-3 py-2 rounded-xl bg-[#0057FF] hover:bg-[#0046CC] text-white text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap"
          >
            تسویه شبا ←
          </button>
        </Card>
      </div>

      {/* تب‌های اصلی بالای صفحه مالی (جلوگیری از اسکرول طولانی) */}
      <div
        role="tablist"
        aria-label="بخش‌های صفحه مالی و گزارش‌ها"
        data-testid="analytics-main-tabs"
        className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1.5 rounded-2xl bg-white border border-[#E2E8F0]"
      >
        {(
          [
            {
              id: 'cashbox' as const,
              label: 'دخل و تسویه حضوری',
              mobileLabel: 'دخل و حضوری',
              icon: Wallet,
              badge:
                unsettledAppointmentsCount > 0
                  ? unsettledAppointmentsCount
                  : null,
            },
            {
              id: 'payouts' as const,
              label: 'تسویه شبا',
              mobileLabel: 'تسویه شبا',
              icon: CreditCard,
              badge: bizSettlements.length > 0 ? bizSettlements.length : null,
            },
            {
              id: 'reports' as const,
              label: 'گزارش‌ها و نمودار',
              mobileLabel: 'گزارش و نمودار',
              icon: TrendingUp,
              badge: null,
            },
            {
              id: 'reviews' as const,
              label: 'دیدگاه‌ها',
              mobileLabel: 'دیدگاه‌ها',
              icon: MessageSquare,
              badge: bizReviews.length > 0 ? bizReviews.length : null,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isActive = activeAnalyticsTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              data-testid={`analytics-tab-${tab.id}`}
              onClick={() => setActiveAnalyticsTab(tab.id)}
              className={`w-full inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2.5 rounded-xl text-[11px] sm:text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-[#0057FF] text-white shadow-xs'
                  : 'text-[#475569] hover:text-[#061138] hover:bg-[#F8FAFC]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="sm:hidden">{tab.mobileLabel}</span>
              <span className="hidden sm:inline">{tab.label}</span>
              {tab.badge !== null ? (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-black tabular-nums ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-[#F1F5F9] text-[#475569]'
                  }`}
                >
                  {toPersianDigits(tab.badge)}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* ================= تب ۳: گزارش‌ها، نمودارها، تفکیک متخصصان و تخفیف‌ها ================= */}
      {activeAnalyticsTab === 'reports' ? (
        <div className="space-y-4">
          <div
            className={`grid grid-cols-1 lg:grid-cols-12 gap-4 ${
              isFreePlan ? 'opacity-60 pointer-events-none select-none' : ''
            }`}
          >
            <Card className="lg:col-span-7 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm sm:text-base font-extrabold text-[#061138]">
                  سهم خدمات و دخل روزانه از درآمد ماه
                </h2>
                {isFreePlan ? (
                  <StatusBadge label="🔒 ویژه پلن حرفه‌ای" tone="warning" />
                ) : null}
              </div>
              <div className="space-y-3.5">
                {(popularBreakdown.length > 0
                  ? popularBreakdown
                  : [
                      { name: 'خدمات اصلی مرکز (در انتظار اولین رزرو)', pct: 0, amount: 0 },
                      { name: 'پکیج‌ها و خدمات مکمل', pct: 0, amount: 0 },
                      { name: 'مراجعات حضوری و نوبت‌های آنلاین', pct: 0, amount: 0 },
                    ]
                ).map((item) => (
                  <div key={item.name} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-extrabold text-[#061138] truncate">
                        {item.name}
                      </span>
                      <span className="tabular-nums text-[#64748B] font-semibold shrink-0">
                        {toPersianDigits(item.pct)}٪ ({formatPriceToman(item.amount)})
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[#EFF6FF] overflow-hidden">
                      <div
                        className="h-full bg-[#0057FF] rounded-full transition-all"
                        style={{ width: `${Math.max(item.pct, 0)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="lg:col-span-5 space-y-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm sm:text-base font-extrabold text-[#061138]">
                    روند ۶ ماهه درآمد سالن
                  </h2>
                  {isFreePlan ? (
                    <StatusBadge label="🔒 ویژه پلن حرفه‌ای" tone="warning" />
                  ) : null}
                </div>
                <p className="text-xs text-[#64748B] mt-0.5">
                  نمودار درآمد ماهانه بر اساس نوبت‌های ثبت‌شده و دخل حضوری
                </p>
              </div>

              <div className="h-40 pt-4 flex items-end justify-between gap-2 border-b border-[#E2E8F0] pb-2">
                {monthlyTrend.map((m) => (
                  <div
                    key={m.month}
                    className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end"
                  >
                    <span className="text-[10px] font-bold text-[#64748B] tabular-nums">
                      {m.label}
                    </span>
                    <div
                      className="w-full max-w-[30px] rounded-t-lg bg-[#0057FF]"
                      style={{
                        height: `${Math.max(6, Math.min(100, m.value * 5))}%`,
                      }}
                    />
                    <span className="text-[11px] font-semibold text-[#64748B]">
                      {m.month}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          </div>

      {/* گزارش مالی کدهای تخفیف (همگام‌سازی خودکار با بیعانه و مبلغ خالص نوبت‌ها) */}
      <Card
        className="border-emerald-200/80 bg-white space-y-3"
        data-testid="analytics-discount-financial-card"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm sm:text-base font-black text-[#061138] flex items-center gap-2">
              <Tag className="w-4 h-4 text-rose-600" />
              گزارش مالی کدهای تخفیف خدمات
            </h2>
            <p className="text-[11px] text-[#475569] mt-0.5">
              مبلغ بیعانه آنلاین، الباقی قابل دریافت در سالن و گزارش مالی همه نوبت‌ها بر اساس مبلغ خالص پس از کسر کد تخفیف محاسبه می‌شود.
            </p>
          </div>
          <Link
            to="/app/discounts"
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-extrabold text-rose-700 hover:bg-rose-100 transition-colors"
          >
            مدیریت کدهای تخفیف ←
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
          <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-3">
            <span className="text-[11px] font-bold text-stone-500 block">
              نوبت‌های با کد تخفیف
            </span>
            <p className="mt-1 text-base font-extrabold text-stone-900 tabular-nums">
              {toPersianDigits(discountFinancialSummary.discountedBookingsCount)}{' '}
              <span className="text-[11px] font-semibold text-stone-500">نوبت</span>
            </p>
          </div>
          <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-3">
            <span className="text-[11px] font-bold text-stone-500 block">
              جمع کل تخفیف‌های داده‌شده
            </span>
            <p className="mt-1 text-base font-extrabold text-rose-600 tabular-nums">
              {discountFinancialSummary.totalDiscountGrantedToman > 0
                ? formatPriceToman(discountFinancialSummary.totalDiscountGrantedToman)
                : '۰ تومان'}
            </p>
          </div>
          <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-3">
            <span className="text-[11px] font-bold text-stone-500 block">
              ارزش ناخالص (قبل تخفیف)
            </span>
            <p className="mt-1 text-base font-extrabold text-stone-700 tabular-nums">
              {discountFinancialSummary.grossBeforeDiscountsToman > 0
                ? formatPriceToman(discountFinancialSummary.grossBeforeDiscountsToman)
                : '۰ تومان'}
            </p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
            <span className="text-[11px] font-bold text-emerald-700 block">
              ارزش خالص (پس از تخفیف)
            </span>
            <p className="mt-1 text-base font-extrabold text-emerald-800 tabular-nums">
              {discountFinancialSummary.netAfterDiscountsToman > 0
                ? formatPriceToman(discountFinancialSummary.netAfterDiscountsToman)
                : '۰ تومان'}
            </p>
          </div>
        </div>

        {discountFinancialSummary.perCodeBreakdown.length > 0 ? (
          <div className="space-y-2 pt-2 border-t border-stone-100">
            <span className="text-[11px] font-extrabold text-stone-600 block">
              عملکرد فروش به تفکیک هر کد تخفیف (سنجش تبلیغات و معرفی):
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {discountFinancialSummary.perCodeBreakdown.slice(0, 6).map((row) => (
                <span
                  key={row.code}
                  className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-[11px] font-bold text-stone-800"
                >
                  <span dir="ltr" className="font-mono font-extrabold text-rose-700">
                    {row.code}
                  </span>
                  {row.campaignSource ? (
                    <span className="rounded-md bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                      {row.campaignSource}
                    </span>
                  ) : null}
                  <span>{toPersianDigits(row.usedCount)} نوبت</span>
                  <span className="text-stone-400">·</span>
                  <span className="text-emerald-700">
                    فروش خالص {formatPriceToman(row.netRevenueToman)}
                  </span>
                  <span className="text-stone-400">·</span>
                  <span className="text-rose-700">
                    تخفیف {formatPriceToman(row.discountGrantedToman)}
                  </span>
                </span>
              ))}
            </div>
          </div>
        ) : null}
      </Card>

      {/* همگام‌سازی دقیق نوبت و اطلاعات مالی به تفکیک هر متخصص (داخلی و همکار مستقل) */}
      {specialistFinancialSync.rows.length > 0 ? (
        <Card
          className="border-[#BFDBFE] bg-white space-y-3.5"
          data-testid="specialist-financial-sync-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm sm:text-base font-black text-[#061138]">
                عملکرد و تفکیک مالی دقیق به ازای هر متخصص
              </h2>
              <p className="text-[11px] text-[#475569] mt-0.5">
                نوبت‌ها، بیعانه‌های آنلاین و سهم هر متخصص به صورت مجزا همگام‌سازی می‌شود (بیعانه متخصص مستقل جدا از کیف پول سالن نگهداری می‌شود).
              </p>
            </div>
            <select
              aria-label="فیلتر گزارش مالی بر اساس متخصص"
              value={selectedFinanceSpecialistKey}
              onChange={(e) => setSelectedFinanceSpecialistKey(e.target.value)}
              className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-xs font-extrabold text-[#061138] focus:border-[#0057FF] focus:outline-none"
            >
              <option value="ALL">
                همه متخصصان ({toPersianDigits(specialistFinancialSync.rows.length)})
              </option>
              {specialistFinancialSync.rows.map((row) => (
                <option key={row.specialistKey} value={row.specialistKey}>
                  {row.displayName}{' '}
                  {row.kind === 'AFFILIATED' ? '(متخصص مستقل)' : '(داخلی)'}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {specialistFinancialSync.rows
              .filter(
                (r) =>
                  selectedFinanceSpecialistKey === 'ALL' ||
                  r.specialistKey === selectedFinanceSpecialistKey
              )
              .map((row) => (
                <div
                  key={row.specialistKey}
                  className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-black text-[#061138] truncate">
                        {row.displayName}
                      </p>
                      <p className="text-[11px] text-[#64748B] truncate">
                        {row.roleTitle}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold shrink-0 ${
                        row.kind === 'AFFILIATED' &&
                        row.settlementMode === 'INDEPENDENT_PAYOUT'
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : row.kind === 'AFFILIATED'
                            ? 'bg-blue-50 text-blue-800 border border-blue-200'
                            : 'bg-slate-100 text-slate-700 border border-slate-200'
                      }`}
                    >
                      {row.kind === 'AFFILIATED'
                        ? row.settlementMode === 'INDEPENDENT_PAYOUT'
                          ? 'تسویه مستقل متخصص'
                          : `حساب سالن (${toPersianDigits(row.commissionPercent)}٪)`
                        : 'پرسنل داخلی'}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-xl bg-white border border-[#E2E8F0] p-2">
                      <span className="text-[10px] text-[#64748B] block">
                        کل نوبت‌ها
                      </span>
                      <span className="text-xs font-black text-[#061138] tabular-nums">
                        {toPersianDigits(row.totalAppointmentsCount)}
                      </span>
                    </div>
                    <div className="rounded-xl bg-white border border-[#E2E8F0] p-2">
                      <span className="text-[10px] text-[#64748B] block">
                        ارزش خدمات
                      </span>
                      <span className="text-[11px] font-black text-[#0057FF] tabular-nums">
                        {row.totalServiceVolumeToman > 0
                          ? formatPriceToman(row.totalServiceVolumeToman)
                          : '۰ تومان'}
                      </span>
                    </div>
                    <div className="rounded-xl bg-white border border-[#E2E8F0] p-2">
                      <span className="text-[10px] text-[#64748B] block">
                        بیعانه آنلاین
                      </span>
                      <span className="text-[11px] font-black text-[#059669] tabular-nums">
                        {row.onlineDepositToman > 0
                          ? formatPriceToman(row.onlineDepositToman)
                          : '۰ تومان'}
                      </span>
                    </div>
                  </div>

                  {row.kind === 'AFFILIATED' &&
                  row.settlementMode === 'HOST_SALON_PAYOUT' &&
                  row.estimatedHostCommissionToman > 0 ? (
                    <p className="text-[11px] font-bold text-[#1E3A8A] bg-[#EFF6FF] rounded-xl px-2.5 py-1.5 tabular-nums">
                      سهم درصدی برآوردی مجموعه ({toPersianDigits(row.commissionPercent)}٪):{' '}
                      {formatPriceToman(row.estimatedHostCommissionToman)}
                    </p>
                  ) : null}
                </div>
              ))}
          </div>
        </Card>
      ) : null}
        </div>
      ) : null}

      {/* ================= تب ۲: گزارش برداشت‌ها و تسویه‌های شبا ================= */}
      {activeAnalyticsTab === 'payouts' ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-4 border-b border-[#E2E8F0]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] text-[#0057FF] flex items-center justify-center shrink-0">
                <CreditCard className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm sm:text-base font-black text-[#061138]">
                    تسویه‌های شبا و کیف پول بیعانه
                  </h2>
                  <ClickPopover
                    iconOnly
                    title="نحوه تسویه شبا و زمان آزادسازی بیعانه"
                    tone="blue"
                  >
                    <p>
                      ۱۰۰٪ بیعانه نوبت‌های انجام‌شده بدون کسر کارمزد در کیف پول شما آزاد می‌شود و پس از ثبت درخواست، در سیکل تسویه هفتگی پایا (شنبه‌ها) به شماره شبای ثبت‌شده شما واریز می‌گردد.
                    </p>
                  </ClickPopover>
                </div>
                <p className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                  سیکل پایا شنبه‌ها ·{' '}
                  {bizSettlements.length > 0
                    ? `${toPersianDigits(bizSettlements.length)} درخواست ثبت‌شده`
                    : 'هنوز درخواستی ثبت نشده'}
                </p>
              </div>
            </div>

            <Link
              to="/app/subscription"
              className="text-xs font-extrabold text-[#0057FF] hover:underline whitespace-nowrap"
            >
              تنظیمات شماره شبا ←
            </Link>
          </div>

          <div className="px-4 sm:px-5 py-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl bg-[#FAF8FF] border border-[#EBE4F8] px-3.5 py-2.5">
              <div className="text-xs text-[#4C3B69] space-y-0.5">
                <div>
                  موجودی آزاد برای ثبت در سیکل شنبه:{' '}
                  <strong className="font-black text-[#1E1433] tabular-nums">
                    {releasableWalletToman > 0
                      ? formatPriceToman(releasableWalletToman)
                      : '۰ تومان'}
                  </strong>
                </div>
                {bizReferralRewardsToman > 0 ? (
                  <p className="text-[11px] font-bold text-[#059669] tabular-nums">
                    شامل {formatPriceToman(bizReferralRewardsToman)} پاداش معرفی همکاران تاییدشده
                  </p>
                ) : null}
              </div>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={triggerAnalyticsShebaPayout}
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>ثبت درخواست تسویه شبا</span>
              </Button>
            </div>

            {bizSettlements.length === 0 ? (
              <div className="py-5 px-3 rounded-2xl bg-[#FCFBFF] border border-dashed border-[#DDD4F0] text-center">
                <p className="text-xs font-bold text-[#6E5C8A]">
                  هنوز درخواست تسویه شبا ثبت نشده است.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-2">
                  <h3 className="text-xs font-extrabold text-[#1E1433]">
                    خلاصه برداشت‌ها به تفکیک روز
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {dailyWithdrawalsSummary.map((dayRow) => (
                      <div
                        key={dayRow.dateJalali}
                        className="p-3 rounded-2xl bg-[#FAF8FF] border border-[#E6E0F5] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-[#1E1433] truncate">
                            {dayRow.dateJalali}
                          </p>
                          <p className="text-[11px] text-[#7D6B99]">
                            {toPersianDigits(dayRow.count)} درخواست
                          </p>
                        </div>
                        <div className="text-left shrink-0">
                          <p className="text-xs font-black text-[#1E1433] tabular-nums">
                            {formatPriceToman(dayRow.totalAmount)}
                          </p>
                          <span
                            className={`text-[10px] font-bold ${
                              dayRow.paidCount === dayRow.count
                                ? 'text-[#059669]'
                                : 'text-[#B45309]'
                            }`}
                          >
                            {dayRow.paidCount === dayRow.count
                              ? '✓ واریز شده'
                              : 'در انتظار پایا'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <h3 className="text-xs font-extrabold text-[#1E1433]">
                    ریز درخواست‌های شبا ({toPersianDigits(bizSettlements.length)} مورد)
                  </h3>
                  <div className="rounded-2xl border border-[#EDE8F8] divide-y divide-[#F1ECF9] max-h-60 overflow-y-auto">
                    {bizSettlements.map((item) => (
                      <div
                        key={item.id}
                        className="px-3.5 py-2.5 bg-white flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="font-black text-[#1E1433] tabular-nums">
                              {formatPriceToman(item.amountToman)}
                            </span>
                            <span
                              dir="ltr"
                              className="font-mono text-[11px] text-[#6E5C8A]"
                            >
                              {item.shebaNumber}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#7D6B99]">
                            {item.createdAtJalali} · {item.ownerName}
                          </p>
                        </div>
                        {item.status === 'PAID' ? (
                          <span className="text-[11px] font-extrabold text-[#059669]">
                            ✓ واریز شد ({item.paidTrackingCode || 'ثبت‌شده'})
                          </span>
                        ) : (
                          <span className="text-[11px] font-extrabold text-[#B45309]">
                            در صف پایا
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : null}

      {/* ================= تب ۱: دخل روزانه و تسویه حضوری نوبت‌ها ================= */}
      {activeAnalyticsTab === 'cashbox' ? (
      <div
        className={`grid grid-cols-1 lg:grid-cols-12 gap-5 items-start ${
          isFreePlan ? 'opacity-65 pointer-events-none select-none' : ''
        }`}
      >
        {/* حالت ۱: ثبت سریع کل دخل روزانه یک‌جا آخر شب */}
        <div className="lg:col-span-5 rounded-3xl border border-[#E6E0F5] bg-white shadow-[0_4px_20px_-4px_rgba(139,92,246,0.06)]">
          <div className="px-4 sm:px-5 pt-4 sm:pt-5 pb-3.5 border-b border-[#F0EBF9] flex items-start justify-between gap-2">
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-extrabold text-[#7C3AED]">
                  روش ۱
                </span>
                <span className="text-[#D4C9E8]">·</span>
                <h2 className="text-sm sm:text-[15px] font-black text-[#1E1433] truncate">
                  ثبت یک‌جای دخل روزانه
                </h2>
                <ClickPopover
                  iconOnly
                  title="ثبت تجمیعی دخل روزانه حضوری"
                  tone="blue"
                >
                  <p>
                    اگر فرصت ثبت تک‌به‌تک نوبت‌ها را ندارید، در پایان روز جمع کل دریافتی دستگاه کارت‌خوان یا نقدی سالن را یک‌جا وارد کنید تا در گزارش درآمد واقعی ماهانه و نمودار مالی شما لحاظ شود.
                  </p>
                </ClickPopover>
              </div>
              <p className="text-[11px] text-[#7D6B99]">
                جمع کارت‌خوان، نقدی یا کارت‌به‌کارت پایان روز را در یک مرحله ثبت کنید
              </p>
            </div>
          </div>

          <form
            onSubmit={handleAddDailyBulkIncome}
            className="p-4 sm:p-5 space-y-3.5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField
                id="daily-bulk-amount"
                label="مبلغ دریافتی (تومان)"
                required
              >
                <Input
                  id="daily-bulk-amount"
                  dir="ltr"
                  type="text"
                  inputMode="numeric"
                  value={bulkIncomeAmount}
                  onChange={(e) =>
                    setBulkIncomeAmount(
                      formatNumericInputWithCommas(e.target.value)
                    )
                  }
                  placeholder="3,500,000"
                />
              </FormField>

              <FormField id="daily-bulk-method" label="روش دریافت">
                <Select
                  id="daily-bulk-method"
                  value={bulkIncomeMethod}
                  onChange={(e) =>
                    setBulkIncomeMethod(
                      e.target.value as 'POS_CARD' | 'CASH' | 'CARD_TO_CARD'
                    )
                  }
                  options={[
                    { value: 'POS_CARD', label: 'کارت‌خوان (POS)' },
                    { value: 'CARD_TO_CARD', label: 'کارت‌به‌کارت' },
                    { value: 'CASH', label: 'نقدی' },
                  ]}
                />
              </FormField>
            </div>

            <FormField id="daily-bulk-note" label="یادداشت کوتاه (اختیاری)">
              <Input
                id="daily-bulk-note"
                value={bulkIncomeNote}
                onChange={(e) => setBulkIncomeNote(e.target.value)}
                placeholder="مثلاً: جمع کارت‌خوان شیفت عصر پنجشنبه"
              />
            </FormField>

            <Button type="submit" variant="primary" size="sm" fullWidth>
              <Plus className="w-4 h-4" />
              <span>ثبت در دخل روزانه</span>
            </Button>
          </form>

          {bizIncomeLogs.length > 0 ? (
            <div className="border-t border-[#F0EBF9]">
              <button
                type="button"
                data-bulk-logs-toggle="true"
                aria-expanded={showBulkLogs}
                onClick={() => setShowBulkLogs((prev) => !prev)}
                className="w-full px-4 sm:px-5 py-3 flex items-center justify-between gap-2 text-right hover:bg-[#FAF8FF] transition-colors cursor-pointer rounded-b-3xl"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-extrabold text-[#1E1433]">
                    تاریخچه دریافتی‌های ثبت‌شده
                  </span>
                  <span className="text-[11px] font-bold text-[#7D6B99] tabular-nums">
                    ({toPersianDigits(bizIncomeLogs.length)} مورد)
                  </span>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-[#7D6B99] shrink-0 transition-transform duration-200 ${
                    showBulkLogs ? 'rotate-180 text-[#5B21B6]' : ''
                  }`}
                />
              </button>

              {showBulkLogs ? (
                <div className="border-t border-[#F3EEFE] rounded-b-3xl overflow-hidden">
                  <div className="divide-y divide-[#F3EEFE] max-h-72 overflow-y-auto">
                    {visibleBulkLogs.map((log) => (
                      <div
                        key={log.id}
                        className="px-4 sm:px-5 py-2.5 bg-[#FCFBFF] flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="font-black text-[#1E1433] tabular-nums">
                              {formatPriceToman(log.amountToman)}
                            </span>
                            <span className="text-[11px] font-bold text-[#059669]">
                              {log.entryType === 'SINGLE_APPOINTMENT'
                                ? `نوبت ${log.customerName || ''}`
                                : 'دخل یک‌جا'}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#7D6B99] truncate mt-0.5">
                            {log.dateJalali}
                            {log.note ? ` · ${log.note}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => deleteDailyIncomeLog(log.id)}
                          aria-label={`حذف ثبت دخل ${formatPriceToman(log.amountToman)}`}
                          className="p-1.5 rounded-lg text-[#94A3B8] hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {bizIncomeLogs.length > INITIAL_BULK_LOGS_LIMIT ? (
                    <div className="px-4 sm:px-5 py-2.5 bg-white border-t border-[#F3EEFE] text-center">
                      <button
                        type="button"
                        onClick={() => setShowAllBulkLogs((prev) => !prev)}
                        className="text-xs font-extrabold text-[#6D28D9] hover:text-[#5B21B6] cursor-pointer"
                      >
                        {showAllBulkLogs
                          ? 'نمایش کمتر'
                          : `نمایش همه (${toPersianDigits(bizIncomeLogs.length)} مورد)`}
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* حالت ۲: تسویه حضوری نوبت‌ها (بهینه برای ۱۰+ تا ۱۰۰+ مشتری با فیلتر، جست‌وجو و آکاردئون) */}
        <div className="lg:col-span-7 rounded-3xl border border-[#E6E0F5] bg-white shadow-[0_4px_20px_-4px_rgba(139,92,246,0.06)]">
          <div className="px-4 sm:px-5 pt-4 sm:pt-5 pb-3.5 border-b border-[#F0EBF9] space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-extrabold text-[#059669]">
                    روش ۲
                  </span>
                  <span className="text-[#D4C9E8]">·</span>
                  <h2 className="text-sm sm:text-[15px] font-black text-[#1E1433] truncate">
                    تسویه حضوری نوبت‌ها
                  </h2>
                  <ClickPopover
                    iconOnly
                    title="تسویه حضوری الباقی هر نوبت"
                    tone="emerald"
                  >
                    <p>
                      روی نام هر مشتری بزنید تا جزئیات کل مبلغ خدمت، بیعانه آنلاین و مانده حضوری باز شود و با یک کلیک تسویه آن را در دخل سالن ثبت کنید.
                    </p>
                  </ClickPopover>
                </div>
                <p className="text-[11px] text-[#7D6B99] tabular-nums">
                  {unsettledAppointmentsCount > 0 ? (
                    <>
                      {toPersianDigits(unsettledAppointmentsCount)} نوبت در انتظار تسویه · مانده کل:{' '}
                      <strong className="text-[#1E1433]">
                        {formatPriceToman(remainingUnsettledInSalonToman)}
                      </strong>
                    </>
                  ) : (
                    'همه نوبت‌های فعال تسویه شده‌اند'
                  )}
                </p>
              </div>
            </div>

            {activeOrDoneAppointments.length > 0 ? (
              <div className="flex flex-col xl:flex-row items-stretch xl:items-center gap-2.5">
                {/* تب فیلتر وضعیت */}
                <div
                  className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#F5F2FB] border border-[#EAE3F7] shrink-0"
                  role="tablist"
                  aria-label="فیلتر وضعیت تسویه نوبت‌ها"
                >
                  {(
                    [
                      {
                        id: 'ALL' as const,
                        label: 'همه',
                        count: activeOrDoneAppointments.length,
                      },
                      {
                        id: 'UNSETTLED' as const,
                        label: 'در انتظار',
                        count: unsettledAppointmentsCount,
                      },
                      {
                        id: 'SETTLED' as const,
                        label: 'تسویه‌شده',
                        count: settledAppointmentsCount,
                      },
                    ] as const
                  ).map((tab) => {
                    const isActive = settleStatusFilter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        data-settle-filter={tab.id}
                        onClick={() => {
                          setSettleStatusFilter(tab.id);
                          setShowAllSettleApts(false);
                        }}
                        className={`px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold transition-all cursor-pointer tabular-nums whitespace-nowrap ${
                          isActive
                            ? 'bg-white text-[#1E1433] shadow-xs'
                            : 'text-[#6E5C8A] hover:text-[#1E1433]'
                        }`}
                      >
                        {tab.label} ({toPersianDigits(tab.count)})
                      </button>
                    );
                  })}
                </div>

                {/* جست‌وجوی سریع نام مشتری یا خدمت */}
                <div className="relative flex-1 min-w-0">
                  <Search className="w-3.5 h-3.5 text-[#8B7AA8] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={settleSearchQuery}
                    onChange={(e) => {
                      setSettleSearchQuery(e.target.value);
                      setShowAllSettleApts(false);
                    }}
                    placeholder="جست‌وجوی مشتری یا خدمت..."
                    aria-label="جست‌وجوی نام مشتری یا خدمت در لیست تسویه"
                    className="w-full h-9 pr-9 pl-3 rounded-2xl border border-[#E6E0F5] bg-[#FCFBFF] text-xs text-[#1E1433] placeholder:text-[#9686B3] focus:outline-none focus:border-[#7C3AED] focus:bg-white transition-colors"
                  />
                </div>
              </div>
            ) : null}
          </div>

          {activeOrDoneAppointments.length === 0 ? (
            <div className="p-6 text-center space-y-1">
              <p className="text-xs font-extrabold text-[#1E1433]">
                هنوز نوبت فعالی برای تسویه حضوری ثبت نشده است
              </p>
              <p className="text-[11px] text-[#7D6B99]">
                می‌توانید از روش اول، جمع دخل روزانه خود را یک‌جا وارد کنید.
              </p>
            </div>
          ) : filteredSettleAppointments.length === 0 ? (
            <div className="p-6 text-center space-y-2">
              <p className="text-xs font-bold text-[#6E5C8A]">
                موردی با فیلتر یا عبارت جست‌وجوی فعلی پیدا نشد.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSettleStatusFilter('ALL');
                  setSettleSearchQuery('');
                }}
                className="text-xs font-extrabold text-[#6D28D9] hover:underline cursor-pointer"
              >
                نمایش همه نوبت‌ها
              </button>
            </div>
          ) : (
            <div className="rounded-b-3xl overflow-hidden">
              <div className="divide-y divide-[#F1ECF9]">
                {visibleSettleAppointments.map((apt) => {
                  const aptBd = resolveAppointmentFinancialBreakdown({
                    appointment: apt,
                    business: currentBiz,
                  });
                  const paidDeposit = aptBd.baseDepositToman;
                  const remainingInSalon = aptBd.remainingInSalonToman;
                  const effectiveTotalServicePrice = aptBd.totalServicePriceToman;
                  const isExpanded = expandedSettleAptId === apt.id;
                  const settledAmount =
                    apt.inPersonSettledAmountToman ?? remainingInSalon;

                  return (
                    <div
                      key={apt.id}
                      className={`transition-colors ${
                        isExpanded ? 'bg-[#FAF8FF]' : 'bg-white hover:bg-[#FCFBFF]'
                      }`}
                    >
                      <button
                        type="button"
                        data-settle-apt-row={apt.id}
                        aria-expanded={isExpanded}
                        onClick={() =>
                          setExpandedSettleAptId((prev) =>
                            prev === apt.id ? null : apt.id
                          )
                        }
                        className="w-full px-4 sm:px-5 py-3 flex items-center justify-between gap-3 text-right cursor-pointer"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-[13px] font-extrabold text-[#1E1433] truncate">
                            {apt.customerName}
                          </p>
                          <p className="text-[11px] text-[#7D6B99] truncate mt-0.5 tabular-nums">
                            {apt.dateJalali} · {apt.timeSlot} · {apt.serviceTitle}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {apt.inPersonSettled ? (
                            <span className="text-[11px] font-extrabold text-[#059669] whitespace-nowrap">
                              ✓ تسویه‌شده
                            </span>
                          ) : remainingInSalon > 0 ? (
                            <div className="text-left">
                              <p className="text-xs font-black text-[#B45309] tabular-nums whitespace-nowrap">
                                {formatPriceToman(remainingInSalon)}
                              </p>
                              <p className="text-[10px] font-bold text-[#94A3B8]">
                                مانده حضوری
                              </p>
                            </div>
                          ) : (
                            <span className="text-[11px] font-bold text-[#64748B] whitespace-nowrap">
                              تسویه آنلاین
                            </span>
                          )}
                          <ChevronDown
                            className={`w-4 h-4 text-[#8B7AA8] transition-transform duration-200 ${
                              isExpanded ? 'rotate-180 text-[#5B21B6]' : ''
                            }`}
                          />
                        </div>
                      </button>

                      {isExpanded ? (
                        <div className="px-4 sm:px-5 pb-4 pt-1 space-y-3">
                          <div className="text-xs text-[#4C3B69] font-bold">
                            خدمت: <span className="text-[#1E1433]">{apt.serviceTitle}</span>
                          </div>

                          <div className="grid grid-cols-3 gap-2">
                            <div className="rounded-2xl bg-white border border-[#EAE3F7] px-2.5 py-2 text-center">
                              <p className="text-[10px] font-bold text-[#7D6B99]">
                                کل خدمت
                              </p>
                              <p className="text-xs font-black text-[#1E1433] tabular-nums mt-0.5">
                                {toPersianDigits(
                                  effectiveTotalServicePrice.toLocaleString('en-US')
                                )}
                              </p>
                              <p className="text-[10px] text-[#9686B3]">تومان</p>
                            </div>

                            <div className="rounded-2xl bg-white border border-[#EAE3F7] px-2.5 py-2 text-center">
                              <p className="text-[10px] font-bold text-[#0057FF]">
                                بیعانه آنلاین
                              </p>
                              <p className="text-xs font-black text-[#0057FF] tabular-nums mt-0.5">
                                {toPersianDigits(
                                  paidDeposit.toLocaleString('en-US')
                                )}
                              </p>
                              <p className="text-[10px] text-[#9686B3]">تومان</p>
                            </div>

                            <div className="rounded-2xl bg-white border border-[#EAE3F7] px-2.5 py-2 text-center">
                              <p className="text-[10px] font-bold text-[#B45309]">
                                مانده حضوری
                              </p>
                              <p className="text-xs font-black text-[#B45309] tabular-nums mt-0.5">
                                {toPersianDigits(
                                  remainingInSalon.toLocaleString('en-US')
                                )}
                              </p>
                              <p className="text-[10px] text-[#9686B3]">تومان</p>
                            </div>
                          </div>

                          {apt.inPersonSettled ? (
                            <div className="rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                              <span className="font-extrabold text-[#059669]">
                                ✓ الباقی حضوری دریافت و ثبت شده است
                              </span>
                              <span className="font-black text-[#047857] tabular-nums shrink-0">
                                {formatPriceToman(settledAmount)}
                              </span>
                            </div>
                          ) : (
                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              fullWidth
                              onClick={() => settleAppointmentInPerson(apt.id)}
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>
                                ثبت دریافت الباقی ({formatPriceToman(remainingInSalon)})
                              </span>
                            </Button>
                          )}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>

              {filteredSettleAppointments.length > INITIAL_SETTLE_LIMIT ? (
                <div className="px-4 sm:px-5 py-3 bg-[#FAF8FF] border-t border-[#F0EBF9] flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-[#7D6B99] tabular-nums">
                    نمایش {toPersianDigits(visibleSettleAppointments.length)} از{' '}
                    {toPersianDigits(filteredSettleAppointments.length)} نوبت
                  </span>
                  <button
                    type="button"
                    data-settle-show-more="true"
                    onClick={() => setShowAllSettleApts((prev) => !prev)}
                    className="text-xs font-extrabold text-[#6D28D9] hover:text-[#5B21B6] cursor-pointer"
                  >
                    {showAllSettleApts
                      ? 'نمایش کمتر'
                      : `نمایش ${toPersianDigits(
                          filteredSettleAppointments.length -
                            visibleSettleAppointments.length
                        )} مورد دیگر`}
                  </button>
                </div>
              ) : null}
            </div>
          )}
        </div>
      </div>
      ) : null}

      {/* پاپ‌آپ تایید شماره شبا و کارت در صفحه مالی + گزینه دیگر به من نمایش نده */}
      {showAnalyticsShebaModal && currentBiz ? (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-[#CBD5E1] shadow-2xl p-5 space-y-4">
            <div className="space-y-1 border-b border-[#E2E8F0] pb-3">
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#E0ECFF] text-[#0057FF] text-[11px] font-black">
                تایید نهایی اطلاعات حساب مقصد
              </span>
              <h3 className="text-base font-black text-[#061138]">
                آیا واریز بیعانه به این حساب بانکی مورد تایید شماست؟
              </h3>
              <p className="text-xs text-[#64748B] leading-relaxed">
                لطفاً پیش از ارسال به سیکل پایا (شبا)، شماره شبا و نام صاحب حساب زیر را بررسی فرمایید:
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#64748B] font-semibold">
                  مبلغ قابل واریز به شبا:
                </span>
                <span className="font-black text-[#059669] text-sm tabular-nums">
                  {formatPriceToman(releasableWalletToman)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#64748B] font-semibold">
                  نام صاحب حساب:
                </span>
                <span className="font-extrabold text-[#061138]">
                  {currentBiz.bankAccountHolder || currentBiz.ownerName}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#64748B] font-semibold">
                  شماره شبا مقصد:
                </span>
                <span
                  dir="ltr"
                  className="font-mono font-bold text-[#061138]"
                >
                  {currentBiz.bankShebaNumber || '—'}
                </span>
              </div>
              {currentBiz.bankCardNumber ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#64748B] font-semibold">
                    شماره کارت:
                  </span>
                  <span
                    dir="ltr"
                    className="font-mono font-bold text-[#475569]"
                  >
                    {currentBiz.bankCardNumber}
                  </span>
                </div>
              ) : null}
              <div className="pt-2 border-t border-[#E2E8F0] text-[11px] text-[#B45309] font-bold">
                ⏰ زمان واریز: انتقال شبا در سیکل پایا انجام شده و فردا (روز کاری بعد) به حساب شما واریز می‌گردد.
              </div>
            </div>

            <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[#F1F5F9] border border-[#CBD5E1] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={dontAskAnalyticsShebaAgain}
                onChange={(e) =>
                  setDontAskAnalyticsShebaAgain(e.target.checked)
                }
                className="mt-0.5 w-4 h-4 accent-[#0057FF] rounded cursor-pointer"
              />
              <span className="text-xs font-bold text-[#061138] leading-relaxed">
                دیگر این پیام را به من نمایش نده (برای این شماره شبا، دفعات بعد بدون سوال ثبت شود)
              </span>
            </label>

            <div className="flex items-center justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowAnalyticsShebaModal(false)}
              >
                انصراف
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => {
                  if (
                    dontAskAnalyticsShebaAgain &&
                    typeof window !== 'undefined'
                  ) {
                    const cleanDigits = (
                      currentBiz.bankShebaNumber ||
                      currentBiz.bankCardNumber ||
                      ''
                    ).replace(/\D/g, '');
                    const skipKey = `timeto_skip_sheba_confirm_${currentBiz.id}_${cleanDigits}`;
                    window.localStorage.setItem(skipKey, '1');
                  }
                  setShowAnalyticsShebaModal(false);
                  requestWalletSettlement(currentBiz.id);
                }}
              >
                <Check className="w-4 h-4" />
                <span>بله، به همین حساب شبا واریز شود</span>
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {/* ================= تب ۴: دیدگاه‌های مشتریان و پاسخگویی ================= */}
      {activeAnalyticsTab === 'reviews' ? (
      <div className="rounded-3xl border border-[#E6E0F5] bg-white shadow-[0_4px_20px_-4px_rgba(139,92,246,0.06)] min-w-0">
        <div className="px-4 py-3.5 sm:px-5 sm:py-4 border-b border-[#EEF2F7] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-sm sm:text-base font-extrabold text-[#1E1B2E] truncate">
              دیدگاه‌های مشتریان
            </h2>
            <ClickPopover
              iconOnly
              tone="violet"
              title="قوانین مدیریت دیدگاه‌ها و پاسخگویی"
            >
              <p>
                جهت حفظ شفافیت پلتفرم، دیدگاه‌های منفی و انتقادات محترمانه قابل
                حذف توسط سالن نیستند اما می‌توانید به آن‌ها پاسخ رسمی بدهید. در
                صورت وجود فحاشی یا عبارات جفنگ، دکمه گزارش به مدیر کل را بزنید
                تا بررسی و حذف شود.
              </p>
            </ClickPopover>
          </div>
          <span className="text-xs font-bold text-[#64748B] tabular-nums whitespace-nowrap shrink-0">
            {toPersianDigits(bizReviews.length)} دیدگاه
          </span>
        </div>

        {reviewActionNotice ? (
          <div className="px-4 pt-3 sm:px-5">
            <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#10B981]/30 text-xs font-bold text-[#065F46] break-words">
              {reviewActionNotice}
            </div>
          </div>
        ) : null}

        {bizReviews.length === 0 ? (
          <div className="p-5 sm:p-6 text-center space-y-1">
            <p className="text-xs font-extrabold text-[#1E1B2E]">
              هنوز دیدگاهی برای سالن شما ثبت نشده است
            </p>
            <p className="text-[11px] text-[#64748B]">
              وقتی مشتریان در صفحه عمومی سالن شما امتیاز و نظر ثبت کنند، در این
              بخش نمایش داده می‌شود.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#EEF2F7] rounded-b-3xl overflow-hidden">
            {bizReviews.map((rev) => {
              const isExpanded = expandedReviewId === rev.id;
              return (
                <div
                  key={rev.id}
                  className={`min-w-0 transition-colors ${
                    isExpanded ? 'bg-[#F8FAFF]' : 'bg-white hover:bg-[#FAF8FF]'
                  }`}
                >
                  <button
                    type="button"
                    data-review-row={rev.id}
                    aria-expanded={isExpanded}
                    onClick={() =>
                      setExpandedReviewId((prev) =>
                        prev === rev.id ? null : rev.id
                      )
                    }
                    className="w-full px-4 py-3.5 sm:px-5 flex items-center justify-between gap-3 text-right cursor-pointer min-w-0"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-xs sm:text-sm font-extrabold text-[#1E1B2E] truncate">
                          {rev.authorName}
                        </span>
                        {rev.salonReply ? (
                          <span className="text-[10px] font-extrabold text-[#059669] whitespace-nowrap shrink-0">
                            · پاسخ‌داده‌شده
                          </span>
                        ) : null}
                        {rev.isReportedBySalon ? (
                          <span className="text-[10px] font-extrabold text-[#D97706] whitespace-nowrap shrink-0">
                            · گزارش‌شده
                          </span>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-[#64748B] mt-1 min-w-0">
                        <span className="tabular-nums whitespace-nowrap shrink-0">
                          {rev.dateJalali}
                        </span>
                        <span aria-hidden="true" className="shrink-0">
                          ·
                        </span>
                        <span className="truncate min-w-0">
                          {rev.serviceTitle || 'خدمات سالن'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-xs font-extrabold tabular-nums whitespace-nowrap ${
                          rev.rating <= 2 ? 'text-[#E11D48]' : 'text-[#D97706]'
                        }`}
                      >
                        ★ {toPersianDigits(rev.rating)}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#64748B] transition-transform duration-200 ${
                          isExpanded ? 'rotate-180 text-[#7C3AED]' : ''
                        }`}
                      />
                    </div>
                  </button>

                  {isExpanded ? (
                    <div className="px-4 pb-4 sm:px-5 sm:pb-5 pt-2.5 border-t border-[#E6E0F5]/80 space-y-3 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
                        <span className="font-bold text-[#334155] break-words">
                          خدمت: {rev.serviceTitle || 'خدمات سالن'}
                        </span>
                        <span
                          className={`font-extrabold tabular-nums whitespace-nowrap ${
                            rev.rating <= 2
                              ? 'text-[#E11D48]'
                              : 'text-[#D97706]'
                          }`}
                        >
                          {'★'.repeat(rev.rating)}
                          {'☆'.repeat(Math.max(0, 5 - rev.rating))} (
                          {toPersianDigits(rev.rating)} از ۵)
                        </span>
                      </div>

                      <p className="text-xs text-[#334155] leading-6 break-words">
                        {rev.comment}
                      </p>

                      {rev.isReportedBySalon ? (
                        <div className="px-3 py-2 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[11px] font-bold text-[#92400E] break-words">
                          این دیدگاه جهت بررسی به مدیر کل گزارش شده است.
                        </div>
                      ) : null}

                      {rev.salonReply ? (
                        <div className="p-3 rounded-2xl bg-white border border-[#DDD6FE] space-y-1 min-w-0">
                          <p className="text-[11px] font-extrabold text-[#6D28D9]">
                            پاسخ مدیریت سالن:
                          </p>
                          <p className="text-xs text-[#1E1B2E] leading-5 break-words">
                            {rev.salonReply}
                          </p>
                        </div>
                      ) : null}

                      <div className="pt-2 border-t border-[#E6E0F5]/80 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setReplyingReviewId(
                              replyingReviewId === rev.id ? null : rev.id
                            );
                            setReplyDraftText(rev.salonReply || '');
                          }}
                          className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#F3EEFF] text-[#6D28D9] border border-[#DDD6FE] text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {rev.salonReply
                            ? 'ویرایش پاسخ سالن'
                            : 'ثبت پاسخ رسمی'}
                        </button>
                        {!rev.isReportedBySalon ? (
                          <button
                            type="button"
                            onClick={() => {
                              reportReviewAbuse(
                                rev.id,
                                'گزارش فحاشی یا متن جفنگ توسط مدیر سالن جهت بررسی و حذف توسط مدیر کل'
                              );
                              setReviewActionNotice(
                                'گزارش فحاشی/جفنگ برای این دیدگاه ثبت شد و در پنل مدیر کل جهت بررسی قرار گرفت.'
                              );
                            }}
                            className="px-3 py-1.5 rounded-xl bg-[#FFFBEB] hover:bg-[#FEF3C7] text-[#B45309] border border-[#FDE68A] text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                          >
                            گزارش به مدیر کل
                          </button>
                        ) : null}
                      </div>

                      {replyingReviewId === rev.id ? (
                        <div className="pt-1 space-y-2">
                          <textarea
                            rows={2}
                            value={replyDraftText}
                            onChange={(e) => setReplyDraftText(e.target.value)}
                            placeholder="پاسخ محترمانه مدیریت سالن به این دیدگاه..."
                            className="w-full px-3 py-2 rounded-xl bg-white border border-[#DDD6FE] text-xs focus:outline-none focus:border-[#8B5CF6]"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                if (!replyDraftText.trim()) return;
                                replyToReview(rev.id, replyDraftText.trim());
                                setReplyingReviewId(null);
                                setReviewActionNotice(
                                  'پاسخ مدیریت سالن با موفقیت ثبت و زیر دیدگاه مشتری نمایش داده شد.'
                                );
                              }}
                              className="px-3 py-1.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold cursor-pointer transition-colors"
                            >
                              ذخیره پاسخ
                            </button>
                            <button
                              type="button"
                              onClick={() => setReplyingReviewId(null)}
                              className="px-3 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-xs font-semibold text-[#64748B] cursor-pointer hover:bg-[#F8FAFC] transition-colors"
                            >
                              انصراف
                            </button>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>
      ) : null}
    </div>
  );
};

/** ۱۲. اطلاعات بانکی (شبا/کارت) و تعیین درصد بیعانه (/app/subscription) */
export const BusinessSubscriptionPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const showPlansView = searchParams.get('tab') === 'plans';

  const {
    currentBusiness,
    activePlanId,
    plans,
    businesses,
    customers,
    adminUsers,
    services,
    specialists,
    affiliations,
    appointments,
    referralRedemptions,
    referralSettings,
    adminPromoCodes,
    verifyAndApplyBusinessReferralCode,
    clearBusinessReferralCode,
    updateBusinessProfile,
    showToast,
  } = usePrototypeData();
  const currentBiz = currentBusiness;

  const [bankCardNumber, setBankCardNumber] = useState(
    currentBiz?.bankCardNumber ?? ''
  );
  const [bankShebaNumber, setBankShebaNumber] = useState(
    currentBiz?.bankShebaNumber ?? ''
  );
  const [bankAccountHolder, setBankAccountHolder] = useState(
    currentBiz?.bankAccountHolder ?? ''
  );
  const [validationError, setValidationError] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [referralInput, setReferralInput] = useState('');
  const [referralApplyError, setReferralApplyError] = useState('');
  const [isCheckingReferral, setIsCheckingReferral] = useState(false);
  const [copiedBizReferral, setCopiedBizReferral] = useState(false);
  const [planCheckoutItem, setPlanCheckoutItem] = useState<{
    planId: string;
    title: string;
    priceToman: number;
  } | null>(null);
  const [selectedMobilePlanId, setSelectedMobilePlanId] = useState<string>(
    'plan-professional'
  );

  useEffect(() => {
    if (!currentBiz) return;
    setBankCardNumber(currentBiz.bankCardNumber ?? '');
    setBankShebaNumber(currentBiz.bankShebaNumber ?? '');
    setBankAccountHolder(currentBiz.bankAccountHolder ?? '');
  }, [currentBiz?.id]);

  if (!currentBiz) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm font-bold text-[#1E1B2E]">
          کسب‌وکاری یافت نشد.
        </p>
      </Card>
    );
  }

  const cameFromDashboardSetup =
    searchParams.get('from') === 'setup' || searchParams.get('setup') === '1';

  const cleanCardDigits = toEnglishDigitsClient(bankCardNumber).replace(
    /\D/g,
    ''
  );
  const cleanShebaDigits = toEnglishDigitsClient(bankShebaNumber).replace(
    /\D/g,
    ''
  );
  const isShebaValid = hasValidIranianSheba(bankShebaNumber);
  const isBankSetupDone = isShebaValid && Boolean(bankAccountHolder.trim());

  const savedCardDigits = toEnglishDigitsClient(
    currentBiz.bankCardNumber || ''
  ).replace(/\D/g, '');
  const savedShebaDigits = toEnglishDigitsClient(
    currentBiz.bankShebaNumber || ''
  ).replace(/\D/g, '');
  const savedAccountHolder = (currentBiz.bankAccountHolder || '').trim();
  const hasBankChanges =
    cleanShebaDigits !== savedShebaDigits ||
    cleanCardDigits !== savedCardDigits ||
    bankAccountHolder.trim() !== savedAccountHolder;

  const bizNonCancelledApts = appointments.filter(
    (a) =>
      (a.businessId === currentBiz.id ||
        a.businessSlug === currentBiz.slug ||
        a.businessName === currentBiz.name) &&
      a.status !== AppointmentStatus.Cancelled
  );
  const quotaStatus = resolveBusinessSubscriptionQuotaStatus({
    business: currentBiz,
    appointments: bizNonCancelledApts,
    activePlanId,
  });
  const subSmsQuota = resolveBusinessSmsQuotaStatus({
    business: currentBiz,
    appointments: bizNonCancelledApts,
    activePlanId,
  });
  const subActiveStaffCount = countActiveInternalSpecialistsForQuota(
    currentBiz,
    specialists
  );

  const handleSaveFinancialSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError('');

    if (!hasBankChanges) {
      showToast('تغییری در اطلاعات بانکی ایجاد نشده است.', 'info');
      return;
    }

    if (cleanShebaDigits.length === 0) {
      const msg =
        'ثبت «شماره شبا ۲۴ رقمی ایران» برای تسویه هفتگی بیعانه‌ها الزامی است.';
      setValidationError(msg);
      showToast(msg, 'warning');
      return;
    }
    if (cleanShebaDigits.length !== 24) {
      const msg = `شماره شبا باید دقیقاً ۲۴ رقم عددی بعد از IR باشد (الان ${toPersianDigits(cleanShebaDigits.length)} رقم وارد شده است).`;
      setValidationError(msg);
      showToast(msg, 'warning');
      return;
    }
    if (!hasValidIranianSheba(`IR${cleanShebaDigits}`)) {
      const msg =
        'شماره شبا واردشده نامعتبر است (رقم کنترلی ISO-7064 صحیح نیست یا ارقام تکراری وارد شده). لطفاً شماره شبای صحیح بانکی خود را وارد کنید.';
      setValidationError(msg);
      showToast(msg, 'warning');
      return;
    }
    if (cleanCardDigits.length > 0 && cleanCardDigits.length !== 16) {
      const msg = `شماره کارت بانکی باید ۱۶ رقم باشد (الان ${toPersianDigits(cleanCardDigits.length)} رقم وارد شده است).`;
      setValidationError(msg);
      showToast(msg, 'warning');
      return;
    }
    if (cleanCardDigits.length === 16 && !hasValidIranianBankCard(cleanCardDigits)) {
      const msg =
        'شماره کارت بانکی واردشده معتبر نیست (الگوریتم شتاب/Luhn یا پیش‌شماره بانک تایید نشد). لطفاً شماره کارت واقعی عضو شتاب وارد کنید.';
      setValidationError(msg);
      showToast(msg, 'warning');
      return;
    }
    if (!bankAccountHolder.trim() || bankAccountHolder.trim().length < 2) {
      const msg =
        'کادر «نام صاحب حساب» خالی است. لطفاً نام و نام خانوادگی صاحب حساب بانکی را بنویسید.';
      setValidationError(msg);
      showToast(msg, 'warning');
      return;
    }

    const updatedBizSnapshot = {
      ...currentBiz,
      bankCardNumber: cleanCardDigits || undefined,
      bankShebaNumber: `IR${cleanShebaDigits}`,
      bankAccountHolder: bankAccountHolder.trim() || undefined,
      depositEnabled: true,
    };

    const isReadyNow = computeBusinessProfileCompletion({
      business: updatedBizSnapshot,
      services,
      specialists,
      affiliations,
    }).isReadyForPublicShowcase;
    const trialStartFields =
      isReadyNow && !currentBiz.freeTrialStartedAtMs
        ? {
            freeTrialStartedAtMs: resolveInitialFreeTrialStartMs(
              currentBiz.createdAtMs
            ),
            freeTrialDurationDays: FREE_TRIAL_DAYS_QUOTA,
            trialDaysRemaining:
              currentBiz.trialDaysRemaining ?? FREE_TRIAL_DAYS_QUOTA,
          }
        : {};

    const savedOk = await updateBusinessProfile(
      currentBiz.id,
      {
        bankCardNumber: updatedBizSnapshot.bankCardNumber,
        bankShebaNumber: updatedBizSnapshot.bankShebaNumber,
        bankAccountHolder: updatedBizSnapshot.bankAccountHolder,
        depositEnabled: true,
        ...trialStartFields,
      },
      { silentToast: true }
    );
    if (!savedOk) return;
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);

    const updatedCompletion = computeBusinessProfileCompletion({
      business: { ...updatedBizSnapshot, ...trialStartFields },
      services,
      specialists,
      affiliations,
    });

    if (updatedCompletion.isReadyForPublicShowcase) {
      try {
        window.localStorage.setItem(`timeto_biz_ready_v1_${currentBiz.id}`, '1');
      } catch {
        // ignore
      }
      showToast(
        'تبریک! پروفایل شما ۱۰۰٪ تکمیل شد ✓ ۱۰ نوبت هدیه طی ۷ روز (کارمزد ۰٪) فعال شد.'
      );
      if (cameFromDashboardSetup) {
        setTimeout(() => navigate('/app'), 250);
      }
      return;
    }

    if (cameFromDashboardSetup) {
      showToast('اطلاعات بانکی ذخیره شد ✓');
      setTimeout(() => navigate('/app'), 250);
      return;
    }

    showToast('اطلاعات بانکی با موفقیت ذخیره شد ✓');
  };

  const activeReferralOwner: ResolvedReferralOwner | null = useMemo(() => {
    if (!currentBiz) return null;
    const candidate = normalizeReferralCodeInput(
      currentBiz.referredByCode || currentBiz.referralCode
    );
    if (!candidate) return null;
    const resolved = resolveReferralCodeOwner({
      code: candidate,
      businesses,
      customers,
      adminUsers,
      promoCodes: adminPromoCodes,
      referralSettings,
      redemptions: referralRedemptions,
      currentBusiness: currentBiz,
    }).owner;
    if (resolved) return resolved;
    if (currentBiz.referredByCode && currentBiz.referredByName) {
      return {
        code: normalizeReferralCodeInput(currentBiz.referredByCode),
        referrerType: currentBiz.referredByType || 'CUSTOMER',
        referrerEntityId: currentBiz.referredByEntityId || '',
        referrerName: currentBiz.referredByName,
        referrerPhone: currentBiz.referredByPhone,
        sourceType: 'GLOBAL_REFERRAL',
      };
    }
    return null;
  }, [
    currentBiz,
    businesses,
    customers,
    adminUsers,
    adminPromoCodes,
    referralSettings,
    referralRedemptions,
  ]);

  const canApplyReferralDiscount =
    isBusinessEligibleForReferralDiscount(currentBiz) ||
    adminPromoCodes.some((p) => p.isActive);
  const ownBusinessReferralCode =
    normalizeReferralCodeInput(currentBiz.businessReferralCode) ||
    generateBusinessReferralCode(
      currentBiz.ownerPhone || currentBiz.phoneDisplay || currentBiz.id
    );
  const bizEarnedReferrals = useMemo(
    () =>
      referralRedemptions.filter(
        (r) =>
          (r.referrerType === 'BUSINESS' && r.referrerEntityId === currentBiz.id) ||
          normalizeReferralCodeInput(r.referralCode) === ownBusinessReferralCode
      ),
    [referralRedemptions, currentBiz.id, ownBusinessReferralCode]
  );
  const bizEarnedReferralsTotalToman = bizEarnedReferrals.reduce(
    (sum, r) => sum + (Number(r.rewardAmountToman) || 0),
    0
  );

  const handleApplySubscriptionReferral = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCheckingReferral) return;
    setReferralApplyError('');
    setIsCheckingReferral(true);
    try {
      const result = await verifyAndApplyBusinessReferralCode(
        currentBiz.id,
        referralInput
      );
      if (!result.ok) {
        setReferralApplyError(result.error || 'کد معرف واردشده معتبر نیست.');
        return;
      }
      setReferralInput('');
    } finally {
      setIsCheckingReferral(false);
    }
  };

  const handleCopyOwnReferralInvite = async () => {
    const inviteUrl = `${window.location.origin}/r/${ownBusinessReferralCode}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(inviteUrl);
      }
    } catch {
      // ignore
    }
    setCopiedBizReferral(true);
    showToast(`لینک دعوت با کد ${ownBusinessReferralCode} کپی شد ✓`);
    window.setTimeout(() => setCopiedBizReferral(false), 2200);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        kicker="مالی · ثبت شماره کارت و شبا جهت واریز بیعانه‌های مشتریان و تعیین درصد بیعانه آنلاین"
        title={
          showPlansView
            ? 'انتخاب و خرید پکیج اشتراک ماهانه'
            : 'اطلاعات بانکی (شبا / کارت) و تعیین بیعانه'
        }
        subtitle={
          showPlansView
            ? 'پس از تکمیل ۱۰ نوبت هدیه یا اتمام ۷ روز، یکی از ۳ پکیج اشتراک ۱ ماهه (با کارمزد ۰٪) را انتخاب و فعال نمایید.'
            : 'ثبت شماره کارت و شبا جهت واریز مستقیم ۱۰۰٪ بیعانه نوبت‌های مشتریان به حساب شما و انتخاب درصد بیعانه آنلاین'
        }
        routePattern="/app/subscription"
        breadcrumbs={[
          { label: 'پنل کسب‌وکار', href: '/app' },
          {
            label: showPlansView
              ? 'خرید پکیج اشتراک ماهانه'
              : 'شبا و تعیین بیعانه',
          },
        ]}
      />

      {showPlansView ? (
        /* نمای مدرن و خوانای مقایسه و انتخاب پکیج‌های اشتراک ماهانه (بهینه برای موبایل و دسکتاپ) */
        <div className="space-y-4 sm:space-y-5">
          {/* نوار وضعیت سهمیه فعلی + مهلت ۷ روزه */}
          <div
            className={`rounded-3xl border px-4 sm:px-5 py-3.5 shadow-[0_4px_20px_-4px_rgba(139,92,246,0.06)] flex flex-wrap items-center justify-between gap-2.5 ${
              quotaStatus.isQuotaExhausted
                ? 'border-[#FCA5A5] bg-[#FEF2F2]'
                : quotaStatus.isNearQuotaLimit
                  ? 'border-[#FDE68A] bg-[#FFFBEB]'
                  : 'border-[#E6E0F5] bg-white'
            }`}
          >
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  quotaStatus.isQuotaExhausted
                    ? 'bg-[#EF4444]'
                    : quotaStatus.isNearQuotaLimit
                      ? 'bg-[#F59E0B]'
                      : 'bg-[#10B981]'
                }`}
              />
              <span className="text-xs font-extrabold text-[#1E1433] tabular-nums">
                {quotaStatus.isQuotaExhausted
                  ? quotaStatus.isFreeTrial
                    ? quotaStatus.trialEndReason === 'TIME_EXPIRED'
                      ? 'مهلت ۷ روزه هدیه به پایان رسید — برای ادامه پذیرش، پکیج تهیه کنید'
                      : 'سهمیه ۱۰ نوبت هدیه تکمیل شد — برای ادامه پذیرش، پکیج تهیه کنید'
                    : quotaStatus.trialEndReason === 'TIME_EXPIRED'
                      ? `مهلت اشتراک «${quotaStatus.planTitle}» به پایان رسید — لطفاً تمدید یا ارتقا دهید`
                      : `سهمیه نوبت «${quotaStatus.planTitle}» (${toPersianDigits(quotaStatus.quotaLimit)} نوبت) تکمیل شد — برای ادامه پلن را ارتقا یا تمدید کنید`
                  : quotaStatus.isFreeTrial
                    ? `دوره هدیه فعال (امکانات کامل باز است): ${toPersianDigits(quotaStatus.remainingBookingsCount)} از ${toPersianDigits(quotaStatus.quotaLimit)} نوبت · ${
                        quotaStatus.isTrialStarted
                          ? `${toPersianDigits(quotaStatus.trialDaysRemaining)} از ${toPersianDigits(quotaStatus.freeTrialDaysLimit)} روز مانده`
                          : '۷ روز از تکمیل پروفایل'
                      }`
                    : `پکیج فعال: ${quotaStatus.planTitle} (${toPersianDigits(quotaStatus.remainingBookingsCount)} از ${toPersianDigits(quotaStatus.quotaLimit)} نوبت · ${toPersianDigits(quotaStatus.trialDaysRemaining)} روز مانده)`}
              </span>
              <ClickPopover
                iconOnly
                tone="blue"
                title="امکانات دوره هدیه و پکیج‌ها"
              >
                <p>
                  در دوره هدیه ۷ روزه (تا ۱۰ نوبت)، امکانات کلیدی از جمله تا {toPersianDigits(FREE_TRIAL_STAFF_LIMIT)} متخصص، انتشار استوری، {toPersianDigits(FREE_TRIAL_MARKETING_SMS_QUOTA)} پیامک هدیه و ورکشاپ برای آزمایش کامل باز است. پس از خرید هر پکیج، سهمیه نوبت دوره ۳۰ روزه از صفر شروع می‌شود و امکانات دقیقاً مطابق پکیج خریداری‌شده فعال می‌گردد.
                </p>
              </ClickPopover>
            </div>
            <span className="text-[11px] font-extrabold text-[#059669] tabular-nums">
              کارمزد ۰٪ · تسویه هفتگی شبا
            </span>
          </div>

          {/* خلاصه ۳ شاخص مصرف فعلی (نوبت دوره، متخصصین، موجودی پیامک) */}
          <div
            data-testid="subscription-usage-overview"
            className="grid grid-cols-1 sm:grid-cols-3 gap-3"
          >
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#64748B]">نوبت‌های دوره فعلی</span>
                <span className="font-black text-[#061138] tabular-nums">
                  {toPersianDigits(quotaStatus.usedBookingsCount)} از{' '}
                  {toPersianDigits(quotaStatus.quotaLimit)}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-[#F1F5F9] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    quotaStatus.isQuotaExhausted
                      ? 'bg-[#EF4444]'
                      : quotaStatus.isNearQuotaLimit
                        ? 'bg-[#F59E0B]'
                        : 'bg-[#0057FF]'
                  }`}
                  style={{ width: `${Math.min(100, quotaStatus.usagePercent)}%` }}
                />
              </div>
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-3.5 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#64748B]">ظرفیت متخصصین</span>
                <span
                  className={`font-black tabular-nums ${
                    subActiveStaffCount >= quotaStatus.staffLimitCount
                      ? 'text-[#D97706]'
                      : 'text-[#061138]'
                  }`}
                >
                  {toPersianDigits(subActiveStaffCount)} از{' '}
                  {toPersianDigits(quotaStatus.staffLimitCount)} نفر
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                <span>
                  استوری: {quotaStatus.canPublishStories ? 'فعال ✓' : 'قفل (حرفه‌ای/VIP)'}
                </span>
                <Link to="/app/staff" className="font-extrabold text-[#0057FF] hover:underline">
                  مدیریت تیم
                </Link>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-3.5 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#64748B]">موجودی پیامک</span>
                <span className="font-black text-[#059669] tabular-nums">
                  {toPersianDigits(subSmsQuota.remainingSms)} پیامک
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#64748B] tabular-nums">
                <span>
                  هدیه: {toPersianDigits(subSmsQuota.planSmsRemaining)} · شارژ:{' '}
                  {toPersianDigits(subSmsQuota.extraSmsBalance)}
                </span>
                <Link to="/app/sms" className="font-extrabold text-[#0057FF] hover:underline">
                  شارژ پیامک
                </Link>
              </div>
            </div>
          </div>

          {/* باکس کد معرف برای تخفیف ۵۰٪ اولین پلن */}
          {canApplyReferralDiscount ? (
            activeReferralOwner ? (
              <div
                data-testid="subscription-referral-active-banner"
                className="rounded-3xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 sm:px-5 py-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-2xl bg-[#059669] text-white flex items-center justify-center shrink-0">
                    <Check className="w-4 h-4 stroke-[2.75]" />
                  </div>
                  <div className="space-y-1 text-xs min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-black text-[#065F46]">
                        {activeReferralOwner.sourceType === 'ADMIN_PROMO'
                          ? `کد تخفیف اختصاصی تایید شد · ${activeReferralOwner.discountType === 'FIXED' ? `${formatPriceToman(activeReferralOwner.discountValue || 0)} تخفیف` : `${toPersianDigits(activeReferralOwner.discountValue || 0)}٪ تخفیف`}`
                          : `کد معرف تایید شد · ${toPersianDigits(referralSettings.firstPlanDiscountPercent)}٪ تخفیف روی اولین پکیج اعمال گردید`}
                      </p>
                      <span
                        dir="ltr"
                        className="font-mono text-[11px] font-black text-[#047857] bg-white border border-[#A7F3D0] rounded-lg px-2 py-0.5"
                      >
                        {activeReferralOwner.code}
                      </span>
                    </div>
                    <p className="text-[11px] font-bold text-[#047857] leading-5 tabular-nums">
                      {activeReferralOwner.sourceType === 'ADMIN_PROMO' ? (
                        <>
                          عنوان کد:{' '}
                          <strong className="text-[#064E3B]">
                            «{activeReferralOwner.promoTitle || activeReferralOwner.referrerName}»
                          </strong>
                          {activeReferralOwner.allowedPlanIds?.length
                            ? ' · قابل استفاده روی پلن‌های منتخب'
                            : ' · قابل استفاده روی همه پلن‌های مجاز'}
                        </>
                      ) : (
                        <>
                          این کد معرف از طرف{' '}
                          <strong className="text-[#064E3B] underline decoration-[#6EE7B7] underline-offset-4">
                            «{activeReferralOwner.referrerName}»
                          </strong>{' '}
                          (
                          {activeReferralOwner.referrerType === 'BUSINESS'
                            ? 'کسب‌وکار همکار تایم‌تو'
                            : 'کاربر تایم‌تو'}
                          ) است · با خرید اولین پکیج اشتراک،{' '}
                          {formatPriceToman(referralSettings.referrerRewardToman)} اعتبار هدیه برای معرف ثبت می‌شود.
                        </>
                      )}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => clearBusinessReferralCode(currentBiz.id)}
                  className="text-[11px] font-extrabold text-[#475569] hover:text-[#DC2626] underline cursor-pointer shrink-0"
                >
                  تغییر / حذف کد
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleApplySubscriptionReferral}
                className="rounded-3xl border border-[#E6E0F5] bg-white px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2 text-xs font-extrabold text-[#1E1433]">
                  <Gift className="w-4 h-4 text-[#0057FF] shrink-0" />
                  <span>
                    {referralSettings.enabled &&
                    isBusinessEligibleForReferralDiscount(currentBiz)
                      ? `کد معرف یا تخفیف دارید؟ اولین پلن را با ${toPersianDigits(referralSettings.firstPlanDiscountPercent)}٪ تخفیف بخرید:`
                      : 'کد تخفیف اختصاصی دارید؟'}
                  </span>
                </div>
                <div className="flex items-stretch gap-2 w-full sm:w-auto min-w-0">
                  <input
                    type="text"
                    dir="ltr"
                    value={referralInput}
                    disabled={isCheckingReferral}
                    onChange={(e) => {
                      setReferralInput(normalizeReferralCodeInput(e.target.value));
                      if (referralApplyError) setReferralApplyError('');
                    }}
                    placeholder="TM-482190"
                    className="flex-1 min-w-0 sm:w-44 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs font-mono font-bold text-[#061138] outline-none focus:bg-white focus:border-[#0057FF] disabled:opacity-60"
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    className="!px-3 sm:!px-4 text-[11px] sm:text-xs shrink-0"
                    disabled={isCheckingReferral || !referralInput.trim()}
                  >
                    {isCheckingReferral ? 'در حال بررسی...' : 'بررسی و اعمال کد'}
                  </Button>
                </div>
                {referralApplyError ? (
                  <p
                    role="alert"
                    className="w-full text-[11px] font-bold text-[#DC2626]"
                  >
                    {referralApplyError}
                  </p>
                ) : null}
              </form>
            )
          ) : null}

          {(() => {
            const effectiveMonthlyPackages = TIMETO_MONTHLY_PACKAGES.map((pkg) => {
              const live = plans.find((p) => p.id === pkg.id);
              if (!live) return pkg;
              return {
                ...pkg,
                name: live.name || pkg.name,
                audience: live.audience || pkg.audience,
                monthlyPriceToman:
                  typeof live.monthlyPriceToman === 'number' &&
                  live.monthlyPriceToman >= 0
                    ? live.monthlyPriceToman
                    : pkg.monthlyPriceToman,
                staffLimitLabel: live.staffLimit || pkg.staffLimitLabel,
                freeMarketingSmsMonthly:
                  typeof live.smsQuotaMonthly === 'number' &&
                  live.smsQuotaMonthly >= 0
                    ? live.smsQuotaMonthly
                    : pkg.freeMarketingSmsMonthly,
              };
            });
            const planShortLabelMap: Record<string, string> = {
              'plan-independent': 'پایه',
              'plan-professional': 'حرفه‌ای',
              'plan-vip-brand': 'VIP',
            };
            const planShortPriceMap: Record<string, string> = Object.fromEntries(
              effectiveMonthlyPackages.map((p) => [
                p.id,
                `${toPersianDigits(Math.round(p.monthlyPriceToman / 1000).toLocaleString('en-US'))} هزار`,
              ])
            );
            const planBadgeTextMap: Record<string, string> = {
              'plan-independent': 'متخصص مستقل',
              'plan-professional': 'پیشنهادی و پرفروش',
              'plan-vip-brand': 'سالن و کلینیک بزرگ',
            };

            const renderPlanCard = (
              pkg: (typeof TIMETO_MONTHLY_PACKAGES)[number]
            ) => {
              const isCurrentActive =
                !quotaStatus.isFreeTrial &&
                quotaStatus.activePackage?.id === pkg.id;
              const isHighlighted = Boolean(pkg.isRecommended);
              const planHighlights: Array<{
                label: string;
                included: boolean;
                addonNote?: string;
              }> = [
                {
                  label: pkg.monthlyBookingCapLabel,
                  included: true,
                },
                {
                  label: pkg.staffLimitLabel,
                  included: true,
                },
                {
                  label: 'کارمزد ۰٪ و تسویه مستقیم شبا',
                  included: true,
                },
                {
                  label: 'پکیج‌های ترکیبی و تخفیف‌دار خدمات',
                  included: pkg.canCreateComboPackages,
                },
                {
                  label:
                    pkg.code === 'VIP'
                      ? 'دوره‌ها و ورکشاپ‌ها (حضوری و آنلاین) · رایگان'
                      : 'دوره‌ها و ورکشاپ‌ها (حضوری و آنلاین)',
                  included: pkg.code === 'VIP',
                  addonNote:
                    pkg.code === 'VIP' ? undefined : 'افزونه جداگانه (۳۹۰ هـ)',
                },
                {
                  label:
                    pkg.code === 'VIP'
                      ? 'استوری نامحدود با کادر طلایی VIP'
                      : 'انتشار استوری بالای پروفایل',
                  included: pkg.canPublishStories,
                },
                {
                  label:
                    pkg.freeMarketingSmsMonthly > 0
                      ? `${toPersianDigits(pkg.freeMarketingSmsMonthly)} پیامک تبلیغاتی هدیه ماهانه`
                      : 'پیامک تبلیغاتی هدیه ماهانه',
                  included: pkg.freeMarketingSmsMonthly > 0,
                },
                {
                  label:
                    pkg.adDiscountPercent > 0
                      ? `${toPersianDigits(pkg.adDiscountPercent)}٪ تخفیف دائمی بنر و جایگاه`
                      : 'تخفیف دائمی بنر و جایگاه',
                  included: pkg.adDiscountPercent > 0,
                },
                {
                  label:
                    pkg.code === 'VIP'
                      ? 'نشان «منتخب شهر ★» + اولویت نمایش'
                      : pkg.code === 'PRO'
                        ? 'نشان اعتبار «مجموعه تاییدشده ✓»'
                        : 'نشان اعتبار و اولویت نمایش',
                  included: pkg.code !== 'BASIC',
                },
              ];

              const planReferralPricing = computeReferralFirstPlanPricing({
                planPriceToman: pkg.monthlyPriceToman,
                planId: pkg.id,
                business: currentBiz,
                activeReferralOwner,
                referralSettings,
                promoCodes: adminPromoCodes,
                redemptions: referralRedemptions,
              });

              return (
                <div
                  key={pkg.id}
                  data-plan-card={pkg.id}
                  className={`rounded-3xl p-4 sm:p-5 flex flex-col justify-between gap-4 bg-white transition-all ${
                    isHighlighted
                      ? 'border-2 border-[#6D28D9] shadow-[0_10px_30px_-10px_rgba(109,40,217,0.2)]'
                      : 'border border-[#E6E0F5] shadow-[0_4px_20px_-4px_rgba(139,92,246,0.06)]'
                  }`}
                >
                  <div className="space-y-4">
                    {/* ردیف بالا: عنوان، زیرعنوان و قیمت */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-[11px] font-extrabold ${
                            isHighlighted ? 'text-[#6D28D9]' : 'text-[#7D6B99]'
                          }`}
                        >
                          {planBadgeTextMap[pkg.id] || pkg.monthlyBookingCapLabel}
                        </span>
                        {isCurrentActive ? (
                          <span className="text-[11px] font-black text-[#059669]">
                            ✓ پکیج فعال شما
                          </span>
                        ) : isHighlighted ? (
                          <span className="px-2 py-0.5 rounded-lg bg-[#F3EEFE] text-[#6D28D9] text-[10px] font-black">
                            پیشنهادی
                          </span>
                        ) : null}
                      </div>

                      <div>
                        <h3 className="text-base font-black text-[#1E1433]">
                          {pkg.name}
                        </h3>
                        <p className="text-[11px] text-[#7D6B99] mt-0.5 leading-5">
                          {pkg.audience}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-[#F0EBF9] flex items-baseline justify-between gap-2">
                        <span className="text-[11px] font-bold text-[#7D6B99]">
                          {planReferralPricing.hasDiscount
                            ? `قیمت با ${toPersianDigits(planReferralPricing.discountPercent)}٪ تخفیف`
                            : 'اشتراک ماهانه'}
                        </span>
                        <div className="text-left">
                          {planReferralPricing.hasDiscount ? (
                            <div className="space-y-0.5">
                              <span className="text-[11px] font-bold text-[#94A3B8] line-through tabular-nums block">
                                {formatPriceToman(pkg.monthlyPriceToman)}
                              </span>
                              <span className="text-lg font-black text-[#059669] tabular-nums block">
                                {formatPriceToman(planReferralPricing.finalPayableToman)}
                              </span>
                            </div>
                          ) : (
                            <span
                              className={`text-lg font-black tabular-nums ${
                                isHighlighted ? 'text-[#6D28D9]' : 'text-[#1E1433]'
                              }`}
                            >
                              {formatPriceToman(pkg.monthlyPriceToman)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* ۴ شاخص عددی کلیدی برای مقایسه فوری در یک نگاه */}
                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded-2xl bg-[#FAF8FF] border border-[#EDE7F9] px-3 py-2">
                        <p className="text-[10px] font-bold text-[#7D6B99]">
                          سقف نوبت ماهانه
                        </p>
                        <p className="text-xs font-black text-[#1E1433] tabular-nums mt-0.5">
                          {pkg.code === 'VIP'
                            ? 'تا ۴۰۰ (نامحدود)'
                            : `${toPersianDigits(pkg.monthlyBookingCap)} نوبت`}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-[#FAF8FF] border border-[#EDE7F9] px-3 py-2">
                        <p className="text-[10px] font-bold text-[#7D6B99]">
                          تعداد متخصص
                        </p>
                        <p className="text-xs font-black text-[#1E1433] tabular-nums mt-0.5">
                          {pkg.staffLimitCount === 1
                            ? '۱ متخصص'
                            : `تا ${toPersianDigits(pkg.staffLimitCount)} متخصص`}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-[#FAF8FF] border border-[#EDE7F9] px-3 py-2">
                        <p className="text-[10px] font-bold text-[#7D6B99]">
                          پیامک تبلیغاتی هدیه
                        </p>
                        <p
                          className={`text-xs font-black tabular-nums mt-0.5 ${
                            pkg.freeMarketingSmsMonthly > 0
                              ? 'text-[#059669]'
                              : 'text-[#9686B3]'
                          }`}
                        >
                          {pkg.freeMarketingSmsMonthly > 0
                            ? `${toPersianDigits(pkg.freeMarketingSmsMonthly)} عدد`
                            : 'ندارد'}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-[#FAF8FF] border border-[#EDE7F9] px-3 py-2">
                        <p className="text-[10px] font-bold text-[#7D6B99]">
                          تخفیف تبلیغات و بنر
                        </p>
                        <p
                          className={`text-xs font-black tabular-nums mt-0.5 ${
                            pkg.adDiscountPercent > 0
                              ? 'text-[#6D28D9]'
                              : 'text-[#9686B3]'
                          }`}
                        >
                          {pkg.adDiscountPercent > 0
                            ? `${toPersianDigits(pkg.adDiscountPercent)}٪ دائمی`
                            : 'ندارد'}
                        </p>
                      </div>
                    </div>

                    {/* چک‌لیست تفاوت‌های کلیدی (فعال در مقابل غیرفعال و افزونه‌ها) */}
                    <ul className="space-y-2 text-xs">
                      {planHighlights.map((item, idx) => (
                        <li
                          key={idx}
                          className={`flex items-start gap-2 ${
                            item.included
                              ? 'text-[#1E1433] font-semibold'
                              : item.addonNote
                                ? 'text-[#64748B] font-medium'
                                : 'text-[#9E91B8] line-through decoration-[#D8CEEE]'
                          }`}
                        >
                          {item.included ? (
                            <span className="mt-0.5 w-4 h-4 rounded-full bg-[#ECFDF5] text-[#059669] flex items-center justify-center shrink-0">
                              <Check className="w-2.5 h-2.5 stroke-[3]" />
                            </span>
                          ) : item.addonNote ? (
                            <span className="mt-0.5 w-4 h-4 rounded-full bg-[#EFF6FF] text-[#0057FF] flex items-center justify-center shrink-0 text-[10px] font-black">
                              +
                            </span>
                          ) : (
                            <span className="mt-0.5 w-4 h-4 rounded-full bg-[#F5F2FB] text-[#B8ABC9] flex items-center justify-center shrink-0 text-[10px] font-black">
                              —
                            </span>
                          )}
                          <span className="leading-snug flex-1 min-w-0">
                            {item.label}
                            {item.addonNote ? (
                              <span className="block text-[10.5px] font-bold text-[#0057FF] mt-0.5">
                                {item.addonNote} · رایگان در VIP
                              </span>
                            ) : null}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Button
                    type="button"
                    variant={isHighlighted ? 'primary' : 'outline'}
                    size="sm"
                    fullWidth
                    onClick={() =>
                      setPlanCheckoutItem({
                        planId: pkg.id,
                        title: `${pkg.name} (اشتراک ۱ ماهه)`,
                        priceToman: pkg.monthlyPriceToman,
                      })
                    }
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>
                      {isCurrentActive
                        ? 'تمدید اشتراک ۱ ماهه'
                        : `انتخاب و خرید پکیج ${planShortLabelMap[pkg.id] || ''}`}
                    </span>
                  </Button>
                </div>
              );
            };

            const activeMobilePkg =
              effectiveMonthlyPackages.find(
                (p) => p.id === selectedMobilePlanId
              ) || effectiveMonthlyPackages[1];

            const comparisonRows: Array<{
              label: string;
              basic: string;
              pro: string;
              vip: string;
            }> = [
              { label: 'نوبت ماهانه', basic: '۵۰', pro: '۱۳۰', vip: '۴۰۰' },
              { label: 'متخصص', basic: '۱ نفر', pro: '۳ نفر', vip: '۱۰ نفر' },
              { label: 'پکیج ترکیبی', basic: '✓', pro: '✓', vip: '✓' },
              { label: 'استوری پروفایل', basic: '—', pro: '✓', vip: 'VIP ★' },
              {
                label: 'دوره‌ها و ورکشاپ‌ها',
                basic: 'افزونه ۳۹۰ هـ',
                pro: 'افزونه ۳۹۰ هـ',
                vip: 'رایگان ✓',
              },
              {
                label: 'پیامک هدیه',
                basic:
                  effectiveMonthlyPackages[0].freeMarketingSmsMonthly > 0
                    ? toPersianDigits(effectiveMonthlyPackages[0].freeMarketingSmsMonthly)
                    : '—',
                pro:
                  effectiveMonthlyPackages[1].freeMarketingSmsMonthly > 0
                    ? toPersianDigits(effectiveMonthlyPackages[1].freeMarketingSmsMonthly)
                    : '—',
                vip:
                  effectiveMonthlyPackages[2].freeMarketingSmsMonthly > 0
                    ? toPersianDigits(effectiveMonthlyPackages[2].freeMarketingSmsMonthly)
                    : '—',
              },
              { label: 'تخفیف بنر', basic: '—', pro: '۱۵٪', vip: '۳۰٪' },
              { label: 'نشان اعتبار', basic: '—', pro: 'تایید ✓', vip: 'منتخب ★' },
            ];

            return (
              <>
                {/* نمای موبایل و تبلت: سوییچر ۳تایی بدون اسکرول اضافی + کارت متمرکز پکیج انتخابی */}
                <div className="lg:hidden space-y-3">
                  <div
                    className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-[#F3EEFE] border border-[#E6E0F5]"
                    role="tablist"
                    aria-label="انتخاب پکیج برای مقایسه"
                  >
                    {effectiveMonthlyPackages.map((pkg) => {
                      const isSelected = activeMobilePkg.id === pkg.id;
                      const tabPricing = computeReferralFirstPlanPricing({
                        planPriceToman: pkg.monthlyPriceToman,
                        planId: pkg.id,
                        business: currentBiz,
                        activeReferralOwner,
                        referralSettings,
                        promoCodes: adminPromoCodes,
                        redemptions: referralRedemptions,
                      });
                      const tabPriceLabel = tabPricing.hasDiscount
                        ? `${toPersianDigits(Math.round(tabPricing.finalPayableToman / 1000).toLocaleString('en-US'))} هزار`
                        : planShortPriceMap[pkg.id];
                      return (
                        <button
                          key={pkg.id}
                          type="button"
                          role="tab"
                          aria-selected={isSelected}
                          data-mobile-plan-tab={pkg.id}
                          onClick={() => setSelectedMobilePlanId(pkg.id)}
                          className={`py-2 px-1.5 rounded-xl text-center transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-white text-[#1E1433] shadow-xs ring-1 ring-[#6D28D9]/20'
                              : 'text-[#6E5C8A] hover:text-[#1E1433]'
                          }`}
                        >
                          <p className="text-xs font-black flex items-center justify-center gap-1">
                            <span>{planShortLabelMap[pkg.id]}</span>
                            {pkg.isRecommended ? (
                              <span className="text-[10px] text-[#6D28D9]">★</span>
                            ) : null}
                          </p>
                          <p
                            className={`text-[10px] font-bold tabular-nums mt-0.5 ${
                              tabPricing.hasDiscount
                                ? 'text-[#059669]'
                                : 'text-[#7D6B99]'
                            }`}
                          >
                            {tabPriceLabel}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  {renderPlanCard(activeMobilePkg)}
                </div>

                {/* نمای دسکتاپ: هر ۳ کارت کنار هم */}
                <div className="hidden lg:grid lg:grid-cols-3 gap-4 items-stretch">
                  {effectiveMonthlyPackages.map((pkg) => renderPlanCard(pkg))}
                </div>

                {/* جدول مقایسه سریع تفاوت‌ها (خوانا و بدون اسکرول افقی در موبایل و دسکتاپ) */}
                <div className="rounded-3xl border border-[#E6E0F5] bg-white shadow-[0_4px_20px_-4px_rgba(139,92,246,0.06)] overflow-hidden">
                  <div className="px-4 sm:px-5 py-3.5 border-b border-[#F0EBF9] flex items-center justify-between gap-2">
                    <h3 className="text-xs sm:text-sm font-black text-[#1E1433]">
                      مقایسه سریع تفاوت پکیج‌ها
                    </h3>
                    <span className="text-[11px] font-bold text-[#7D6B99]">
                      همه با کارمزد ۰٪
                    </span>
                  </div>

                  <div className="divide-y divide-[#F3EEFE] text-[11px] sm:text-xs">
                    {/* ردیف سرستون */}
                    <div className="grid grid-cols-[1.35fr_1fr_1fr_1fr] bg-[#FCFBFF] font-black text-[#4C3B69]">
                      <div className="px-3 sm:px-4 py-2.5 text-right">ویژگی</div>
                      {effectiveMonthlyPackages.map((pkg) => {
                        const isColHighlighted = pkg.isRecommended;
                        return (
                          <button
                            key={pkg.id}
                            type="button"
                            onClick={() => setSelectedMobilePlanId(pkg.id)}
                            className={`px-1.5 sm:px-3 py-2.5 text-center cursor-pointer transition-colors ${
                              isColHighlighted
                                ? 'bg-[#F4F0FD] text-[#6D28D9]'
                                : 'hover:bg-[#FAF8FF]'
                            }`}
                          >
                            {planShortLabelMap[pkg.id]}
                          </button>
                        );
                      })}
                    </div>

                    {comparisonRows.map((row) => (
                      <div
                        key={row.label}
                        className="grid grid-cols-[1.35fr_1fr_1fr_1fr] items-center tabular-nums"
                      >
                        <div className="px-3 sm:px-4 py-2.5 font-bold text-[#1E1433] text-right">
                          {row.label}
                        </div>
                        <div
                          className={`px-1.5 sm:px-3 py-2.5 text-center font-bold ${
                            row.basic === '—'
                              ? 'text-[#C0B4D4]'
                              : 'text-[#4C3B69]'
                          }`}
                        >
                          {row.basic}
                        </div>
                        <div
                          className={`px-1.5 sm:px-3 py-2.5 text-center font-black bg-[#FAF8FF] ${
                            row.pro === '—'
                              ? 'text-[#C0B4D4]'
                              : 'text-[#6D28D9]'
                          }`}
                        >
                          {row.pro}
                        </div>
                        <div
                          className={`px-1.5 sm:px-3 py-2.5 text-center font-extrabold ${
                            row.vip === '—'
                              ? 'text-[#C0B4D4]'
                              : 'text-[#1E1433]'
                          }`}
                        >
                          {row.vip}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* کارت کد معرف اختصاصی کسب‌وکار برای معرفی همکاران و دریافت پاداش ۱۰۰ هزار تومانی */}
                <div className="rounded-3xl border border-[#E6E0F5] bg-white px-4 sm:px-5 py-4 shadow-[0_4px_20px_-4px_rgba(139,92,246,0.06)] flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <Gift className="w-4 h-4 text-[#6D28D9] shrink-0" />
                      <h3 className="text-xs sm:text-sm font-black text-[#1E1433]">
                        کد معرف اختصاصی کسب‌وکار شما
                      </h3>
                    </div>
                    <p className="text-[11px] text-[#6E5C8A] leading-relaxed tabular-nums">
                      {referralSettings.enabled ? (
                        <>
                          با دعوت هر سالن یا متخصص جدید، آن‌ها اولین پلن را با{' '}
                          <strong className="text-[#059669]">
                            {toPersianDigits(referralSettings.firstPlanDiscountPercent)}٪ تخفیف
                          </strong>{' '}
                          می‌خرند و{' '}
                          <strong className="text-[#1E1433]">
                            {formatPriceToman(referralSettings.referrerRewardToman)} اعتبار
                          </strong>{' '}
                          به حساب شما افزوده می‌شود.
                        </>
                      ) : (
                        'برنامه معرفی همکاران در حال حاضر به‌صورت موقت متوقف است.'
                      )}
                      {bizEarnedReferrals.length > 0
                        ? ` · تاکنون ${toPersianDigits(bizEarnedReferrals.length)} معرفی موفق (${formatPriceToman(bizEarnedReferralsTotalToman)} پاداش)`
                        : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      dir="ltr"
                      data-testid="business-own-referral-code"
                      className="px-3 py-2 rounded-xl bg-[#FAF8FF] border border-[#DDD6FE] font-mono text-xs font-black text-[#6D28D9]"
                    >
                      {ownBusinessReferralCode}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void handleCopyOwnReferralInvite()}
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>
                        {copiedBizReferral ? 'کپی شد ✓' : 'کپی لینک دعوت'}
                      </span>
                    </Button>
                  </div>
                </div>
              </>
            );
          })()}
        </div>
      ) : (
        /* نمای اصلی و خلوت: وضعیت سهمیه + اطلاعات بانکی + درصد بیعانه و قوانین لغو */
        <div className="rounded-3xl border border-[#E6E0F5] bg-white shadow-[0_4px_20px_-4px_rgba(139,92,246,0.06)]">
          <form onSubmit={handleSaveFinancialSettings}>
            {/* نوار خلاصه وضعیت سهمیه و کارمزد ۰٪ */}
            <div className="px-4 sm:px-6 py-3.5 bg-[#FAF8FF] border-b border-[#EFEAF9] rounded-t-3xl flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2 h-2 rounded-full bg-[#10B981] shrink-0" />
                <span className="text-xs font-extrabold text-[#1E1433] tabular-nums">
                  {quotaStatus.isFreeTrial
                    ? `${toPersianDigits(FREE_TRIAL_BOOKING_QUOTA)} نوبت هدیه در ${toPersianDigits(FREE_TRIAL_DAYS_QUOTA)} روز اول · کارمزد ۰٪`
                    : `${quotaStatus.planTitle} · کارمزد ۰٪`}
                </span>
                <ClickPopover
                  iconOnly
                  tone="emerald"
                  title="چرا شماره کارت و شبا ثبت می‌کنیم؟"
                >
                  <p>
                    برای شروع فعالیت نیازی به پرداخت هزینه ندارید. شماره کارت و شبای شما صرفاً جهت واریز ۱۰۰٪ بیعانه نوبت‌های مشتریان (بدون کسر کارمزد، در سیکل هفتگی پایا شنبه‌ها) استفاده می‌شود.
                  </p>
                </ClickPopover>
              </div>
              <span className="text-[11px] font-extrabold text-[#059669] tabular-nums">
                {quotaStatus.isFreeTrial
                  ? `${toPersianDigits(quotaStatus.remainingBookingsCount)} از ${toPersianDigits(quotaStatus.quotaLimit)} نوبت مانده`
                  : `${toPersianDigits(quotaStatus.remainingBookingsCount)} از ${toPersianDigits(quotaStatus.quotaLimit)} نوبت مانده`}
              </span>
            </div>

            {validationError ? (
              <div className="px-4 sm:px-6 pt-4">
                <div
                  role="alert"
                  className="p-3 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] flex items-start gap-2 text-xs font-bold text-[#B91C1C]"
                >
                  <AlertCircle className="w-4 h-4 text-[#EF4444] shrink-0 mt-0.5" />
                  <span>{validationError}</span>
                </div>
              </div>
            ) : null}

            {/* بخش ۱: اطلاعات حساب بانکی */}
            <div className="p-4 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[11px] font-extrabold text-[#7C3AED]">
                    ۱
                  </span>
                  <span className="text-[#D4C9E8]">·</span>
                  <h3 className="text-sm font-black text-[#1E1433]">
                    اطلاعات حساب بانکی
                  </h3>
                  <ClickPopover
                    iconOnly
                    tone="blue"
                    title="محل واریز بیعانه نوبت‌های مشتریان"
                  >
                    <p>
                      ثبت حداقل یکی از شماره کارت ۱۶ رقمی یا شماره شبا ۲۴ رقمی همراه با نام صاحب حساب کافی است. بیعانه‌های پرداختی مشتریان بدون کسر کارمزد در سیکل هفتگی پایا (شنبه‌ها) به همین حساب واریز می‌شود.
                    </p>
                  </ClickPopover>
                </div>
                <span
                  className={`text-[11px] font-extrabold shrink-0 ${
                    isBankSetupDone ? 'text-[#059669]' : 'text-[#B45309]'
                  }`}
                >
                  {isBankSetupDone ? '✓ تکمیل‌شده' : 'نیاز به تکمیل'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <FormField
                  id="sub-bank-card"
                  label={
                    cleanCardDigits.length > 0
                      ? `شماره کارت (${toPersianDigits(cleanCardDigits.length)}/۱۶ رقم)`
                      : 'شماره کارت (۱۶ رقم)'
                  }
                >
                  <Input
                    id="sub-bank-card"
                    dir="ltr"
                    inputMode="numeric"
                    maxLength={19}
                    value={bankCardNumber}
                    onChange={(e) =>
                      setBankCardNumber(
                        e.target.value.replace(/[^\d-]/g, '').slice(0, 19)
                      )
                    }
                    placeholder="6037991812345670"
                  />
                </FormField>

                <FormField id="sub-bank-holder" label="نام صاحب حساب" required>
                  <Input
                    id="sub-bank-holder"
                    value={bankAccountHolder}
                    onChange={(e) => setBankAccountHolder(e.target.value)}
                    placeholder="نام و نام خانوادگی صاحب حساب"
                  />
                </FormField>
              </div>

              <FormField
                id="sub-bank-sheba"
                label={
                  cleanShebaDigits.length > 0
                    ? `شماره شبا (${toPersianDigits(cleanShebaDigits.length)}/۲۴ رقم)`
                    : 'شماره شبا (۲۴ رقم همراه با IR)'
                }
              >
                <Input
                  id="sub-bank-sheba"
                  dir="ltr"
                  maxLength={40}
                  value={bankShebaNumber}
                  onChange={(e) => setBankShebaNumber(e.target.value)}
                  placeholder="IR050170000000123456789012"
                />
              </FormField>
            </div>

            {/* دکمه ذخیره */}
            <div
              className={`px-4 sm:px-6 py-4 border-t border-[#F0EBF9] bg-[#FCFBFF] rounded-b-3xl flex flex-col sm:flex-row sm:items-center gap-3 ${
                savedNotice || !hasBankChanges ? 'justify-between' : 'justify-end'
              }`}
            >
              {savedNotice ? (
                <span className="text-xs font-extrabold text-[#059669]">
                  ✓ اطلاعات بانکی ذخیره شد
                </span>
              ) : !hasBankChanges && isBankSetupDone ? (
                <span className="text-[11px] font-bold text-[#64748B]">
                  اطلاعات بانکی فعلی ذخیره شده است (بدون تغییر جدید)
                </span>
              ) : null}
              <Button
                type="submit"
                variant="primary"
                disabled={!hasBankChanges}
                className="w-full sm:w-auto"
              >
                {hasBankChanges ? 'ذخیره اطلاعات بانکی' : 'تغییری ایجاد نشده'}
              </Button>
            </div>
          </form>
        </div>
      )}

      <EasyCheckoutModal
        isOpen={Boolean(planCheckoutItem)}
        onClose={() => setPlanCheckoutItem(null)}
        businessId={currentBiz.id}
        businessName={currentBiz.name}
        item={
          planCheckoutItem
            ? {
                itemType: 'PLAN',
                itemId: planCheckoutItem.planId,
                itemTitle: planCheckoutItem.title,
                baseAmountToman: planCheckoutItem.priceToman,
              }
            : null
        }
      />
    </div>
  );
};

/** ۱۳. قوانین و تنظیمات رزرو (/app/settings) — طراحی مینیمال و یکپارچه ویژه قوانین زمان‌بندی، لغو و بیعانه */
export const BusinessSettingsPage: React.FC = () => {
  const navigate = useNavigate();
  const { currentBusiness, updateBusinessProfile, showToast } =
    usePrototypeData();
  const currentBiz = currentBusiness;

  const [minAdvanceNoticeMinutes, setMinAdvanceNoticeMinutes] =
    useState<number>(currentBiz?.minAdvanceNoticeMinutes ?? 60);
  const [maxFutureBookingDays, setMaxFutureBookingDays] = useState<number>(
    currentBiz?.maxFutureBookingDays ?? 30
  );
  const [cancellationDeadlineHours, setCancellationDeadlineHours] =
    useState<number>(currentBiz?.cancellationDeadlineHours ?? 24);
  const [lateCancellationPenaltyPercent, setLateCancellationPenaltyPercent] =
    useState<number>(currentBiz?.lateCancellationPenaltyPercent ?? 30);
  const [depositPercentRule, setDepositPercentRule] = useState<number>(
    normalizeDepositPercent(currentBiz?.depositPercent)
  );

  const minNoticePresets = useMemo(
    () => [{ value: 0, label: 'رزرو آنی' }, ...MIN_ADVANCE_NOTICE_OPTIONS],
    []
  );
  const maxFuturePresets = useMemo(
    () => [{ value: 7, label: '۷ روز' }, ...MAX_FUTURE_BOOKING_DAYS_OPTIONS],
    []
  );

  const [showCustomMinNotice, setShowCustomMinNotice] = useState(
    () => !minNoticePresets.some((o) => o.value === minAdvanceNoticeMinutes)
  );
  const [showCustomMaxFuture, setShowCustomMaxFuture] = useState(
    () => !maxFuturePresets.some((o) => o.value === maxFutureBookingDays)
  );
  const [showCustomCancelHours, setShowCustomCancelHours] = useState(
    () =>
      !CANCELLATION_DEADLINE_HOURS_OPTIONS.some(
        (o) => o.value === cancellationDeadlineHours
      )
  );

  const [isSavingRules, setIsSavingRules] = useState(false);
  const hydratedRulesBizIdRef = useRef<string | null>(currentBiz?.id ?? null);

  useEffect(() => {
    if (!currentBiz) return;
    if (hydratedRulesBizIdRef.current === currentBiz.id) return;
    hydratedRulesBizIdRef.current = currentBiz.id;
    const nextMin = currentBiz.minAdvanceNoticeMinutes ?? 60;
    const nextMax = currentBiz.maxFutureBookingDays ?? 30;
    const nextCancel = currentBiz.cancellationDeadlineHours ?? 24;
    const nextPenalty = currentBiz.lateCancellationPenaltyPercent ?? 30;
    const nextDeposit = normalizeDepositPercent(currentBiz.depositPercent);

    setMinAdvanceNoticeMinutes(nextMin);
    setMaxFutureBookingDays(nextMax);
    setCancellationDeadlineHours(nextCancel);
    setLateCancellationPenaltyPercent(nextPenalty);
    setDepositPercentRule(nextDeposit);

    setShowCustomMinNotice(!minNoticePresets.some((o) => o.value === nextMin));
    setShowCustomMaxFuture(!maxFuturePresets.some((o) => o.value === nextMax));
    setShowCustomCancelHours(
      !CANCELLATION_DEADLINE_HOURS_OPTIONS.some((o) => o.value === nextCancel)
    );
  }, [currentBiz, minNoticePresets, maxFuturePresets]);

  const hasUnsavedChanges = useMemo(() => {
    if (!currentBiz) return false;
    return (
      minAdvanceNoticeMinutes !== (currentBiz.minAdvanceNoticeMinutes ?? 60) ||
      maxFutureBookingDays !== (currentBiz.maxFutureBookingDays ?? 30) ||
      cancellationDeadlineHours !==
        (currentBiz.cancellationDeadlineHours ?? 24) ||
      lateCancellationPenaltyPercent !==
        (currentBiz.lateCancellationPenaltyPercent ?? 30) ||
      depositPercentRule !== normalizeDepositPercent(currentBiz.depositPercent)
    );
  }, [
    currentBiz,
    minAdvanceNoticeMinutes,
    maxFutureBookingDays,
    cancellationDeadlineHours,
    lateCancellationPenaltyPercent,
    depositPercentRule,
  ]);

  const formatMinNoticeSummary = (mins: number): string => {
    if (mins <= 0) return 'رزرو آنی تا لحظه شروع';
    if (mins >= 1440 && mins % 1440 === 0) {
      return `حداقل ${toPersianDigits(mins / 1440)} روز قبل`;
    }
    if (mins >= 60 && mins % 60 === 0) {
      return `حداقل ${toPersianDigits(mins / 60)} ساعت قبل`;
    }
    return `حداقل ${toPersianDigits(mins)} دقیقه قبل`;
  };

  const activePenaltyMeta =
    LATE_CANCEL_PENALTY_OPTIONS.find(
      (opt) => opt.value === lateCancellationPenaltyPercent
    ) ?? LATE_CANCEL_PENALTY_OPTIONS[1];

  const bookingRulesValidation = useMemo(
    () =>
      validateBookingRulesConsistency({
        minAdvanceNoticeMinutes,
        maxFutureBookingDays,
      }),
    [minAdvanceNoticeMinutes, maxFutureBookingDays]
  );

  const handleSaveBookingRules = async () => {
    if (isSavingRules) return;
    const safeMinNotice = Math.max(
      0,
      Math.min(10080, Math.round(Number(minAdvanceNoticeMinutes) || 0))
    );
    const safeMaxDays = Math.max(
      1,
      Math.min(365, Math.round(Number(maxFutureBookingDays) || 30))
    );
    const ruleCheck = validateBookingRulesConsistency({
      minAdvanceNoticeMinutes: safeMinNotice,
      maxFutureBookingDays: safeMaxDays,
    });
    if (!ruleCheck.valid) {
      showToast(
        ruleCheck.error ||
          'حداقل فاصله پیش‌ازنوبت نمی‌تواند بیشتر یا برابر با سقف رزرو آینده باشد.',
        'warning'
      );
      return;
    }
    const safeCancelHours = Math.max(
      0,
      Math.min(168, Math.round(Number(cancellationDeadlineHours) || 0))
    );
    const safePercent = normalizeDepositPercent(depositPercentRule);

    setMinAdvanceNoticeMinutes(safeMinNotice);
    setMaxFutureBookingDays(safeMaxDays);
    setCancellationDeadlineHours(safeCancelHours);
    setDepositPercentRule(safePercent);

    if (currentBiz) {
      setIsSavingRules(true);
      let savedOk = false;
      try {
        savedOk = await updateBusinessProfile(
          currentBiz.id,
          {
            depositEnabled: true,
            depositPercent: safePercent,
            cancellationDeadlineHours: safeCancelHours,
            lateCancellationPenaltyPercent,
            minAdvanceNoticeMinutes: safeMinNotice,
            maxFutureBookingDays: safeMaxDays,
          },
          { silentToast: true }
        );
      } finally {
        setIsSavingRules(false);
      }
      if (!savedOk) return;
    }

    const hasBank = Boolean(
      (currentBiz?.bankCardNumber &&
        currentBiz.bankCardNumber.replace(/\D/g, '').length >= 16) ||
        (currentBiz?.bankShebaNumber &&
          currentBiz.bankShebaNumber.replace(/\D/g, '').length >= 24)
    );
    if (!hasBank) {
      showToast(
        `قوانین رزرو ذخیره شد ✓ انتقال برای ثبت شماره کارت یا شبا جهت واریز بیعانه`
      );
      setTimeout(() => navigate('/app/subscription'), 450);
      return;
    }

    showToast('قوانین زمان‌بندی، لغو و بیعانه رزرو ذخیره شد ✓');
  };

  const optionBtnClass = (selected: boolean) =>
    `min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-all cursor-pointer whitespace-nowrap tabular-nums ${
      selected
        ? 'bg-[#0057FF] text-white border-[#0057FF] shadow-xs'
        : 'bg-[#F8FAFC] dark:bg-slate-800/70 text-[#061138] dark:text-slate-200 border-[#E2E8F0] dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 hover:border-[#0057FF]/60'
    }`;

  return (
    <div className="space-y-5 pb-6">
      <PageHeader
        kicker="رزرو و زمان‌بندی"
        title="قوانین و تنظیمات رزرو"
        subtitle="زمان‌بندی رزرو، قوانین لغو و درصد بیعانه آنلاین"
        routePattern="/app/settings"
        breadcrumbs={[
          { label: 'پنل کسب‌وکار', href: '/app' },
          { label: 'قوانین و تنظیمات رزرو' },
        ]}
        actions={
          <div className="hidden lg:flex w-full items-center justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-base font-black text-[#061138] dark:text-white">
                قوانین و تنظیمات رزرو
              </h1>
              <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                زمان‌بندی رزرو، قوانین لغو و درصد بیعانه آنلاین
              </p>
            </div>
            <ThemeToggleIconButton testId="business-rules-theme-toggle" />
          </div>
        }
      />

      <div className="max-w-2xl space-y-4">
        {/* کارت یکپارچه قوانین رزرو با جداکننده‌های مشخص و پاپ‌اور راهنما */}
        <section className="rounded-2xl border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 divide-y-2 divide-[#E2E8F0] dark:divide-slate-800 shadow-2xs">
          {/* ۱. بازه مجاز ثبت نوبت */}
          <div className="p-4 sm:p-6 space-y-4 rounded-t-2xl">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-5 h-5 rounded-md bg-[#EFF6FF] dark:bg-slate-800 text-[#0057FF] dark:text-[#38BDF8] text-[11px] font-black flex items-center justify-center shrink-0 tabular-nums">
                  ۱
                </span>
                <h2 className="text-sm font-black text-[#061138] dark:text-white">
                  بازه زمانی مجاز رزرو نوبت
                </h2>
                <ClickPopover
                  iconOnly
                  iconType="help"
                  tone="blue"
                  align="right"
                  title="بازه زمانی مجاز رزرو"
                >
                  <p>
                    با این دو تنظیم مشخص می‌کنید مشتری از چند دقیقه یا ساعت قبل تا حداکثر چند روز آینده امکان ثبت نوبت آنلاین داشته باشد.
                  </p>
                </ClickPopover>
              </div>
            </div>

            {/* کمترین فاصله تا نوبت */}
            <div className="space-y-2.5 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-extrabold text-[#334155] dark:text-slate-200">
                  کمترین فاصله تا شروع نوبت
                </label>
                <span className="text-[11px] font-extrabold text-[#0057FF] dark:text-[#38BDF8] tabular-nums">
                  {formatMinNoticeSummary(minAdvanceNoticeMinutes)}
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {minNoticePresets.map((opt) => {
                  const selected =
                    !showCustomMinNotice && minAdvanceNoticeMinutes === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setMinAdvanceNoticeMinutes(opt.value);
                        setShowCustomMinNotice(false);
                      }}
                      className={optionBtnClass(selected)}
                    >
                      {opt.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setShowCustomMinNotice((v) => !v)}
                  className={optionBtnClass(showCustomMinNotice)}
                >
                  دلخواه
                </button>
              </div>

              {showCustomMinNotice ? (
                <div className="flex items-center gap-2 pt-1 max-w-xs">
                  <Input
                    id="set-min-advance-custom"
                    type="number"
                    dir="ltr"
                    min={0}
                    max={10080}
                    value={minAdvanceNoticeMinutes}
                    onChange={(e) =>
                      setMinAdvanceNoticeMinutes(
                        Math.max(0, Math.min(10080, Number(e.target.value) || 0))
                      )
                    }
                    className="tabular-nums"
                  />
                  <span className="text-xs font-bold text-[#64748B] dark:text-slate-400 whitespace-nowrap shrink-0">
                    دقیقه قبل از نوبت
                  </span>
                </div>
              ) : null}
            </div>

            {/* رزرو تا چند روز آینده */}
            <div className="space-y-2.5 pt-4 border-t border-dashed border-[#E2E8F0] dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-extrabold text-[#334155] dark:text-slate-200">
                  امکان رزرو تا چند روز جلوتر
                </label>
                <span className="text-[11px] font-extrabold text-[#0057FF] dark:text-[#38BDF8] tabular-nums">
                  تا {toPersianDigits(maxFutureBookingDays)} روز آینده
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {maxFuturePresets.map((opt) => {
                  const selected =
                    !showCustomMaxFuture && maxFutureBookingDays === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setMaxFutureBookingDays(opt.value);
                        setShowCustomMaxFuture(false);
                      }}
                      className={optionBtnClass(selected)}
                    >
                      {opt.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setShowCustomMaxFuture((v) => !v)}
                  className={optionBtnClass(showCustomMaxFuture)}
                >
                  دلخواه
                </button>
              </div>

              {showCustomMaxFuture ? (
                <div className="flex items-center gap-2 pt-1 max-w-xs">
                  <Input
                    id="set-max-future-custom"
                    type="number"
                    dir="ltr"
                    min={1}
                    max={365}
                    value={maxFutureBookingDays}
                    onChange={(e) =>
                      setMaxFutureBookingDays(
                        Math.max(1, Math.min(365, Number(e.target.value) || 30))
                      )
                    }
                    className="tabular-nums"
                  />
                  <span className="text-xs font-bold text-[#64748B] dark:text-slate-400 whitespace-nowrap shrink-0">
                    روز آینده
                  </span>
                </div>
              ) : null}
            </div>
          </div>

          {/* ۲. قوانین لغو نوبت و خسارت دیرهنگام */}
          <div className="p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-5 h-5 rounded-md bg-[#EFF6FF] dark:bg-slate-800 text-[#0057FF] dark:text-[#38BDF8] text-[11px] font-black flex items-center justify-center shrink-0 tabular-nums">
                  ۲
                </span>
                <h2 className="text-sm font-black text-[#061138] dark:text-white">
                  قوانین لغو نوبت
                </h2>
                <ClickPopover
                  iconOnly
                  iconType="help"
                  tone="blue"
                  align="right"
                  title="مهلت لغو رایگان و خسارت"
                >
                  <p>
                    اگر مشتری پیش از مهلت تعیین‌شده نوبت را لغو کند، کل بیعانه به کیف پول او بازمی‌گردد. در لغو دیرهنگام، درصد خسارت انتخابی از بیعانه کسر می‌شود.
                  </p>
                </ClickPopover>
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-extrabold text-[#334155] dark:text-slate-200">
                  مهلت لغو رایگان توسط مشتری
                </label>
                <span className="text-[11px] font-extrabold text-[#0057FF] dark:text-[#38BDF8] tabular-nums">
                  تا {toPersianDigits(cancellationDeadlineHours)} ساعت قبل
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {CANCELLATION_DEADLINE_HOURS_OPTIONS.map((opt) => {
                  const selected =
                    !showCustomCancelHours &&
                    cancellationDeadlineHours === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setCancellationDeadlineHours(opt.value);
                        setShowCustomCancelHours(false);
                      }}
                      className={optionBtnClass(selected)}
                    >
                      {opt.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setShowCustomCancelHours((v) => !v)}
                  className={optionBtnClass(showCustomCancelHours)}
                >
                  دلخواه
                </button>
              </div>

              {showCustomCancelHours ? (
                <div className="flex items-center gap-2 pt-1 max-w-xs">
                  <Input
                    id="set-cancel-hours-custom"
                    type="number"
                    dir="ltr"
                    min={0}
                    max={168}
                    value={cancellationDeadlineHours}
                    onChange={(e) =>
                      setCancellationDeadlineHours(
                        Math.max(0, Math.min(168, Number(e.target.value) || 0))
                      )
                    }
                    className="tabular-nums"
                  />
                  <span className="text-xs font-bold text-[#64748B] dark:text-slate-400 whitespace-nowrap shrink-0">
                    ساعت قبل از نوبت
                  </span>
                </div>
              ) : null}
            </div>

            <div className="space-y-2.5 pt-4 border-t border-dashed border-[#E2E8F0] dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <label className="text-xs font-extrabold text-[#334155] dark:text-slate-200">
                    خسارت لغو دیرهنگام
                  </label>
                  <ClickPopover
                    iconOnly
                    iconType="info"
                    tone="slate"
                    align="right"
                    title="نحوه محاسبه خسارت لغو دیرهنگام"
                  >
                    <p>{activePenaltyMeta.summary}</p>
                  </ClickPopover>
                </div>
                <span className="text-[11px] font-extrabold text-[#0057FF] dark:text-[#38BDF8] tabular-nums">
                  {activePenaltyMeta.label}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {LATE_CANCEL_PENALTY_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setLateCancellationPenaltyPercent(opt.value)}
                    className={optionBtnClass(
                      lateCancellationPenaltyPercent === opt.value
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* ۳. درصد بیعانه آنلاین */}
          <div className="p-4 sm:p-6 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-5 h-5 rounded-md bg-[#EFF6FF] dark:bg-slate-800 text-[#0057FF] dark:text-[#38BDF8] text-[11px] font-black flex items-center justify-center shrink-0 tabular-nums">
                  ۳
                </span>
                <h2 className="text-sm font-black text-[#061138] dark:text-white">
                  درصد بیعانه آنلاین
                </h2>
                <ClickPopover
                  iconOnly
                  iconType="help"
                  tone="blue"
                  align="right"
                  title="نحوه دریافت بیعانه آنلاین"
                >
                  <p>
                    این درصد هنگام ثبت رزرو به صورت آنلاین از مشتری دریافت شده و در تسویه حضوری از مبلغ نهایی خدمت کسر می‌شود.
                  </p>
                </ClickPopover>
              </div>
              <span className="text-xs font-black text-[#0057FF] dark:text-[#38BDF8] tabular-nums">
                {toPersianDigits(depositPercentRule)}٪ مبلغ خدمت
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {[
                { pct: 20, label: '۲۰٪' },
                { pct: 30, label: '۳۰٪' },
                { pct: 50, label: '۵۰٪' },
                { pct: 100, label: '۱۰۰٪' },
              ].map((preset) => (
                <button
                  key={preset.pct}
                  id={`set-deposit-preset-${preset.pct}`}
                  type="button"
                  onClick={() => setDepositPercentRule(preset.pct)}
                  className={optionBtnClass(depositPercentRule === preset.pct)}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* هشدار تناقض قوانین رزرو */}
          {!bookingRulesValidation.valid ? (
            <div className="px-4 py-3 sm:px-6 bg-[#FEF2F2] border-t border-[#FECACA]">
              <div
                role="alert"
                data-testid="booking-rules-conflict-error"
                className="flex items-start gap-2 text-xs font-bold text-[#B91C1C]"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#DC2626]" />
                <span>{bookingRulesValidation.error}</span>
              </div>
            </div>
          ) : null}

          {/* نوار ذخیره */}
          <div className="px-4 py-3.5 sm:px-6 bg-[#F8FAFC] dark:bg-slate-900/60 rounded-b-2xl flex items-center justify-between gap-3">
            <span className="text-xs font-bold text-[#B45309] dark:text-amber-400">
              {hasUnsavedChanges ? 'تغییرات ذخیره‌نشده دارید' : ''}
            </span>
            <Button
              type="button"
              variant="primary"
              isLoading={isSavingRules}
              disabled={isSavingRules || !bookingRulesValidation.valid}
              onClick={handleSaveBookingRules}
              className="whitespace-nowrap shrink-0"
            >
              ذخیره قوانین رزرو
            </Button>
          </div>
        </section>

        {/* دسترسی سریع به بخش‌های منتقل‌شده */}
        <nav
          aria-label="بخش‌های مرتبط"
          className="rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-[#F1F5F9] dark:divide-slate-800 overflow-hidden"
        >
          <Link
            to="/app/sms?view=auto"
            className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5 hover:bg-[#F8FAFC] dark:hover:bg-slate-800/60 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <MessageSquare className="w-4 h-4 text-[#0057FF] shrink-0" />
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-extrabold text-[#061138] dark:text-white truncate">
                  پیامک‌های خودکار و اعلان‌ها
                </p>
                <p className="text-[11px] text-[#64748B] dark:text-slate-400 truncate">
                  مدیریت پیامک تایید، یادآور ۲۴ ساعته و اعلان‌های مرورگر
                </p>
              </div>
            </div>
            <ChevronLeft className="w-4 h-4 text-[#94A3B8] shrink-0" />
          </Link>

          <Link
            to="/app/profile#security"
            className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5 hover:bg-[#F8FAFC] dark:hover:bg-slate-800/60 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Lock className="w-4 h-4 text-[#0057FF] shrink-0" />
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-extrabold text-[#061138] dark:text-white truncate">
                  امنیت و رمز عبور حساب
                </p>
                <p className="text-[11px] text-[#64748B] dark:text-slate-400 truncate">
                  تنظیم رمز ثابت ورود و بازیابی رمز با پیامک
                </p>
              </div>
            </div>
            <ChevronLeft className="w-4 h-4 text-[#94A3B8] shrink-0" />
          </Link>
        </nav>
      </div>
    </div>
  );
};
