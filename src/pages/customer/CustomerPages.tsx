import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import {
  CalendarCheck,
  ArrowLeft,
  ArrowRight,
  Clock,
  Check,
  Sparkles,
  UserCheck,
  MapPin,
  ShieldCheck,
  Loader2,
  Star,
  Award,
  ChevronRight,
  ChevronLeft,
  Heart,
  LogOut,
  Scissors,
  Wallet,
  CreditCard,
  Lock,
  Plus,
  ExternalLink,
  Info,
  Camera,
  Trash2,
  Upload,
  Search,
  X,
  Tag,
} from 'lucide-react';
import {
  AppointmentItem,
  AppointmentStatus,
  TimeSlotAvailabilityItem,
} from '../../types';
import {
  normalizeDiscountCode,
  validateAndCalculateDiscount,
} from '../../utils/discountCodeLogic';
import {
  findBlockedSlotViolation,
  getBlockedIntervalsForDay,
} from '../../utils/timeBlockerLogic';
import { doesServiceBelongToBusiness } from '../../utils/serviceIntegrity';
import {
  buildCustomerBookingTimeSlots,
  computeSelectedServicesSummary,
  findWorkingHourForDay,
  formatCompactPriceToman,
  formatCustomerWorkingHourMinimal,
  formatDurationMinutes,
  formatPriceToman,
  formatServicePriceDisplay,
  formatServicePriceShort,
  formatWorkingHourBreakLabel,
  getUpcomingJalaliDays,
  isTimeSlotWithinWorkingHours,
  isValidIranMobile,
  normalizeIranMobileInput,
  normalizeJalaliDateKey,
  parseTimeToMinutes,
  toEnglishDigitsClient,
  toPersianDigits,
} from '../../utils/formatters';
import { realApiClient } from '../../services/apiClient';
import { matchAppointmentOwnedByCustomer } from '../../utils/appointmentSync';
import {
  calculateBookingFinancialBreakdown,
  normalizeDepositPercent,
  resolveBusinessSubscriptionQuotaStatus,
} from '../../utils/financialEngine';
import {
  formatAppointmentCancellationPolicySummary,
  resolveInitialBookingStep,
} from '../../utils/panelBusinessLogic';
import { BecomeProviderCard } from '../../components/customer/BecomeProviderCard';
import { BookingPendingApprovalModal } from '../../components/customer/BookingPendingApprovalModal';
import {
  getMeaningfulServiceDescription,
  makeServiceAddonKey,
  pruneOrphanAddonKeys,
  shouldShowServiceDetailsTrigger,
} from '../../utils/servicePresentation';
import {
  isHostCenterBusiness,
  resolveAppointmentSettlementRouting,
  resolveHostVisibleSpecialists,
} from '../../utils/clinicAffiliationLogic';
import {
  readPendingInviteHostSlug,
  resolveEffectiveSpecialistWorkingHours,
  savePendingInviteHostSlug,
} from '../../utils/staffScheduleLogic';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { FormField } from '../../components/ui/FormField';
import { Input, Textarea } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { PageHeader } from '../../components/ui/PageHeader';
import { EmptyState } from '../../components/ui/StateViews';
import { StatusBadge } from '../../components/ui/StatusBadge';
import {
  getBeautyPhotoUrl,
  getSpecialistAvatarUrl,
} from '../../components/ui/VisualMediaIllustration';
import {
  AppointmentCard,
  Avatar,
  BusinessCard,
  ConfirmationDialog,
  ProfessionalCard,
  Tabs,
} from '../../components/ui/MarketplaceComponents';
import { TimetoUnifiedAuthCard } from '../../components/auth/TimetoAuthModal';
import { PWAProfileInstallRow } from '../../components/ui/PWAInstallPrompt';
import { resizeImageFileToDataUrl } from '../../components/ui/ProfilePhotoUploader';
import {
  isAutoPreviewDemoUser,
  resolvePostAuthDestination,
} from '../../utils/landingRedirectLogic';

/** تشخیص دقیق تعلق نوبت به مشتری فعلی با تضمین ایزولاسیون بین حساب‌های کاربری مختلف */
const isAppointmentOwnedByCustomer = (
  a: AppointmentItem,
  authUser: { fullName?: string; phone?: string } | null | undefined,
  bookingDraft?: { customerName?: string; customerPhone?: string } | null
): boolean => {
  let localBookedIds: string[] = [];
  try {
    const rawBooked = window.localStorage.getItem('timeto_my_booked_apt_ids_v1');
    if (rawBooked) {
      const parsed = JSON.parse(rawBooked);
      if (Array.isArray(parsed)) {
        localBookedIds = parsed.map(String);
      }
    }
  } catch {
    // ignore
  }
  return matchAppointmentOwnedByCustomer(
    a,
    authUser,
    bookingDraft,
    localBookedIds
  );
};

/** نوار مرحله‌به‌مرحله مینیمال، آیکون‌محور و قابل کلیک برای مسیر رزرو نوبت */
const BookingFlowStepIndicator: React.FC<{
  currentStep: 1 | 2 | 3 | 4;
  onSelectStep?: (step: 1 | 2 | 3 | 4) => void;
  hideSpecialistStep?: boolean;
}> = ({ currentStep, onSelectStep, hideSpecialistStep = false }) => {
  const allSteps: Array<{
    num: 1 | 2 | 3 | 4;
    label: string;
    shortLabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { num: 1, label: 'انتخاب خدمت', shortLabel: 'خدمت', icon: Scissors },
    { num: 2, label: 'انتخاب متخصص', shortLabel: 'متخصص', icon: UserCheck },
    { num: 3, label: 'زمان مراجعه', shortLabel: 'زمان', icon: CalendarCheck },
    { num: 4, label: 'تایید نهایی', shortLabel: 'تایید', icon: Check },
  ];
  const steps = hideSpecialistStep
    ? allSteps.filter((s) => s.num !== 2)
    : allSteps;

  return (
    <nav
      aria-label="مراحل رزرو نوبت"
      className="mb-3 sm:mb-5 relative lg:sticky lg:top-16 z-20 rounded-2xl bg-white/95 backdrop-blur-md border border-[#CBD5E1] px-2.5 sm:px-4 py-2 shadow-[0_8px_24px_-12px_rgba(6,17,56,0.12)]"
    >
      <div className="flex items-center justify-between gap-1 sm:gap-2">
        {steps.map((s, idx) => {
          const IconComponent = s.icon;
          const isCurrent = s.num === currentStep;
          const isDone = s.num < currentStep;
          return (
            <React.Fragment key={s.num}>
              <button
                type="button"
                onClick={() => onSelectStep?.(s.num)}
                className={`group flex items-center gap-1 sm:gap-2 px-2 sm:px-3.5 py-1.5 rounded-xl text-[11px] sm:text-xs transition-all cursor-pointer shrink-0 ${
                  isCurrent
                    ? 'bg-[#0057FF] text-white font-extrabold shadow-xs'
                    : isDone
                    ? 'bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0] font-bold hover:bg-[#D1FAE5]'
                    : 'bg-[#F8FAFC] text-[#475569] border border-[#E2E8F0] font-semibold hover:border-[#94A3B8] hover:text-[#061138]'
                }`}
              >
                <span
                  className={`w-4 h-4 sm:w-5 sm:h-5 rounded-full inline-flex items-center justify-center shrink-0 text-[10px] ${
                    isCurrent
                      ? 'bg-white/20 text-white'
                      : isDone
                      ? 'bg-[#10B981] text-white'
                      : 'bg-white text-[#475569] border border-[#CBD5E1]'
                  }`}
                >
                  {isDone ? (
                    <Check className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                  ) : (
                    <IconComponent className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                  )}
                </span>
                <span className="sm:hidden">{s.shortLabel}</span>
                <span className="hidden sm:inline">{s.label}</span>
              </button>

              {idx < steps.length - 1 ? (
                <div
                  className={`h-0.5 flex-1 min-w-[6px] rounded-full transition-colors ${
                    s.num < currentStep ? 'bg-[#10B981]' : 'bg-[#CBD5E1]'
                  }`}
                />
              ) : null}
            </React.Fragment>
          );
        })}
      </div>
    </nav>
  );
};

/** ۱. صفحه ورود مشتری / مدیر سالن / مدیر کل با رابط یکپارچه جدید تایم تو (/login) */
export const CustomerLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { authUser, businesses, logoutUser } = usePrototypeData();

  const rawRedirect = searchParams.get('redirect') || '';
  const safeRedirectPath =
    rawRedirect.startsWith('/') && !rawRedirect.startsWith('//')
      ? rawRedirect
      : '';
  const inviteHostParam = (searchParams.get('inviteHost') || '').trim();
  const inviteHostSlug = inviteHostParam || readPendingInviteHostSlug();

  useEffect(() => {
    if (inviteHostParam) {
      savePendingInviteHostSlug(inviteHostParam);
    }
  }, [inviteHostParam]);

  const invitedHostBusiness = useMemo(
    () =>
      inviteHostSlug
        ? businesses.find(
            (b) =>
              b.slug === inviteHostSlug || b.id === inviteHostSlug
          ) || null
        : null,
    [businesses, inviteHostSlug]
  );

  const roleParam = searchParams.get('role');
  const defaultRole =
    roleParam === 'BUSINESS_OWNER' || Boolean(inviteHostSlug)
      ? 'BUSINESS_OWNER'
      : 'CUSTOMER';
  const screenParam = searchParams.get('mode');
  const initialScreen =
    screenParam === 'register'
      ? defaultRole === 'BUSINESS_OWNER'
        ? 'REGISTER_STEP_1_PHONE'
        : 'ROLE_PICKER'
      : 'LOGIN';

  const hasRealSession = Boolean(authUser && !isAutoPreviewDemoUser(authUser));

  useEffect(() => {
    if (!hasRealSession || !authUser) return;
    const isSuperAdmin = Boolean(
      authUser.isPlatformAdmin && authUser.roles.includes('PLATFORM_ADMIN')
    );
    const dest =
      resolvePostAuthDestination({
        redirectTo: safeRedirectPath,
        isPlatformAdmin: isSuperAdmin,
        isBusinessOwner: authUser.roles.includes('BUSINESS_OWNER'),
        defaultFallback: inviteHostSlug
          ? `/business/register?inviteHost=${encodeURIComponent(inviteHostSlug)}`
          : '/me',
      }) || '/me';
    navigate(dest, { replace: true });
  }, [hasRealSession, authUser, safeRedirectPath, inviteHostSlug, navigate]);

  if (hasRealSession && authUser) {
    const isSuperAdmin = Boolean(
      authUser.isPlatformAdmin && authUser.roles.includes('PLATFORM_ADMIN')
    );
    const fallbackDest =
      resolvePostAuthDestination({
        redirectTo: safeRedirectPath,
        isPlatformAdmin: isSuperAdmin,
        isBusinessOwner: authUser.roles.includes('BUSINESS_OWNER'),
        defaultFallback: inviteHostSlug
          ? `/business/register?inviteHost=${encodeURIComponent(inviteHostSlug)}`
          : '/me',
      }) || '/me';
    return (
      <div className="max-w-lg mx-auto my-6 space-y-4">
        <div className="p-5 rounded-3xl bg-[#ECFDF5] border border-[#A7F3D0] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div>
            <p className="font-extrabold text-[#061138]">
              واردشده با حساب: {authUser.fullName} ({authUser.phone})
            </p>
            <p className="text-[11px] text-[#059669] mt-0.5">
              نشست شما فعال است و در حال انتقال به پنل کاربری هستید...
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => navigate(fallbackDest, { replace: true })}
            >
              ورود به پنل من
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                navigate('/', { replace: true });
                void logoutUser();
              }}
            >
              خروج
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto my-4 sm:my-8 space-y-4">
      {inviteHostSlug ? (
        <div
          data-testid="login-invite-host-banner"
          className="rounded-2xl border-2 border-[#0057FF]/35 bg-[#EFF6FF] p-4 space-y-1.5 text-right"
        >
          <p className="text-xs sm:text-sm font-black text-[#061138]">
            دعوت‌نامه همکاری از طرف{' '}
            <span className="text-[#0057FF]">
              «{invitedHostBusiness?.name || 'مجموعه زیبایی میزبان'}»
            </span>
          </p>
          <p className="text-[11px] font-semibold text-[#334155] leading-relaxed">
            با همان شماره موبایلی که دعوت شده وارد شوید یا ثبت‌نام کنید تا به‌عنوان{' '}
            <strong>متخصص زیبایی مستقل</strong> به تیم مجموعه متصل شوید و دعوت‌نامه را در پیشخوان خود تایید نمایید.
          </p>
        </div>
      ) : null}
      <div className="rounded-[32px] border border-[#CBD5E1] bg-gradient-to-b from-[#EFF6FF] via-[#F8FAFC] to-white p-5 sm:p-8 shadow-[0_20px_50px_-20px_rgba(6,17,56,0.18)]">
        <TimetoUnifiedAuthCard
          initialScreen={initialScreen}
          defaultRole={defaultRole}
          defaultProviderSubType={inviteHostSlug ? 'SPECIALIST' : 'SALON'}
          redirectTo={safeRedirectPath || (inviteHostSlug ? '/app' : undefined)}
        />
      </div>
    </div>
  );
};

/** ۲. انتخاب خدمت (تکی یا چندگانه)، متخصص، تاریخ و زمان رزرو (/booking/:businessSlug) */
export const BookingStepPage: React.FC = () => {
  const { businessSlug } = useParams<{ businessSlug: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const {
    dataMode,
    authUser,
    openAuthModal,
    businesses,
    affiliations,
    services,
    specialists,
    appointments,
    bookingDraft,
    updateBookingDraft,
    showToast,
  } = usePrototypeData();

  const [bookingStepError, setBookingStepError] = useState<string>('');

  const [serviceCatFilter, setServiceCatFilter] = useState<string>('ALL');
  const [serviceSearchQuery, setServiceSearchQuery] = useState<string>('');
  const [isStep1SearchOpen, setIsStep1SearchOpen] = useState<boolean>(false);
  const step1SearchInputRef = useRef<HTMLInputElement | null>(null);
  const searchParamsKey = searchParams.toString();
  const [activeStepIndicator, setActiveStepIndicator] = useState<1 | 2 | 3>(() =>
    resolveInitialBookingStep({
      stepParam: searchParams.get('step'),
      hasPreselectedServices: Boolean(
        searchParams.get('service') || searchParams.get('services')
      ),
      specialistsCount: 2,
    })
  );
  const [expandedServiceIds, setExpandedServiceIds] = useState<string[]>([]);

  const handleToggleServiceDetails = (
    e: React.MouseEvent,
    serviceId: string
  ) => {
    e.stopPropagation();
    setExpandedServiceIds((prev) =>
      prev.includes(serviceId)
        ? prev.filter((id) => id !== serviceId)
        : [...prev, serviceId]
    );
  };

  const entryModeParam = searchParams.get('entry');
  const linkedSpecBizParam = searchParams.get('linkedSpecBiz')?.trim() || '';
  const isSpecialistFirstLocked = entryModeParam === 'specialist';

  const business =
    businesses.find((b) => b.slug === businessSlug || b.id === businessSlug) ??
    (dataMode === 'mock' ? businesses[0] : undefined);

  const allHostSpecialists = business
    ? isHostCenterBusiness(business)
      ? resolveHostVisibleSpecialists({
          hostBusinessId: business.id,
          internalSpecialists: specialists,
          affiliations,
          allBusinesses: businesses,
          allServices: services,
        })
      : specialists.filter(
          (sp) => sp.businessId === business.id && sp.isActive !== false
        )
    : [];

  const selectedDraftSpecialist =
    allHostSpecialists.find((sp) => sp.id === bookingDraft.specialistId) ??
    allHostSpecialists[0];

  const activeLinkedSpecBizId =
    linkedSpecBizParam ||
    bookingDraft.linkedSpecialistBusinessId ||
    selectedDraftSpecialist?.linkedSpecialistBusinessId ||
    '';
  const activeLinkedSpecialistBusiness = activeLinkedSpecBizId
    ? businesses.find((b) => b.id === activeLinkedSpecBizId)
    : undefined;
  const activeScheduleBusiness = activeLinkedSpecialistBusiness ?? business;

  const linkedSpecOwnServices = activeLinkedSpecialistBusiness
    ? services.filter((s) =>
        doesServiceBelongToBusiness(s, activeLinkedSpecialistBusiness)
      )
    : activeLinkedSpecBizId
      ? services.filter(
          (s) => s.businessId === activeLinkedSpecBizId && s.isActive !== false
        )
      : [];
  const hostOwnServices = business
    ? services.filter((s) => doesServiceBelongToBusiness(s, business))
    : [];
  const bizServices =
    linkedSpecOwnServices.length > 0 ? linkedSpecOwnServices : hostOwnServices;
  const bizSpecialists = allHostSpecialists;

  const popularServices =
    bizServices.filter((s) => s.isPopular).length > 0
      ? bizServices.filter((s) => s.isPopular)
      : bizServices.slice(0, Math.min(3, bizServices.length));
  const popularServiceIdSet = new Set(popularServices.map((s) => s.id));
  const serviceCategories = Array.from(
    new Set(bizServices.map((s) => s.category))
  );
  const normalizedServiceQ = serviceSearchQuery.trim().toLowerCase();
  const visibleServices = bizServices.filter((s) => {
    const matchesCat =
      serviceCatFilter === 'ALL'
        ? true
        : serviceCatFilter === 'POPULAR'
          ? popularServiceIdSet.has(s.id)
          : s.category === serviceCatFilter;
    const matchesQ =
      !normalizedServiceQ ||
      s.title.toLowerCase().includes(normalizedServiceQ) ||
      s.description.toLowerCase().includes(normalizedServiceQ) ||
      s.category.toLowerCase().includes(normalizedServiceQ);
    return matchesCat && matchesQ;
  });

  const [realSlots, setRealSlots] = useState<TimeSlotAvailabilityItem[] | null>(
    null
  );
  const [isLoadingSlots, setIsLoadingSlots] = useState<boolean>(false);

  const upcomingDays = getUpcomingJalaliDays(14);

  useEffect(() => {
    if (!business) return;
    const srvParam = searchParams.get('service');
    const srvsParam = searchParams.get('services');
    const addonsParam = searchParams.get('addons');
    const spcParam = searchParams.get('specialist');
    const stepParam = searchParams.get('step');

    const parsedMultiParam = srvsParam
      ? srvsParam
          .split(',')
          .map((id) => id.trim())
          .filter((id) => bizServices.some((s) => s.id === id))
      : [];

    const existingValidServiceIds = (bookingDraft.serviceIds ?? []).filter(
      (id) => bizServices.some((s) => s.id === id)
    );

    const defaultSrv =
      parsedMultiParam[0] ??
      (srvParam && bizServices.some((s) => s.id === srvParam)
        ? srvParam
        : existingValidServiceIds[0] ?? (bizServices[0]?.id ?? ''));

    const nextServiceIds =
      parsedMultiParam.length > 0
        ? parsedMultiParam
        : srvParam && bizServices.some((s) => s.id === srvParam)
          ? [srvParam]
          : existingValidServiceIds.length > 0
            ? existingValidServiceIds
            : defaultSrv
              ? [defaultSrv]
              : [];

    const parsedAddonKeys = addonsParam
      ? addonsParam
          .split(',')
          .map((k) => k.trim())
          .filter(Boolean)
      : (bookingDraft.selectedAddonKeys ?? []);
    const nextAddonKeys = pruneOrphanAddonKeys(nextServiceIds, parsedAddonKeys);

    const defaultSpcObj =
      (spcParam ? bizSpecialists.find((sp) => sp.id === spcParam) : undefined) ??
      bizSpecialists.find((sp) => sp.id === bookingDraft.specialistId) ??
      bizSpecialists[0];
    const defaultSpc = defaultSpcObj?.id ?? '';
    const resolvedLinkedSpecBizId =
      linkedSpecBizParam || defaultSpcObj?.linkedSpecialistBusinessId || undefined;

    const validDate = upcomingDays.some(
      (d) => d.date === bookingDraft.dateJalali
    )
      ? bookingDraft.dateJalali
      : (upcomingDays[0]?.date ?? bookingDraft.dateJalali);

    updateBookingDraft({
      businessSlug: business.slug,
      serviceId: defaultSrv,
      serviceIds: nextServiceIds,
      selectedAddonKeys: nextAddonKeys,
      specialistId: defaultSpc,
      linkedSpecialistBusinessId: resolvedLinkedSpecBizId,
      hostBusinessId: resolvedLinkedSpecBizId ? business.id : undefined,
      dateJalali: validDate,
    });

    const hasPreselectedServices =
      parsedMultiParam.length > 0 ||
      Boolean(srvParam && bizServices.some((s) => s.id === srvParam));

    setActiveStepIndicator(
      isSpecialistFirstLocked
        ? 1
        : resolveInitialBookingStep({
            stepParam,
            hasPreselectedServices,
            specialistsCount: bizSpecialists.length,
          })
    );
  }, [business?.slug, bizServices.length, bizSpecialists.length, searchParamsKey]);

  const selectedServicesSummary = computeSelectedServicesSummary(
    bizServices,
    bookingDraft.serviceIds,
    bookingDraft.serviceId,
    bookingDraft.selectedAddonKeys
  );
  const selectedServiceIds = selectedServicesSummary.services.map((s) => s.id);
  const selectedAddonKeys = bookingDraft.selectedAddonKeys ?? [];
  const primarySelectedService =
    selectedServicesSummary.services[0] ?? bizServices[0];

  const selectedSpecialist =
    bizSpecialists.find((sp) => sp.id === bookingDraft.specialistId) ??
    bizSpecialists[0];

  const handleToggleService = (serviceId: string) => {
    const exists = selectedServiceIds.includes(serviceId);
    let nextIds: string[];
    if (exists) {
      nextIds =
        selectedServiceIds.length > 1
          ? selectedServiceIds.filter((id) => id !== serviceId)
          : selectedServiceIds;
    } else {
      nextIds = [...selectedServiceIds, serviceId];
    }
    updateBookingDraft({
      serviceIds: nextIds,
      serviceId: nextIds[0] ?? serviceId,
      selectedAddonKeys: pruneOrphanAddonKeys(nextIds, selectedAddonKeys),
    });
  };

  const handleToggleAddon = (serviceId: string, addonId: string) => {
    const key = makeServiceAddonKey(serviceId, addonId);
    const nextAddons = selectedAddonKeys.includes(key)
      ? selectedAddonKeys.filter((item) => item !== key)
      : [...selectedAddonKeys, key];
    updateBookingDraft({
      selectedAddonKeys: nextAddons,
    });
  };

  const handleNavigateStep = (step: 1 | 2 | 3 | 4) => {
    if (step === 4) {
      handleProceedToConfirm();
      return;
    }
    if (step === 2 && bizSpecialists.length <= 1) {
      if (bizSpecialists[0]?.id) {
        updateBookingDraft({ specialistId: bizSpecialists[0].id });
      }
      setActiveStepIndicator(3);
      return;
    }
    setActiveStepIndicator(step);
  };

  const selectedServiceIdsKey = (bookingDraft.serviceIds ?? []).join(',');

  useEffect(() => {
    if (dataMode !== 'real' || !activeScheduleBusiness) {
      setRealSlots(null);
      return;
    }
    let cancelled = false;
    setIsLoadingSlots(true);
    void realApiClient
      .fetchBusinessAvailability(activeScheduleBusiness.slug, {
        dateJalali: bookingDraft.dateJalali,
        serviceId: primarySelectedService?.id,
        serviceIds: bookingDraft.serviceIds?.length
          ? bookingDraft.serviceIds
          : undefined,
        specialistId: activeLinkedSpecialistBusiness
          ? undefined
          : selectedSpecialist?.id,
      })
      .then((res) => {
        if (cancelled) return;
        if (res.data?.slots) {
          setRealSlots(res.data.slots);
          const currentSelected = res.data.slots.find(
            (s) => s.time === bookingDraft.timeSlot && s.available
          );
          if (!currentSelected) {
            const firstAvailable = res.data.slots.find((s) => s.available);
            updateBookingDraft({
              timeSlot: firstAvailable ? firstAvailable.time : '',
            });
          }
        }
      })
      .catch(() => {
        if (!cancelled) {
          setRealSlots([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingSlots(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    dataMode,
    activeScheduleBusiness?.slug,
    activeLinkedSpecialistBusiness?.id,
    bookingDraft.dateJalali,
    primarySelectedService?.id,
    selectedServiceIdsKey,
    selectedSpecialist?.id,
  ]);

  if (!business) {
    return (
      <div className="my-8">
        <EmptyState
          title="مرکز زیبایی مورد نظر یافت نشد"
          description="ممکن است این مرکز هنوز تایید نشده باشد یا آدرس واردشده معتبر نباشد."
        />
      </div>
    );
  }

  const selectedInternalSpecialistRecord =
    !activeLinkedSpecialistBusiness && selectedSpecialist
      ? specialists.find((sp) => sp.id === selectedSpecialist.id) ?? null
      : null;
  const effectiveBookingWorkingHours = resolveEffectiveSpecialistWorkingHours(
    activeScheduleBusiness?.workingHours || business.workingHours,
    selectedInternalSpecialistRecord
  );
  const selectedDayIdx = Math.max(
    0,
    upcomingDays.findIndex(
      (d) =>
        normalizeJalaliDateKey(d.date) ===
        normalizeJalaliDateKey(bookingDraft.dateJalali)
    )
  );
  const selectedDayObj = upcomingDays[selectedDayIdx] ?? upcomingDays[0];
  const dayWorkingHour = findWorkingHourForDay(
    effectiveBookingWorkingHours,
    selectedDayObj?.dayName
  );

  const totalSelectedDurationMinutes = Math.max(
    15,
    selectedServicesSummary.totalDurationMinutes ||
      primarySelectedService?.durationMinutes ||
      30
  );

  const normSelectedDate = toEnglishDigitsClient(
    String(bookingDraft.dateJalali || '')
  ).trim();
  const bookedAppointmentsForDay = appointments
    .filter((a) => {
      if (a.status === AppointmentStatus.Cancelled) return false;
      const normAptDate = toEnglishDigitsClient(
        String(a.dateJalali || '')
      ).trim();
      if (normAptDate !== normSelectedDate) return false;

      // وقتی متخصص همکار مستقل انتخاب شده، هم نوبت‌های کلینیک و هم نوبت‌های بیرونی خود متخصص مسدود می‌شوند (جلوگیری کامل از تداخل)
      if (activeLinkedSpecialistBusiness) {
        const matchesLinkedSpecBiz =
          a.businessId === activeLinkedSpecialistBusiness.id ||
          a.businessSlug === activeLinkedSpecialistBusiness.slug ||
          a.businessName === activeLinkedSpecialistBusiness.name ||
          (selectedSpecialist && a.specialistId === selectedSpecialist.id) ||
          (selectedSpecialist &&
            Boolean(a.specialistName) &&
            a.specialistName.trim() === selectedSpecialist.fullName.trim());
        return Boolean(matchesLinkedSpecBiz);
      }

      const sameBiz =
        a.businessId === business.id ||
        a.businessSlug === business.slug ||
        a.businessName === business.name;
      if (!sameBiz) return false;
      if (selectedSpecialist && bizSpecialists.length > 1) {
        const matchesId =
          Boolean(a.specialistId) && a.specialistId === selectedSpecialist.id;
        const matchesName =
          Boolean(a.specialistName) &&
          a.specialistName.trim() === selectedSpecialist.fullName.trim();
        if ((a.specialistId || a.specialistName) && !matchesId && !matchesName) {
          return false;
        }
      }
      return true;
    })
    .map((a) => {
      const matchedSrv = bizServices.find(
        (s) => s.id === a.serviceId || s.title === a.serviceTitle
      );
      return {
        timeSlot: a.timeSlot,
        durationMinutes:
          a.durationMinutes && a.durationMinutes > 0
            ? a.durationMinutes
            : matchedSrv?.durationMinutes || 30,
        status: a.status,
      };
    });

  const selectedDayBlockedIntervals = getBlockedIntervalsForDay(
    (activeScheduleBusiness || business)?.blockedTimeSlots,
    {
      dateJalali: bookingDraft.dateJalali,
      dayName: selectedDayObj?.dayName,
      serviceId: primarySelectedService?.id,
      serviceIds: bookingDraft.serviceIds,
    }
  );

  const slotSchedule = buildCustomerBookingTimeSlots({
    dayWorkingHour,
    serverSlots:
      dataMode === 'real' && realSlots && realSlots.length > 0
        ? realSlots
        : null,
    durationMinutes: totalSelectedDurationMinutes,
    bookedAppointments: bookedAppointmentsForDay,
    blockedIntervals: selectedDayBlockedIntervals,
  });
  const timeSlotOptions = slotSchedule.allSlots;
  const effectiveDayWorkingHour = slotSchedule.effectiveWorkingHour;
  const slotAvailabilitySignature = timeSlotOptions
    .map((s) => `${s.time}:${s.available ? '1' : '0'}`)
    .join('|');
  const dayBreakLabel = formatWorkingHourBreakLabel(effectiveDayWorkingHour);
  const canProceedToConfirm = Boolean(
    !isLoadingSlots &&
      effectiveDayWorkingHour?.isOpen &&
      bookingDraft.timeSlot &&
      timeSlotOptions.some(
        (s) => s.available && s.time === bookingDraft.timeSlot
      ) &&
      isTimeSlotWithinWorkingHours(
        bookingDraft.timeSlot,
        effectiveDayWorkingHour,
        totalSelectedDurationMinutes
      )
  );

  const handleProceedToConfirm = () => {
    if (!effectiveDayWorkingHour?.isOpen) {
      const msg =
        'این روز به عنوان روز استراحت و تعطیل کسب‌وکار ثبت شده است و امکان ثبت نوبت در آن وجود ندارد.';
      setBookingStepError(msg);
      showToast(msg, 'danger');
      return;
    }
    const chosenSlot = timeSlotOptions.find(
      (s) => s.available && s.time === bookingDraft.timeSlot
    );
    if (
      !chosenSlot ||
      !isTimeSlotWithinWorkingHours(
        chosenSlot.time,
        effectiveDayWorkingHour,
        totalSelectedDurationMinutes
      )
    ) {
      const msg =
        'لطفاً یک ساعت آزاد درون ساعات حضور کسب‌وکار (خارج از ساعت استراحت) انتخاب کنید.';
      setBookingStepError(msg);
      showToast(msg, 'danger');
      return;
    }
    setBookingStepError('');
    const targetSlug = business?.slug || businessSlug || bookingDraft.businessSlug || '';
    if (targetSlug && bookingDraft.businessSlug !== targetSlug) {
      updateBookingDraft({ businessSlug: targetSlug });
    }
    const confirmUrl = targetSlug
      ? `/booking/confirm?business=${encodeURIComponent(targetSlug)}`
      : '/booking/confirm';
    if (!authUser) {
      navigate(`/login?redirect=${encodeURIComponent(confirmUrl)}`);
      return;
    }
    navigate(confirmUrl);
  };

  // محاسبه ظرفیت آزاد ۱۴ روز آینده برای نمایش نشانگر سبز/تعطیل/تکمیل روی کارت هر روز و دکمه «پرش به اولین نوبت خالی»
  const upcomingDaysAvailability = upcomingDays.map((dayItem, idx) => {
    const wh = findWorkingHourForDay(
      effectiveBookingWorkingHours,
      dayItem.dayName
    );
    const normDayDate = toEnglishDigitsClient(String(dayItem.date || '')).trim();
    const dayBooked = appointments
      .filter((a) => {
        if (a.status === AppointmentStatus.Cancelled) return false;
        const normAptDate = toEnglishDigitsClient(
          String(a.dateJalali || '')
        ).trim();
        if (normAptDate !== normDayDate) return false;

        // وقتی متخصص همکار مستقل انتخاب شده، نوبت‌های خود پروفایل مستقل متخصص نیز لحاظ می‌شوند
        if (activeLinkedSpecialistBusiness) {
          const matchesLinkedSpecBiz =
            a.businessId === activeLinkedSpecialistBusiness.id ||
            a.businessSlug === activeLinkedSpecialistBusiness.slug ||
            a.businessName === activeLinkedSpecialistBusiness.name ||
            (selectedSpecialist && a.specialistId === selectedSpecialist.id) ||
            (selectedSpecialist &&
              Boolean(a.specialistName) &&
              a.specialistName.trim() === selectedSpecialist.fullName.trim());
          return Boolean(matchesLinkedSpecBiz);
        }

        const sameBiz =
          a.businessId === business.id ||
          a.businessSlug === business.slug ||
          a.businessName === business.name;
        if (!sameBiz) return false;
        if (selectedSpecialist && bizSpecialists.length > 1) {
          const matchesId =
            Boolean(a.specialistId) && a.specialistId === selectedSpecialist.id;
          const matchesName =
            Boolean(a.specialistName) &&
            a.specialistName.trim() === selectedSpecialist.fullName.trim();
          if ((a.specialistId || a.specialistName) && !matchesId && !matchesName) {
            return false;
          }
        }
        return true;
      })
      .map((a) => {
        const matchedSrv = bizServices.find(
          (s) => s.id === a.serviceId || s.title === a.serviceTitle
        );
        return {
          timeSlot: a.timeSlot,
          durationMinutes:
            a.durationMinutes && a.durationMinutes > 0
              ? a.durationMinutes
              : matchedSrv?.durationMinutes || 30,
          status: a.status,
        };
      });

    const dayBlockedIntervals = getBlockedIntervalsForDay(
      (activeScheduleBusiness || business)?.blockedTimeSlots,
      {
        dateJalali: dayItem.date,
        dayName: dayItem.dayName,
        serviceId: primarySelectedService?.id,
        serviceIds: bookingDraft.serviceIds,
      }
    );

    const sched = buildCustomerBookingTimeSlots({
      dayWorkingHour: wh,
      serverSlots: null,
      durationMinutes: totalSelectedDurationMinutes,
      bookedAppointments: dayBooked,
      blockedIntervals: dayBlockedIntervals,
    });
    const availSlots = (sched.allSlots ?? []).filter((s) => s.available);
    return {
      date: dayItem.date,
      dayLabel:
        idx === 0
          ? 'امروز'
          : idx === 1
            ? 'فردا'
            : `${dayItem.dayName} ${dayItem.dayNumberPersian} ${dayItem.monthNamePersian}`,
      freeCount: availSlots.length,
      firstFreeTime: availSlots[0]?.time || null,
      isOpen: Boolean(wh?.isOpen),
    };
  });

  const firstAvailableDaySlot =
    upcomingDaysAvailability.find(
      (d) => d.freeCount > 0 && Boolean(d.firstFreeTime)
    ) || null;

  // اگر روز انتخاب‌شده تعطیل است یا ظرفیت آزاد ندارد، ساعت انتخاب‌شده قبلی را پاک کن؛ در غیر این صورت اولین ساعت آزاد را انتخاب کن
  useEffect(() => {
    if (isLoadingSlots) return;
    if (!effectiveDayWorkingHour?.isOpen || timeSlotOptions.length === 0) {
      if (bookingDraft.timeSlot) {
        updateBookingDraft({ timeSlot: '' });
      }
      return;
    }
    const currentSelected = timeSlotOptions.find(
      (s) =>
        s.time === bookingDraft.timeSlot &&
        s.available &&
        isTimeSlotWithinWorkingHours(
          s.time,
          effectiveDayWorkingHour,
          totalSelectedDurationMinutes
        )
    );
    if (!currentSelected) {
      const firstAvail = timeSlotOptions.find((s) => s.available);
      const nextTime = firstAvail ? firstAvail.time : '';
      if (nextTime !== bookingDraft.timeSlot) {
        updateBookingDraft({ timeSlot: nextTime });
      }
    }
  }, [
    isLoadingSlots,
    bookingDraft.dateJalali,
    bookingDraft.timeSlot,
    selectedSpecialist?.id,
    totalSelectedDurationMinutes,
    bookedAppointmentsForDay.length,
    effectiveDayWorkingHour?.isOpen,
    effectiveDayWorkingHour?.openTime,
    effectiveDayWorkingHour?.closeTime,
    effectiveDayWorkingHour?.hasBreak,
    effectiveDayWorkingHour?.secondOpenTime,
    effectiveDayWorkingHour?.secondCloseTime,
    slotAvailabilitySignature,
  ]);

  const salonAvatar =
    business.avatarUrl && business.avatarUrl.trim()
      ? business.avatarUrl
      : getBeautyPhotoUrl(business.name, business.typeLabel);

  return (
    <div className="max-w-4xl mx-auto pb-4 lg:pb-8">
      {/* هدر فشرده اطلاعات سالن */}
      <div className="mb-2.5 sm:mb-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 sm:gap-3">
          <img
            src={salonAvatar}
            alt={business.name}
            className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl object-cover border border-[#CBD5E1] shadow-2xs shrink-0"
          />
          <div>
            <div className="flex items-center gap-1.5 text-[11px] text-[#475569]">
              <Link
                to={`/salon/${business.slug}`}
                className="hover:text-[#0057FF] font-bold"
              >
                {business.name}
              </Link>
              <span>/</span>
              <span>رزرو نوبت آنلاین</span>
            </div>
            <h1 className="text-sm sm:text-xl font-extrabold text-[#061138]">
              رزرو نوبت در {business.name}
            </h1>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E0E7FF] text-[#0057FF] text-[11px] sm:text-xs font-extrabold">
          <MapPin className="w-3.5 h-3.5" />
          <span>{business.neighborhood}</span>
        </span>
      </div>

      {resolveBusinessSubscriptionQuotaStatus({ business, appointments })
        .isBookingPaused ? (
        <div
          data-testid="booking-step-paused-card"
          className="mb-4 p-5 rounded-3xl bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] space-y-3 text-center"
        >
          <p className="text-sm font-black">
            پذیرش نوبت آنلاین در «{business.name}» موقتاً متوقف شده است
          </p>
          <p className="text-xs text-[#B91C1C] leading-relaxed">
            مهلت استفاده از دوره هدیه یا اشتراک فعلی این مجموعه به پایان رسیده است و تا زمان تمدید اشتراک سالن، ثبت نوبت جدید امکان‌پذیر نیست.
          </p>
          <Link to={`/salon/${business.slug}`} className="inline-block">
            <Button variant="outline" size="sm">
              بازگشت به پروفایل مجموعه
            </Button>
          </Link>
        </div>
      ) : null}

      {business.isSampleShowcase ? (
        <div className="mb-4 p-3.5 rounded-2xl bg-[#FFFBEB] border border-[#F59E0B] text-[#92400E] flex flex-wrap items-center justify-between gap-2 text-xs">
          <p className="font-extrabold">
            این سالن یک «نمونه نمایشی پلتفرم» است (مراحل زیر صرفاً جهت آشنایی نمایش داده می‌شود).
          </p>
          <Link to={`/salon/${business.slug}`}>
            <Button variant="outline" size="sm">
              بازگشت به پروفایل
            </Button>
          </Link>
        </div>
      ) : null}

      {resolveBusinessSubscriptionQuotaStatus({ business, appointments })
        .isBookingPaused ? null : (
        <>

      {/* نوار مرحله‌به‌مرحله (در موبایل غیرچسبان تا همراه صفحه به نرمی اسکرول شود) */}
      <BookingFlowStepIndicator
        currentStep={activeStepIndicator}
        onSelectStep={handleNavigateStep}
        hideSpecialistStep={bizSpecialists.length <= 1 || isSpecialistFirstLocked}
      />

      {isSpecialistFirstLocked && selectedSpecialist ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-[#061138] truncate">
              رزرو مستقیم از متخصص: {selectedSpecialist.fullName}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5 truncate">
              {selectedSpecialist.roleTitle} · در {business.name}
            </p>
          </div>
          <Link
            to={`/booking/${business.slug}`}
            className="text-xs font-extrabold text-[#0057FF] hover:text-[#0044CC] whitespace-nowrap"
          >
            تغییر متخصص
          </Link>
        </div>
      ) : null}

      {/* گام ۱: انتخاب خدمت با هدر و فیلتر مینیمال در بالای کارت (اسکرول روان بدون پرش) */}
      {activeStepIndicator === 1 ? (
        <Card id="booking-step-1" className="rounded-3xl space-y-3">
          <div className="space-y-2 pb-2 border-b border-[#E2E8F0]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-6 h-6 rounded-full bg-[#0057FF] text-white text-[11px] font-extrabold inline-flex items-center justify-center shrink-0">
                  ۱
                </span>
                <div className="min-w-0">
                  <h2 className="text-xs sm:text-base font-extrabold text-[#061138] truncate">
                    انتخاب خدمت یا پکیج مورد نظر
                  </h2>
                  <p className="text-[11px] text-[#475569] hidden sm:block">
                    یک یا چند مورد را انتخاب کنید و دکمه «مرحله بعد» را بزنید
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-[#EFF6FF] text-[#0057FF] text-[11px] sm:text-xs font-extrabold tabular-nums">
                  {toPersianDigits(selectedServiceIds.length)} انتخاب
                </span>
                {bizServices.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (isStep1SearchOpen) {
                        setServiceSearchQuery('');
                        setIsStep1SearchOpen(false);
                      } else {
                        setIsStep1SearchOpen(true);
                        setTimeout(() => {
                          step1SearchInputRef.current?.focus();
                        }, 0);
                      }
                    }}
                    aria-label={
                      isStep1SearchOpen
                        ? 'بستن جست‌وجوی خدمت'
                        : 'جست‌وجوی خدمت'
                    }
                    aria-expanded={isStep1SearchOpen}
                    className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full inline-flex items-center justify-center border transition-colors cursor-pointer ${
                      isStep1SearchOpen || serviceSearchQuery
                        ? 'bg-[#0057FF] text-white border-[#0057FF]'
                        : 'bg-[#F8FAFC] text-[#475569] border-[#E2E8F0] hover:bg-[#EFF6FF] hover:text-[#0057FF]'
                    }`}
                  >
                    {isStep1SearchOpen ? (
                      <X className="w-3.5 h-3.5" />
                    ) : (
                      <Search className="w-3.5 h-3.5" />
                    )}
                  </button>
                ) : null}
              </div>
            </div>

            {/* نوار جست‌وجوی بازشو و تب‌های دسته‌بندی مینیمال (بدون پرش در اسکرول) */}
            {bizServices.length > 1 ? (
              <div className="space-y-1.5">
                {isStep1SearchOpen ? (
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#64748B] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      ref={step1SearchInputRef}
                      type="text"
                      value={serviceSearchQuery}
                      onChange={(e) => setServiceSearchQuery(e.target.value)}
                      placeholder="جست‌وجوی نام خدمت..."
                      aria-label="جست‌وجوی نام خدمت"
                      className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] py-2 pr-8 pl-8 text-xs font-semibold text-[#061138] placeholder:text-xs placeholder:text-[#64748B] focus:border-[#0057FF] focus:bg-white focus:outline-none transition-colors"
                    />
                    {serviceSearchQuery ? (
                      <button
                        type="button"
                        onClick={() => setServiceSearchQuery('')}
                        aria-label="پاک کردن جست‌وجو"
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#061138] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    ) : null}
                  </div>
                ) : null}

                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                  <button
                    type="button"
                    onClick={() => setServiceCatFilter('ALL')}
                    className={`px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                      serviceCatFilter === 'ALL'
                        ? 'bg-[#0057FF] text-white'
                        : 'bg-[#F8FAFC] text-[#475569] border border-[#E2E8F0]'
                    }`}
                  >
                    همه ({toPersianDigits(bizServices.length)})
                  </button>
                  {popularServices.length > 0 && bizServices.length > 2 ? (
                    <button
                      type="button"
                      onClick={() => setServiceCatFilter('POPULAR')}
                      className={`px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                        serviceCatFilter === 'POPULAR'
                          ? 'bg-[#F59E0B] text-white'
                          : 'bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]'
                      }`}
                    >
                      ★ پرطرفدارها ({toPersianDigits(popularServices.length)})
                    </button>
                  ) : null}
                  {serviceCategories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setServiceCatFilter(cat)}
                      className={`px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                        serviceCatFilter === cat
                          ? 'bg-[#0057FF] text-white'
                          : 'bg-[#F8FAFC] text-[#475569] border border-[#E2E8F0]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          {/* فهرست خدمات: در موبایل بدون اسکرول داخلی محدود تا صفحه روان اسکرول شود و خدمات کل دید کاربر را پر کنند */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 lg:max-h-[460px] lg:overflow-y-auto lg:pr-1">
            {visibleServices.map((srv) => {
              const isSelected = selectedServiceIds.includes(srv.id);
              const stages = (srv.packageIncludes ?? []).filter(Boolean);
              const cleanDesc = getMeaningfulServiceDescription(srv);
              const isPop = popularServiceIdSet.has(srv.id);
              const isDetailsExpanded = expandedServiceIds.includes(srv.id);
              const showDetailsTrigger = shouldShowServiceDetailsTrigger(srv);
              const availableAddons = (srv.addons ?? []).filter(
                (ad) => Boolean(ad && ad.title && ad.title.trim())
              );

              return (
                <div
                  key={srv.id}
                  role="checkbox"
                  aria-checked={isSelected}
                  tabIndex={0}
                  onClick={() => handleToggleService(srv.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleToggleService(srv.id);
                    }
                  }}
                  className={`p-3.5 rounded-2xl border cursor-pointer transition-all select-none flex flex-col justify-between ${
                    isSelected
                      ? 'border-[#0057FF] bg-[#EFF6FF] ring-2 ring-[#0057FF]/15 shadow-xs'
                      : 'border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] hover:border-[#94A3B8]'
                  }`}
                >
                  {/* ردیف بالا: چک‌باکس، عنوان، خلاصه کوتاه، دسته‌بندی، زمان و دکمه توضیحات (فقط در صورت وجود توضیحات واقعی) */}
                  <div className="flex items-start gap-2.5">
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 w-5 h-5 rounded-lg border-2 inline-flex items-center justify-center shrink-0 transition-colors ${
                        isSelected
                          ? 'bg-[#0057FF] border-[#0057FF] text-white'
                          : 'bg-white border-[#94A3B8] text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </span>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-start justify-between gap-1.5">
                        <p
                          className={`text-xs sm:text-sm font-extrabold text-[#061138] leading-snug ${
                            isDetailsExpanded ? '' : 'line-clamp-2'
                          }`}
                        >
                          {srv.title}
                        </p>
                        {isPop ? (
                          <span className="text-[10px] font-extrabold text-[#B45309] shrink-0">
                            ★ پرطرفدار
                          </span>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#475569] tabular-nums">
                        <span className="font-bold text-[#334155]">
                          {srv.category}
                        </span>
                        <span aria-hidden="true" className="text-[#CBD5E1]">
                          ·
                        </span>
                        <span className="inline-flex items-center gap-1 font-bold">
                          <Clock className="w-3 h-3 text-[#0057FF]" />
                          {formatDurationMinutes(srv.durationMinutes)}
                        </span>

                        {showDetailsTrigger ? (
                          <button
                            type="button"
                            aria-expanded={isDetailsExpanded}
                            onClick={(e) => handleToggleServiceDetails(e, srv.id)}
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold transition-colors cursor-pointer ${
                              isDetailsExpanded
                                ? 'bg-[#0057FF] text-white'
                                : 'bg-[#EFF6FF] text-[#0057FF] hover:bg-[#DBEAFE]'
                            }`}
                          >
                            <Info className="w-3 h-3 shrink-0" />
                            <span>
                              {isDetailsExpanded
                                ? 'بستن جزئیات ▴'
                                : stages.length > 0
                                  ? `شامل ${toPersianDigits(stages.length)} مورد ▾`
                                  : 'توضیحات ▾'}
                            </span>
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  {/* کشوی توضیحات کامل خدمت و اقلام شامل پکیج */}
                  {isDetailsExpanded && showDetailsTrigger ? (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="mt-2.5 rounded-xl bg-white border border-[#CBD5E1] p-2.5 space-y-1.5 text-xs cursor-default"
                    >
                      {cleanDesc ? (
                        <p className="text-[#334155] leading-relaxed whitespace-pre-line">
                          {cleanDesc}
                        </p>
                      ) : null}

                      {stages.length > 0 ? (
                        <div className="space-y-1 pt-0.5">
                          <span className="text-[11px] font-extrabold text-[#0057FF] block">
                            موارد شامل این پکیج:
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {stages.map((item, idx) => (
                              <span
                                key={`${srv.id}-st-${idx}`}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[#061138] text-[11px] font-bold"
                              >
                                <Check className="w-3 h-3 text-[#10B981] shrink-0" />
                                <span>{item}</span>
                              </span>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  {/* افزودنی‌های پیشنهادی زیر خدمت انتخاب‌شده */}
                  {isSelected && availableAddons.length > 0 ? (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="mt-2.5 rounded-xl bg-white border border-[#BFDBFE] p-2.5 space-y-2 cursor-default"
                    >
                      <p className="text-[11px] font-extrabold text-[#061138]">
                        موارد پیشنهادی همراه این خدمت (اختیاری):
                      </p>
                      <div className="space-y-1.5">
                        {availableAddons.map((addon) => {
                          const addonKey = makeServiceAddonKey(srv.id, addon.id);
                          const isAddonChecked =
                            selectedAddonKeys.includes(addonKey);
                          return (
                            <button
                              key={addon.id}
                              type="button"
                              role="checkbox"
                              aria-checked={isAddonChecked}
                              onClick={() => handleToggleAddon(srv.id, addon.id)}
                              className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border text-xs transition-colors cursor-pointer ${
                                isAddonChecked
                                  ? 'bg-[#EFF6FF] border-[#0057FF] text-[#061138]'
                                  : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#334155] hover:border-[#93C5FD]'
                              }`}
                            >
                              <span className="inline-flex items-center gap-2 min-w-0">
                                <span
                                  className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                                    isAddonChecked
                                      ? 'bg-[#0057FF] border-[#0057FF] text-white'
                                      : 'bg-white border-[#94A3B8] text-transparent'
                                  }`}
                                >
                                  <Check className="w-3 h-3" />
                                </span>
                                <span className="font-bold truncate">
                                  {addon.title}
                                </span>
                                {addon.durationMinutes ? (
                                  <span className="text-[10px] text-[#64748B] tabular-nums shrink-0">
                                    +{toPersianDigits(addon.durationMinutes)} دقیقه
                                  </span>
                                ) : null}
                              </span>
                              <span className="font-extrabold text-[#0057FF] tabular-nums shrink-0">
                                +{formatCompactPriceToman(addon.priceToman)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}

                  {/* ردیف پایین اختصاصی: نمایش کامل قیمت (بدون برچسب تکراری «انتخاب شد») */}
                  <div className="mt-3 pt-2.5 border-t border-[#CBD5E1]/70 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1 mb-0.5">
                        {srv.pricingType === 'RANGE' ? (
                          <span className="text-[10px] font-extrabold text-[#B45309]">
                            تعرفه بازه‌ای (متغیر)
                          </span>
                        ) : srv.pricingType === 'STARTING_FROM' ? (
                          <span className="text-[10px] font-extrabold text-[#0369A1]">
                            قیمت پایه
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold text-[#64748B]">
                            تعرفه قطعی:
                          </span>
                        )}
                      </div>
                      <span className="text-xs sm:text-sm font-black text-[#0057FF] tabular-nums block leading-snug">
                        {formatServicePriceDisplay(srv)}
                      </span>
                    </div>

                    {!isSelected ? (
                      <span className="px-3 py-1.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1 transition-colors shrink-0 bg-[#F1F5F9] text-[#061138] hover:bg-[#E0E7FF] hover:text-[#0057FF]">
                        + انتخاب خدمت
                      </span>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>

          {/* نوار پایین گام ۱: مجموع خدمات + افزودنی‌های انتخاب‌شده */}
          <div className="max-lg:sticky max-lg:bottom-0 max-lg:z-30 max-sm:-mx-5 max-sm:-mb-5 sm:max-lg:-mx-6 sm:max-lg:-mb-6 max-lg:px-3.5 max-lg:py-2.5 max-lg:bg-white/95 max-lg:backdrop-blur-md max-lg:border-t max-lg:border-[#CBD5E1] max-lg:rounded-b-3xl max-lg:shadow-[0_-10px_24px_-8px_rgba(6,17,56,0.14)] lg:pt-3 lg:border-t lg:border-[#CBD5E1] flex items-center justify-between gap-2">
            <div className="text-xs flex flex-col sm:flex-row sm:items-center gap-0.5 sm:gap-1.5 min-w-0">
              <span className="text-[10px] sm:text-xs text-[#64748B] font-semibold">
                مجموع ({toPersianDigits(selectedServiceIds.length)} خدمت
                {selectedServicesSummary.selectedAddons.length > 0
                  ? ` + ${toPersianDigits(selectedServicesSummary.selectedAddons.length)} جانبی`
                  : ''}
                ):
              </span>
              <strong className="text-xs sm:text-sm font-black text-[#0057FF] tabular-nums whitespace-nowrap">
                {formatCompactPriceToman(selectedServicesSummary.totalPriceToman)}
              </strong>
            </div>
            <Button
              variant="primary"
              size="sm"
              className="shrink-0 justify-center px-3.5 py-2.5 text-xs"
              onClick={() =>
                setActiveStepIndicator(
                  bizSpecialists.length <= 1 || isSpecialistFirstLocked ? 3 : 2
                )
              }
            >
              <span>
                {bizSpecialists.length <= 1 || isSpecialistFirstLocked
                  ? 'مرحله بعد: زمان'
                  : 'مرحله بعد: متخصص'}
              </span>
              <ArrowLeft className="w-4 h-4 shrink-0" />
            </Button>
          </div>
        </Card>
      ) : null}

      {/* گام ۲: انتخاب متخصص */}
      {activeStepIndicator === 2 ? (
        <Card id="booking-step-2" className="rounded-3xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#CBD5E1] pb-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-7 h-7 rounded-full bg-[#0057FF] text-white text-xs font-extrabold inline-flex items-center justify-center shrink-0">
                ۲
              </span>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-extrabold text-[#061138] truncate">
                  انتخاب متخصص یا اپراتور
                </h2>
                <p className="text-[11px] text-[#475569] truncate">
                  روی متخصص مورد نظر بزنید یا دکمه مرحله بعد را انتخاب کنید
                </p>
              </div>
            </div>
            <span className="text-xs text-[#0057FF] font-extrabold truncate max-w-[140px] sm:max-w-none">
              {selectedSpecialist?.fullName}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 lg:max-h-[360px] lg:overflow-y-auto lg:pr-1">
            {(() => {
              const filteredForLine =
                primarySelectedService?.categorySlug &&
                isHostCenterBusiness(business)
                  ? resolveHostVisibleSpecialists({
                      hostBusinessId: business.id,
                      internalSpecialists: specialists,
                      affiliations,
                      allBusinesses: businesses,
                      allServices: services,
                      filterCategorySlug: primarySelectedService.categorySlug,
                    })
                  : bizSpecialists;
              const step2Specialists =
                filteredForLine.length > 0 ? filteredForLine : bizSpecialists;
              return step2Specialists.map((sp) => {
                const isSelected = selectedSpecialist?.id === sp.id;
                const spAvatar =
                  sp.avatarUrl && sp.avatarUrl.trim()
                    ? sp.avatarUrl
                    : business.avatarUrl && business.avatarUrl.trim()
                      ? business.avatarUrl
                      : getSpecialistAvatarUrl(sp.fullName, sp.roleTitle);
                return (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => {
                      updateBookingDraft({
                        specialistId: sp.id,
                        linkedSpecialistBusinessId:
                          sp.linkedSpecialistBusinessId || undefined,
                        hostBusinessId: sp.linkedSpecialistBusinessId
                          ? business.id
                          : undefined,
                      });
                      setActiveStepIndicator(3);
                    }}
                    className={`p-3.5 rounded-2xl border text-center cursor-pointer transition-all flex flex-col items-center gap-2 ${
                      isSelected
                        ? 'border-[#0057FF] bg-[#EFF6FF] ring-2 ring-[#0057FF]/15 shadow-2xs'
                        : 'border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] hover:border-[#94A3B8]'
                    }`}
                  >
                    <div className="relative">
                      <div className="w-14 h-14 rounded-full overflow-hidden border-2 border-white shadow-sm">
                        <img
                          src={spAvatar}
                          alt={sp.fullName}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      {isSelected ? (
                        <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#0057FF] text-white flex items-center justify-center shadow-2xs">
                          <Check className="w-3 h-3" />
                        </span>
                      ) : null}
                    </div>

                    <div className="space-y-0.5 min-w-0 w-full">
                      <p className="text-xs sm:text-sm font-extrabold text-[#061138] truncate">
                        {sp.fullName}
                      </p>
                      <p className="text-[11px] font-bold text-[#0057FF] truncate">
                        {sp.roleTitle}
                      </p>
                      {sp.linkedSpecialistBusinessId ? (
                        <p className="text-[10px] font-semibold text-emerald-700 truncate">
                          متخصص همکار مجموعه
                        </p>
                      ) : null}
                      <p className="text-[11px] text-[#475569] tabular-nums pt-0.5 inline-flex items-center justify-center gap-1">
                        <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                        <span>
                          {toPersianDigits(sp.rating)} ·{' '}
                          {toPersianDigits(sp.experienceYears)} سال
                        </span>
                      </p>
                    </div>
                  </button>
                );
              });
            })()}
          </div>

          <div className="max-lg:sticky max-lg:bottom-0 max-lg:z-30 max-sm:-mx-5 max-sm:-mb-5 sm:max-lg:-mx-6 sm:max-lg:-mb-6 max-lg:px-4 max-lg:py-2.5 max-lg:bg-white/95 max-lg:backdrop-blur-md max-lg:border-t max-lg:border-[#CBD5E1] max-lg:rounded-b-3xl max-lg:shadow-[0_-10px_24px_-8px_rgba(6,17,56,0.14)] lg:pt-3 lg:border-t lg:border-[#CBD5E1] grid grid-cols-2 sm:flex sm:items-center sm:justify-between gap-2.5">
            <Button
              variant="outline"
              size="sm"
              className="w-full sm:w-auto justify-center"
              onClick={() => setActiveStepIndicator(1)}
            >
              <ChevronRight className="w-4 h-4 shrink-0" />
              <span>مرحله قبل</span>
            </Button>
            <Button
              variant="primary"
              size="sm"
              className="w-full sm:w-auto justify-center"
              onClick={() => setActiveStepIndicator(3)}
            >
              <span>مرحله بعد: زمان</span>
              <ArrowLeft className="w-4 h-4 shrink-0" />
            </Button>
          </div>
        </Card>
      ) : null}

      {/* گام ۳: انتخاب روز و ساعت مراجعه — اولویت دیداری مستقیم با تقویم روز و ساعت‌ها */}
      {activeStepIndicator === 3 ? (
        <Card id="booking-step-3" className="rounded-3xl space-y-3.5">
          {/* هدر فشرده تک‌خطی: عنوان + پرش سریع به اولین وقت خالی (فقط در صورت انتخاب نبودن آن) */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <h2 className="text-sm sm:text-base font-extrabold text-[#061138]">
                انتخاب روز و ساعت
              </h2>
              {selectedDayObj ? (
                <span className="text-xs font-semibold text-[#64748B] tabular-nums">
                  {selectedDayObj.monthNamePersian} {selectedDayObj.yearPersian}
                </span>
              ) : null}
            </div>

            {firstAvailableDaySlot &&
            firstAvailableDaySlot.firstFreeTime &&
            (bookingDraft.dateJalali !== firstAvailableDaySlot.date ||
              bookingDraft.timeSlot !== firstAvailableDaySlot.firstFreeTime) ? (
              <button
                type="button"
                onClick={() => {
                  setBookingStepError('');
                  updateBookingDraft({
                    dateJalali: firstAvailableDaySlot.date,
                    timeSlot:
                      firstAvailableDaySlot.firstFreeTime ||
                      bookingDraft.timeSlot,
                  });
                }}
                className="px-2.5 py-1.5 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#0057FF] text-[11px] font-extrabold cursor-pointer transition-colors tabular-nums whitespace-nowrap"
              >
                اولین وقت خالی: {firstAvailableDaySlot.dayLabel} ·{' '}
                {firstAvailableDaySlot.firstFreeTime}
              </button>
            ) : null}
          </div>

          {/* ۱. نوار افقی روزهای ۲ هفته آینده — اولین بخش قابل مشاهده در صفحه */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            {upcomingDays.map((dayItem, idx) => {
              const isSelected = bookingDraft.dateJalali === dayItem.date;
              const isFriday = dayItem.dayName === 'جمعه';
              const dayAvail = upcomingDaysAvailability[idx];
              const isDayOpen = dayAvail ? dayAvail.isOpen : true;
              const freeCount = isDayOpen ? (dayAvail?.freeCount ?? 0) : 0;
              return (
                <button
                  key={dayItem.date}
                  type="button"
                  disabled={!isDayOpen}
                  aria-disabled={!isDayOpen}
                  title={
                    !isDayOpen
                      ? `${dayItem.dayName} روز استراحت و تعطیل کسب‌وکار است`
                      : undefined
                  }
                  onClick={() => {
                    if (!isDayOpen) return;
                    setBookingStepError('');
                    updateBookingDraft({ dateJalali: dayItem.date });
                  }}
                  className={`w-[76px] sm:w-20 shrink-0 py-2 px-1.5 rounded-2xl border flex flex-col items-center justify-center gap-0.5 transition-all tabular-nums ${
                    !isDayOpen
                      ? 'bg-rose-50/70 text-rose-400 border-rose-200 opacity-75 cursor-not-allowed'
                      : isSelected
                        ? 'bg-[#0057FF] text-white border-[#0057FF] shadow-sm cursor-pointer'
                        : freeCount > 0
                          ? 'bg-white text-[#061138] border-[#CBD5E1] hover:border-[#0057FF] cursor-pointer'
                          : 'bg-[#F8FAFC] text-[#94A3B8] border-[#E2E8F0] cursor-pointer'
                  }`}
                >
                  <span
                    className={`text-[10px] font-bold ${
                      !isDayOpen
                        ? 'text-rose-500'
                        : isSelected
                          ? 'text-[#00E5FF]'
                          : isFriday
                            ? 'text-rose-500'
                            : 'text-[#64748B]'
                    }`}
                  >
                    {idx === 0
                      ? 'امروز'
                      : idx === 1
                        ? 'فردا'
                        : dayItem.dayName}
                  </span>
                  <span className="text-sm sm:text-base font-black">
                    {dayItem.dayNumberPersian}
                  </span>
                  <span
                    className={`text-[9px] font-semibold ${
                      !isDayOpen
                        ? 'text-rose-400'
                        : isSelected
                          ? 'text-white/85'
                          : 'text-[#64748B]'
                    }`}
                  >
                    {dayItem.monthNamePersian}
                  </span>
                  <span
                    className={`mt-0.5 text-[9px] font-extrabold ${
                      !isDayOpen
                        ? 'text-rose-600'
                        : isSelected
                          ? 'text-white/95'
                          : freeCount > 0
                            ? 'text-[#059669]'
                            : 'text-[#94A3B8]'
                    }`}
                  >
                    {!isDayOpen
                      ? 'تعطیل'
                      : freeCount > 0
                        ? `${toPersianDigits(freeCount)} آزاد`
                        : 'تکمیل'}
                  </span>
                </button>
              );
            })}
          </div>

          {/* ۲. انتخاب ساعت مراجعه (بلافاصله زیر روزها، بدون نیاز به اسکرول) */}
          <div className="space-y-2 pt-1 border-t border-[#E2E8F0]">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
              <span className="font-extrabold text-[#061138]">
                ساعت مراجعه
              </span>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#475569] tabular-nums">
                {effectiveDayWorkingHour && effectiveDayWorkingHour.isOpen ? (
                  <span>
                    ساعات حضور:{' '}
                    <strong className="font-bold text-[#061138]">
                      {formatCustomerWorkingHourMinimal(effectiveDayWorkingHour)}
                    </strong>
                  </span>
                ) : effectiveDayWorkingHour && !effectiveDayWorkingHour.isOpen ? (
                  <span className="font-bold text-rose-700">
                    {effectiveDayWorkingHour.dayName}: تعطیل (روز استراحت)
                  </span>
                ) : null}
                {dayBreakLabel ? (
                  <>
                    <span className="text-[#CBD5E1]" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-amber-700 font-semibold">
                      استراحت: {dayBreakLabel}
                    </span>
                  </>
                ) : null}
              </div>
            </div>

            {bookingStepError ? (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
                {bookingStepError}
              </div>
            ) : null}

            {isLoadingSlots ? (
              <div className="py-5 flex items-center justify-center gap-2 text-xs text-[#475569]">
                <Loader2 className="w-4 h-4 animate-spin text-[#0057FF]" />
                <span>در حال دریافت زمان‌های آزاد...</span>
              </div>
            ) : effectiveDayWorkingHour && !effectiveDayWorkingHour.isOpen ? (
              <div className="p-4 rounded-2xl bg-rose-50/70 border border-rose-200 text-center space-y-2">
                <p className="text-xs font-extrabold text-rose-700">
                  این روز به عنوان روز استراحت ({effectiveDayWorkingHour.dayName}) ثبت شده و امکان ثبت نوبت وجود ندارد.
                </p>
                {firstAvailableDaySlot ? (
                  <button
                    type="button"
                    onClick={() => {
                      setBookingStepError('');
                      updateBookingDraft({
                        dateJalali: firstAvailableDaySlot.date,
                        timeSlot: firstAvailableDaySlot.firstFreeTime || '',
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0057FF] hover:bg-[#0046CC] text-white text-[11px] font-extrabold cursor-pointer transition-colors"
                  >
                    انتخاب اولین روز کاری آزاد ({firstAvailableDaySlot.dayLabel})
                  </button>
                ) : null}
              </div>
            ) : timeSlotOptions.filter((s) => s.available).length === 0 ? (
              <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1] text-center text-xs text-[#475569]">
                در این تاریخ ظرفیت خالی متناسب با مدت زمان خدمت وجود ندارد. لطفاً روز دیگری را انتخاب کنید.
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {timeSlotOptions.map((slot) => {
                  const isSelected =
                    slot.available && bookingDraft.timeSlot === slot.time;
                  return (
                    <button
                      key={slot.time}
                      type="button"
                      disabled={!slot.available}
                      onClick={() => {
                        if (slot.available) {
                          setBookingStepError('');
                          updateBookingDraft({ timeSlot: slot.time });
                        }
                      }}
                      className={`min-h-[42px] px-3 py-2 rounded-xl text-xs tabular-nums border transition-all flex items-center justify-between ${
                        !slot.available
                          ? 'bg-[#F1F5F9] text-[#94A3B8] border-[#E2E8F0] opacity-65 cursor-not-allowed line-through'
                          : isSelected
                          ? 'bg-[#0057FF] text-white border-[#0057FF] font-extrabold shadow-xs cursor-pointer'
                          : 'bg-white text-[#061138] border-[#CBD5E1] hover:border-[#0057FF] font-bold cursor-pointer'
                      }`}
                    >
                      <span>{slot.time}</span>
                      {!slot.available ? (
                        <span className="text-[10px] no-underline font-normal">
                          {slot.reason || 'پر'}
                        </span>
                      ) : isSelected ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* خلاصه تک‌خطی متخصص و زمان انتخابی — پایین تقویم، بدون مزاحمت برای انتخاب سریع */}
          <div className="pt-2.5 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569]">
            <div className="flex items-center gap-1.5 flex-wrap min-w-0">
              <UserCheck className="w-3.5 h-3.5 text-[#0057FF] shrink-0" />
              <span className="font-bold text-[#061138] truncate">
                {selectedSpecialist?.fullName ||
                  business.ownerName ||
                  business.name}
              </span>
              <span className="text-[#CBD5E1]" aria-hidden="true">
                ·
              </span>
              <span className="font-extrabold text-[#0057FF] tabular-nums">
                {selectedDayObj
                  ? selectedDayObj.fullLabel
                  : bookingDraft.dateJalali}
                {bookingDraft.timeSlot
                  ? ` ساعت ${bookingDraft.timeSlot}`
                  : ''}
              </span>
            </div>

            {bizSpecialists.length > 1 ? (
              <button
                type="button"
                onClick={() => setActiveStepIndicator(2)}
                className="text-[11px] font-extrabold text-[#0057FF] hover:underline cursor-pointer shrink-0"
              >
                تغییر متخصص
              </button>
            ) : null}
          </div>

          <div className="max-lg:sticky max-lg:bottom-0 max-lg:z-30 max-sm:-mx-5 max-sm:-mb-5 sm:max-lg:-mx-6 sm:max-lg:-mb-6 max-lg:px-4 max-lg:py-2.5 max-lg:bg-white/95 max-lg:backdrop-blur-md max-lg:border-t max-lg:border-[#CBD5E1] max-lg:rounded-b-3xl max-lg:shadow-[0_-10px_24px_-8px_rgba(6,17,56,0.14)] lg:pt-3 lg:border-t lg:border-[#CBD5E1] grid grid-cols-2 sm:flex sm:items-center sm:justify-between gap-2.5">
            <Button
              variant="outline"
              size="sm"
              className="w-full sm:w-auto justify-center"
              onClick={() =>
                setActiveStepIndicator(bizSpecialists.length <= 1 ? 1 : 2)
              }
            >
              <ChevronRight className="w-4 h-4 shrink-0" />
              <span>مرحله قبل</span>
            </Button>

            {business.isSampleShowcase ? (
              <span className="px-3 py-1.5 rounded-xl bg-amber-100 border border-amber-300 text-amber-800 text-xs font-extrabold text-center">
                نمونه نمایشی
              </span>
            ) : (
              <Button
                variant="primary"
                size="sm"
                disabled={!canProceedToConfirm}
                className="w-full sm:w-auto justify-center disabled:opacity-50 disabled:cursor-not-allowed"
                onClick={handleProceedToConfirm}
              >
                <span>ادامه به تایید نهایی</span>
                <ArrowLeft className="w-4 h-4 shrink-0" />
              </Button>
            )}
          </div>
        </Card>
      ) : null}
        </>
      )}
    </div>
  );
};

/** ۳. بازبینی و تایید اطلاعات رزرو (/booking/confirm) */
export const BookingConfirmPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    dataMode,
    isLoadingInitialData,
    authUser,
    businesses,
    affiliations,
    services,
    specialists,
    appointments,
    customers,
    discountCodes,
    bookingDraft,
    updateBookingDraft,
    updateBusinessProfile,
    submitBooking,
    paymentConfig,
    customerWalletBalanceToman,
    topUpCustomerWallet,
    payFromCustomerWallet,
    refundCustomerWallet,
    syncAdminLiveNow,
  } = usePrototypeData();

  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isVerifyingZibal, setIsVerifyingZibal] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'GATEWAY' | 'WALLET'>(
    'GATEWAY'
  );
  const [discountCodeInput, setDiscountCodeInput] = useState(
    bookingDraft.discountCode || ''
  );
  const [isApplyingDiscount, setIsApplyingDiscount] = useState(false);
  const [discountFeedback, setDiscountFeedback] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);
  const [appliedDiscount, setAppliedDiscount] = useState<{
    code: string;
    codeId?: string;
    discountAmountToman: number;
    eligibleSubtotalToman: number;
    title?: string;
  } | null>(() =>
    bookingDraft.discountCode && (bookingDraft.discountAmountToman ?? 0) > 0
      ? {
          code: normalizeDiscountCode(bookingDraft.discountCode),
          codeId: bookingDraft.discountCodeId,
          discountAmountToman: bookingDraft.discountAmountToman || 0,
          eligibleSubtotalToman: bookingDraft.discountAmountToman || 0,
        }
      : null
  );

  // لینک مستقیم درگاه زیبال (در صورتی که مرورگر داخل iframe پیش‌نمایش باشد و X-Frame-Options اجازه باز شدن در همان قاب را ندهد)
  const [zibalGatewayRedirect, setZibalGatewayRedirect] = useState<{
    paymentUrl: string;
    trackId: string;
    amountToman: number;
    purpose: 'BOOKING' | 'WALLET';
  } | null>(null);

  // مودال شارژ سریع کیف پول در همان صفحه رزرو
  const [isQuickTopUpOpen, setIsQuickTopUpOpen] = useState(false);
  const [quickTopUpAmount, setQuickTopUpAmount] = useState(200000);
  const [quickTopUpSuccess, setQuickTopUpSuccess] = useState('');
  const [isRequestingTopUpZibal, setIsRequestingTopUpZibal] = useState(false);

  const urlBusinessParam = searchParams.get('business')?.trim() || '';
  const pendingZibalDraft = React.useMemo(() => {
    try {
      const rawPending = window.localStorage.getItem(
        'timeto_pending_zibal_booking_v1'
      );
      if (!rawPending) return null;
      const parsed = JSON.parse(rawPending) as {
        businessId?: string;
        businessSlug?: string;
        businessName?: string;
        createdAt?: number;
        bookingDraft?: Partial<typeof bookingDraft>;
      };
      // معتبر تا ۴۵ دقیقه پس از رفتن به درگاه
      if (
        parsed?.createdAt &&
        Date.now() - parsed.createdAt > 45 * 60 * 1000
      ) {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }, []);

  const effectiveBusinessSlug =
    urlBusinessParam ||
    pendingZibalDraft?.businessSlug ||
    pendingZibalDraft?.bookingDraft?.businessSlug ||
    bookingDraft.businessSlug ||
    '';

  // هرگز روی businesses[0] (مثل سالن آنجل) fallback نشود تا بیعانه فقط به حساب سالن انتخاب‌شده واریز گردد
  const business = businesses.find(
    (b) =>
      Boolean(effectiveBusinessSlug) &&
      (b.slug === effectiveBusinessSlug ||
        b.id === effectiveBusinessSlug ||
        (pendingZibalDraft?.businessId && b.id === pendingZibalDraft.businessId))
  );

  const bizServices = business
    ? services.filter(
        (s) =>
          s.businessId === business.id ||
          (bookingDraft.linkedSpecialistBusinessId &&
            s.businessId === bookingDraft.linkedSpecialistBusinessId)
      )
    : services;

  const selectedServicesSummary = computeSelectedServicesSummary(
    bizServices.length > 0 ? bizServices : services,
    bookingDraft.serviceIds,
    bookingDraft.serviceId,
    bookingDraft.selectedAddonKeys
  );
  const service =
    selectedServicesSummary.services[0] ??
    bizServices[0] ??
    services[0];
  const bizSpecialists = business
    ? isHostCenterBusiness(business)
      ? resolveHostVisibleSpecialists({
          hostBusinessId: business.id,
          internalSpecialists: specialists,
          affiliations,
          allBusinesses: businesses,
          allServices: services,
        })
      : specialists.filter((sp) => sp.businessId === business.id)
    : [];
  const specialist =
    bizSpecialists.find((sp) => sp.id === bookingDraft.specialistId) ??
    bizSpecialists[0] ??
    (business
      ? {
          id: `spec-ind-${business.id}`,
          businessId: business.id,
          fullName: business.ownerName || business.name,
          roleTitle: 'متخصص ارشد مجموعه',
          avatarUrl: business.avatarUrl || business.coverUrl,
          rating: business.rating || 5,
          experienceYears: 5,
          isActive: true,
        }
      : undefined);

  const resolvedLinkedSpecBizId =
    bookingDraft.linkedSpecialistBusinessId ||
    (specialist && 'linkedSpecialistBusinessId' in specialist
      ? specialist.linkedSpecialistBusinessId
      : undefined);
  const linkedSpecBusiness = resolvedLinkedSpecBizId
    ? businesses.find((b) => b.id === resolvedLinkedSpecBizId)
    : undefined;
  const settlementRouting = business
    ? resolveAppointmentSettlementRouting({
        bookingBusinessId: business.id,
        selectedLinkedSpecialistBusinessId: resolvedLinkedSpecBizId,
        affiliations,
        hostBusinessName: business.name,
      })
    : null;
  const settlementRecipientBiz =
    (settlementRouting?.settlementRecipientBusinessId
      ? businesses.find(
          (b) => b.id === settlementRouting.settlementRecipientBusinessId
        )
      : undefined) ??
    linkedSpecBusiness ??
    business;

  const rawTotalServicePriceToman = selectedServicesSummary.totalPriceToman;
  const effectiveDiscountAmountToman = appliedDiscount
    ? Math.min(
        rawTotalServicePriceToman,
        Math.max(0, Math.round(appliedDiscount.discountAmountToman))
      )
    : 0;
  const netServicePriceAfterDiscountToman = Math.max(
    0,
    rawTotalServicePriceToman - effectiveDiscountAmountToman
  );

  const addonsTotalForDiscount = selectedServicesSummary.selectedAddons.reduce(
    (sum, ad) => sum + Math.max(0, Math.round(Number(ad.addon.priceToman) || 0)),
    0
  );

  // اعتبارسنجی مجدد خودکار در صورت تغییر خدمات یا پایان مهلت کد تخفیف
  useEffect(() => {
    if (!appliedDiscount || !business) return;
    const localMatch = discountCodes.find(
      (c) =>
        (c.businessId === business.id ||
          (resolvedLinkedSpecBizId && c.businessId === resolvedLinkedSpecBizId)) &&
        normalizeDiscountCode(c.code) === normalizeDiscountCode(appliedDiscount.code)
    );
    if (!localMatch) return;
    const cleanPhone = normalizeIranMobileInput(
      bookingDraft.customerPhone || authUser?.phone || ''
    );
    const servicePayload = selectedServicesSummary.services.map((s) => ({
      id: s.id,
      title: s.title,
      priceToman: s.priceToman,
    }));
    const recheck = validateAndCalculateDiscount({
      codeInput: appliedDiscount.code,
      businessId: localMatch.businessId,
      linkedSpecialistBusinessId: resolvedLinkedSpecBizId,
      discountCodes,
      selectedServices: servicePayload,
      addonsTotalToman: addonsTotalForDiscount,
      customerPhone: cleanPhone || undefined,
      existingAppointments: appointments,
      appointmentDateJalali: bookingDraft.dateJalali,
      appointmentTimeSlot: bookingDraft.timeSlot,
      nowMs: Date.now(),
    });
    if (!recheck.valid) {
      setAppliedDiscount(null);
      updateBookingDraft({
        discountCode: undefined,
        discountCodeId: undefined,
        discountAmountToman: undefined,
      });
      setDiscountFeedback({
        tone: 'error',
        message: recheck.error || 'این کد تخفیف دیگر معتبر نیست.',
      });
    } else if (recheck.discountAmountToman !== appliedDiscount.discountAmountToman) {
      setAppliedDiscount({
        code: recheck.discountCode?.code || appliedDiscount.code,
        codeId: recheck.discountCode?.id || appliedDiscount.codeId,
        discountAmountToman: recheck.discountAmountToman,
        eligibleSubtotalToman: recheck.eligibleSubtotalToman,
        title: recheck.discountCode?.title,
      });
      updateBookingDraft({
        discountCode: recheck.discountCode?.code || appliedDiscount.code,
        discountCodeId: recheck.discountCode?.id || appliedDiscount.codeId,
        discountAmountToman: recheck.discountAmountToman,
      });
    }
  }, [
    business?.id,
    resolvedLinkedSpecBizId,
    rawTotalServicePriceToman,
    discountCodes,
    bookingDraft.customerPhone,
  ]);

  const handleApplyDiscountCode = async () => {
    if (!business) return;
    const cleaned = normalizeDiscountCode(discountCodeInput);
    if (!cleaned) {
      setDiscountFeedback({
        tone: 'error',
        message: 'لطفاً کد تخفیف خود را وارد کنید.',
      });
      return;
    }

    setIsApplyingDiscount(true);
    setDiscountFeedback(null);
    const targetBizId = resolvedLinkedSpecBizId || business.id;
    const serviceItemsPayload = selectedServicesSummary.services.map((s) => ({
      id: s.id,
      title: s.title,
      priceToman: s.priceToman,
    }));
    const cleanPhone = normalizeIranMobileInput(
      bookingDraft.customerPhone || authUser?.phone || ''
    );

    try {
      let validationResult: {
        valid: boolean;
        error?: string;
        discountCode?: { id?: string; code: string; title?: string };
        discountAmountToman: number;
        eligibleSubtotalToman: number;
      } | null = null;

      if (dataMode === 'real') {
        try {
          const apiRes = await realApiClient.validateDiscountCode({
            businessId: targetBizId,
            code: cleaned,
            selectedServices: serviceItemsPayload,
            addonsTotalToman: addonsTotalForDiscount,
            customerPhone: cleanPhone || undefined,
            appointmentDateJalali: bookingDraft.dateJalali,
            appointmentTimeSlot: bookingDraft.timeSlot,
          });
          if (apiRes.mode === 'real' && apiRes.result) {
            validationResult = apiRes.result;
          }
        } catch {
          // fallback به بررسی محلی برای سالن‌های محلی یا تست
        }
      }

      if (!validationResult) {
        validationResult = validateAndCalculateDiscount({
          codeInput: cleaned,
          businessId: business.id,
          linkedSpecialistBusinessId: resolvedLinkedSpecBizId,
          discountCodes,
          selectedServices: serviceItemsPayload,
          addonsTotalToman: addonsTotalForDiscount,
          customerPhone: cleanPhone || undefined,
          existingAppointments: appointments,
          appointmentDateJalali: bookingDraft.dateJalali,
          appointmentTimeSlot: bookingDraft.timeSlot,
          nowMs: Date.now(),
        });
      }

      if (!validationResult.valid || validationResult.discountAmountToman <= 0) {
        setAppliedDiscount(null);
        updateBookingDraft({
          discountCode: undefined,
          discountCodeId: undefined,
          discountAmountToman: undefined,
        });
        setDiscountFeedback({
          tone: 'error',
          message:
            validationResult.error ||
            'کد تخفیف واردشده معتبر نیست یا منقضی شده است.',
        });
        return;
      }

      const resolvedCode = validationResult.discountCode?.code || cleaned;
      setAppliedDiscount({
        code: resolvedCode,
        codeId: validationResult.discountCode?.id,
        discountAmountToman: validationResult.discountAmountToman,
        eligibleSubtotalToman: validationResult.eligibleSubtotalToman,
        title: validationResult.discountCode?.title,
      });
      updateBookingDraft({
        discountCode: resolvedCode,
        discountCodeId: validationResult.discountCode?.id,
        discountAmountToman: validationResult.discountAmountToman,
      });
      setDiscountCodeInput(resolvedCode);
      setDiscountFeedback({
        tone: 'success',
        message: `کد تخفیف ${resolvedCode} اعمال شد — ${formatPriceToman(validationResult.discountAmountToman)} از مبلغ کسر گردید ✓`,
      });
    } finally {
      setIsApplyingDiscount(false);
    }
  };

  const handleRemoveDiscountCode = () => {
    setAppliedDiscount(null);
    setDiscountCodeInput('');
    setDiscountFeedback(null);
    updateBookingDraft({
      discountCode: undefined,
      discountCodeId: undefined,
      discountAmountToman: undefined,
    });
  };

  // محاسبه دقیق بیعانه اجباری (۲۰٪، ۳۰٪، ۵۰٪ یا ۱۰۰٪)، ۲٪ کارمزد درگاه زیبال و مالیات، و کمیسیون پلتفرم بر اساس مبلغ خالص پس از کد تخفیف
  const financialBreakdown = calculateBookingFinancialBreakdown({
    totalServicePriceToman: netServicePriceAfterDiscountToman,
    depositPercent: settlementRecipientBiz?.depositPercent ?? business?.depositPercent,
    business: settlementRecipientBiz || business,
    commissionConfig: {
      maleCommissionPercent: paymentConfig.maleCommissionPercent,
      laserCommissionPercent: paymentConfig.laserCommissionPercent,
      femaleCommissionPercent:
        paymentConfig.femaleCommissionPercent ||
        paymentConfig.platformCommissionPercent,
    },
  });
  const depositPercent = financialBreakdown.depositPercent;
  const depositAmountToman = financialBreakdown.baseDepositToman;
  const customerGatewayAndTaxFeeToman =
    financialBreakdown.customerGatewayAndTaxFeeToman;
  const totalOnlinePayableToman =
    financialBreakdown.totalCustomerOnlinePayableToman;
  const remainingInSalonToman = financialBreakdown.remainingInSalonToman;
  const salonNetDepositCreditedToman =
    financialBreakdown.salonNetDepositCreditedToman;
  const cancelPolicySummary = formatAppointmentCancellationPolicySummary(
    settlementRecipientBiz?.cancellationDeadlineHours ??
      business?.cancellationDeadlineHours,
    settlementRecipientBiz?.lateCancellationPenaltyPercent ??
      business?.lateCancellationPenaltyPercent
  );
  const hasEnoughWalletBalance =
    customerWalletBalanceToman >= totalOnlinePayableToman;

  // بازیابی و قفل کردن اطلاعات پیش‌نویس نوبت در صورت بازگشت از درگاه پرداخت زیبال با دکمه Back گوشی
  useEffect(() => {
    const targetSlug =
      urlBusinessParam ||
      pendingZibalDraft?.businessSlug ||
      pendingZibalDraft?.bookingDraft?.businessSlug;
    if (targetSlug && bookingDraft.businessSlug !== targetSlug) {
      updateBookingDraft({
        ...(pendingZibalDraft?.bookingDraft || {}),
        businessSlug: targetSlug,
      });
    } else if (!bookingDraft.serviceId && pendingZibalDraft?.bookingDraft) {
      updateBookingDraft(pendingZibalDraft.bookingDraft);
    }
  }, [urlBusinessParam, pendingZibalDraft, bookingDraft.businessSlug, bookingDraft.serviceId]);

  // بررسی بازگشت کاربر از درگاه پرداخت اینترنتی زیبال (Callback URL)
  useEffect(() => {
    if (isLoadingInitialData) return;

    const isZibalBookingCallback = searchParams.get('zibal_booking') === '1';
    const isZibalWalletCallback = searchParams.get('zibal_wallet') === '1';
    const trackId = searchParams.get('trackId')?.trim();
    const orderIdParam = searchParams.get('orderId')?.trim() || '';

    if ((!isZibalBookingCallback && !isZibalWalletCallback) || !trackId) {
      return;
    }

    let cancelled = false;
    const verifyReturnedPayment = async () => {
      setIsVerifyingZibal(true);
      setFormError('');
      try {
        let pendingLocalPayload: Record<string, unknown> | null = null;
        try {
          const rawPending = window.localStorage.getItem(
            'timeto_pending_zibal_booking_v1'
          );
          if (rawPending) {
            pendingLocalPayload = JSON.parse(rawPending) as Record<
              string,
              unknown
            >;
          }
        } catch {
          // ignore
        }

        const res = await fetch('/api/v1/payments/zibal/verify', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            trackId,
            orderId: orderIdParam,
            merchantId:
              paymentConfig.zibalMerchantId ||
              paymentConfig.zarinpalMerchantId ||
              '',
            businessId:
              (pendingLocalPayload?.businessId as string | undefined) ||
              business?.id ||
              '',
            businessSlug:
              (pendingLocalPayload?.businessSlug as string | undefined) ||
              bookingDraft.businessSlug ||
              business?.slug ||
              '',
            businessName:
              (pendingLocalPayload?.businessName as string | undefined) ||
              business?.name ||
              '',
            amountToman:
              (pendingLocalPayload?.depositAmountToman as number | undefined) ||
              depositAmountToman,
            bookingDraft: isZibalBookingCallback
              ? {
                  ...bookingDraft,
                  ...((pendingLocalPayload?.bookingDraft as
                    | Record<string, unknown>
                    | undefined) || {}),
                }
              : undefined,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          verified?: boolean;
          alreadyVerified?: boolean;
          bookingSyncedOnServer?: boolean;
          persistedAppointment?: AppointmentItem | null;
          refNumber?: string;
          message?: string;
          orderMeta?: {
            orderId?: string;
            purpose?: 'booking' | 'wallet_topup';
            businessId?: string;
            businessSlug?: string;
            businessName?: string;
            amountToman?: number;
            customerPhone?: string;
            customerName?: string;
            bookingDraft?: Partial<typeof bookingDraft>;
          } | null;
        };

        if (cancelled) return;

        const isPaid = Boolean(data?.verified);
        const trackingRef = data?.refNumber || `ZBL-${trackId}`;

        // پاک کردن پارامترهای بازگشتی از آدرس مرورگر با حفظ تاریخچه
        const cleanedParams = new URLSearchParams(searchParams);
        cleanedParams.delete('zibal_booking');
        cleanedParams.delete('zibal_wallet');
        cleanedParams.delete('trackId');
        cleanedParams.delete('success');
        cleanedParams.delete('status');
        cleanedParams.delete('orderId');
        setSearchParams(cleanedParams, { replace: true });

        if (!isPaid) {
          setFormError(
            `پرداخت در درگاه زیبال انجام نشد یا توسط شما لغو گردید (کد پیگیری زیبال: ${trackId}). هیچ نوبتی ثبت نشده است.`
          );
          return;
        }

        if (data?.alreadyVerified && !isZibalBookingCallback) {
          await syncAdminLiveNow().catch(() => undefined);
          return;
        }

        if (isZibalWalletCallback) {
          let topUpAmt =
            data?.orderMeta?.amountToman && data.orderMeta.amountToman > 0
              ? data.orderMeta.amountToman
              : quickTopUpAmount;
          let targetPhone = data?.orderMeta?.customerPhone || '';
          let targetName = data?.orderMeta?.customerName || '';
          try {
            const rawPending = window.localStorage.getItem(
              'timeto_pending_zibal_wallet_v1'
            );
            if (rawPending) {
              const parsed = JSON.parse(rawPending) as {
                amountToman?: number;
                customerPhone?: string;
                customerName?: string;
              };
              if (parsed?.amountToman && parsed.amountToman > 0) {
                topUpAmt = parsed.amountToman;
              }
              if (!targetPhone && parsed?.customerPhone) {
                targetPhone = parsed.customerPhone;
              }
              if (!targetName && parsed?.customerName) {
                targetName = parsed.customerName;
              }
              window.localStorage.removeItem('timeto_pending_zibal_wallet_v1');
            }
          } catch {
            // ignore
          }
          topUpCustomerWallet(
            topUpAmt,
            trackingRef,
            authUser?.phone || targetPhone || bookingDraft.customerPhone,
            authUser?.fullName || targetName || bookingDraft.customerName
          );
          setPaymentMethod('WALLET');
          setQuickTopUpSuccess(
            `پرداخت در درگاه زیبال تایید شد و کیف پول شما به مبلغ ${formatPriceToman(topUpAmt)} شارژ گردید.`
          );
          return;
        }

        // ثبت نهایی نوبت پس از تایید پرداخت بیعانه در زیبال دقیقاً برای همان سالن انتخاب‌شده
        let resolvedDeposit = depositAmountToman;
        let resolvedSalonNetCredit = salonNetDepositCreditedToman;
        let resolvedBizId =
          data?.orderMeta?.businessId || business?.id || '';
        let resolvedBizSlug =
          data?.orderMeta?.businessSlug ||
          bookingDraft.businessSlug ||
          business?.slug ||
          '';
        let resolvedBizName =
          data?.orderMeta?.businessName || business?.name || '';
        let savedDraft: Partial<typeof bookingDraft> = {
          ...(data?.orderMeta?.bookingDraft || {}),
        };

        try {
          const rawPending = window.localStorage.getItem(
            'timeto_pending_zibal_booking_v1'
          );
          if (rawPending) {
            const parsed = JSON.parse(rawPending) as {
              depositAmountToman?: number;
              salonNetDepositCreditedToman?: number;
              businessId?: string;
              businessSlug?: string;
              businessName?: string;
              bookingDraft?: Partial<typeof bookingDraft>;
            };
            if (parsed?.depositAmountToman && parsed.depositAmountToman > 0) {
              resolvedDeposit = parsed.depositAmountToman;
            }
            if (
              typeof parsed?.salonNetDepositCreditedToman === 'number' &&
              parsed.salonNetDepositCreditedToman >= 0
            ) {
              resolvedSalonNetCredit = parsed.salonNetDepositCreditedToman;
            }
            if (!resolvedBizId && parsed?.businessId) {
              resolvedBizId = parsed.businessId;
            }
            if (!resolvedBizSlug && parsed?.businessSlug) {
              resolvedBizSlug = parsed.businessSlug;
            }
            if (!resolvedBizName && parsed?.businessName) {
              resolvedBizName = parsed.businessName;
            }
            if (parsed?.bookingDraft) {
              savedDraft = { ...parsed.bookingDraft, ...savedDraft };
            }
            window.localStorage.removeItem('timeto_pending_zibal_booking_v1');
          }
        } catch {
          // ignore
        }

        if (savedDraft && Object.keys(savedDraft).length > 0) {
          updateBookingDraft({
            ...savedDraft,
            ...(resolvedBizSlug ? { businessSlug: resolvedBizSlug } : {}),
          });
        }

        await submitBooking(
          {
            depositPaidToman: resolvedDeposit,
            paymentMethod: 'GATEWAY',
            paymentTrackingCode: trackingRef,
            prePersistedAppointment: data?.persistedAppointment ?? undefined,
          },
          {
            ...savedDraft,
            ...(resolvedBizSlug ? { businessSlug: resolvedBizSlug } : {}),
            businessId: resolvedBizId,
            businessName: resolvedBizName,
          }
        );
        void syncAdminLiveNow().catch(() => undefined);

        void resolvedBizId;
        void resolvedBizSlug;
        void resolvedBizName;
        navigate('/booking/result');
      } catch (err) {
        if (!cancelled) {
          setFormError(
            err instanceof Error && err.message
              ? err.message
              : 'خطا در استعلام تاییدیه پرداخت از درگاه زیبال. در صورت کسر وجه، تا ۷۲ ساعت به حساب شما بازمی‌گردد.'
          );
        }
      } finally {
        if (!cancelled) {
          setIsVerifyingZibal(false);
        }
      }
    };

    void verifyReturnedPayment();
    return () => {
      cancelled = true;
    };
  }, [searchParams, isLoadingInitialData]);

  if (!business || !service || !specialist) {
    return (
      <div className="my-8 space-y-4">
        <EmptyState
          title="اطلاعات نوبت انتخابی کامل نیست"
          description="لطفاً ابتدا از صفحه سالن، خدمت و متخصص مورد نظر خود را انتخاب کنید."
        />
        <div className="text-center">
          <Link to="/me?cat=all">
            <Button variant="primary">مشاهده لیست سالن‌ها</Button>
          </Link>
        </div>
      </div>
    );
  }

  const validateCustomerFields = (): boolean => {
    if (dataMode === 'real' && !authUser) {
      setFormError(
        'برای ثبت نهایی نوبت و پرداخت بیعانه، لطفاً ابتدا با شماره موبایل خود وارد شوید.'
      );
      return false;
    }
    const upcomingCalendar = getUpcomingJalaliDays(30);
    const matchedCalDay = upcomingCalendar.find(
      (d) =>
        normalizeJalaliDateKey(d.dateJalali) ===
        normalizeJalaliDateKey(bookingDraft.dateJalali)
    );
    const confirmDayWh = matchedCalDay
      ? findWorkingHourForDay(business.workingHours, matchedCalDay.dayName)
      : undefined;
    const confirmDuration = Math.max(
      15,
      selectedServicesSummary.totalDurationMinutes || service.durationMinutes || 30
    );
    if (
      !bookingDraft.timeSlot ||
      (confirmDayWh &&
        (!confirmDayWh.isOpen ||
          !isTimeSlotWithinWorkingHours(
            bookingDraft.timeSlot,
            confirmDayWh,
            confirmDuration
          )))
    ) {
      setFormError(
        'زمان انتخاب‌شده در ساعات استراحت یا روز تعطیل کسب‌وکار قرار دارد. لطفاً به مرحله انتخاب زمان برگردید و ساعت دیگری انتخاب کنید.'
      );
      return false;
    }
    const scheduleBizForConfirm =
      (bookingDraft.linkedSpecialistBusinessId
        ? businesses.find((b) => b.id === bookingDraft.linkedSpecialistBusinessId)
        : undefined) || business;
    const confirmBlockedReason = findBlockedSlotViolation({
      blockedTimeSlots: scheduleBizForConfirm?.blockedTimeSlots,
      dateJalali: bookingDraft.dateJalali,
      dayName: matchedCalDay?.dayName,
      timeSlot: bookingDraft.timeSlot,
      durationMinutes: confirmDuration,
      serviceId: service.id,
      serviceIds: bookingDraft.serviceIds,
    });
    if (confirmBlockedReason) {
      setFormError(
        `بازه زمانی انتخاب‌شده (${confirmBlockedReason}) توسط سالن بسته شده است. لطفاً به مرحله انتخاب زمان برگردید و ساعت دیگری انتخاب کنید.`
      );
      return false;
    }
    if (
      !bookingDraft.customerName.trim() ||
      bookingDraft.customerName.trim().length < 2
    ) {
      setFormError('لطفاً نام و نام خانوادگی مراجع را کامل وارد کنید.');
      return false;
    }
    if (!/^09\d{9}$/.test(bookingDraft.customerPhone.trim())) {
      setFormError('شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود.');
      return false;
    }
    setFormError('');
    return true;
  };

  // مرحله ۱: کلیک روی دکمه پرداخت و ثبت نوبت (بیعانه اجباری)
  const handleInitiateCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateCustomerFields()) return;

    // بررسی لیست سیاه (مشتریان مسدودشده توسط مدیریت سالن)
    if (business) {
      const normalizedDraftPhone = normalizeIranMobileInput(
        bookingDraft.customerPhone || authUser?.phone || ''
      );
      const isBlockedBySalon = customers.some(
        (c) =>
          c.isBlocked &&
          (c.businessId === business.id || c.businessId === business.slug) &&
          normalizeIranMobileInput(c.phone || '') === normalizedDraftPhone &&
          normalizedDraftPhone.length >= 10
      );
      if (isBlockedBySalon) {
        setFormError(
          'امکان ثبت نوبت آنلاین با این شماره موبایل در این مجموعه توسط مدیریت سالن محدود شده است. برای هماهنگی مستقیماً با سالن تماس بگیرید.'
        );
        return;
      }
    }

    if (
      business &&
      resolveBusinessSubscriptionQuotaStatus({ business, appointments })
        .isBookingPaused
    ) {
      setFormError(
        'پذیرش نوبت آنلاین این مجموعه به دلیل اتمام دوره هدیه یا اشتراک موقتاً متوقف شده است.'
      );
      return;
    }

    // بررسی مجدد لحظه‌ای انقضای کد تخفیف پیش از پرداخت
    if (appliedDiscount) {
      const localMatch = discountCodes.find(
        (c) =>
          (c.businessId === business.id ||
            (resolvedLinkedSpecBizId && c.businessId === resolvedLinkedSpecBizId)) &&
          normalizeDiscountCode(c.code) === normalizeDiscountCode(appliedDiscount.code)
      );
      if (
        localMatch &&
        localMatch.isTimeLimited &&
        localMatch.expiresAtMs &&
        Date.now() > localMatch.expiresAtMs
      ) {
        handleRemoveDiscountCode();
        setFormError(
          'مهلت استفاده از کد تخفیف شما لحظاتی قبل به پایان رسید و حذف شد. لطفاً مبلغ جدید را بررسی و دوباره اقدام کنید.'
        );
        return;
      }
    }

    // اگر کل مبلغ خدمت با کد تخفیف ۱۰۰٪ پوشش داده شده باشد، بدون انتقال به درگاه ثبت شود
    if (totalOnlinePayableToman === 0) {
      setIsSubmitting(true);
      setFormError('');
      try {
        await submitBooking({
          depositPaidToman: 0,
          paymentMethod: 'WALLET',
          paymentTrackingCode: `DSC-${Math.floor(100000 + Math.random() * 900000)}`,
        });
        navigate('/booking/result');
      } catch (err) {
        setFormError(
          err instanceof Error
            ? err.message
            : 'خطا در ثبت نوبت. لطفاً دوباره تلاش کنید.'
        );
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (paymentMethod === 'WALLET') {
      if (!hasEnoughWalletBalance) {
        setFormError(
          `موجودی کیف پول شما (${formatPriceToman(customerWalletBalanceToman)}) کمتر از مبلغ قابل پرداخت (${formatPriceToman(totalOnlinePayableToman)}) است. لطفاً ابتدا کیف پول را شارژ کنید یا گزینه «پرداخت از درگاه زیبال» را انتخاب نمایید.`
        );
        return;
      }
      setIsSubmitting(true);
      let debitedCode = '';
      try {
        const walletRes = payFromCustomerWallet(
          totalOnlinePayableToman,
          business.name,
          selectedServicesSummary.combinedTitle || service.title
        );
        if (!walletRes.ok) {
          setFormError('موجودی کیف پول برای پرداخت بیعانه کافی نیست.');
          setIsSubmitting(false);
          return;
        }
        debitedCode = walletRes.trackingCode;
        await submitBooking({
          depositPaidToman: depositAmountToman,
          paymentMethod: 'WALLET',
          paymentTrackingCode: walletRes.trackingCode,
        });
        navigate('/booking/result');
      } catch (err) {
        if (debitedCode) {
          refundCustomerWallet(
            totalOnlinePayableToman,
            `بازگشت خودکار بیعانه ناموفق — ${business.name}`,
            'عدم ثبت نهایی نوبت؛ مبلغ بلافاصله به کیف پول بازگردانده شد.',
            `RF-${debitedCode}`
          );
        }
        setFormError(
          err instanceof Error
            ? `${err.message} (در صورت کسر از کیف پول، مبلغ بلافاصله بازگردانده شد.)`
            : 'خطا در ثبت نوبت. مبلغ به کیف پول شما بازگردانده شد.'
        );
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // در محیط پیش‌نمایش AI Studio (dataMode === 'mock') پرداخت درگاه بدون نیاز به خروج از iframe شبیه‌سازی و ثبت می‌شود
    if (dataMode === 'mock') {
      setIsSubmitting(true);
      setFormError('');
      try {
        await submitBooking({
          depositPaidToman: depositAmountToman,
          paymentMethod: 'GATEWAY',
          paymentTrackingCode: `ZBL-${Math.floor(100000 + Math.random() * 900000)}`,
        });
        navigate('/booking/result');
      } catch (err) {
        setFormError(
          err instanceof Error
            ? err.message
            : 'خطا در ثبت نوبت. لطفاً ساعت یا متخصص دیگری را انتخاب کنید.'
        );
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // اتصال مستقیم به درگاه پرداخت اینترنتی زیبال (gateway.zibal.ir)
    setIsSubmitting(true);
    setFormError('');
    setZibalGatewayRedirect(null);

    try {
      const orderId = `ZBL-BK-${Date.now()}`;
      try {
        window.localStorage.setItem(
          'timeto_pending_zibal_booking_v1',
          JSON.stringify({
            orderId,
            businessId: business.id,
            businessSlug: business.slug,
            businessName: business.name,
            depositAmountToman,
            salonNetDepositCreditedToman,
            totalOnlinePayableToman,
            bookingDraft,
            createdAt: Date.now(),
          })
        );
      } catch {
        // ignore storage errors
      }

      const callbackUrl = `${window.location.origin}/booking/confirm?business=${encodeURIComponent(business.slug)}&zibal_booking=1&orderId=${encodeURIComponent(orderId)}`;
      const res = await fetch('/api/v1/payments/zibal/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          merchantId:
            paymentConfig.zibalMerchantId ||
            paymentConfig.zarinpalMerchantId ||
            '',
          purpose: 'booking',
          businessId: business.id,
          businessSlug: business.slug,
          businessName: business.name,
          amountToman: totalOnlinePayableToman,
          description: `بیعانه رزرو نوبت ${business.name} — ${selectedServicesSummary.combinedTitle || service.title}`,
          orderId,
          callbackUrl,
          mobile: bookingDraft.customerPhone.trim(),
          customerPhone: bookingDraft.customerPhone.trim(),
          customerName: bookingDraft.customerName.trim(),
          bookingDraft: {
            ...bookingDraft,
            businessId: business.id,
            businessSlug: business.slug,
            businessName: business.name,
            ownerPhone: business.ownerPhone || business.phoneDisplay || '',
            serviceId: bookingDraft.serviceId || service?.id,
            serviceIds:
              bookingDraft.serviceIds && bookingDraft.serviceIds.length > 0
                ? bookingDraft.serviceIds
                : service?.id
                  ? [service.id]
                  : [],
            specialistId: bookingDraft.specialistId || specialist?.id,
            serviceTitle: selectedServicesSummary.combinedTitle || service.title,
            servicePriceToman: netServicePriceAfterDiscountToman,
            originalPriceToman:
              effectiveDiscountAmountToman > 0
                ? rawTotalServicePriceToman
                : undefined,
            discountCode: appliedDiscount?.code,
            discountCodeId: appliedDiscount?.codeId,
            discountAmountToman:
              effectiveDiscountAmountToman > 0
                ? effectiveDiscountAmountToman
                : undefined,
            durationMinutes:
              selectedServicesSummary.totalDurationMinutes ||
              service.durationMinutes ||
              60,
            depositAmountToman,
          },
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        trackId?: string | null;
        paymentUrl?: string | null;
        message?: string;
      };

      if (!res.ok || !data?.paymentUrl || !data?.trackId) {
        setFormError(
          data?.message ||
            'خطا در اتصال به درگاه پرداخت اینترنتی زیبال. لطفاً دوباره تلاش کنید.'
        );
        setIsSubmitting(false);
        return;
      }

      // ثبت قطعی businessSlug در URL فعلی تاریخچه مرورگر تا با زدن دکمه Back از درگاه زیبال، دقیقاً همین سالن بارگذاری شود
      try {
        window.history.replaceState(
          null,
          '',
          `/booking/confirm?business=${encodeURIComponent(business.slug)}`
        );
      } catch {
        // ignore
      }

      // در مرورگر اصلی (سایت واقعی timeto24.ir یا تب مستقل موبایل/دسکتاپ) مستقیماً در همان تب وارد درگاه شاپرک زیبال می‌شود تا با زدن دکمه Back دقیقاً به همین صفحه برگردد
      const isEmbeddedInIframe = (() => {
        try {
          return window.self !== window.top;
        } catch {
          return true;
        }
      })();

      if (!isEmbeddedInIframe) {
        window.location.href = data.paymentUrl;
        return;
      }

      // فقط در محیط پیش‌نمایش که داخل iframe است، کارت ورود به درگاه نمایش داده می‌شود
      setZibalGatewayRedirect({
        paymentUrl: data.paymentUrl,
        trackId: String(data.trackId),
        amountToman: depositAmountToman,
        purpose: 'BOOKING',
      });
    } catch {
      setFormError(
        'خطا در برقراری ارتباط با درگاه پرداخت زیبال (gateway.zibal.ir). لطفاً اتصال اینترنت و خاموش بودن VPN خود را بررسی کنید.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // شروع فرآیند شارژ کیف پول از طریق درگاه واقعی زیبال
  const handleStartWalletTopUpViaZibal = async () => {
    setIsRequestingTopUpZibal(true);
    setQuickTopUpSuccess('');
    setFormError('');
    const custPhone =
      authUser?.phone?.trim() || bookingDraft.customerPhone.trim() || '';
    const custName =
      authUser?.fullName?.trim() || bookingDraft.customerName.trim() || '';

    if (dataMode === 'mock') {
      const refCode = `ZBL-TOPUP-${Math.floor(100000 + Math.random() * 900000)}`;
      topUpCustomerWallet(quickTopUpAmount, refCode, custPhone, custName);
      setPaymentMethod('WALLET');
      setQuickTopUpSuccess(
        `کیف پول شما به مبلغ ${formatPriceToman(quickTopUpAmount)} با موفقیت شارژ شد (کد رهگیری: ${refCode}).`
      );
      setIsQuickTopUpOpen(false);
      setIsRequestingTopUpZibal(false);
      return;
    }

    try {
      const orderId = `ZBL-WL-${Date.now()}`;
      try {
        window.localStorage.setItem(
          'timeto_pending_zibal_wallet_v1',
          JSON.stringify({
            orderId,
            amountToman: quickTopUpAmount,
            customerPhone: custPhone,
            customerName: custName,
            returnPath: '/booking/confirm',
            createdAt: Date.now(),
          })
        );
      } catch {
        // ignore
      }

      const callbackUrl = `${window.location.origin}/booking/confirm?business=${encodeURIComponent(business.slug)}&zibal_wallet=1&orderId=${encodeURIComponent(orderId)}`;
      try {
        window.history.replaceState(
          null,
          '',
          `/booking/confirm?business=${encodeURIComponent(business.slug)}`
        );
      } catch {
        // ignore
      }
      const res = await fetch('/api/v1/payments/zibal/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          merchantId:
            paymentConfig.zibalMerchantId ||
            paymentConfig.zarinpalMerchantId ||
            '',
          purpose: 'wallet_topup',
          amountToman: quickTopUpAmount,
          description: `شارژ کیف پول مشتری در تایم تو (${formatPriceToman(quickTopUpAmount)})`,
          orderId,
          callbackUrl,
          mobile: custPhone,
          customerPhone: custPhone,
          customerName: custName,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        trackId?: string | null;
        paymentUrl?: string | null;
        message?: string;
      };

      if (!res.ok || !data?.paymentUrl || !data?.trackId) {
        setFormError(
          data?.message || 'خطا در اتصال به درگاه پرداخت اینترنتی زیبال.'
        );
        return;
      }

      const isEmbeddedInIframe = (() => {
        try {
          return window.self !== window.top;
        } catch {
          return true;
        }
      })();

      if (!isEmbeddedInIframe) {
        window.location.href = data.paymentUrl;
        return;
      }

      setIsQuickTopUpOpen(false);
      setZibalGatewayRedirect({
        paymentUrl: data.paymentUrl,
        trackId: String(data.trackId),
        amountToman: quickTopUpAmount,
        purpose: 'WALLET',
      });
    } catch {
      setFormError('خطا در اتصال به درگاه پرداخت زیبال.');
    } finally {
      setIsRequestingTopUpZibal(false);
    }
  };

  return (
    <div>
      <div className="mb-3">
        <h1 className="text-base sm:text-xl font-extrabold text-[#061138]">
          تایید نهایی نوبت و پرداخت بیعانه
        </h1>
      </div>

      <BookingFlowStepIndicator
        currentStep={4}
        onSelectStep={(step) => {
          if (step < 4) {
            navigate(`/booking/${business.slug}?step=${step}`);
          }
        }}
      />

      <div className="max-w-3xl mx-auto space-y-4">
        {resolveBusinessSubscriptionQuotaStatus({ business, appointments })
          .isBookingPaused ? (
          <div className="p-4 rounded-2xl bg-[#FEF2F2] border border-[#FCA5A5] flex flex-wrap items-center justify-between gap-3 text-xs text-[#991B1B]">
            <span className="font-extrabold">
              پذیرش نوبت آنلاین در این مجموعه موقتاً متوقف شده است (نیاز به تمدید اشتراک سالن).
            </span>
            <Link to={`/salon/${business.slug}`}>
              <Button variant="outline" size="sm">
                بازگشت به پروفایل
              </Button>
            </Link>
          </div>
        ) : null}

        {dataMode === 'real' && !authUser ? (
          <div className="p-3.5 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] flex flex-wrap items-center justify-between gap-3 text-xs text-[#92400E]">
            <span className="font-bold">
              برای ثبت قطعی نوبت، ابتدا با شماره موبایل خود وارد شوید.
            </span>
            <Link to={`/login?redirect=${encodeURIComponent('/booking/confirm')}`}>
              <Button variant="primary" size="sm">
                ورود با موبایل
              </Button>
            </Link>
          </div>
        ) : null}

        {/* کارت خلاصه و جمع‌بندی نوبت — چیدمان خوانا، خلوت و با کنتراست آرامش‌بخش */}
        <Card
          variant="dark"
          padding="none"
          className="rounded-3xl bg-gradient-to-b from-[#0E1B3D] to-[#081026] border border-white/10 shadow-[0_18px_40px_-20px_rgba(6,17,56,0.45)] p-5 sm:p-6 space-y-5"
        >
          {/* ۱. سربرگ نوبت: سالن، تاریخ، ساعت و متخصص */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={
                  business.avatarUrl && business.avatarUrl.trim()
                    ? business.avatarUrl
                    : getBeautyPhotoUrl(business.name, business.typeLabel)
                }
                alt={business.name}
                className="w-11 h-11 rounded-2xl object-cover ring-1 ring-white/15 shrink-0"
              />
              <div className="min-w-0 space-y-1">
                <h2 className="text-sm sm:text-base font-extrabold text-white leading-snug">
                  {business.name}
                  {business.neighborhood ? (
                    <span className="text-xs font-medium text-slate-400 mr-1.5 whitespace-nowrap">
                      ({business.neighborhood})
                    </span>
                  ) : null}
                </h2>
                <p className="text-xs text-slate-300 tabular-nums leading-relaxed">
                  <span>{bookingDraft.dateJalali}</span>
                  <span aria-hidden="true" className="mx-1.5 text-white/30">
                    ·
                  </span>
                  <span>ساعت {bookingDraft.timeSlot}</span>
                  <span aria-hidden="true" className="mx-1.5 text-white/30">
                    ·
                  </span>
                  <span className="text-slate-100 font-semibold">
                    {specialist.fullName}
                  </span>
                </p>
                {linkedSpecBusiness && settlementRouting ? (
                  <p className="text-[11px] text-[#93C5FD] font-semibold leading-relaxed">
                    محل مراجعه: {business.name} · تسویه بیعانه:{' '}
                    {settlementRouting.settlementMode === 'HOST_SALON_PAYOUT'
                      ? `حساب ${business.name}`
                      : `مستقیم به حساب ${linkedSpecBusiness.ownerName || linkedSpecBusiness.name}`}
                  </p>
                ) : null}
              </div>
            </div>

            <Link
              to={`/booking/${business.slug}?step=1`}
              className="px-3 py-1.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] border border-white/10 text-slate-200 hover:text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0"
            >
              ویرایش
            </Link>
          </div>

          {/* ۲. ریز خدمات انتخاب‌شده و محاسبه شفاف فاکتور (بدون قرص و کادر تودرتو) */}
          <div className="pt-4 border-t border-white/10 space-y-3">
            <ul className="space-y-2">
              {selectedServicesSummary.services.map((s) => (
                <li
                  key={s.id}
                  className="flex items-baseline justify-between gap-3 text-xs sm:text-[13px]"
                >
                  <span className="font-semibold text-white/95 leading-relaxed">
                    {s.title}
                  </span>
                  <span className="font-bold text-slate-200 tabular-nums whitespace-nowrap shrink-0">
                    {formatServicePriceShort(s)}
                  </span>
                </li>
              ))}
              {selectedServicesSummary.selectedAddons.map((ad) => (
                <li
                  key={ad.key}
                  className="flex items-baseline justify-between gap-3 text-xs text-slate-300 pr-3"
                >
                  <span className="font-medium">+ {ad.addon.title}</span>
                  <span className="font-semibold tabular-nums whitespace-nowrap shrink-0">
                    +{formatCompactPriceToman(ad.addon.priceToman)}
                  </span>
                </li>
              ))}
            </ul>

            {/* بخش اعمال کد تخفیف مشتری در صفحه پرداخت */}
            <div className="pt-3 border-t border-white/10 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="bk-discount-code"
                  className="text-xs font-bold text-slate-200 flex items-center gap-1.5"
                >
                  <Tag className="w-3.5 h-3.5 text-emerald-400" />
                  <span>کد تخفیف دارید؟</span>
                </label>
                {appliedDiscount ? (
                  <button
                    type="button"
                    onClick={handleRemoveDiscountCode}
                    data-testid="booking-discount-remove-btn"
                    className="text-[11px] font-bold text-rose-300 hover:text-rose-200 transition-colors cursor-pointer"
                  >
                    حذف کد
                  </button>
                ) : null}
              </div>

              <div className="flex items-center gap-2">
                <input
                  id="bk-discount-code"
                  type="text"
                  dir="ltr"
                  value={discountCodeInput}
                  onChange={(e) =>
                    setDiscountCodeInput(normalizeDiscountCode(e.target.value))
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleApplyDiscountCode();
                    }
                  }}
                  placeholder="مثلاً TIMETO15"
                  maxLength={32}
                  data-testid="booking-discount-code-input"
                  className="min-w-0 flex-1 w-full rounded-xl bg-white/[0.08] border border-white/15 px-3 py-2 text-xs sm:text-sm font-mono font-bold tracking-wider text-white placeholder:text-slate-400 focus:border-emerald-400 focus:bg-white/[0.12] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={isApplyingDiscount}
                  onClick={() => void handleApplyDiscountCode()}
                  data-testid="booking-discount-apply-btn"
                  className="shrink-0 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 px-4 py-2 text-xs font-extrabold text-slate-950 transition-colors cursor-pointer"
                >
                  {isApplyingDiscount ? 'بررسی...' : 'اعمال کد'}
                </button>
              </div>

              {discountFeedback ? (
                <p
                  data-testid="booking-discount-feedback"
                  className={`text-[11px] font-bold leading-relaxed ${
                    discountFeedback.tone === 'success'
                      ? 'text-emerald-300'
                      : 'text-rose-300'
                  }`}
                >
                  {discountFeedback.message}
                </p>
              ) : null}
            </div>

            <div className="pt-3 border-t border-dashed border-white/12 space-y-2 text-xs">
              {selectedServicesSummary.services.length +
                selectedServicesSummary.selectedAddons.length >
                1 || effectiveDiscountAmountToman > 0 ? (
                <div className="flex items-center justify-between gap-2 text-slate-300">
                  <span>جمع کل خدمات</span>
                  <span
                    className={`font-bold tabular-nums ${
                      effectiveDiscountAmountToman > 0
                        ? 'text-slate-400 line-through'
                        : 'text-slate-100'
                    }`}
                  >
                    {formatCompactPriceToman(rawTotalServicePriceToman)}
                  </span>
                </div>
              ) : null}
              {effectiveDiscountAmountToman > 0 && appliedDiscount ? (
                <>
                  <div
                    className="flex items-center justify-between gap-2 text-emerald-300"
                    data-testid="booking-discount-deduction-row"
                  >
                    <span>
                      کد تخفیف{' '}
                      <strong dir="ltr" className="font-mono">
                        {appliedDiscount.code}
                      </strong>
                    </span>
                    <span className="font-extrabold tabular-nums">
                      -{formatPriceToman(effectiveDiscountAmountToman)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-white">
                    <span className="font-bold">مبلغ نهایی خدمات پس از تخفیف</span>
                    <span
                      className="font-extrabold tabular-nums"
                      data-testid="booking-net-service-total"
                    >
                      {formatPriceToman(netServicePriceAfterDiscountToman)}
                    </span>
                  </div>
                </>
              ) : null}
              <div className="flex items-center justify-between gap-2 text-slate-300">
                <span>بیعانه رزرو ({toPersianDigits(depositPercent)}٪)</span>
                <span
                  className="font-bold text-slate-100 tabular-nums"
                  data-testid="booking-deposit-amount"
                >
                  {formatPriceToman(depositAmountToman)}
                </span>
              </div>
              {customerGatewayAndTaxFeeToman > 0 ? (
                <div className="flex items-center justify-between gap-2 text-slate-400">
                  <span>کارمزد درگاه بانکی</span>
                  <span className="font-semibold text-slate-200 tabular-nums">
                    {formatPriceToman(customerGatewayAndTaxFeeToman)}
                  </span>
                </div>
              ) : null}
            </div>
          </div>

          {/* ۳. نقطه کانونی واحد: مبلغ پرداختی الان + مانده تسویه در سالن */}
          <div className="rounded-2xl bg-white/[0.06] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <span className="text-[11px] font-semibold text-sky-300 block mb-0.5">
                مبلغ قابل پرداخت آنلاین
              </span>
              <span className="text-xl sm:text-2xl font-black text-white tabular-nums tracking-tight">
                {formatPriceToman(totalOnlinePayableToman)}
              </span>
            </div>

            <div className="flex items-center justify-between sm:block sm:text-left pt-2.5 sm:pt-0 border-t sm:border-t-0 sm:border-r border-white/10 sm:pr-5">
              <span className="text-[11px] font-medium text-slate-400 sm:block sm:mb-0.5">
                مانده تسویه در سالن
              </span>
              <strong className="text-sm font-extrabold text-slate-200 tabular-nums">
                {formatCompactPriceToman(remainingInSalonToman)}
              </strong>
            </div>
          </div>

          {/* ۴. قانون لغو مطابق تنظیمات واقعی سالن */}
          <div className="flex items-start gap-2 text-[11px] text-slate-300/90 leading-relaxed">
            <ShieldCheck
              className="w-4 h-4 text-slate-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <p data-testid="booking-summary-cancel-policy">
              {cancelPolicySummary.summaryText}
            </p>
          </div>
        </Card>

        <Card padding="md" className="rounded-3xl">
          <form
            onSubmit={handleInitiateCheckout}
            className="space-y-4"
            noValidate
          >
            {formError ? (
              <p
                role="alert"
                className="p-3 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-xs font-bold text-[#EF4444]"
              >
                {formError}
              </p>
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField
                id="bk-cust-name"
                label="نام و نام خانوادگی مراجع"
                required
              >
                <Input
                  id="bk-cust-name"
                  value={bookingDraft.customerName}
                  onChange={(e) =>
                    updateBookingDraft({ customerName: e.target.value })
                  }
                />
              </FormField>

              <FormField
                id="bk-cust-phone"
                label="شماره همراه"
                required
              >
                <Input
                  id="bk-cust-phone"
                  dir="ltr"
                  value={bookingDraft.customerPhone}
                  onChange={(e) =>
                    updateBookingDraft({ customerPhone: e.target.value })
                  }
                />
              </FormField>
            </div>

            <FormField
              id="bk-cust-notes"
              label="توضیح کوتاه برای سالن"
              optionalLabel="اختیاری"
            >
              <Input
                id="bk-cust-notes"
                value={bookingDraft.customerNotes}
                onChange={(e) =>
                  updateBookingDraft({ customerNotes: e.target.value })
                }
                placeholder="مثلاً نکته خاص درباره خدمت..."
              />
            </FormField>

            {/* انتخاب روش پرداخت بیعانه: خلاصه و کاربردی */}
            <div className="space-y-2.5 pt-2 border-t border-[#CBD5E1]">
              <label className="text-xs sm:text-sm font-extrabold text-[#061138] block">
                روش پرداخت بیعانه ({formatPriceToman(totalOnlinePayableToman)})
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {/* گزینه ۱: درگاه زیبال */}
                <button
                  type="button"
                  onClick={() => setPaymentMethod('GATEWAY')}
                  className={`p-3 rounded-2xl border-2 text-right transition-all flex items-center justify-between gap-2 cursor-pointer ${
                    paymentMethod === 'GATEWAY'
                      ? 'border-[#0057FF] bg-[#EFF6FF] shadow-2xs'
                      : 'border-[#CBD5E1] bg-white hover:border-[#94A3B8]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <CreditCard className="w-4 h-4 text-[#0057FF] shrink-0" />
                    <div className="min-w-0">
                      <span className="text-xs font-extrabold text-[#061138] block truncate">
                        درگاه بانکی زیبال (شاپرک)
                      </span>
                      <span className="text-[10px] text-[#475569] block truncate">
                        کلیه کارت‌های عضو شتاب
                      </span>
                    </div>
                  </div>
                  <span
                    className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                      paymentMethod === 'GATEWAY'
                        ? 'border-[#0057FF] bg-[#0057FF] text-white'
                        : 'border-[#94A3B8]'
                    }`}
                  >
                    {paymentMethod === 'GATEWAY' ? (
                      <Check className="w-2.5 h-2.5" />
                    ) : null}
                  </span>
                </button>

                {/* گزینه ۲: کیف پول */}
                <div
                  onClick={() => setPaymentMethod('WALLET')}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      setPaymentMethod('WALLET');
                    }
                  }}
                  className={`p-3 rounded-2xl border-2 text-right transition-all flex items-center justify-between gap-2 cursor-pointer ${
                    paymentMethod === 'WALLET'
                      ? 'border-[#10B981] bg-[#ECFDF5] shadow-2xs'
                      : 'border-[#CBD5E1] bg-white hover:border-[#94A3B8]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Wallet className="w-4 h-4 text-[#10B981] shrink-0" />
                    <div className="min-w-0">
                      <span className="text-xs font-extrabold text-[#061138] block truncate">
                        کیف پول من
                      </span>
                      <span className="text-[10px] text-[#475569] tabular-nums block truncate">
                        موجودی: {formatCompactPriceToman(customerWalletBalanceToman)}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setQuickTopUpAmount(
                        Math.max(
                          100000,
                          totalOnlinePayableToman - customerWalletBalanceToman
                        )
                      );
                      setQuickTopUpSuccess('');
                      setIsQuickTopUpOpen(true);
                    }}
                    className="px-2 py-1 rounded-xl bg-[#061138] hover:bg-[#0057FF] text-white text-[10px] font-extrabold inline-flex items-center gap-1 shrink-0 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>شارژ</span>
                  </button>
                </div>
              </div>
            </div>

            {isVerifyingZibal ? (
              <div className="p-3 rounded-2xl bg-[#EFF6FF] border border-[#93C5FD] flex items-center gap-2.5 text-xs font-extrabold text-[#1E40AF]">
                <Loader2 className="w-4 h-4 animate-spin text-[#0057FF] shrink-0" />
                <span>در حال تایید تراکنش از درگاه زیبال...</span>
              </div>
            ) : null}

            {zibalGatewayRedirect ? (
              <div className="p-3.5 rounded-2xl bg-[#EFF6FF] border-2 border-[#0057FF] space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-extrabold text-[#061138] flex items-center gap-1.5">
                    <Lock className="w-4 h-4 text-[#0057FF]" />
                    <span>
                      درگاه زیبال (کد:{' '}
                      <strong dir="ltr" className="font-mono">
                        {zibalGatewayRedirect.trackId}
                      </strong>
                      ) آماده پرداخت است
                    </span>
                  </span>
                  <span className="font-black text-[#0057FF] tabular-nums">
                    {formatPriceToman(zibalGatewayRedirect.amountToman)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={zibalGatewayRedirect.paymentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0057FF] hover:bg-[#061138] text-white font-extrabold text-xs transition-colors"
                  >
                    <span>ورود به درگاه زیبال</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      const nextParams = new URLSearchParams(searchParams);
                      if (zibalGatewayRedirect.purpose === 'WALLET') {
                        nextParams.set('zibal_wallet', '1');
                      } else {
                        nextParams.set('zibal_booking', '1');
                      }
                      nextParams.set('trackId', zibalGatewayRedirect.trackId);
                      setSearchParams(nextParams);
                    }}
                    className="px-3 py-2 rounded-xl bg-white hover:bg-[#F8FAFC] text-[#061138] border border-[#CBD5E1] font-extrabold text-xs transition-colors cursor-pointer"
                  >
                    پرداخت را انجام دادم (بررسی وضعیت)
                  </button>
                </div>
              </div>
            ) : null}

            {paymentMethod === 'GATEWAY' ? (
              <p className="px-3 py-2 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[11px] font-bold text-[#92400E]">
                ⚠️ پیش از ورود به درگاه بانکی شاپرک، لطفاً فیلترشکن (VPN) خود را خاموش کنید.
              </p>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
              <Link to={`/booking/${business.slug}?step=3`}>
                <Button variant="outline" size="sm" type="button">
                  <ArrowRight className="w-4 h-4" />
                  <span>مرحله قبل</span>
                </Button>
              </Link>
              <Button
                type="submit"
                variant="primary"
                size="md"
                isLoading={isSubmitting || isVerifyingZibal}
              >
                {paymentMethod === 'GATEWAY' ? (
                  <>
                    <CreditCard className="w-4 h-4" />
                    <span>
                      پرداخت آنلاین و ثبت نوبت ({formatPriceToman(totalOnlinePayableToman)})
                    </span>
                  </>
                ) : (
                  <>
                    <Wallet className="w-4 h-4" />
                    <span>
                      پرداخت از کیف پول و ثبت نوبت ({formatPriceToman(totalOnlinePayableToman)})
                    </span>
                  </>
                )}
                <ArrowLeft className="w-4 h-4" />
              </Button>
            </div>
          </form>
        </Card>
      </div>

      {/* مودال شارژ سریع کیف پول در صفحه رزرو از طریق درگاه زیبال */}
      <Modal
        isOpen={isQuickTopUpOpen}
        onClose={() => setIsQuickTopUpOpen(false)}
        title="شارژ فوری کیف پول من (درگاه پرداخت اینترنتی زیبال)"
      >
        <div className="space-y-4 text-xs">
          <div className="p-3 rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] flex items-center justify-between">
            <span className="font-bold text-[#065F46]">موجودی فعلی کیف پول شما:</span>
            <span className="font-black text-sm text-[#059669] tabular-nums">
              {formatPriceToman(customerWalletBalanceToman)}
            </span>
          </div>

          <div className="space-y-2">
            <label className="font-extrabold text-[#061138] block">
              مبلغ افزایش موجودی (تومان):
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[100000, 200000, 500000, 1000000].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setQuickTopUpAmount(amt)}
                  className={`py-2 px-2.5 rounded-xl font-bold border transition-all tabular-nums ${
                    quickTopUpAmount === amt
                      ? 'bg-[#0057FF] text-white border-[#0057FF]'
                      : 'bg-[#F8FAFC] text-[#061138] border-[#CBD5E1]'
                  }`}
                >
                  {formatPriceToman(amt)}
                </button>
              ))}
            </div>
            <Input
              dir="ltr"
              type="number"
              value={String(quickTopUpAmount)}
              onChange={(e) =>
                setQuickTopUpAmount(Math.max(10000, Number(e.target.value) || 0))
              }
            />
          </div>

          {quickTopUpSuccess ? (
            <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#6EE7B7] text-[#065F46] font-bold">
              {quickTopUpSuccess}
            </div>
          ) : null}

          <div className="p-3 rounded-xl bg-[#FFFBEB] border border-[#F59E0B] text-[#92400E] text-[11px] font-bold leading-relaxed">
            ⚠️ توجه: پیش از ورود به درگاه پرداخت زیبال، لطفاً فیلترشکن (VPN) خود را خاموش کنید تا صفحه شاپرک بدون خطا باز شود.
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[#CBD5E1]">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsQuickTopUpOpen(false)}
            >
              بستن
            </Button>
            <Button
              type="button"
              variant="primary"
              isLoading={isRequestingTopUpZibal}
              onClick={handleStartWalletTopUpViaZibal}
            >
              <CreditCard className="w-4 h-4" />
              <span>ورود به درگاه زیبال و شارژ ({formatPriceToman(quickTopUpAmount)})</span>
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

/** ۴. نتیجه رزرو (/booking/result) */
export const BookingResultPage: React.FC = () => {
  const navigate = useNavigate();
  const { bookingDraft, businesses, services, specialists, appointments } =
    usePrototypeData();
  const latestAppointment =
    (bookingDraft.lastReferenceCode
      ? appointments.find(
          (a) => a.referenceCode === bookingDraft.lastReferenceCode
        )
      : undefined) || appointments[0];
  const isConfirmedBooking =
    latestAppointment?.status === AppointmentStatus.Confirmed;
  const shownPendingPopupKeyRef = useRef<string | null>(null);
  const [isPendingApprovalModalOpen, setIsPendingApprovalModalOpen] =
    useState(false);

  useEffect(() => {
    const popupKey = latestAppointment?.referenceCode || 'latest-result';
    if (
      latestAppointment &&
      !isConfirmedBooking &&
      shownPendingPopupKeyRef.current !== popupKey
    ) {
      shownPendingPopupKeyRef.current = popupKey;
      setIsPendingApprovalModalOpen(true);
    }
  }, [latestAppointment?.referenceCode, isConfirmedBooking]);

  const business = businesses.find(
    (b) =>
      (bookingDraft.businessSlug &&
        (b.slug === bookingDraft.businessSlug ||
          b.id === bookingDraft.businessSlug)) ||
      (latestAppointment &&
        (b.id === latestAppointment.businessId ||
          b.slug === latestAppointment.businessSlug))
  );
  const bizServices = business
    ? services.filter((s) => s.businessId === business.id)
    : services;
  const selectedServicesSummary = computeSelectedServicesSummary(
    bizServices.length > 0 ? bizServices : services,
    bookingDraft.serviceIds,
    bookingDraft.serviceId
  );
  const bizSpecialists = business
    ? specialists.filter((sp) => sp.businessId === business.id)
    : [];
  const specialist =
    bizSpecialists.find((sp) => sp.id === bookingDraft.specialistId) ??
    bizSpecialists[0];
  const resolvedSpecialistName =
    (latestAppointment &&
    (!business || latestAppointment.businessId === business.id)
      ? latestAppointment.specialistName
      : undefined) ||
    specialist?.fullName ||
    business?.ownerName ||
    business?.name ||
    '—';
  const depositPercent = normalizeDepositPercent(business?.depositPercent);
  const paidDepositToman =
    latestAppointment?.depositPaidToman ??
    Math.round((selectedServicesSummary.totalPriceToman * depositPercent) / 100);
  const trackingCode =
    latestAppointment?.paymentTrackingCode ||
    latestAppointment?.referenceCode ||
    'ZBL-84920144';
  const paymentMethodLabel =
    latestAppointment?.paymentMethod === 'WALLET'
      ? 'کیف پول تایم تو'
      : 'درگاه پرداخت اینترنتی زیبال (شاپرک)';

  const cleanSalonPhone = (business?.phoneDisplay || business?.ownerPhone || '09131234567')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[^\d+]/g, '');

  return (
    <div>
      <PageHeader
        kicker="رزرو آنلاین نوبت · رسید پرداخت و نوبت"
        title={
          isConfirmedBooking
            ? 'پرداخت بیعانه و تایید نهایی نوبت انجام شد'
            : 'پرداخت بیعانه و ثبت اولیه نوبت انجام شد'
        }
        subtitle={
          isConfirmedBooking
            ? 'نوبت شما در تقویم سالن نهایی شده است و از بخش «نوبت‌های من» قابل پیگیری است.'
            : 'درخواست نوبت شما در حالت در انتظار تایید صاحب سالن ثبت شد و پس از تایید سالن، پیامک نهایی برایتان ارسال می‌شود.'
        }
        breadcrumbs={[
          { label: 'تایید نوبت', href: '/booking/confirm' },
          { label: 'رسید رزرو' },
        ]}
      />

      <Card padding="lg" className="max-w-2xl mx-auto rounded-3xl space-y-6">
        <div className="text-center space-y-2.5 pb-4 border-b border-[#CBD5E1]">
          <div
            className={`inline-flex items-center justify-center w-14 h-14 rounded-2xl mb-1 border ${
              isConfirmedBooking
                ? 'bg-[#ECFDF5] border-[#BBF7D0] text-[#10B981]'
                : 'bg-[#FFFBEB] border-[#FDE68A] text-[#D97706]'
            }`}
          >
            {isConfirmedBooking ? (
              <CalendarCheck className="w-7 h-7" />
            ) : (
              <Clock className="w-7 h-7" />
            )}
          </div>
          <div>
            <StatusBadge
              label={
                isConfirmedBooking
                  ? 'پرداخت موفق · تایید نهایی‌شده'
                  : 'پرداخت موفق · در انتظار تایید سالن'
              }
              tone={isConfirmedBooking ? 'success' : 'warning'}
            />
          </div>
          <h2 className="text-base sm:text-lg font-extrabold text-[#061138] pt-1">
            {isConfirmedBooking
              ? `نوبت شما در «${business?.name ?? 'سالن'}» تایید نهایی شد`
              : `نوبت شما در «${business?.name ?? 'سالن'}» ثبت شد (در انتظار تایید)`}
          </h2>
          <p className="text-xs text-[#475569] max-w-md mx-auto leading-relaxed">
            {isConfirmedBooking
              ? 'نوبت شما تایید نهایی شده و در زمان مقرر منتظر حضور شما هستیم.'
              : 'درخواست نوبت و رسید بیعانه به مدیر سالن ارسال شد؛ پس از تایید نوبت توسط صاحب سالن، وضعیت آن تکمیل و پیامک تایید نهایی برایتان ارسال می‌گردد.'}
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1] space-y-3 text-xs sm:text-sm">
          <div className="flex justify-between py-1.5 border-b border-[#CBD5E1]">
            <span className="text-[#475569]">مرکز زیبایی:</span>
            <span className="font-bold text-[#061138]">
              {business
                ? `${business.name} (${business.city})`
                : bookingDraft.businessSlug}
            </span>
          </div>
          <div className="flex justify-between gap-3 py-1.5 border-b border-[#CBD5E1]">
            <span className="text-[#475569] shrink-0">خدمات و متخصص:</span>
            <span className="font-bold text-[#061138] text-left">
              {selectedServicesSummary.combinedTitle || '—'} ·{' '}
              {resolvedSpecialistName}
            </span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-[#CBD5E1]">
            <span className="text-[#475569]">زمان مراجعه:</span>
            <span className="font-bold text-[#0057FF] tabular-nums">
              {bookingDraft.dateJalali} ساعت {bookingDraft.timeSlot}
            </span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-[#CBD5E1]">
            <span className="text-[#475569]">نام مراجع:</span>
            <span className="font-bold text-[#061138]">
              {bookingDraft.customerName}
            </span>
          </div>
          {latestAppointment?.discountCode &&
          (latestAppointment.discountAmountToman ?? 0) > 0 ? (
            <>
              <div className="flex justify-between py-1.5 border-b border-[#CBD5E1]">
                <span className="text-[#475569]">مبلغ اولیه خدمات:</span>
                <span className="font-semibold text-[#64748B] line-through tabular-nums">
                  {formatPriceToman(
                    latestAppointment.originalPriceToman ??
                      latestAppointment.priceToman +
                        (latestAppointment.discountAmountToman ?? 0)
                  )}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[#CBD5E1]">
                <span className="text-[#059669] font-bold">
                  کد تخفیف ({latestAppointment.discountCode}):
                </span>
                <span className="font-extrabold text-[#059669] tabular-nums">
                  -{formatPriceToman(latestAppointment.discountAmountToman!)}
                </span>
              </div>
            </>
          ) : null}
          <div className="flex justify-between py-1.5 border-b border-[#CBD5E1]">
            <span className="text-[#475569]">
              {latestAppointment?.discountCode
                ? 'مبلغ نهایی خدمات (پس از تخفیف):'
                : 'جمع کل خدمات:'}
            </span>
            <span className="font-bold text-[#061138] tabular-nums">
              {formatPriceToman(
                latestAppointment?.priceToman ??
                  selectedServicesSummary.totalPriceToman
              )}
            </span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-[#CBD5E1]">
            <span className="text-[#059669] font-bold">
              بیعانه پرداخت‌شده ({paymentMethodLabel}):
            </span>
            <span className="font-black text-[#059669] tabular-nums">
              {formatPriceToman(paidDepositToman)}
            </span>
          </div>
          <div className="flex justify-between pt-1">
            <span className="text-[#475569]">کد رهگیری تراکنش:</span>
            <span dir="ltr" className="font-mono font-bold text-[#0057FF]">
              {trackingCode}
            </span>
          </div>
        </div>

        {business ? (
          <div className="p-4 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
            <div className="space-y-1">
              <p className="font-extrabold text-[#061138]">
                شماره تماس مستقیم «{business.name}» (اختیاری)
              </p>
              <p className="text-[11px] text-[#475569] leading-relaxed">
                نوبت شما در سیستم ثبت شده است؛ در صورت تمایل برای هماهنگی یا اطمینان بیشتر می‌توانید با سالن تماس بگیرید:
              </p>
            </div>
            <a
              href={`tel:${cleanSalonPhone}`}
              className="px-4 py-2.5 rounded-full bg-[#0057FF] hover:bg-[#0044CC] text-white font-extrabold inline-flex items-center gap-2 shrink-0 shadow-xs transition-colors"
            >
              <span dir="ltr" className="font-mono text-xs">
                {business.phoneDisplay || business.ownerPhone}
              </span>
              <span>· تماس با سالن</span>
            </a>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link to="/me/appointments">
            <Button variant="primary" size="lg">
              <span>مشاهده در «نوبت‌های من»</span>
              <ArrowLeft className="w-4 h-4" />
            </Button>
          </Link>
          <Link to="/">
            <Button variant="outline" size="lg">
              بازگشت به صفحه اصلی
            </Button>
          </Link>
        </div>
      </Card>

      <BookingPendingApprovalModal
        isOpen={isPendingApprovalModalOpen && !isConfirmedBooking}
        businessName={
          latestAppointment?.businessName || business?.name || 'سالن زیبایی'
        }
        serviceTitle={
          latestAppointment?.serviceTitle ||
          selectedServicesSummary.combinedTitle ||
          'خدمات زیبایی'
        }
        dateJalali={
          latestAppointment?.dateJalali || bookingDraft.dateJalali || '—'
        }
        timeSlot={latestAppointment?.timeSlot || bookingDraft.timeSlot || '—'}
        referenceCode={latestAppointment?.referenceCode}
        onClose={() => setIsPendingApprovalModalOpen(false)}
        onViewAppointments={() => {
          setIsPendingApprovalModalOpen(false);
          navigate('/me/appointments');
        }}
      />
    </div>
  );
};

/** ۵. خلاصه حساب مشتری و کیف پول (/me) */
export const CustomerOverviewPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    dataMode,
    authUser,
    logoutUser,
    appointments,
    businesses,
    specialists,
    bookingDraft,
    favoriteBusinessIds,
    favoriteSpecialistIds,
    toggleFavoriteBusiness,
    toggleFavoriteSpecialist,
    paymentConfig,
    customerWalletBalanceToman,
    customerWalletTransactions,
    topUpCustomerWallet,
  } = usePrototypeData();

  const [isTopUpModalOpen, setIsTopUpModalOpen] = useState(false);
  const [topUpAmount, setTopUpAmount] = useState(200000);
  const [isConnectingZibalTopUp, setIsConnectingZibalTopUp] = useState(false);
  const [zibalTopUpRedirectUrl, setZibalTopUpRedirectUrl] = useState<{
    paymentUrl: string;
    trackId: string;
    amountToman: number;
  } | null>(null);
  const [walletNotice, setWalletNotice] = useState('');
  const [walletError, setWalletError] = useState('');

  // استعلام بازگشت از درگاه پرداخت زیبال برای شارژ کیف پول در صفحه پروفایل (/me?zibal_wallet=1)
  useEffect(() => {
    const isWalletCb = searchParams.get('zibal_wallet') === '1';
    const trackId = searchParams.get('trackId')?.trim();
    if (!isWalletCb || !trackId) return;

    let cancelled = false;
    const verifyTopUp = async () => {
      try {
        const res = await fetch('/api/v1/payments/zibal/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            trackId,
            merchantId:
              paymentConfig.zibalMerchantId ||
              paymentConfig.zarinpalMerchantId ||
              '',
          }),
        });
        const data = (await res.json()) as {
          verified?: boolean;
          alreadyVerified?: boolean;
          refNumber?: string;
          orderMeta?: {
            amountToman?: number;
            customerPhone?: string;
            customerName?: string;
          } | null;
        };
        if (cancelled) return;

        const cleaned = new URLSearchParams(searchParams);
        cleaned.delete('zibal_wallet');
        cleaned.delete('trackId');
        cleaned.delete('success');
        cleaned.delete('status');
        cleaned.delete('orderId');
        setSearchParams(cleaned, { replace: true });

        const isPaid = Boolean(data?.verified);
        if (!isPaid) {
          setWalletError(
            `پرداخت شارژ کیف پول در درگاه زیبال لغو شد یا ناموفق بود (کد رهگیری: ${trackId}).`
          );
          return;
        }

        if (data?.alreadyVerified) {
          return;
        }

        let resolvedAmount =
          data?.orderMeta?.amountToman && data.orderMeta.amountToman > 0
            ? data.orderMeta.amountToman
            : topUpAmount;
        let targetPhone = data?.orderMeta?.customerPhone || '';
        let targetName = data?.orderMeta?.customerName || '';
        try {
          const raw = window.localStorage.getItem(
            'timeto_pending_zibal_wallet_v1'
          );
          if (raw) {
            const parsed = JSON.parse(raw) as {
              amountToman?: number;
              customerPhone?: string;
              customerName?: string;
            };
            if (parsed?.amountToman && parsed.amountToman > 0) {
              resolvedAmount = parsed.amountToman;
            }
            if (!targetPhone && parsed?.customerPhone) {
              targetPhone = parsed.customerPhone;
            }
            if (!targetName && parsed?.customerName) {
              targetName = parsed.customerName;
            }
            window.localStorage.removeItem('timeto_pending_zibal_wallet_v1');
          }
        } catch {
          // ignore
        }

        const refCode = data?.refNumber || `ZBL-${trackId}`;
        topUpCustomerWallet(
          resolvedAmount,
          refCode,
          targetPhone || authUser?.phone,
          targetName || authUser?.fullName
        );
        setZibalTopUpRedirectUrl(null);
        setWalletNotice(
          `کیف پول شما از طریق درگاه زیبال به مبلغ ${formatPriceToman(resolvedAmount)} با موفقیت شارژ شد (کد رهگیری: ${refCode}).`
        );
      } catch {
        if (!cancelled) {
          setWalletError('خطا در استعلام تاییدیه پرداخت از درگاه زیبال.');
        }
      }
    };

    void verifyTopUp();
    return () => {
      cancelled = true;
    };
  }, [searchParams]);

  const handleRequestZibalWalletTopUp = async () => {
    setIsConnectingZibalTopUp(true);
    setWalletError('');
    if (dataMode === 'mock') {
      const refCode = `ZBL-TOPUP-${Math.floor(100000 + Math.random() * 900000)}`;
      topUpCustomerWallet(
        topUpAmount,
        refCode,
        authUser?.phone || '',
        authUser?.fullName || ''
      );
      setWalletNotice(
        `کیف پول شما به مبلغ ${formatPriceToman(topUpAmount)} با موفقیت شارژ شد (کد رهگیری: ${refCode}).`
      );
      setIsTopUpModalOpen(false);
      setIsConnectingZibalTopUp(false);
      return;
    }
    try {
      const orderId = `ZBL-WL-${Date.now()}`;
      try {
        window.localStorage.setItem(
          'timeto_pending_zibal_wallet_v1',
          JSON.stringify({
            orderId,
            amountToman: topUpAmount,
            customerPhone: authUser?.phone || '',
            customerName: authUser?.fullName || '',
            returnPath: '/me',
            createdAt: Date.now(),
          })
        );
      } catch {
        // ignore
      }

      const callbackUrl = `${window.location.origin}/me?zibal_wallet=1&orderId=${encodeURIComponent(orderId)}`;
      const res = await fetch('/api/v1/payments/zibal/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          merchantId:
            paymentConfig.zibalMerchantId ||
            paymentConfig.zarinpalMerchantId ||
            '',
          purpose: 'wallet_topup',
          amountToman: topUpAmount,
          description: `شارژ کیف پول مشتری در تایم تو (${formatPriceToman(topUpAmount)})`,
          orderId,
          callbackUrl,
          mobile: authUser?.phone || '',
          customerPhone: authUser?.phone || '',
          customerName: authUser?.fullName || '',
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        trackId?: string | null;
        paymentUrl?: string | null;
        message?: string;
      };

      if (!res.ok || !data?.paymentUrl || !data?.trackId) {
        setWalletError(
          data?.message || 'خطا در اتصال به درگاه پرداخت اینترنتی زیبال.'
        );
        return;
      }

      const isEmbeddedInIframe = (() => {
        try {
          return window.self !== window.top;
        } catch {
          return true;
        }
      })();

      if (!isEmbeddedInIframe) {
        window.location.href = data.paymentUrl;
        return;
      }

      setIsTopUpModalOpen(false);
      setZibalTopUpRedirectUrl({
        paymentUrl: data.paymentUrl,
        trackId: String(data.trackId),
        amountToman: topUpAmount,
      });
    } catch {
      setWalletError('خطا در برقراری ارتباط با درگاه زیبال.');
    } finally {
      setIsConnectingZibalTopUp(false);
    }
  };

  const myAppointments = appointments.filter((a) =>
    isAppointmentOwnedByCustomer(a, authUser, bookingDraft)
  );

  const upcomingCount = myAppointments.filter(
    (a) =>
      a.status === AppointmentStatus.Confirmed ||
      a.status === AppointmentStatus.Pending
  ).length;
  const completedCount = myAppointments.filter(
    (a) => a.status === AppointmentStatus.Completed
  ).length;
  const loyaltyPoints = myAppointments.length * 150;

  const favoriteBusinesses = businesses.filter((b) =>
    favoriteBusinessIds.includes(b.id)
  );
  const favoriteSpecialists = specialists.filter((sp) =>
    favoriteSpecialistIds.includes(sp.id)
  );
  const totalFavoritesCount =
    favoriteBusinesses.length + favoriteSpecialists.length;

  const displayName = authUser?.fullName?.trim() || 'کاربر تایم تو';
  const displayPhoneCity = authUser
    ? `${toPersianDigits(authUser.phone)} · ${authUser.defaultCity || 'اصفهان'}`
    : 'برای مشاهده و مدیریت نوبت‌ها وارد حساب خود شوید';

  return (
    <div className="space-y-5">
      {/* هدر پروفایل مشتری با آواتار، دکمه ویرایش و دکمه خروج */}
      <Card className="rounded-[28px] p-5 sm:p-7 border border-[#CBD5E1] bg-white">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-7 flex flex-col sm:flex-row items-center sm:items-start text-center sm:text-right gap-4">
            <Avatar
              name={displayName}
              imageUrl={authUser?.avatarUrl || undefined}
              showPhoto={Boolean(authUser?.avatarUrl)}
              size="xl"
              tone="rose"
            />
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E0ECFF] text-[#0057FF] text-[11px] font-bold">
                <Award className="w-3.5 h-3.5 text-[#0057FF]" />
                <span>
                  {completedCount > 0 ? 'عضو باشگاه مشتریان' : 'حساب کاربری فعال'}
                </span>
              </span>
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#061138]">
                {displayName}
              </h1>
              <p className="text-xs text-[#64748B] tabular-nums">
                {displayPhoneCity}
              </p>
              <div className="pt-1.5 flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <Link to="/me?cat=all">
                  <Button variant="primary" size="sm">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>رزرو نوبت</span>
                  </Button>
                </Link>
                <Link to="/me/profile">
                  <Button variant="outline" size="sm">
                    ویرایش نام و شماره
                  </Button>
                </Link>
                {authUser ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      navigate('/', { replace: true });
                      void logoutUser();
                    }}
                    className="text-[#DC2626] border-[#FECACA] hover:bg-[#FEF2F2]"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>خروج از حساب</span>
                  </Button>
                ) : null}
              </div>
            </div>
          </div>

          {/* کارت ۲ ستونی امتیاز و نوبت‌ها */}
          <div className="lg:col-span-5 rounded-2xl bg-[#F3F6FC] border border-[#CBD5E1] p-4 grid grid-cols-2 gap-3 text-center">
            <div className="border-l border-[#CBD5E1] pl-3 space-y-0.5">
              <span className="text-[11px] font-bold text-[#0057FF] block">
                امتیاز وفاداری
              </span>
              <p className="text-2xl font-extrabold text-[#0057FF] tabular-nums">
                {toPersianDigits(loyaltyPoints)}
              </p>
            </div>

            <div className="space-y-0.5">
              <span className="text-[11px] font-bold text-[#64748B] block">
                نوبت‌های انجام‌شده
              </span>
              <p className="text-2xl font-extrabold text-[#061138] tabular-nums">
                {toPersianDigits(completedCount)}
              </p>
            </div>
          </div>
        </div>
      </Card>

      {/* گزینه ثبت سالن زیبایی یا فعالیت به عنوان متخصص مستقل ویژه کاربران عادی */}
      <BecomeProviderCard />

      {/* بخش کیف پول اختصاصی مشتری (شارژ، پرداخت رزرو و ذخیره اعتبار بازگشت بیعانه لغو نوبت) */}
      <Card className="rounded-[28px] p-5 sm:p-6 border border-[#CBD5E1] bg-gradient-to-br from-[#061138] via-[#0B1E5B] to-[#0057FF] text-white space-y-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#00E5FF]">
              <Wallet className="w-4 h-4" />
              <span>کیف پول و اعتبار رزرو شما در تایم تو</span>
            </span>
            <p className="text-2xl sm:text-3xl font-black text-white tabular-nums">
              {formatPriceToman(customerWalletBalanceToman)}
            </p>
            <p className="text-xs text-slate-200 leading-relaxed">
              قابل استفاده برای پرداخت آنی بیعانه رزروهای بعدی در تمام سالن‌های تایم تو · در صورت لغو نوبت مطابق قوانین سالن، بیعانه به صورت خودکار به عنوان اعتبار دائمی در این کیف پول ذخیره می‌شود.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setWalletError('');
                setIsTopUpModalOpen(true);
              }}
              className="px-4 py-2.5 rounded-2xl bg-[#00E5FF] hover:bg-[#33ECFF] text-[#061138] font-black text-xs inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>شارژ کیف پول (زیبال)</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/10 border border-white/15 px-3.5 py-2.5 text-[11px] text-slate-200">
          <span>
            موجودی کیف پول روی شماره موبایل شما ذخیره می‌شود و بدون تاریخ انقضا برای رزروهای بعدی قابل استفاده است. در موارد خاص جهت پیگیری استرداد بانکی با پشتیبانی در ارتباط باشید.
          </span>
          <Link
            to="/help"
            className="font-extrabold text-[#00E5FF] hover:underline shrink-0"
          >
            تماس با پشتیبانی
          </Link>
        </div>

        {walletNotice ? (
          <div className="p-3 rounded-2xl bg-white/15 border border-[#00E5FF]/50 text-xs font-bold text-[#00E5FF]">
            {walletNotice}
          </div>
        ) : null}

        {zibalTopUpRedirectUrl ? (
          <div className="p-4 rounded-2xl bg-white/15 border border-[#00E5FF] space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-extrabold text-[#00E5FF]">
                درگاه شاپرک زیبال (کد رهگیری: {zibalTopUpRedirectUrl.trackId}) آماده پرداخت است
              </span>
              <span className="font-black text-white tabular-nums">
                {formatPriceToman(zibalTopUpRedirectUrl.amountToman)}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={zibalTopUpRedirectUrl.paymentUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#00E5FF] text-[#061138] font-black text-xs"
              >
                <span>ورود مستقیم به درگاه پرداخت زیبال</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={() => {
                  const nextParams = new URLSearchParams(searchParams);
                  nextParams.set('zibal_wallet', '1');
                  nextParams.set('trackId', zibalTopUpRedirectUrl.trackId);
                  setSearchParams(nextParams);
                }}
                className="px-3 py-2 rounded-xl bg-white/20 hover:bg-white/30 text-white font-extrabold text-xs cursor-pointer"
              >
                پرداخت را انجام دادم (بررسی وضعیت)
              </button>
            </div>
          </div>
        ) : null}

        {customerWalletTransactions.length > 0 ? (
          <div className="pt-3 border-t border-white/15 space-y-2">
            <span className="text-xs font-extrabold text-[#00E5FF] block">
              گردش حساب و تراکنش‌های اخیر کیف پول:
            </span>
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {customerWalletTransactions.slice(0, 8).map((tx) => {
                const isCredit =
                  tx.type === 'TOPUP' || tx.type === 'REFUND_CANCEL';
                return (
                  <div
                    key={tx.id}
                    className="p-3 rounded-2xl bg-white/10 border border-white/15 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="space-y-0.5">
                      <p className="font-bold text-white">{tx.description}</p>
                      <p className="text-[11px] text-slate-300 tabular-nums">
                        {tx.createdAtJalali}
                        {tx.trackingCode ? ` · کد پیگیری: ${tx.trackingCode}` : ''}
                      </p>
                    </div>
                    <span
                      className={`font-black tabular-nums px-2.5 py-1 rounded-xl ${
                        isCredit
                          ? 'bg-[#10B981]/25 text-[#6EE7B7]'
                          : 'bg-white/15 text-amber-200'
                      }`}
                    >
                      {isCredit ? '+' : '-'}
                      {formatPriceToman(Math.abs(tx.amountToman))}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}
      </Card>

      {/* آیتم کوچک نصب اپ در پروفایل (اگر قبلاً نصب شده باشد خودکار مخفی است) */}
      <PWAProfileInstallRow variant="card" />

      {dataMode === 'real' && !authUser ? (
        <Card className="rounded-3xl flex flex-wrap items-center justify-between gap-4 bg-[#FFFBEB] border-[#FDE68A]">
          <div className="space-y-1">
            <p className="text-sm font-bold text-[#92400E]">
              شما هنوز وارد حساب کاربری خود نشده‌اید
            </p>
            <p className="text-xs text-[#F59E0B]">
              برای مشاهده نوبت‌های ثبت‌شده و مدیریت پروفایل، با شماره موبایل خود
              وارد شوید.
            </p>
          </div>
          <Link to="/login">
            <Button variant="primary" size="sm">
              ورود با شماره موبایل
            </Button>
          </Link>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <Card className="rounded-3xl space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold text-[#6B6480]">نوبت‌های پیش‌رو</h2>
            <StatusBadge label="فعال" tone="primary" />
          </div>
          <p className="text-2xl font-extrabold text-[#8B5CF6] tabular-nums">
            {toPersianDigits(upcomingCount)} نوبت ثبت‌شده
          </p>
          <Link
            to="/me/appointments"
            className="inline-flex items-center gap-1 text-xs font-bold text-[#8B5CF6] hover:underline pt-1"
          >
            <span>مشاهده و مدیریت نوبت‌ها</span>
            <ArrowLeft className="w-3.5 h-3.5" />
          </Link>
        </Card>

        <Card className="rounded-3xl space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold text-[#6B6480]">
              علاقه‌مندی‌های من
            </h2>
            <StatusBadge label="ذخیره در پروفایل" tone="accent" />
          </div>
          <p className="text-2xl font-extrabold text-[#1E1B2E] tabular-nums">
            {toPersianDigits(favoriteBusinesses.length)} سالن ·{' '}
            {toPersianDigits(favoriteSpecialists.length)} متخصص
          </p>
          <Link
            to="/me/favorites"
            className="inline-flex items-center gap-1 text-xs font-bold text-[#8B5CF6] hover:underline pt-1"
          >
            <span>مشاهده سالن‌ها و متخصصان منتخب</span>
            <ArrowLeft className="w-3.5 h-3.5" />
          </Link>
        </Card>

        <Card className="rounded-3xl space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold text-[#6B6480]">مشخصات کاربری</h2>
            <UserCheck className="w-4 h-4 text-[#8B5CF6]" />
          </div>
          <p className="text-sm font-extrabold text-[#1E1B2E]">{displayName}</p>
          <p className="text-xs text-[#6B6480] tabular-nums">
            {displayPhoneCity}
          </p>
          <Link
            to="/me/profile"
            className="inline-flex items-center gap-1 text-xs font-bold text-[#8B5CF6] hover:underline pt-1"
          >
            <span>ویرایش اطلاعات کاربری</span>
            <ArrowLeft className="w-3.5 h-3.5" />
          </Link>
        </Card>
      </div>

      {/* بخش نمایش سریع علاقه‌مندی‌ها در پروفایل شخصی */}
      {totalFavoritesCount > 0 ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-extrabold text-[#1E1B2E]">
                سالن‌ها و متخصصان ذخیره‌شده در پروفایل شما
              </h2>
              <p className="text-xs text-[#6B6480] mt-0.5">
                دسترسی سریع به مراکز و متخصصانی که نشان کرده‌اید
              </p>
            </div>
            <Link
              to="/me/favorites"
              className="text-xs font-bold text-[#8B5CF6] hover:underline"
            >
              مدیریت همه ({toPersianDigits(totalFavoritesCount)}) ←
            </Link>
          </div>

          {favoriteBusinesses.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {favoriteBusinesses.slice(0, 3).map((biz) => (
                <BusinessCard
                  key={biz.id}
                  business={biz}
                  isFavorite={true}
                  onToggleFavorite={toggleFavoriteBusiness}
                />
              ))}
            </div>
          ) : null}

          {favoriteSpecialists.length > 0 ? (
            <div className="flex overflow-x-auto snap-x snap-mandatory gap-4 pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 sm:grid sm:grid-cols-2 lg:grid-cols-4 no-scrollbar">
              {favoriteSpecialists.slice(0, 4).map((sp) => (
                <div
                  key={sp.id}
                  className="w-[220px] sm:w-auto shrink-0 snap-start"
                >
                  <ProfessionalCard
                    specialist={sp}
                    isFavorite={true}
                    onToggleFavorite={toggleFavoriteSpecialist}
                  />
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-[#1E1B2E]">
            نوبت‌های پیش‌رو و اخیر شما
          </h2>
          <Link
            to="/me/appointments"
            className="text-xs font-bold text-[#8B5CF6] hover:underline"
          >
            مشاهده همه نوبت‌ها ←
          </Link>
        </div>
        {myAppointments.length === 0 ? (
          <EmptyState
            title="هنوز نوبتی برای شما ثبت نشده است"
            description="از بخش جست‌وجوی سالن‌ها می‌توانید اولین نوبت خود را به صورت آنلاین رزرو کنید."
          />
        ) : (
          <div className="space-y-3">
            {myAppointments.slice(0, 3).map((apt) => (
              <AppointmentCard key={apt.id} appointment={apt} />
            ))}
          </div>
        )}
      </div>

      {/* مودال شارژ کیف پول در پروفایل از طریق درگاه زیبال */}
      <Modal
        isOpen={isTopUpModalOpen}
        onClose={() => setIsTopUpModalOpen(false)}
        title="افزایش موجودی کیف پول (درگاه پرداخت اینترنتی زیبال)"
      >
        <div className="space-y-4 text-xs">
          {walletError ? (
            <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] font-bold">
              {walletError}
            </div>
          ) : null}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[100000, 200000, 500000, 1000000].map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setTopUpAmount(amt)}
                className={`py-2 px-3 rounded-xl font-bold border tabular-nums transition-all ${
                  topUpAmount === amt
                    ? 'bg-[#0057FF] text-white border-[#0057FF]'
                    : 'bg-[#F8FAFC] text-[#061138] border-[#CBD5E1]'
                }`}
              >
                {formatPriceToman(amt)}
              </button>
            ))}
          </div>
          <FormField id="wallet-topup-input" label="یا مبلغ دلخواه (تومان)">
            <Input
              id="wallet-topup-input"
              dir="ltr"
              type="number"
              value={String(topUpAmount)}
              onChange={(e) =>
                setTopUpAmount(Math.max(10000, Number(e.target.value) || 0))
              }
            />
          </FormField>
          <div className="p-3 rounded-xl bg-[#FFFBEB] border border-[#F59E0B] text-[#92400E] text-[11px] font-bold leading-relaxed">
            ⚠️ توجه: پیش از ورود به درگاه پرداخت زیبال، لطفاً فیلترشکن (VPN) خود را خاموش کنید تا صفحه شاپرک بدون خطا باز شود.
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[#CBD5E1]">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsTopUpModalOpen(false)}
            >
              انصراف
            </Button>
            <Button
              type="button"
              variant="primary"
              isLoading={isConnectingZibalTopUp}
              onClick={handleRequestZibalWalletTopUp}
            >
              <CreditCard className="w-4 h-4" />
              <span>ورود به درگاه زیبال و شارژ ({formatPriceToman(topUpAmount)})</span>
            </Button>
          </div>
        </div>
      </Modal>

    </div>
  );
};

/** ۶. نوبت‌های من (/me/appointments) */
export const CustomerAppointmentsPage: React.FC = () => {
  const {
    authUser,
    appointments,
    businesses,
    bookingDraft,
    updateAppointmentStatus,
    customerWalletBalanceToman,
    syncAdminLiveNow,
    dataMode,
  } = usePrototypeData();
  const [activeTab, setActiveTab] = useState('upcoming');
  const [selectedApt, setSelectedApt] = useState<AppointmentItem | null>(null);
  const [cancelTarget, setCancelTarget] = useState<AppointmentItem | null>(
    null
  );
  const [simulateLateCancel, setSimulateLateCancel] = useState(false);
  const [cancelRefundNotice, setCancelRefundNotice] = useState('');

  useEffect(() => {
    if (dataMode === 'real') {
      void syncAdminLiveNow();
    }
  }, [dataMode]);

  const myAppointments = appointments.filter((a) =>
    isAppointmentOwnedByCustomer(a, authUser, bookingDraft)
  );

  const upcomingList = myAppointments
    .filter(
      (a) =>
        a.status === AppointmentStatus.Confirmed ||
        a.status === AppointmentStatus.Pending
    )
    .sort((a, b) => {
      const dateCmp = normalizeJalaliDateKey(a.dateJalali).localeCompare(
        normalizeJalaliDateKey(b.dateJalali)
      );
      if (dateCmp !== 0) return dateCmp;
      return parseTimeToMinutes(a.timeSlot) - parseTimeToMinutes(b.timeSlot);
    });
  const historyList = myAppointments
    .filter(
      (a) =>
        a.status === AppointmentStatus.Completed ||
        a.status === AppointmentStatus.Cancelled ||
        a.status === AppointmentStatus.NoShow
    )
    .sort((a, b) => {
      const dateCmp = normalizeJalaliDateKey(b.dateJalali).localeCompare(
        normalizeJalaliDateKey(a.dateJalali)
      );
      if (dateCmp !== 0) return dateCmp;
      return parseTimeToMinutes(b.timeSlot) - parseTimeToMinutes(a.timeSlot);
    });

  const displayed = activeTab === 'upcoming' ? upcomingList : historyList;

  return (
    <div className="space-y-5">
      <PageHeader
        kicker="حساب کاربری · مدیریت نوبت‌ها و استرداد بیعانه"
        title="نوبت‌های من"
        subtitle="مشاهده جزئیات نوبت‌های پیش‌رو، قوانین کنسلی سالن و بازگشت خودکار بیعانه به کیف پول"
        breadcrumbs={[
          { label: 'حساب کاربری من', href: '/me' },
          { label: 'نوبت‌های من' },
        ]}
      />

      {cancelRefundNotice ? (
        <div className="p-4 rounded-2xl bg-[#ECFDF5] border border-[#6EE7B7] flex flex-wrap items-center justify-between gap-3 text-xs text-[#065F46]">
          <div className="space-y-0.5">
            <p className="font-extrabold">{cancelRefundNotice}</p>
            <p className="text-[11px]">
              موجودی فعلی کیف پول شما:{' '}
              <strong className="tabular-nums">
                {formatPriceToman(customerWalletBalanceToman)}
              </strong>
            </p>
          </div>
          <Link to="/me">
            <Button variant="primary" size="sm">
              مشاهده اعتبار کیف پول
            </Button>
          </Link>
        </div>
      ) : null}

      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          {
            id: 'upcoming',
            label: 'نوبت‌های پیش‌رو',
            count: upcomingList.length,
          },
          {
            id: 'history',
            label: 'نوبت‌های گذشته و لغوشده',
            count: historyList.length,
          },
        ]}
      />

      {displayed.length === 0 ? (
        <EmptyState
          title="نوبتی در این بخش وجود ندارد"
          description="می‌توانید از صفحه جست‌وجوی سالن‌ها نوبت جدیدی رزرو کنید."
        />
      ) : (
        <div className="space-y-3">
          {displayed.map((apt) => (
            <AppointmentCard
              key={apt.id}
              appointment={apt}
              onViewDetails={(item) => setSelectedApt(item)}
              onCancelDemo={
                activeTab === 'upcoming'
                  ? (item) => {
                      setSimulateLateCancel(false);
                      setCancelTarget(item);
                    }
                  : undefined
              }
            />
          ))}
        </div>
      )}

      <Modal
        isOpen={Boolean(selectedApt)}
        onClose={() => setSelectedApt(null)}
        title="جزئیات نوبت و شماره تماس سالن"
      >
        {selectedApt ? (
          <div className="space-y-3 text-xs">
            <div className="flex justify-between py-1.5 border-b border-[#E6E0F5]">
              <span className="text-[#6B6480]">مرکز زیبایی:</span>
              <span className="font-bold text-[#1E1B2E]">
                {selectedApt.businessName}
              </span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-[#E6E0F5]">
              <span className="text-[#6B6480]">خدمت:</span>
              <span className="font-bold text-[#1E1B2E]">
                {selectedApt.serviceTitle}
              </span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-[#E6E0F5]">
              <span className="text-[#6B6480]">متخصص:</span>
              <span className="font-bold">{selectedApt.specialistName}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-[#E6E0F5]">
              <span className="text-[#6B6480]">تاریخ و ساعت:</span>
              <span className="font-bold tabular-nums">
                {selectedApt.dateJalali} ساعت {selectedApt.timeSlot}
              </span>
            </div>
            {selectedApt.discountCode && (selectedApt.discountAmountToman ?? 0) > 0 ? (
              <div className="flex justify-between py-1.5 border-b border-[#E6E0F5]">
                <span className="text-[#059669] font-bold">
                  کد تخفیف ({selectedApt.discountCode}):
                </span>
                <span className="font-extrabold text-[#059669] tabular-nums">
                  -{formatPriceToman(selectedApt.discountAmountToman!)}
                </span>
              </div>
            ) : null}
            <div className="flex justify-between py-1.5 border-b border-[#E6E0F5]">
              <span className="text-[#6B6480]">
                {selectedApt.discountCode ? 'مبلغ نهایی خدمت:' : 'مبلغ کل خدمت:'}
              </span>
              <span className="font-bold text-[#8B5CF6] tabular-nums">
                {formatPriceToman(selectedApt.priceToman)}
              </span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-[#E6E0F5]">
              <span className="text-[#059669] font-bold">بیعانه پرداخت‌شده:</span>
              <span className="font-extrabold text-[#059669] tabular-nums">
                {formatPriceToman(
                  selectedApt.depositPaidToman ??
                    Math.round((selectedApt.priceToman * 30) / 100)
                )}
              </span>
            </div>
            {selectedApt.refundedToWalletToman ? (
              <div className="flex justify-between py-1.5 border-b border-[#E6E0F5]">
                <span className="text-[#0057FF] font-bold">
                  مبلغ مستردشده به کیف پول:
                </span>
                <span className="font-extrabold text-[#0057FF] tabular-nums">
                  {formatPriceToman(selectedApt.refundedToWalletToman)}
                </span>
              </div>
            ) : null}
            {(() => {
              const matchedBiz = businesses.find(
                (b) =>
                  b.id === selectedApt.businessId ||
                  b.slug === selectedApt.businessSlug ||
                  b.name === selectedApt.businessName
              );
              const rawPhone =
                matchedBiz?.phoneDisplay || matchedBiz?.ownerPhone || '';
              if (!rawPhone) return null;
              const dialPhone = rawPhone
                .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
                .replace(/[^\d+]/g, '');
              return (
                <div className="p-3 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-between gap-2 pt-2">
                  <span className="font-bold text-[#061138]">
                    تلفن هماهنگی سالن (اختیاری):
                  </span>
                  <a
                    href={`tel:${dialPhone}`}
                    className="px-3.5 py-1.5 rounded-full bg-[#0057FF] text-white font-extrabold inline-flex items-center gap-1.5"
                  >
                    <span dir="ltr" className="font-mono">
                      {rawPhone}
                    </span>
                    <span>· تماس</span>
                  </a>
                </div>
              );
            })()}
          </div>
        ) : null}
      </Modal>

      {/* مودال هوشمند لغو نوبت با محاسبه قانون کنسلی کارفرما و بازگشت خودکار بیعانه به کیف پول */}
      <Modal
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="لغو نوبت و بازگشت بیعانه به کیف پول"
      >
        {cancelTarget
          ? (() => {
              const matchedBiz = businesses.find(
                (b) =>
                  b.id === cancelTarget.businessId ||
                  b.slug === cancelTarget.businessSlug ||
                  b.name === cancelTarget.businessName
              );
              const cancelPolicy = formatAppointmentCancellationPolicySummary(
                matchedBiz?.cancellationDeadlineHours,
                matchedBiz?.lateCancellationPenaltyPercent
              );
              const deadlineHours = cancelPolicy.deadlineHours;
              const penaltyPercent = cancelPolicy.latePenaltyPercent;
              const depositPercent = normalizeDepositPercent(
                matchedBiz?.depositPercent
              );
              const paidDeposit =
                cancelTarget.depositPaidToman &&
                cancelTarget.depositPaidToman > 0
                  ? cancelTarget.depositPaidToman
                  : Math.round(
                      (cancelTarget.priceToman * depositPercent) / 100
                    );
              const calculatedRefund = simulateLateCancel
                ? Math.max(
                    0,
                    Math.round((paidDeposit * (100 - penaltyPercent)) / 100)
                  )
                : paidDeposit;

              return (
                <div className="space-y-4 text-xs">
                  <p className="text-[#061138] font-bold leading-relaxed">
                    آیا از لغو نوبت خدمت «{cancelTarget.serviceTitle}» در «
                    {cancelTarget.businessName}» ({cancelTarget.dateJalali}{' '}
                    ساعت {cancelTarget.timeSlot}) اطمینان دارید؟
                  </p>

                  <div className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[#475569]">
                        مهلت لغو مجاز تعیین‌شده توسط کارفرما:
                      </span>
                      <span className="font-extrabold text-[#061138]">
                        تا {toPersianDigits(deadlineHours)} ساعت قبل از نوبت
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#475569]">
                        بیعانه پرداخت‌شده شما:
                      </span>
                      <span className="font-extrabold text-[#061138] tabular-nums">
                        {formatPriceToman(paidDeposit)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-[#CBD5E1]">
                      <span className="font-extrabold text-[#059669]">
                        مبلغ بازگشتی به اعتبار کیف پول (برای رزروهای بعدی):
                      </span>
                      <span className="text-sm font-black text-[#059669] tabular-nums">
                        {formatPriceToman(calculatedRefund)}
                      </span>
                    </div>
                  </div>

                  {/* سوییچ تست حالت لغو در مهلت مجاز یا لغو دیرهنگام */}
                  <div className="p-3 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] space-y-2">
                    <span className="font-extrabold text-[#061138] block">
                      شبیه‌سازی زمان لغو نسبت به نوبت:
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setSimulateLateCancel(false)}
                        className={`p-2.5 rounded-xl border font-bold text-right transition-all ${
                          !simulateLateCancel
                            ? 'bg-[#0057FF] text-white border-[#0057FF]'
                            : 'bg-white text-[#061138] border-[#CBD5E1]'
                        }`}
                      >
                        ✅ لغو در مهلت مجاز (بیش از {toPersianDigits(deadlineHours)} ساعت مانده · بازگشت ۱۰۰٪)
                      </button>
                      <button
                        type="button"
                        onClick={() => setSimulateLateCancel(true)}
                        className={`p-2.5 rounded-xl border font-bold text-right transition-all ${
                          simulateLateCancel
                            ? 'bg-[#F59E0B] text-white border-[#F59E0B]'
                            : 'bg-white text-[#061138] border-[#CBD5E1]'
                        }`}
                      >
                        ⏰ لغو دیرهنگام ({cancelPolicy.lateCancelShortLabel})
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#CBD5E1]">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setCancelTarget(null)}
                    >
                      انصراف
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      onClick={() => {
                        updateAppointmentStatus(
                          cancelTarget.id,
                          AppointmentStatus.Cancelled,
                          'CUSTOMER',
                          calculatedRefund
                        );
                        setCancelRefundNotice(
                          `نوبت شما لغو شد و مبلغ ${formatPriceToman(calculatedRefund)} بابت استرداد بیعانه به کیف پول شما واریز گردید.`
                        );
                        setCancelTarget(null);
                      }}
                    >
                      تایید لغو نوبت و واریز به کیف پول
                    </Button>
                  </div>
                </div>
              );
            })()
          : null}
      </Modal>
    </div>
  );
};

/** ۷. سالن‌ها و متخصصان منتخب (/me/favorites) */
export const CustomerFavoritesPage: React.FC = () => {
  const {
    businesses,
    specialists,
    favoriteBusinessIds,
    favoriteSpecialistIds,
    toggleFavoriteBusiness,
    toggleFavoriteSpecialist,
  } = usePrototypeData();
  const [activeTab, setActiveTab] = useState<'all' | 'salons' | 'specialists'>(
    'all'
  );

  const favoriteBusinesses = businesses.filter((b) =>
    favoriteBusinessIds.includes(b.id)
  );
  const favoriteSpecialists = specialists.filter((sp) =>
    favoriteSpecialistIds.includes(sp.id)
  );

  const totalCount = favoriteBusinesses.length + favoriteSpecialists.length;

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="حساب کاربری · علاقه‌مندی‌ها"
        title="سالن‌ها و متخصصان منتخب من"
        subtitle="مراکز زیبایی و متخصصانی که نشان کرده‌اید در پروفایل شخصی شما ذخیره شده‌اند تا سریع‌تر رزرو کنید."
        breadcrumbs={[
          { label: 'حساب کاربری من', href: '/me' },
          { label: 'علاقه‌مندی‌ها' },
        ]}
      />

      <Tabs
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as 'all' | 'salons' | 'specialists')}
        tabs={[
          {
            id: 'all',
            label: 'همه علاقه‌مندی‌ها',
            count: totalCount,
          },
          {
            id: 'salons',
            label: 'سالن‌های زیبایی',
            count: favoriteBusinesses.length,
          },
          {
            id: 'specialists',
            label: 'متخصصان منتخب',
            count: favoriteSpecialists.length,
          },
        ]}
      />

      {totalCount === 0 ? (
        <EmptyState
          title="هنوز هیچ سالن یا متخصصی را به علاقه‌مندی‌ها اضافه نکرده‌اید"
          description="در صفحه اصلی، جست‌وجو یا پروفایل سالن‌ها و متخصصان روی آیکون قلب کلیک کنید تا در پروفایل شما ذخیره شوند."
          actionLabel="مشاهده سالن‌ها و متخصصان اصفهان"
          onAction={() => {
            window.location.href = '/me?cat=all';
          }}
        />
      ) : (
        <div className="space-y-8">
          {(activeTab === 'all' || activeTab === 'salons') && (
            <div className="space-y-4">
              {activeTab === 'all' ? (
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-extrabold text-[#1E1B2E]">
                    سالن‌ها و مراکز زیبایی ذخیره‌شده (
                    {toPersianDigits(favoriteBusinesses.length)})
                  </h2>
                </div>
              ) : null}

              {favoriteBusinesses.length === 0 ? (
                <EmptyState
                  title="سالنی در لیست علاقه‌مندی‌های شما نیست"
                  description="می‌توانید از بخش جست‌وجو سالن‌های مورد نظر خود را نشان کنید."
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {favoriteBusinesses.map((biz) => (
                    <BusinessCard
                      key={biz.id}
                      business={biz}
                      isFavorite={true}
                      onToggleFavorite={toggleFavoriteBusiness}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {(activeTab === 'all' || activeTab === 'specialists') && (
            <div className="space-y-4">
              {activeTab === 'all' ? (
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-extrabold text-[#1E1B2E]">
                    متخصصان منتخب من (
                    {toPersianDigits(favoriteSpecialists.length)})
                  </h2>
                </div>
              ) : null}

              {favoriteSpecialists.length === 0 ? (
                <EmptyState
                  title="متخصصی در لیست علاقه‌مندی‌های شما نیست"
                  description="روی آیکون قلب در کارت متخصصان کلیک کنید تا در پروفایل شما ذخیره شوند."
                />
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  {favoriteSpecialists.map((sp) => (
                    <ProfessionalCard
                      key={sp.id}
                      specialist={sp}
                      isFavorite={true}
                      onToggleFavorite={toggleFavoriteSpecialist}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

/** ۸. ویرایش پروفایل مشتری (/me/profile) */
export const CustomerProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const {
    authUser,
    logoutUser,
    updateCustomerProfile,
    setAccountPassword,
    showToast,
  } = usePrototypeData();
  const [name, setName] = useState(authUser?.fullName ?? '');
  const [phone, setPhone] = useState(authUser?.phone ?? '');
  const [city, setCity] = useState(authUser?.defaultCity ?? 'اصفهان');
  const [avatarUrl, setAvatarUrl] = useState(authUser?.avatarUrl ?? '');
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const avatarInputRef = React.useRef<HTMLInputElement | null>(null);
  const [smsReminder, setSmsReminder] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [fixedPassword, setFixedPassword] = useState('');
  const [isSavingPass, setIsSavingPass] = useState(false);

  useEffect(() => {
    if (authUser) {
      setName(authUser.fullName);
      setPhone(authUser.phone);
      setCity(authUser.defaultCity || 'اصفهان');
      setAvatarUrl(authUser.avatarUrl ?? '');
    }
  }, [authUser]);

  const handleAvatarFileSelect = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingAvatar(true);
    try {
      const optimizedUrl = await resizeImageFileToDataUrl(file, 512, 0.85);
      setAvatarUrl(optimizedUrl);
      await updateCustomerProfile({
        fullName: name.trim() || authUser?.fullName || 'کاربر تایم تو',
        phone: phone.trim() || authUser?.phone || '',
        defaultCity: city.trim() || 'اصفهان',
        avatarUrl: optimizedUrl,
      });
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'خطا در پردازش تصویر پروفایل.',
        'warning'
      );
    } finally {
      setIsUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = '';
    }
  };

  const handleRemoveAvatar = async () => {
    setAvatarUrl('');
    await updateCustomerProfile({
      fullName: name.trim() || authUser?.fullName || 'کاربر تایم تو',
      phone: phone.trim() || authUser?.phone || '',
      defaultCity: city.trim() || 'اصفهان',
      avatarUrl: null,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await updateCustomerProfile({
        fullName: name.trim(),
        phone: phone.trim(),
        defaultCity: city.trim(),
        avatarUrl: avatarUrl || null,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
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

  return (
    <div className="space-y-5">
      <PageHeader
        kicker="حساب کاربری"
        title="ویرایش مشخصات، عکس پروفایل و امنیت"
        subtitle="انتخاب عکس پروفایل، ویرایش نام، شماره موبایل و رمز عبور حساب کاربری"
        breadcrumbs={[
          { label: 'حساب من', href: '/me' },
          { label: 'اطلاعات کاربری' },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-5">
          <Card padding="lg" className="rounded-3xl">
            <form onSubmit={handleSave} className="space-y-4">
              {/* انتخاب و تغییر عکس پروفایل مشتری */}
              <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1] flex flex-col sm:flex-row items-center gap-4">
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarFileSelect}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  aria-label="انتخاب یا تغییر عکس پروفایل"
                  className="relative group shrink-0 cursor-pointer rounded-full focus:outline-none focus:ring-4 focus:ring-[#0057FF]/20"
                >
                  <Avatar
                    name={name || 'کاربر'}
                    imageUrl={avatarUrl || undefined}
                    showPhoto={Boolean(avatarUrl)}
                    size="xl"
                    tone="rose"
                  />
                  <span className="absolute -bottom-1 -left-1 w-7 h-7 rounded-full bg-[#0057FF] text-white border-2 border-white flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
                    <Camera className="w-3.5 h-3.5" />
                  </span>
                </button>

                <div className="flex-1 text-center sm:text-right space-y-2">
                  <div>
                    <p className="text-sm font-extrabold text-[#061138]">
                      تصویر پروفایل کاربری شما
                    </p>
                    <p className="text-xs text-[#64748B] mt-0.5">
                      می‌توانید تصویر دلخواه خود را برای نمایش در حساب کاربری انتخاب یا تغییر دهید.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <button
                      type="button"
                      disabled={isUploadingAvatar}
                      onClick={() => avatarInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0057FF] hover:bg-[#0046CC] text-white text-xs font-extrabold transition-colors disabled:opacity-60 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {isUploadingAvatar
                          ? 'در حال ذخیره تصویر...'
                          : avatarUrl
                            ? 'تغییر عکس پروفایل'
                            : 'انتخاب عکس پروفایل'}
                      </span>
                    </button>
                    {avatarUrl ? (
                      <button
                        type="button"
                        disabled={isUploadingAvatar}
                        onClick={() => void handleRemoveAvatar()}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white hover:bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA] text-xs font-bold transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>حذف عکس</span>
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>

              <FormField id="cust-name" label="نام و نام خانوادگی" required>
                <Input
                  id="cust-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="نام و نام خانوادگی"
                />
              </FormField>
              <FormField
                id="cust-phone"
                label="شماره همراه (قابل ویرایش در صورت ثبت اشتباه)"
                required
              >
                <Input
                  id="cust-phone"
                  dir="ltr"
                  inputMode="tel"
                  value={phone}
                  onChange={(e) =>
                    setPhone(normalizeIranMobileInput(e.target.value))
                  }
                  placeholder="0913..."
                />
              </FormField>
              <FormField id="cust-city" label="شهر پیش‌فرض">
                <Input
                  id="cust-city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
              </FormField>

              <div className="pt-2 border-t border-[#E6E0F5]">
                <label className="flex items-center justify-between text-xs sm:text-sm font-bold text-[#1E1B2E] cursor-pointer py-1">
                  <span>پیامک یادآور نوبت</span>
                  <input
                    type="checkbox"
                    checked={smsReminder}
                    onChange={(e) => setSmsReminder(e.target.checked)}
                    className="accent-[#0057FF] w-4 h-4"
                  />
                </label>
              </div>

              <div className="pt-1">
                <Button type="submit" variant="primary" isLoading={isSaving}>
                  ذخیره تغییرات پروفایل
                </Button>
              </div>
            </form>
          </Card>

          <Card
            padding="lg"
            className="rounded-3xl space-y-3.5 border border-[#CBD5E1]"
          >
            <h3 className="text-sm font-extrabold text-[#061138]">
              تغییر رمز عبور حساب
            </h3>
            <form
              onSubmit={handleSavePassword}
              className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3"
            >
              <div className="flex-1">
                <FormField
                  id="cust-new-pass"
                  label="رمز عبور جدید (حداقل ۶ کاراکتر)"
                  required
                >
                  <Input
                    id="cust-new-pass"
                    type="password"
                    dir="ltr"
                    placeholder="حداقل ۶ کاراکتر..."
                    value={fixedPassword}
                    onChange={(e) => setFixedPassword(e.target.value)}
                  />
                </FormField>
              </div>
              <Button type="submit" variant="primary" isLoading={isSavingPass}>
                ثبت رمز جدید
              </Button>
            </form>
          </Card>
        </div>

        <div className="lg:col-span-5 space-y-4">
          {/* گزینه ثبت سالن زیبایی یا ثبت‌نام به عنوان متخصص مستقل ویژه کاربران عادی */}
          <BecomeProviderCard compact />

          {/* آیتم کوچک نصب اپ در پروفایل (در صورت نصب بودن مخفی است) */}
          <PWAProfileInstallRow variant="card" />

          <Card variant="muted" className="rounded-3xl space-y-4">
            <div className="flex items-center gap-3">
              <Avatar
                name={name || 'کاربر'}
                imageUrl={avatarUrl || undefined}
                showPhoto={Boolean(avatarUrl)}
                size="lg"
                tone="rose"
              />
              <div className="min-w-0 flex-1">
                <h2 className="text-base font-extrabold text-[#061138] truncate">
                  {name || 'کاربر Timeto'}
                </h2>
                <p
                  dir="ltr"
                  className="text-xs font-mono font-bold text-[#0057FF] text-right mt-0.5"
                >
                  {phone || '—'}
                </p>
                <p className="text-xs text-[#64748B] flex items-center gap-1 mt-0.5">
                  <MapPin className="w-3.5 h-3.5 text-[#0057FF]" />
                  <span>{city}</span>
                </p>
              </div>
            </div>

            {authUser ? (
              <div className="pt-3 border-t border-[#CBD5E1]">
                <Button
                  type="button"
                  variant="outline"
                  fullWidth
                  onClick={() => {
                    navigate('/', { replace: true });
                    void logoutUser();
                  }}
                  className="text-[#DC2626] border-[#FECACA] hover:bg-[#FEF2F2]"
                >
                  <LogOut className="w-4 h-4" />
                  <span>خروج از حساب و ورود با شماره دیگر</span>
                </Button>
              </div>
            ) : null}
          </Card>
        </div>
      </div>
    </div>
  );
};
