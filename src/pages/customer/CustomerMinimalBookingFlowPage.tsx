import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import {
  AlertTriangle,
  Award,
  Calendar,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  GraduationCap,
  Heart,
  Info,
  Instagram,
  Loader2,
  MapPin,
  MessageCircle,
  Plus,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  Tag,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import { CustomerMinimalSubHeader } from './CustomerAccountSubPages';
import { CustomerMinimalBottomNav } from '../../components/customer/CustomerMinimalBottomNav';
import { SlidingIndicatorPill } from '../../components/ui/MotionPrimitives';
import { BookingPendingApprovalModal } from '../../components/customer/BookingPendingApprovalModal';
import {
  buildGuestLoginRedirectUrl,
  GuestRegistrationGateModal,
  isRegisteredCustomerUser,
} from '../../components/customer/GuestRegistrationGateModal';
import {
  DEFAULT_STORY_COVER_URL,
  InstagramStoryCircle,
  InstagramStoryViewerModal,
} from '../../components/business/StorySystem';
import { TIMETO_CUSTOMER_AVATARS } from '../../data/timetoAvatars';
import {
  AppointmentItem,
  AppointmentStatus,
  BusinessItem,
  BusinessWorkshopItem,
  FlashSlotOfferItem,
  TimeSlotAvailabilityItem,
} from '../../types';
import { doesServiceBelongToBusiness } from '../../utils/serviceIntegrity';
import {
  getMeaningfulServiceDescription,
  makeServiceAddonKey,
  normalizeInstagramProfileUrl,
  pruneOrphanAddonKeys,
  shouldShowServiceDetailsTrigger,
} from '../../utils/servicePresentation';
import { validateReviewContent } from '../../utils/reviewModeration';
import {
  areServiceLineSlugsEquivalent,
  deduplicateCanonicalServiceLineSlugs,
  getBusinessAllCategorySlugs,
  getServiceLineLabel,
  isHostCenterBusiness,
  resolveAppointmentSettlementRouting,
  resolveHostVisibleSpecialists,
} from '../../utils/clinicAffiliationLogic';
import { resolveEffectiveSpecialistWorkingHours } from '../../utils/staffScheduleLogic';
import { downloadAppointmentIcs } from '../../utils/customerAppointmentExtras';
import {
  findBlockedSlotViolation,
  getBlockedIntervalsForDay,
} from '../../utils/timeBlockerLogic';
import {
  buildBusinessShortLink,
  buildCustomerBookingTimeSlots,
  computeSelectedServicesSummary,
  findWorkingHourForDay,
  formatCompactPriceToman,
  formatDurationMinutes,
  formatMinAdvanceNoticePersian,
  formatPriceToman,
  formatServicePriceDisplay,
  getUpcomingJalaliDays,
  isTimeSlotWithinWorkingHours,
  normalizeIranMobileInput,
  normalizeJalaliDateKey,
  toEnglishDigitsClient,
  toPersianDigits,
} from '../../utils/formatters';
import {
  normalizeDiscountCode,
  validateAndCalculateDiscount,
} from '../../utils/discountCodeLogic';
import {
  calculateBookingFinancialBreakdown,
  resolveBusinessSubscriptionQuotaStatus,
} from '../../utils/financialEngine';
import { formatAppointmentCancellationPolicySummary } from '../../utils/panelBusinessLogic';
import {
  buildBookingStepSearchParams,
  buildMinimalStoryBookingUrl,
  computeBookingHistoryBackDelta,
  countBusinessActiveServices,
  filterBusinessGalleryItems,
  parseMinimalBookingStepParam,
  reconcileBookingStepHistoryStack,
  resolveBusinessRatingDisplay,
  resolveValidMinimalBookingStep,
} from '../../utils/customerPortalLogic';
import {
  computeWorkshopCapacityStats,
  formatRemainingSeatsPersian,
  getPublicVisibleWorkshopsForBusiness,
  getWorkshopModeLabel,
  getWorkshopPricingSummary,
  redactWorkshopCurriculumForPublic,
} from '../../utils/workshopLogic';
import { useCustomerTheme } from '../../utils/customerTheme';
import { getSavedSessionToken, realApiClient } from '../../services/apiClient';
import {
  computeFlashOfferPricing,
  formatFlashCountdownPersian,
  resolveEffectiveFlashOfferStatus,
} from '../../utils/flashSlotOfferLogic';

type MinimalBookingStep = 1 | 2 | 3 | 4;

interface CompletedMinimalReceipt {
  appointmentId: string;
  referenceCode: string;
  businessName: string;
  businessSlug: string;
  serviceTitle: string;
  specialistName: string;
  dateJalali: string;
  timeSlot: string;
  totalPriceToman: number;
  depositPaidToman: number;
  remainingInSalonToman: number;
  paymentMethod: 'GATEWAY' | 'WALLET';
  paymentTrackingCode: string;
  status: AppointmentStatus;
}

const PENDING_MINIMAL_BOOKING_KEY = 'timeto_pending_minimal_zibal_booking_v1';
const PENDING_MINIMAL_WALLET_KEY = 'timeto_pending_minimal_zibal_wallet_v1';
const PENDING_MINIMAL_WORKSHOP_KEY = 'timeto_pending_minimal_zibal_workshop_v1';

/**
 * جریان یکپارچه رزرو نوبت تا مرحله پرداخت و رسید در محیط مینیمال مشتری (/me/book/:businessSlug)
 */
export const CustomerMinimalBookingFlowPage: React.FC = () => {
  const { businessSlug } = useParams<{ businessSlug: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  useCustomerTheme();

  const {
    dataMode,
    authUser,
    isLoadingInitialData,
    businesses,
    affiliations,
    services,
    specialists,
    workshops,
    workshopRegistrations,
    registerForWorkshop,
    gallery,
    businessStories,
    appointments,
    customers,
    discountCodes,
    paymentConfig,
    favoriteBusinessIds,
    toggleFavoriteBusiness,
    reviews,
    addReview,
    bookingDraft,
    updateBookingDraft,
    submitBooking,
    customerWalletBalanceToman,
    payFromCustomerWallet,
    refundCustomerWallet,
    topUpCustomerWallet,
    syncAdminLiveNow,
    refreshMyWorkshopsFromServer,
    showToast,
  } = usePrototypeData();

  const flashOfferTokenParam = searchParams.get('flashOffer')?.trim() || '';
  const [activeFlashOffer, setActiveFlashOffer] =
    useState<FlashSlotOfferItem | null>(null);
  const [flashNowMs, setFlashNowMs] = useState(() => Date.now());
  const appliedFlashOfferTokenRef = useRef<string>('');
  const processedZibalTrackIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!flashOfferTokenParam) {
      setActiveFlashOffer(null);
      return;
    }
    let alive = true;
    const loadFlashOffer = async () => {
      try {
        if (dataMode === 'real') {
          const res = await realApiClient.getPublicFlashSlotOffer(
            flashOfferTokenParam
          );
          if (alive && res?.item) {
            setActiveFlashOffer(res.item);
            return;
          }
        }
      } catch {
        // fallback to local mock store
      }
      try {
        const raw = window.localStorage.getItem('timeto_flash_slot_offers_v1');
        if (raw) {
          const list = JSON.parse(raw) as FlashSlotOfferItem[];
          const found = list.find(
            (o) =>
              o.token === flashOfferTokenParam || o.id === flashOfferTokenParam
          );
          if (alive && found) {
            setActiveFlashOffer({
              ...found,
              status: resolveEffectiveFlashOfferStatus(found),
            });
          }
        }
      } catch {
        // ignore
      }
    };
    void loadFlashOffer();
    return () => {
      alive = false;
    };
  }, [flashOfferTokenParam, dataMode]);

  useEffect(() => {
    if (!activeFlashOffer) return;
    const timer = window.setInterval(() => setFlashNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [activeFlashOffer]);

  const requestedTabParam = searchParams.get('tab');
  const requestedWorkshopId = searchParams.get('workshop') || '';
  const [activeSection, setActiveSection] = useState<'booking' | 'workshops'>(
    () =>
      requestedTabParam === 'workshops' || Boolean(requestedWorkshopId)
        ? 'workshops'
        : 'booking'
  );
  const [selectedWorkshopForModal, setSelectedWorkshopForModal] =
    useState<BusinessWorkshopItem | null>(null);
  const [expandedWorkshopSyllabusIds, setExpandedWorkshopSyllabusIds] =
    useState<string[]>([]);
  const [workshopAttendeeName, setWorkshopAttendeeName] = useState(
    authUser?.fullName || ''
  );
  const [workshopAttendeePhone, setWorkshopAttendeePhone] = useState(
    authUser?.phone || ''
  );
  const [workshopAttendeeNote, setWorkshopAttendeeNote] = useState('');
  const [workshopFormError, setWorkshopFormError] = useState('');
  const [isConnectingWorkshopZibal, setIsConnectingWorkshopZibal] =
    useState(false);
  const [workshopZibalCard, setWorkshopZibalCard] = useState<{
    paymentUrl: string;
    trackId: string;
    amountToman: number;
  } | null>(null);
  const [workshopSuccessReg, setWorkshopSuccessReg] = useState<{
    workshop: BusinessWorkshopItem;
    trackingCode: string;
    amountPaidToman: number;
  } | null>(null);

  const location = useLocation();
  const isRealLoggedInUser = isRegisteredCustomerUser(authUser);
  const guestLoginHref = buildGuestLoginRedirectUrl(
    location.pathname,
    location.search
  );
  const [guestGateAction, setGuestGateAction] = useState<string | null>(null);

  const [step, setStep] = useState<MinimalBookingStep>(1);
  const [stepTransition, setStepTransition] = useState<
    'none' | 'forward' | 'backward'
  >('none');
  const [stepperProgressPct, setStepperProgressPct] = useState(0);
  useEffect(() => {
    if (step <= 1) {
      setStepperProgressPct(0);
      return;
    }
    const targetPct = step === 2 ? 50 : 100;
    const rafId = window.requestAnimationFrame(() => {
      setStepperProgressPct(targetPct);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [step]);
  const initializedBookingSlugRef = useRef<string | null>(null);
  const pushedStepHistoryRef = useRef<MinimalBookingStep[]>([1]);
  const goToStep = (
    nextStep: MinimalBookingStep,
    options?: { replaceHistory?: boolean }
  ) => {
    if (nextStep >= 2 && !isRealLoggedInUser) {
      setGuestGateAction('انتخاب زمان و ثبت نوبت');
      return;
    }
    if (nextStep >= 2 && nextStep <= 3 && selectedServiceIds.length === 0) {
      return;
    }
    if (nextStep === step) return;

    const direction: 'forward' | 'backward' =
      nextStep > step ? 'forward' : 'backward';
    if (direction === 'backward' && step === 3 && slotHoldToken) {
      releaseActiveSlotHold(slotHoldToken);
    }
    setStepTransition(direction);

    if (direction === 'backward' && !options?.replaceHistory) {
      const backDelta = computeBookingHistoryBackDelta(
        pushedStepHistoryRef.current,
        nextStep
      );
      if (backDelta !== null) {
        pushedStepHistoryRef.current = pushedStepHistoryRef.current.slice(
          0,
          pushedStepHistoryRef.current.length + backDelta
        );
        setStep(nextStep);
        navigate(backDelta);
        try {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch {
          // ignore
        }
        return;
      }
    }

    setStep(nextStep);
    const shouldReplace =
      Boolean(options?.replaceHistory) || nextStep === 4;
    if (shouldReplace) {
      const stack = pushedStepHistoryRef.current;
      pushedStepHistoryRef.current =
        stack.length > 0 ? [...stack.slice(0, -1), nextStep] : [nextStep];
    } else {
      pushedStepHistoryRef.current = [
        ...pushedStepHistoryRef.current,
        nextStep,
      ];
    }
    setSearchParams(buildBookingStepSearchParams(searchParams, nextStep), {
      replace: shouldReplace,
    });
    try {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      // ignore
    }
  };
  const stepAnimClass =
    stepTransition === 'forward'
      ? 'animate-timeto-step-forward'
      : stepTransition === 'backward'
        ? 'animate-timeto-step-backward'
        : '';
  const [showSalonInfo, setShowSalonInfo] = useState(false);
  const [activeSalonModal, setActiveSalonModal] = useState<
    'MAP' | 'CONSULTATION' | 'SHARE' | 'REVIEWS' | null
  >(null);
  const [consultQuestion, setConsultQuestion] = useState('');
  const [consultPhone, setConsultPhone] = useState(authUser?.phone || '');
  const [consultSubmitted, setConsultSubmitted] = useState(false);
  const [shareQrDataUrl, setShareQrDataUrl] = useState('');
  const [shareLinkCopied, setShareLinkCopied] = useState(false);
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewHoverRating, setReviewHoverRating] = useState(0);
  const [reviewServiceTitle, setReviewServiceTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [selectedLineFilter, setSelectedLineFilter] = useState<string>('ALL');
  const [serviceCatFilter, setServiceCatFilter] = useState<string>('ALL');
  const [serviceSearch, setServiceSearch] = useState('');
  const [expandedServiceIds, setExpandedServiceIds] = useState<string[]>([]);
  const [activeStoryIndex, setActiveStoryIndex] = useState<number | null>(null);
  const [lightboxPhotoIndex, setLightboxPhotoIndex] = useState<number | null>(
    null
  );

  const [realSlots, setRealSlots] = useState<TimeSlotAvailabilityItem[] | null>(
    null
  );
  const [realSlotsByDateKey, setRealSlotsByDateKey] = useState<
    Record<string, TimeSlotAvailabilityItem[]>
  >({});
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);
  const [slotsLoadError, setSlotsLoadError] = useState<string | null>(null);
  const [slotHoldToken, setSlotHoldToken] = useState<string>(
    bookingDraft.holdToken || ''
  );
  const [slotHoldExpiresAtMs, setSlotHoldExpiresAtMs] = useState<number | null>(
    bookingDraft.holdExpiresAtMs ?? null
  );
  const [slotHoldNowMs, setSlotHoldNowMs] = useState<number>(() => Date.now());
  const [isAcquiringHold, setIsAcquiringHold] = useState(false);
  const [slotConflictBanner, setSlotConflictBanner] = useState<{
    message: string;
    suggestedSlots: string[];
  } | null>(null);
  const [slotsRefreshTick, setSlotsRefreshTick] = useState(0);

  const releaseActiveSlotHold = (tokenToRelease?: string) => {
    const token = (tokenToRelease ?? slotHoldToken).trim();
    if (token && dataMode === 'real') {
      void realApiClient.releaseSlotHold(token).catch(() => undefined);
    }
    setSlotHoldToken('');
    setSlotHoldExpiresAtMs(null);
    updateBookingDraft({ holdToken: undefined, holdExpiresAtMs: undefined });
  };

  const [discountInput, setDiscountInput] = useState(
    bookingDraft.discountCode || ''
  );
  const [appliedDiscount, setAppliedDiscount] = useState<{
    code: string;
    codeId?: string;
    discountAmountToman: number;
    eligibleSubtotalToman: number;
    title?: string;
  } | null>(
    bookingDraft.discountCode && bookingDraft.discountAmountToman
      ? {
          code: bookingDraft.discountCode,
          codeId: bookingDraft.discountCodeId,
          discountAmountToman: bookingDraft.discountAmountToman,
          eligibleSubtotalToman: 0,
        }
      : null
  );
  const [discountFeedback, setDiscountFeedback] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);
  const [isApplyingDiscount, setIsApplyingDiscount] = useState(false);

  const [paymentMethod, setPaymentMethod] = useState<'GATEWAY' | 'WALLET'>(
    'GATEWAY'
  );
  const [isQuickTopUpOpen, setIsQuickTopUpOpen] = useState(false);
  const [quickTopUpAmount, setQuickTopUpAmount] = useState(200000);
  const [isConnectingTopUp, setIsConnectingTopUp] = useState(false);

  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isVerifyingZibal, setIsVerifyingZibal] = useState(false);
  const [zibalRedirectCard, setZibalRedirectCard] = useState<{
    paymentUrl: string;
    trackId: string;
    amountToman: number;
  } | null>(null);
  const [receipt, setReceipt] = useState<CompletedMinimalReceipt | null>(null);
  const [isPendingApprovalModalOpen, setIsPendingApprovalModalOpen] =
    useState(false);

  const business: BusinessItem | undefined = useMemo(
    () =>
      businesses.find(
        (b) => b.slug === businessSlug || b.id === businessSlug
      ) ?? (dataMode === 'mock' ? businesses[0] : undefined),
    [businesses, businessSlug, dataMode]
  );

  const publicWorkshops = useMemo(
    () =>
      business
        ? getPublicVisibleWorkshopsForBusiness({ business, workshops })
        : [],
    [business, workshops]
  );

  const allHostSpecialists = useMemo(() => {
    if (!business) return [];
    if (isHostCenterBusiness(business)) {
      return resolveHostVisibleSpecialists({
        hostBusinessId: business.id,
        internalSpecialists: specialists,
        affiliations,
        allBusinesses: businesses,
        allServices: services,
      });
    }
    return specialists.filter(
      (sp) => sp.businessId === business.id && sp.isActive !== false
    );
  }, [business, specialists, affiliations, businesses, services]);

  const preRequestedSpecialistParam = searchParams.get('specialist');
  const explicitPreSpecialist = useMemo(
    () =>
      preRequestedSpecialistParam
        ? allHostSpecialists.find(
            (sp) =>
              sp.id === preRequestedSpecialistParam ||
              sp.slug === preRequestedSpecialistParam
          )
        : undefined,
    [preRequestedSpecialistParam, allHostSpecialists]
  );

  const selectedDraftSpecialist =
    allHostSpecialists.find((sp) => sp.id === bookingDraft.specialistId) ??
    allHostSpecialists[0];

  const activeLinkedSpecBizId =
    bookingDraft.linkedSpecialistBusinessId ||
    selectedDraftSpecialist?.linkedSpecialistBusinessId ||
    '';
  const activeLinkedSpecialistBusiness = activeLinkedSpecBizId
    ? businesses.find((b) => b.id === activeLinkedSpecBizId)
    : undefined;
  const activeScheduleBusiness = activeLinkedSpecialistBusiness ?? business;

  const bizServices = useMemo(() => {
    if (!business) return [];
    if (explicitPreSpecialist) {
      if (
        'services' in explicitPreSpecialist &&
        Array.isArray(explicitPreSpecialist.services) &&
        explicitPreSpecialist.services.length > 0
      ) {
        return explicitPreSpecialist.services;
      }
      if (explicitPreSpecialist.linkedSpecialistBusinessId) {
        const specBiz = businesses.find(
          (b) => b.id === explicitPreSpecialist.linkedSpecialistBusinessId
        );
        if (specBiz) {
          const own = services.filter((s) =>
            doesServiceBelongToBusiness(s, specBiz)
          );
          if (own.length > 0) return own;
        }
      }
    }
    const map = new Map<string, (typeof services)[number]>();
    for (const s of services) {
      if (doesServiceBelongToBusiness(s, business)) {
        map.set(s.id, s);
      }
    }
    for (const sp of allHostSpecialists) {
      if ('services' in sp && Array.isArray(sp.services)) {
        for (const s of sp.services) {
          if (s.isActive !== false && !map.has(s.id)) {
            map.set(s.id, s);
          }
        }
      }
    }
    return Array.from(map.values());
  }, [business, explicitPreSpecialist, businesses, services, allHostSpecialists]);

  const doesSpecialistOfferService = (
    sp: (typeof allHostSpecialists)[number],
    srv: (typeof bizServices)[number]
  ): boolean => {
    if (!business) return true;
    if ('isLinkedIndependent' in sp && sp.isLinkedIndependent) {
      if ('services' in sp && Array.isArray(sp.services)) {
        return sp.services.some((s) => s.id === srv.id);
      }
      return sp.linkedSpecialistBusinessId
        ? srv.businessId === sp.linkedSpecialistBusinessId
        : false;
    }
    if (Array.isArray(srv.assignedSpecialistIds)) {
      return srv.assignedSpecialistIds.includes(sp.id);
    }
    if ('services' in sp && Array.isArray(sp.services) && sp.services.length > 0) {
      return sp.services.some((s) => s.id === srv.id);
    }
    if (sp.linkedSpecialistBusinessId) {
      return srv.businessId === sp.linkedSpecialistBusinessId;
    }
    return srv.businessId === business.id || srv.businessId === business.slug;
  };

  const bizStories = useMemo(() => {
    if (!business) return [];
    return [...(businessStories || [])]
      .filter(
        (st) =>
          Boolean(st && st.id && st.title?.trim()) &&
          (st.businessId === business.id || st.businessId === business.slug)
      )
      .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
  }, [business, businessStories]);

  const bizGallery = useMemo(
    () => filterBusinessGalleryItems({ gallery: gallery || [], business }),
    [gallery, business]
  );

  useEffect(() => {
    if (lightboxPhotoIndex === null || bizGallery.length === 0) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxPhotoIndex(null);
      } else if (e.key === 'ArrowLeft' && bizGallery.length > 1) {
        setLightboxPhotoIndex((prev) =>
          prev === null ? null : (prev + 1) % bizGallery.length
        );
      } else if (e.key === 'ArrowRight' && bizGallery.length > 1) {
        setLightboxPhotoIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + bizGallery.length) % bizGallery.length
        );
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [lightboxPhotoIndex, bizGallery.length]);

  const configuredMaxFutureDays = Math.min(
    90,
    Math.max(1, Math.round(Number(business?.maxFutureBookingDays) || 30))
  );
  const upcomingDays = useMemo(
    () => getUpcomingJalaliDays(configuredMaxFutureDays),
    [configuredMaxFutureDays]
  );

  useEffect(() => {
    if (!business) return;
    if (publicWorkshops.length === 0) {
      if (activeSection === 'workshops') {
        setActiveSection('booking');
      }
      return;
    }
    if (requestedTabParam === 'workshops' || requestedWorkshopId) {
      setActiveSection('workshops');
    } else if (bizServices.length === 0) {
      setActiveSection('workshops');
    }
    if (requestedWorkshopId && isRealLoggedInUser) {
      const matched = publicWorkshops.find(
        (w) => w.id === requestedWorkshopId
      );
      if (matched) {
        setSelectedWorkshopForModal(matched);
        setWorkshopSuccessReg(null);
        setWorkshopFormError('');
        if (authUser?.fullName && !workshopAttendeeName) {
          setWorkshopAttendeeName(authUser.fullName);
        }
        if (authUser?.phone && !workshopAttendeePhone) {
          setWorkshopAttendeePhone(authUser.phone);
        }
      }
    }
  }, [
    business?.id,
    requestedTabParam,
    requestedWorkshopId,
    publicWorkshops.length,
    bizServices.length,
    authUser?.fullName,
    authUser?.phone,
    isRealLoggedInUser,
  ]);

  // تایید بازگشت پرداخت زیبال برای ثبت‌نام در دوره‌ها و ورکشاپ‌ها
  useEffect(() => {
    if (!business) return;
    if (searchParams.get('zibal_workshop') !== '1') return;

    const trackId = searchParams.get('trackId') || '';
    const orderId = searchParams.get('orderId') || '';
    const successParam = searchParams.get('success');
    const workshopParam = searchParams.get('workshop') || '';

    const cleanParams = () => {
      const next = new URLSearchParams(searchParams);
      next.delete('zibal_workshop');
      next.delete('trackId');
      next.delete('success');
      next.delete('status');
      next.delete('orderId');
      setSearchParams(next, { replace: true });
    };

    let pendingWorkshop: {
      orderId?: string;
      trackId?: string;
      workshopId?: string;
      attendeeName?: string;
      attendeePhone?: string;
      paymentStatus?: 'DEPOSIT_PAID' | 'PAID' | 'UNPAID';
      amountPaidToman?: number;
      notes?: string;
    } | null = null;
    try {
      const raw = window.localStorage.getItem(PENDING_MINIMAL_WORKSHOP_KEY);
      if (raw) pendingWorkshop = JSON.parse(raw);
    } catch {
      pendingWorkshop = null;
    }

    const targetWorkshopId = pendingWorkshop?.workshopId || workshopParam;
    const matchedWorkshop =
      publicWorkshops.find((w) => w.id === targetWorkshopId) ||
      workshops.find((w) => w.id === targetWorkshopId) ||
      null;

    if (matchedWorkshop) {
      setActiveSection('workshops');
      setSelectedWorkshopForModal(matchedWorkshop);
    }

    if (successParam === '0') {
      cleanParams();
      try {
        window.localStorage.removeItem(PENDING_MINIMAL_WORKSHOP_KEY);
      } catch {
        // ignore
      }
      setWorkshopFormError(
        'پرداخت در درگاه زیبال لغو شد و ثبت‌نام ورکشاپ انجام نگردید.'
      );
      showToast('پرداخت ورکشاپ در درگاه زیبال لغو شد.', 'warning');
      return;
    }

    const effectiveTrackId = trackId || pendingWorkshop?.trackId || '';
    if (!effectiveTrackId) {
      cleanParams();
      return;
    }

    let cancelled = false;
    void (async () => {
      setIsConnectingWorkshopZibal(true);
      try {
        const res = await fetch('/api/v1/payments/zibal/verify', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            trackId: effectiveTrackId,
            orderId: orderId || pendingWorkshop?.orderId || '',
          }),
        });
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          verified?: boolean;
          refNumber?: string;
          orderMeta?: {
            amountToman?: number;
            customerName?: string;
            customerPhone?: string;
            orderPayload?: Record<string, unknown>;
          } | null;
          message?: string;
        } | null;
        if (cancelled) return;

        cleanParams();
        try {
          window.localStorage.removeItem(PENDING_MINIMAL_WORKSHOP_KEY);
        } catch {
          // ignore
        }

        if (!data?.verified) {
          setWorkshopFormError(
            data?.message ||
              'پرداخت توسط درگاه زیبال تایید نشد و ثبت‌نام انجام نگردید.'
          );
          return;
        }

        const payload = data.orderMeta?.orderPayload || {};
        const finalWorkshopId = String(
          payload.workshopId || targetWorkshopId || ''
        );
        const finalWorkshop =
          publicWorkshops.find((w) => w.id === finalWorkshopId) ||
          workshops.find((w) => w.id === finalWorkshopId) ||
          matchedWorkshop;
        const trackingCode = String(data.refNumber || effectiveTrackId);
        const amountPaidToman = Number(
          payload.amountPaidToman ??
            pendingWorkshop?.amountPaidToman ??
            data.orderMeta?.amountToman ??
            0
        );
        const attendeeName = String(
          payload.attendeeName ||
            pendingWorkshop?.attendeeName ||
            data.orderMeta?.customerName ||
            authUser?.fullName ||
            'هنرجوی تایم‌تو'
        );
        const attendeePhone = String(
          payload.attendeePhone ||
            pendingWorkshop?.attendeePhone ||
            data.orderMeta?.customerPhone ||
            authUser?.phone ||
            ''
        );
        const rawPaymentStatus = String(
          payload.paymentStatus || pendingWorkshop?.paymentStatus || 'PAID'
        );
        const paymentStatus: 'FREE' | 'DEPOSIT_PAID' | 'PAID' =
          rawPaymentStatus === 'DEPOSIT_PAID'
            ? 'DEPOSIT_PAID'
            : rawPaymentStatus === 'FREE'
              ? 'FREE'
              : 'PAID';

        if (finalWorkshop) {
          const created = registerForWorkshop({
            workshopId: finalWorkshop.id,
            attendeeName,
            attendeePhone,
            paymentStatus,
            amountPaidToman,
            trackingCode,
            notes:
              typeof payload.notes === 'string'
                ? payload.notes
                : pendingWorkshop?.notes,
          });
          void refreshMyWorkshopsFromServer();
          setSelectedWorkshopForModal(finalWorkshop);
          setWorkshopSuccessReg({
            workshop: finalWorkshop,
            trackingCode: created?.trackingCode || trackingCode,
            amountPaidToman,
          });
          setWorkshopFormError('');
          setWorkshopZibalCard(null);
          showToast(
            `پرداخت تایید شد و ثبت‌نام شما در «${finalWorkshop.title}» قطعی گردید ✓`
          );
        }
      } catch {
        if (!cancelled) {
          setWorkshopFormError(
            'خطا در استعلام وضعیت پرداخت از درگاه زیبال. لطفاً صفحه را مجدداً بررسی کنید.'
          );
        }
      } finally {
        if (!cancelled) {
          setIsConnectingWorkshopZibal(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [business?.id, searchParams]);

  // مقداردهی اولیه پیش‌نویس رزرو برای این کسب‌وکار
  useEffect(() => {
    if (!business) return;
    setSelectedLineFilter('ALL');
    setServiceCatFilter('ALL');
    const preSrv = searchParams.get('service');
    const preSrvsParam = searchParams.get('services');
    const preAddonsParam = searchParams.get('addons');
    const preSpc = searchParams.get('specialist');
    const preStepParam = Number(searchParams.get('step') || '0');
    const isZibalReturn =
      searchParams.has('zibal_booking') ||
      searchParams.has('zibal_wallet') ||
      searchParams.has('zibal_workshop');
    const isFreshEntry = initializedBookingSlugRef.current !== business.slug;
    if (isFreshEntry) {
      initializedBookingSlugRef.current = business.slug;
    }

    const existingValidIds =
      bookingDraft.businessSlug === business.slug
        ? (bookingDraft.serviceIds ?? []).filter((id) =>
            bizServices.some((s) => s.id === id)
          )
        : [];
    const preRequestedList = preSrvsParam
      ? preSrvsParam
          .split(',')
          .map((id) => id.trim())
          .filter((id) => id && bizServices.some((s) => s.id === id))
      : [];
    const preRequestedValidSrv =
      preSrv && bizServices.some((s) => s.id === preSrv) ? preSrv : '';
    const nextServiceIds =
      preRequestedList.length > 0
        ? preRequestedList
        : preRequestedValidSrv
          ? [preRequestedValidSrv]
          : isFreshEntry && !isZibalReturn
            ? []
            : existingValidIds;
    const defaultSrv = nextServiceIds[0] || '';
    const preAddonKeys = preAddonsParam
      ? preAddonsParam
          .split(',')
          .map((k) => k.trim())
          .filter(Boolean)
      : bookingDraft.selectedAddonKeys ?? [];

    const primaryDefaultSrvObj = bizServices.find((s) => s.id === defaultSrv);
    const defaultSpec =
      (preSpc ? allHostSpecialists.find((sp) => sp.id === preSpc) : undefined) ??
      (primaryDefaultSrvObj
        ? allHostSpecialists.find((sp) =>
            doesSpecialistOfferService(sp, primaryDefaultSrvObj)
          )
        : undefined) ??
      allHostSpecialists.find((sp) => sp.id === bookingDraft.specialistId) ??
      allHostSpecialists[0];

    const validDate = upcomingDays.some(
      (d) => d.date === bookingDraft.dateJalali
    )
      ? bookingDraft.dateJalali
      : upcomingDays[0]?.date || bookingDraft.dateJalali;

    updateBookingDraft({
      businessSlug: business.slug,
      serviceId: defaultSrv,
      serviceIds: nextServiceIds,
      selectedAddonKeys: pruneOrphanAddonKeys(nextServiceIds, preAddonKeys),
      specialistId: defaultSpec?.id || '',
      linkedSpecialistBusinessId: defaultSpec?.linkedSpecialistBusinessId,
      hostBusinessId: defaultSpec?.linkedSpecialistBusinessId
        ? business.id
        : undefined,
      dateJalali: validDate,
      customerName: bookingDraft.customerName || authUser?.fullName || '',
      customerPhone: bookingDraft.customerPhone || authUser?.phone || '',
    });

    if (
      isFreshEntry &&
      !isZibalReturn &&
      nextServiceIds.length > 0 &&
      (preStepParam === 2 || preStepParam === 3)
    ) {
      pushedStepHistoryRef.current = [2];
      setStep(2);
      if (preStepParam === 3) {
        setSearchParams(buildBookingStepSearchParams(searchParams, 2), {
          replace: true,
        });
      }
    } else if (isFreshEntry && !isZibalReturn) {
      pushedStepHistoryRef.current = [1];
    }
  }, [
    business?.slug,
    bizServices.length,
    allHostSpecialists.length,
    authUser?.phone,
  ]);

  const draftBelongsToThisBusiness =
    Boolean(business?.slug) && bookingDraft.businessSlug === business?.slug;

  const selectedServicesSummary = useMemo(
    () =>
      computeSelectedServicesSummary(
        bizServices,
        draftBelongsToThisBusiness ? bookingDraft.serviceIds : [],
        draftBelongsToThisBusiness ? bookingDraft.serviceId : '',
        draftBelongsToThisBusiness ? bookingDraft.selectedAddonKeys : [],
        false
      ),
    [
      bizServices,
      draftBelongsToThisBusiness,
      bookingDraft.serviceIds,
      bookingDraft.serviceId,
      bookingDraft.selectedAddonKeys,
    ]
  );

  const selectedServiceIds = selectedServicesSummary.services.map((s) => s.id);

  // همگام‌سازی مراحل رزرو با دکمه بک/جلو گوشی و تاریخچه مرورگر
  const rawUrlStepParam = searchParams.get('step');
  const isZibalCallbackPending =
    searchParams.get('zibal_booking') === '1' ||
    searchParams.get('zibal_wallet') === '1';

  useEffect(() => {
    if (
      isLoadingInitialData ||
      !business ||
      !draftBelongsToThisBusiness ||
      activeSection !== 'booking' ||
      isZibalCallbackPending
    ) {
      return;
    }

    const requestedStep = parseMinimalBookingStepParam(rawUrlStepParam);
    const resolvedStep = resolveValidMinimalBookingStep({
      requestedStep,
      hasSelectedServices: selectedServiceIds.length > 0,
      isRealLoggedInUser,
      hasReceipt: Boolean(receipt),
    });

    if (resolvedStep !== requestedStep) {
      setSearchParams(
        buildBookingStepSearchParams(searchParams, resolvedStep),
        { replace: true }
      );
    }

    if (resolvedStep !== step) {
      setStepTransition(resolvedStep > step ? 'forward' : 'backward');
      setStep(resolvedStep);
      pushedStepHistoryRef.current = reconcileBookingStepHistoryStack(
        pushedStepHistoryRef.current,
        resolvedStep
      );
      try {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch {
        // ignore
      }
    }
  }, [
    rawUrlStepParam,
    isLoadingInitialData,
    business?.slug,
    draftBelongsToThisBusiness,
    activeSection,
    isZibalCallbackPending,
    selectedServiceIds.length,
    isRealLoggedInUser,
    Boolean(receipt),
  ]);
  const selectedAddonKeys = draftBelongsToThisBusiness
    ? (bookingDraft.selectedAddonKeys ?? [])
    : [];
  const primaryService = selectedServicesSummary.services[0];
  const eligibleStep2Specialists = useMemo(() => {
    if (selectedServicesSummary.services.length === 0) return allHostSpecialists;
    const matched = allHostSpecialists.filter((sp) =>
      selectedServicesSummary.services.every((srv) =>
        doesSpecialistOfferService(sp, srv)
      )
    );
    return matched.length > 0 ? matched : allHostSpecialists;
  }, [allHostSpecialists, selectedServicesSummary.services]);

  const selectedSpecialist =
    eligibleStep2Specialists.find((sp) => sp.id === bookingDraft.specialistId) ??
    eligibleStep2Specialists[0] ??
    allHostSpecialists.find((sp) => sp.id === bookingDraft.specialistId) ??
    allHostSpecialists[0];

  const settlementRouting = useMemo(
    () =>
      business
        ? resolveAppointmentSettlementRouting({
            bookingBusinessId: business.id,
            selectedLinkedSpecialistBusinessId:
              activeLinkedSpecialistBusiness?.id ||
              selectedSpecialist?.linkedSpecialistBusinessId,
            affiliations,
            hostBusinessName: business.name,
          })
        : null,
    [
      business,
      activeLinkedSpecialistBusiness,
      selectedSpecialist,
      affiliations,
    ]
  );
  const settlementRecipientBiz =
    (settlementRouting?.settlementRecipientBusinessId
      ? businesses.find(
          (b) => b.id === settlementRouting.settlementRecipientBusinessId
        )
      : undefined) ??
    activeLinkedSpecialistBusiness ??
    business;

  const activeFlashOfferRemainingMs = activeFlashOffer
    ? Math.max(0, activeFlashOffer.expiresAtMs - flashNowMs)
    : 0;
  const isFlashOfferUsable = Boolean(
    activeFlashOffer &&
      resolveEffectiveFlashOfferStatus(activeFlashOffer, flashNowMs) ===
        'ACTIVE' &&
      activeFlashOfferRemainingMs > 0
  );

  useEffect(() => {
    if (
      !business ||
      !activeFlashOffer ||
      !isFlashOfferUsable ||
      appliedFlashOfferTokenRef.current === activeFlashOffer.token
    ) {
      return;
    }
    appliedFlashOfferTokenRef.current = activeFlashOffer.token;
    const matchedSrv =
      bizServices.find((s) => s.id === activeFlashOffer.serviceId) ||
      bizServices.find((s) => s.title === activeFlashOffer.serviceTitle) ||
      bizServices[0];
    updateBookingDraft({
      businessSlug: business.slug,
      serviceId: matchedSrv?.id || activeFlashOffer.serviceId,
      serviceIds: matchedSrv?.id
        ? [matchedSrv.id]
        : activeFlashOffer.serviceId
          ? [activeFlashOffer.serviceId]
          : [],
      specialistId:
        activeFlashOffer.specialistId || allHostSpecialists[0]?.id || '',
      dateJalali: activeFlashOffer.dateJalali,
      timeSlot: activeFlashOffer.timeSlot,
      flashOfferToken: activeFlashOffer.token,
    });
    setStep(3);
  }, [
    business,
    activeFlashOffer,
    isFlashOfferUsable,
    bizServices,
    allHostSpecialists,
  ]);

  const rawTotalServicePriceToman =
    selectedServiceIds.length > 0 ? selectedServicesSummary.totalPriceToman : 0;

  const flashOfferDiscountToman =
    isFlashOfferUsable && activeFlashOffer && rawTotalServicePriceToman > 0
      ? computeFlashOfferPricing({
          servicePriceToman: rawTotalServicePriceToman,
          discountType: activeFlashOffer.discountType,
          discountValue: activeFlashOffer.discountValue,
        }).discountAmountToman
      : 0;

  const effectiveDiscountAmountToman = Math.min(
    rawTotalServicePriceToman,
    Math.max(
      appliedDiscount && appliedDiscount.discountAmountToman > 0
        ? appliedDiscount.discountAmountToman
        : 0,
      flashOfferDiscountToman
    )
  );

  const netServicePriceAfterDiscountToman = Math.max(
    0,
    rawTotalServicePriceToman - effectiveDiscountAmountToman
  );

  const financialBreakdown = calculateBookingFinancialBreakdown({
    totalServicePriceToman: netServicePriceAfterDiscountToman,
    depositPercent:
      settlementRecipientBiz?.depositPercent ?? business?.depositPercent,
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

  const hasEnoughWalletBalance =
    customerWalletBalanceToman >= totalOnlinePayableToman;

  const cancelPolicySummary = formatAppointmentCancellationPolicySummary(
    settlementRecipientBiz?.cancellationDeadlineHours ??
      business?.cancellationDeadlineHours,
    settlementRecipientBiz?.lateCancellationPenaltyPercent ??
      business?.lateCancellationPenaltyPercent
  );

  const selectedServiceIdsKey = selectedServiceIds.join(',');

  // استعلام زمان‌های آزاد واقعی در حالت Real و همگام‌سازی کش کارت روزها
  useEffect(() => {
    if (dataMode !== 'real' || !activeScheduleBusiness) {
      setRealSlots(null);
      return;
    }
    let cancelled = false;
    setIsLoadingSlots(true);
    setSlotsLoadError(null);
    const selectedCacheKey = `${activeScheduleBusiness.slug}|${normalizeJalaliDateKey(
      bookingDraft.dateJalali
    )}|${selectedServiceIdsKey}|${
      activeLinkedSpecialistBusiness ? '' : selectedSpecialist?.id || ''
    }`;
    void realApiClient
      .fetchBusinessAvailability(activeScheduleBusiness.slug, {
        dateJalali: bookingDraft.dateJalali,
        serviceId: primaryService?.id,
        serviceIds: selectedServiceIds.length > 0 ? selectedServiceIds : undefined,
        specialistId: activeLinkedSpecialistBusiness
          ? undefined
          : selectedSpecialist?.id,
        excludeHoldToken: slotHoldToken || undefined,
      })
      .then((res) => {
        if (cancelled) return;
        setSlotsLoadError(null);
        if (res.data?.slots) {
          const slots = res.data.slots;
          setRealSlots(slots);
          setRealSlotsByDateKey((prev) => ({
            ...prev,
            [selectedCacheKey]: slots,
          }));
          const validCur = slots.find(
            (s) => s.time === bookingDraft.timeSlot && s.available
          );
          if (!validCur) {
            const firstFree = slots.find((s) => s.available);
            updateBookingDraft({ timeSlot: firstFree ? firstFree.time : '' });
          }
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSlotsLoadError('خطا در دریافت ساعت‌های آزاد. لطفاً اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.');
          setRealSlots([]);
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingSlots(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    dataMode,
    activeScheduleBusiness?.slug,
    activeLinkedSpecialistBusiness?.id,
    bookingDraft.dateJalali,
    primaryService?.id,
    selectedServiceIdsKey,
    selectedSpecialist?.id,
    slotsRefreshTick,
  ]);

  // تازه‌سازی خودکار و بی‌صدای زمان‌های آزاد هر ۱۵ ثانیه در مرحله ۲ برای بازتاب قفل‌ها و رزروهای هم‌زمان
  useEffect(() => {
    if (step !== 2 || dataMode !== 'real' || !activeScheduleBusiness) return;
    const intervalId = window.setInterval(() => {
      if (document.hidden) return;
      const selectedCacheKey = `${activeScheduleBusiness.slug}|${normalizeJalaliDateKey(
        bookingDraft.dateJalali
      )}|${selectedServiceIdsKey}|${
        activeLinkedSpecialistBusiness ? '' : selectedSpecialist?.id || ''
      }`;
      void realApiClient
        .fetchBusinessAvailability(activeScheduleBusiness.slug, {
          dateJalali: bookingDraft.dateJalali,
          serviceId: primaryService?.id,
          serviceIds:
            selectedServiceIds.length > 0 ? selectedServiceIds : undefined,
          specialistId: activeLinkedSpecialistBusiness
            ? undefined
            : selectedSpecialist?.id,
          excludeHoldToken: slotHoldToken || undefined,
        })
        .then((res) => {
          if (!res.data?.slots) return;
          const nextSlots = res.data.slots;
          setRealSlots(nextSlots);
          setRealSlotsByDateKey((prev) => ({
            ...prev,
            [selectedCacheKey]: nextSlots,
          }));
          if (bookingDraft.timeSlot) {
            const cur = nextSlots.find((s) => s.time === bookingDraft.timeSlot);
            if (cur && !cur.available) {
              const nearest = nextSlots
                .filter((s) => s.available)
                .slice(0, 3)
                .map((s) => s.time);
              setSlotConflictBanner({
                message: cur.isHeld
                  ? `ساعت ${toPersianDigits(cur.time)} همین الان توسط کاربر دیگری در حال رزرو است.`
                  : `ساعت ${toPersianDigits(cur.time)} لحظه‌ای پیش پر شد.`,
                suggestedSlots: nearest,
              });
              updateBookingDraft({ timeSlot: '' });
            }
          }
        })
        .catch(() => undefined);
    }, 15_000);
    return () => window.clearInterval(intervalId);
  }, [
    step,
    dataMode,
    activeScheduleBusiness?.slug,
    activeLinkedSpecialistBusiness?.id,
    bookingDraft.dateJalali,
    bookingDraft.timeSlot,
    primaryService?.id,
    selectedServiceIdsKey,
    selectedSpecialist?.id,
    slotHoldToken,
  ]);

  // شمارشگر معکوس قفل موقت ۵ دقیقه‌ای در مرحله ۳ و بازگشت خودکار در صورت انقضا
  useEffect(() => {
    if (step !== 3 || !slotHoldExpiresAtMs) return;
    setSlotHoldNowMs(Date.now());
    const id = window.setInterval(() => {
      const now = Date.now();
      setSlotHoldNowMs(now);
      if (now >= slotHoldExpiresAtMs) {
        window.clearInterval(id);
        releaseActiveSlotHold();
        setSlotsRefreshTick((n) => n + 1);
        setSlotConflictBanner({
          message:
            'مهلت نگه‌داشت موقت این ساعت به پایان رسید. لطفاً ساعت دلخواه را دوباره انتخاب کنید.',
          suggestedSlots: [],
        });
        showToast(
          'مهلت ۵ دقیقه‌ای نگه‌داشت ساعت تمام شد؛ لطفاً زمان را دوباره انتخاب کنید.',
          'warning'
        );
        goToStep(2, { replaceHistory: true });
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [step, slotHoldExpiresAtMs]);

  const slotHoldRemainingSec =
    slotHoldExpiresAtMs && step === 3
      ? Math.max(0, Math.ceil((slotHoldExpiresAtMs - slotHoldNowMs) / 1000))
      : 0;

  const formatCountdownPersian = (totalSec: number) => {
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return toPersianDigits(
      `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    );
  };

  const handleProceedFromStep2 = async () => {
    if (!canProceedToPayment || isAcquiringHold) return;
    setSlotConflictBanner(null);

    if (
      dataMode === 'real' &&
      activeScheduleBusiness &&
      bookingDraft.timeSlot &&
      !activeFlashOffer
    ) {
      const specialistIdForHold =
        selectedSpecialist?.id ||
        (activeLinkedSpecialistBusiness
          ? `spec-ind-${activeLinkedSpecialistBusiness.id}`
          : allHostSpecialists[0]?.id || '');
      if (specialistIdForHold) {
        setIsAcquiringHold(true);
        try {
          const holdRes = await realApiClient.acquireSlotHold({
            businessSlug: activeScheduleBusiness.slug,
            businessId: activeScheduleBusiness.id,
            specialistId: specialistIdForHold,
            dateJalali: bookingDraft.dateJalali,
            timeSlot: bookingDraft.timeSlot,
            serviceId: primaryService?.id,
            serviceIds:
              selectedServiceIds.length > 0 ? selectedServiceIds : undefined,
            existingHoldToken: slotHoldToken || undefined,
          });
          if (holdRes.data?.holdToken) {
            setSlotHoldToken(holdRes.data.holdToken);
            setSlotHoldExpiresAtMs(holdRes.data.expiresAtMs);
            setSlotHoldNowMs(Date.now());
            updateBookingDraft({
              holdToken: holdRes.data.holdToken,
              holdExpiresAtMs: holdRes.data.expiresAtMs,
            });
          }
          goToStep(3);
          return;
        } catch (err) {
          const errObj = err as {
            status?: number;
            errorCode?: string;
            message?: string;
            suggestedSlots?: string[];
          };
          setSlotsRefreshTick((n) => n + 1);
          const msg =
            errObj?.message ||
            'این ساعت لحظه‌ای پیش توسط کاربر دیگری انتخاب یا رزرو شد.';
          const suggestions = Array.isArray(errObj?.suggestedSlots)
            ? errObj.suggestedSlots
            : timeSlotOptions
                .filter((s) => s.available && s.time !== bookingDraft.timeSlot)
                .slice(0, 3)
                .map((s) => s.time);
          setSlotConflictBanner({
            message: msg,
            suggestedSlots: suggestions,
          });
          updateBookingDraft({ timeSlot: '' });
          showToast(msg, 'warning');
          return;
        } finally {
          setIsAcquiringHold(false);
        }
      }
    }

    goToStep(3);
  };

  // پیش‌بارگذاری ظرفیت واقعی روزهای پیش‌رو در مرحله ۲ تا عدد «X خالی» کارت هر روز با اسلات‌های واقعی یکسان باشد
  useEffect(() => {
    if (
      step !== 2 ||
      dataMode !== 'real' ||
      !activeScheduleBusiness ||
      upcomingDays.length === 0
    ) {
      return;
    }
    let cancelled = false;
    const specialistKey = activeLinkedSpecialistBusiness
      ? ''
      : selectedSpecialist?.id || '';
    const daysToPrefetch = upcomingDays
      .slice(0, 10)
      .filter((dayItem) => {
        if (
          normalizeJalaliDateKey(dayItem.date) ===
          normalizeJalaliDateKey(bookingDraft.dateJalali)
        ) {
          return false;
        }
        const key = `${activeScheduleBusiness.slug}|${normalizeJalaliDateKey(
          dayItem.date
        )}|${selectedServiceIdsKey}|${specialistKey}`;
        return !realSlotsByDateKey[key];
      });
    if (daysToPrefetch.length === 0) return;

    void Promise.all(
      daysToPrefetch.map(async (dayItem) => {
        try {
          const res = await realApiClient.fetchBusinessAvailability(
            activeScheduleBusiness.slug,
            {
              dateJalali: dayItem.date,
              serviceId: primaryService?.id,
              serviceIds:
                selectedServiceIds.length > 0 ? selectedServiceIds : undefined,
              specialistId: activeLinkedSpecialistBusiness
                ? undefined
                : selectedSpecialist?.id,
            }
          );
          if (cancelled || !res.data?.slots) return null;
          const key = `${activeScheduleBusiness.slug}|${normalizeJalaliDateKey(
            dayItem.date
          )}|${selectedServiceIdsKey}|${specialistKey}`;
          return [key, res.data.slots] as const;
        } catch {
          return null;
        }
      })
    ).then((entries) => {
      if (cancelled) return;
      const updates: Record<string, TimeSlotAvailabilityItem[]> = {};
      for (const entry of entries) {
        if (entry) {
          updates[entry[0]] = entry[1];
        }
      }
      if (Object.keys(updates).length > 0) {
        setRealSlotsByDateKey((prev) => ({ ...prev, ...updates }));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    step,
    dataMode,
    activeScheduleBusiness?.slug,
    activeLinkedSpecialistBusiness?.id,
    primaryService?.id,
    selectedServiceIdsKey,
    selectedSpecialist?.id,
    upcomingDays,
  ]);

  const totalSelectedDurationMinutes = Math.max(
    15,
    selectedServicesSummary.totalDurationMinutes ||
      primaryService?.durationMinutes ||
      30
  );

  const selectedInternalSpecialistRecord =
    !activeLinkedSpecialistBusiness && selectedSpecialist
      ? specialists.find((sp) => sp.id === selectedSpecialist.id) ?? null
      : null;

  const effectiveWorkingHours = resolveEffectiveSpecialistWorkingHours(
    activeScheduleBusiness?.workingHours || business?.workingHours || [],
    selectedInternalSpecialistRecord
  );

  const selectedDayObj =
    upcomingDays.find(
      (d) =>
        normalizeJalaliDateKey(d.date) ===
        normalizeJalaliDateKey(bookingDraft.dateJalali)
    ) ?? upcomingDays[0];
  const dayWorkingHour = findWorkingHourForDay(
    effectiveWorkingHours,
    selectedDayObj?.dayName
  );

  const normSelectedDate = toEnglishDigitsClient(
    String(bookingDraft.dateJalali || '')
  ).trim();

  const buildBookedForDate = (targetDate: string) => {
    if (!business) return [];
    const normDate = toEnglishDigitsClient(String(targetDate || '')).trim();
    return appointments
      .filter((a) => {
        if (a.status === AppointmentStatus.Cancelled) return false;
        if (
          toEnglishDigitsClient(String(a.dateJalali || '')).trim() !== normDate
        ) {
          return false;
        }
        if (activeLinkedSpecialistBusiness) {
          return (
            a.businessId === activeLinkedSpecialistBusiness.id ||
            a.businessSlug === activeLinkedSpecialistBusiness.slug ||
            (selectedSpecialist && a.specialistId === selectedSpecialist.id)
          );
        }
        const sameBiz =
          a.businessId === business.id || a.businessSlug === business.slug;
        if (!sameBiz) return false;
        if (selectedSpecialist && allHostSpecialists.length > 1) {
          if (
            a.specialistId &&
            a.specialistId !== selectedSpecialist.id &&
            a.specialistName !== selectedSpecialist.fullName
          ) {
            return false;
          }
        }
        return true;
      })
      .map((a) => ({
        timeSlot: a.timeSlot,
        durationMinutes:
          a.durationMinutes && a.durationMinutes > 0 ? a.durationMinutes : 30,
        status: a.status,
      }));
  };

  const selectedDayBlocked = getBlockedIntervalsForDay(
    (activeScheduleBusiness || business)?.blockedTimeSlots,
    {
      dateJalali: bookingDraft.dateJalali,
      dayName: selectedDayObj?.dayName,
      serviceId: primaryService?.id,
      serviceIds: selectedServiceIds,
    }
  );

  const effectiveMinAdvanceNoticeMinutes = Math.max(
    0,
    Math.round(
      Number(
        (activeScheduleBusiness || business)?.minAdvanceNoticeMinutes ??
          business?.minAdvanceNoticeMinutes ??
          0
      ) || 0
    )
  );
  const selectedDayOffsetFromToday = Math.max(
    0,
    upcomingDays.findIndex((d) => d.date === selectedDayObj?.date)
  );

  const slotSchedule = buildCustomerBookingTimeSlots({
    dayWorkingHour,
    serverSlots:
      dataMode === 'real' && realSlots && realSlots.length > 0
        ? realSlots
        : null,
    durationMinutes: totalSelectedDurationMinutes,
    bookedAppointments: buildBookedForDate(normSelectedDate),
    blockedIntervals: selectedDayBlocked,
    minAdvanceNoticeMinutes: effectiveMinAdvanceNoticeMinutes,
    dayOffsetFromToday: selectedDayOffsetFromToday,
  });

  const timeSlotOptions = slotSchedule.allSlots;
  const effectiveDayWorkingHour = slotSchedule.effectiveWorkingHour;
  const slotAvailabilitySignature = timeSlotOptions
    .map((s) => `${s.time}:${s.available ? '1' : '0'}`)
    .join('|');

  useEffect(() => {
    if (!business || isLoadingSlots) return;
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
    business?.id,
    isLoadingSlots,
    bookingDraft.dateJalali,
    bookingDraft.timeSlot,
    selectedSpecialist?.id,
    totalSelectedDurationMinutes,
    effectiveDayWorkingHour?.isOpen,
    slotAvailabilitySignature,
  ]);

  // بررسی بازگشت از درگاه پرداخت زیبال درون همین مسیر مینیمال (/me/book/:slug)
  useEffect(() => {
    if (isLoadingInitialData || !business) return;
    const isBookingCb = searchParams.get('zibal_booking') === '1';
    const isWalletCb = searchParams.get('zibal_wallet') === '1';
    const trackId = searchParams.get('trackId')?.trim();
    const orderIdParam = searchParams.get('orderId')?.trim() || '';
    if ((!isBookingCb && !isWalletCb) || !trackId) return;

    // جلوگیری از اجرای تکراری یا لغو ناخواسته در صورت تغییر searchParams حین استعلام
    const verifyKey = `${isWalletCb ? 'w' : 'b'}:${trackId}`;
    if (processedZibalTrackIdsRef.current.has(verifyKey)) return;
    processedZibalTrackIdsRef.current.add(verifyKey);

    void (async () => {
      setIsVerifyingZibal(true);
      setFormError('');
      try {
        let pendingLocalDraft: Partial<typeof bookingDraft> | undefined;
        let pendingLocalDeposit: number | undefined;
        try {
          const rawPending = window.localStorage.getItem(
            PENDING_MINIMAL_BOOKING_KEY
          );
          if (rawPending) {
            const parsed = JSON.parse(rawPending) as {
              depositAmountToman?: number;
              bookingDraft?: Partial<typeof bookingDraft>;
            };
            pendingLocalDraft = parsed?.bookingDraft;
            if (typeof parsed?.depositAmountToman === 'number') {
              pendingLocalDeposit = parsed.depositAmountToman;
            }
          }
        } catch {
          // ignore
        }

        const token = getSavedSessionToken();
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }

        const res = await fetch('/api/v1/payments/zibal/verify', {
          method: 'POST',
          credentials: 'include',
          headers,
          body: JSON.stringify({
            trackId,
            orderId: orderIdParam,
            merchantId:
              paymentConfig.zibalMerchantId ||
              paymentConfig.zarinpalMerchantId ||
              '',
            businessId: business.id,
            businessSlug: business.slug,
            businessName: business.name,
            amountToman: pendingLocalDeposit ?? depositAmountToman,
            customerPhone:
              pendingLocalDraft?.customerPhone ||
              bookingDraft.customerPhone ||
              authUser?.phone ||
              '',
            customerName:
              pendingLocalDraft?.customerName ||
              bookingDraft.customerName ||
              authUser?.fullName ||
              '',
            bookingDraft: isBookingCb
              ? {
                  ...bookingDraft,
                  ...(pendingLocalDraft || {}),
                  businessId: business.id,
                  businessSlug: business.slug,
                  businessName: business.name,
                  depositAmountToman: pendingLocalDeposit ?? depositAmountToman,
                }
              : undefined,
          }),
        });
        const data = (await res.json()) as {
          verified?: boolean;
          alreadyVerified?: boolean;
          bookingSyncedOnServer?: boolean;
          persistedAppointment?: AppointmentItem | null;
          refNumber?: string;
          orderMeta?: {
            amountToman?: number;
            businessId?: string;
            businessSlug?: string;
            businessName?: string;
            customerPhone?: string;
            customerName?: string;
            bookingDraft?: Partial<typeof bookingDraft>;
          } | null;
        };

        const applyCleanStepUrl = (targetStep: MinimalBookingStep) => {
          const cleanParams = new URLSearchParams(searchParams);
          cleanParams.delete('zibal_booking');
          cleanParams.delete('zibal_wallet');
          cleanParams.delete('trackId');
          cleanParams.delete('success');
          cleanParams.delete('status');
          cleanParams.delete('orderId');
          pushedStepHistoryRef.current = [targetStep];
          setSearchParams(
            buildBookingStepSearchParams(cleanParams, targetStep),
            { replace: true }
          );
        };

        if (!data?.verified) {
          setStep(3);
          applyCleanStepUrl(3);
          setFormError(
            `پرداخت در درگاه زیبال انجام نشد یا لغو گردید (کد پیگیری: ${trackId}).`
          );
          return;
        }

        const trackingRef = data?.refNumber || `ZBL-${trackId}`;

        if (isWalletCb) {
          let amt = data?.orderMeta?.amountToman || quickTopUpAmount;
          try {
            const rawPending = window.localStorage.getItem(
              PENDING_MINIMAL_WALLET_KEY
            );
            if (rawPending) {
              const parsed = JSON.parse(rawPending) as {
                amountToman?: number;
              };
              if (parsed?.amountToman) amt = parsed.amountToman;
              window.localStorage.removeItem(PENDING_MINIMAL_WALLET_KEY);
            }
          } catch {
            // ignore
          }
          if (!data?.alreadyVerified) {
            topUpCustomerWallet(
              amt,
              trackingRef,
              authUser?.phone || bookingDraft.customerPhone,
              authUser?.fullName || bookingDraft.customerName
            );
          }
          setPaymentMethod('WALLET');
          setStep(3);
          applyCleanStepUrl(3);
          showToast(
            `کیف پول شما به مبلغ ${formatPriceToman(amt)} شارژ شد.`,
            'success'
          );
          return;
        }

        let savedDraft: Partial<typeof bookingDraft> = {
          ...(pendingLocalDraft || {}),
          ...(data?.orderMeta?.bookingDraft || {}),
        };
        const resolvedDeposit =
          typeof pendingLocalDeposit === 'number'
            ? pendingLocalDeposit
            : data?.orderMeta?.amountToman || depositAmountToman;

        const createdApt = await submitBooking(
          {
            depositPaidToman: resolvedDeposit,
            paymentMethod: 'GATEWAY',
            paymentTrackingCode: trackingRef,
            prePersistedAppointment: data?.persistedAppointment ?? undefined,
          },
          {
            ...savedDraft,
            businessSlug: business.slug,
            businessId: business.id,
            businessName: business.name,
          }
        );
        try {
          window.localStorage.removeItem(PENDING_MINIMAL_BOOKING_KEY);
        } catch {
          // ignore
        }
        void syncAdminLiveNow().catch(() => undefined);
        const resolvedStatus = createdApt.status || AppointmentStatus.Pending;
        setReceipt({
          appointmentId: createdApt.id,
          referenceCode: createdApt.referenceCode,
          businessName: createdApt.businessName,
          businessSlug: createdApt.businessSlug || business.slug,
          serviceTitle: createdApt.serviceTitle,
          specialistName: createdApt.specialistName,
          dateJalali: createdApt.dateJalali,
          timeSlot: createdApt.timeSlot,
          totalPriceToman: createdApt.priceToman,
          depositPaidToman: resolvedDeposit,
          remainingInSalonToman: Math.max(
            0,
            createdApt.priceToman - resolvedDeposit
          ),
          paymentMethod: 'GATEWAY',
          paymentTrackingCode: trackingRef,
          status: resolvedStatus,
        });
        setIsPendingApprovalModalOpen(
          resolvedStatus !== AppointmentStatus.Confirmed
        );
        setStep(4);
        applyCleanStepUrl(4);
      } catch (err) {
        // در خطای شبکه، trackId را از آدرس پاک نمی‌کنیم و اجازه تلاش مجدد با رفرش صفحه می‌دهیم
        processedZibalTrackIdsRef.current.delete(verifyKey);
        setStep(3);
        setFormError(
          err instanceof Error && err.message
            ? `${err.message} (کد رهگیری زیبال: ${trackId} — با رفرش صفحه مجدداً بررسی می‌شود)`
            : `خطا در استعلام تاییدیه پرداخت از درگاه زیبال (کد رهگیری: ${trackId}). لطفاً صفحه را رفرش کنید.`
        );
      } finally {
        setIsVerifyingZibal(false);
      }
    })();
  }, [searchParams, isLoadingInitialData, business?.slug]);

  const instagramInfo = useMemo(
    () =>
      business ? normalizeInstagramProfileUrl(business.instagramHandle) : null,
    [business]
  );

  const bizReviews = useMemo(
    () => (business ? reviews.filter((r) => r.businessId === business.id) : []),
    [business, reviews]
  );

  const isVerifiedCustomerOfBusiness = useMemo(() => {
    if (!authUser || !business) return false;
    if (
      authUser.isPlatformAdmin ||
      authUser.roles?.includes('PLATFORM_ADMIN')
    ) {
      return true;
    }
    const cleanUserPhone = normalizeIranMobileInput(authUser.phone || '');
    const cleanUserName = (authUser.fullName || '').trim();

    const hasAppointmentWithBiz = appointments.some((apt) => {
      if (apt.status === AppointmentStatus.Cancelled) return false;
      const matchesBiz =
        apt.businessId === business.id || apt.businessSlug === business.slug;
      if (!matchesBiz) return false;
      const aptPhone = normalizeIranMobileInput(apt.customerPhoneMasked || '');
      if (cleanUserPhone && aptPhone && cleanUserPhone === aptPhone) {
        return true;
      }
      if (
        cleanUserPhone &&
        apt.customerPhoneMasked &&
        cleanUserPhone.length === 11 &&
        apt.customerPhoneMasked.includes('***')
      ) {
        const prefix = cleanUserPhone.slice(0, 4);
        const suffix = cleanUserPhone.slice(7);
        const rawMasked = apt.customerPhoneMasked.replace(/[۰-۹]/g, (d) =>
          String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
        );
        if (rawMasked.startsWith(prefix) && rawMasked.endsWith(suffix)) {
          return true;
        }
      }
      return (
        Boolean(cleanUserName) &&
        cleanUserName !== 'کاربر تایم تو' &&
        apt.customerName.trim() === cleanUserName
      );
    });

    if (hasAppointmentWithBiz) return true;

    return customers.some((c) => {
      if (c.businessId && c.businessId !== business.id) return false;
      const cPhone = normalizeIranMobileInput(c.phone || c.phoneMasked || '');
      return Boolean(cleanUserPhone && cPhone && cleanUserPhone === cPhone);
    });
  }, [authUser, appointments, customers, business]);

  const shareShortLink = useMemo(
    () =>
      business
        ? buildBusinessShortLink(business.slug, business.name)
        : { actualUrl: '', brandedTitle: '', displayPath: '' },
    [business]
  );

  useEffect(() => {
    if (activeSalonModal !== 'SHARE' || !shareShortLink.actualUrl) return;
    let active = true;
    QRCode.toDataURL(shareShortLink.actualUrl, {
      width: 520,
      margin: 1,
      color: { dark: '#061138', light: '#FFFFFF' },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setShareQrDataUrl(url);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [activeSalonModal, shareShortLink.actualUrl]);

  if (!business) {
    return (
      <div className="min-h-screen w-full bg-[#F6F8FC] dark:bg-[#070D1F] pb-28">
        <div className="w-full max-w-[480px] mx-auto px-4 pt-4 space-y-4">
          <CustomerMinimalSubHeader title="رزرو نوبت" backTo="/me" />
          <div className="bg-white dark:bg-slate-900 rounded-[22px] border border-[#E8EEF6] dark:border-slate-800 p-6 text-center space-y-3">
            <p className="text-sm font-black text-[#061138] dark:text-white">
              کسب‌وکار مورد نظر یافت نشد
            </p>
            <button
              type="button"
              onClick={() => navigate('/me')}
              className="px-5 py-2.5 rounded-full bg-[#061138] dark:bg-[#0057FF] text-white text-xs font-extrabold cursor-pointer"
            >
              بازگشت به داشبورد
            </button>
          </div>
        </div>
        <CustomerMinimalBottomNav />
      </div>
    );
  }

  const isBusinessBookingPaused = business
    ? resolveBusinessSubscriptionQuotaStatus({ business, appointments })
        .isBookingPaused
    : false;

  if (
    isBusinessBookingPaused &&
    business &&
    (activeSection !== 'workshops' || publicWorkshops.length === 0)
  ) {
    return (
      <div className="min-h-screen w-full bg-[#F6F8FC] dark:bg-[#070D1F] pb-28">
        <div className="w-full max-w-[480px] mx-auto px-4 pt-4 space-y-4">
          <CustomerMinimalSubHeader title="رزرو نوبت" backTo="/me" />
          <div
            data-testid="minimal-booking-paused-card"
            className="bg-white dark:bg-slate-900 rounded-[22px] border border-[#FECACA] dark:border-red-900/40 p-6 text-center space-y-3"
          >
            <p className="text-sm font-black text-[#991B1B] dark:text-red-300">
              پذیرش نوبت آنلاین در «{business.name}» موقتاً متوقف شده است
            </p>
            <p className="text-xs text-[#64748B] dark:text-slate-300 leading-relaxed">
              اشتراک دوره فعال این مجموعه به پایان رسیده و پس از تمدید توسط مدیریت سالن، تقویم نوبت‌دهی دوباره باز می‌شود.
            </p>
            <button
              type="button"
              onClick={() => navigate('/me')}
              className="px-5 py-2.5 rounded-full bg-[#061138] dark:bg-[#0057FF] text-white text-xs font-extrabold cursor-pointer"
            >
              بازگشت به داشبورد
            </button>
          </div>
        </div>
        <CustomerMinimalBottomNav />
      </div>
    );
  }

  const upcomingDaysAvailability = upcomingDays.map((dayItem, dayIdx) => {
    const isSelectedDay =
      normalizeJalaliDateKey(dayItem.date) ===
      normalizeJalaliDateKey(selectedDayObj?.date);
    if (isSelectedDay && !isLoadingSlots) {
      return {
        ...dayItem,
        isOpen: Boolean(effectiveDayWorkingHour?.isOpen),
        freeCount: timeSlotOptions.filter((s) => s.available).length,
      };
    }

    const wh = findWorkingHourForDay(effectiveWorkingHours, dayItem.dayName);
    const blocked = getBlockedIntervalsForDay(
      (activeScheduleBusiness || business)?.blockedTimeSlots,
      {
        dateJalali: dayItem.date,
        dayName: dayItem.dayName,
        serviceId: primaryService?.id,
        serviceIds: selectedServiceIds,
      }
    );
    const dayCacheKey = `${activeScheduleBusiness?.slug || ''}|${normalizeJalaliDateKey(
      dayItem.date
    )}|${selectedServiceIdsKey}|${
      activeLinkedSpecialistBusiness ? '' : selectedSpecialist?.id || ''
    }`;
    const cachedDaySlots =
      dataMode === 'real' ? realSlotsByDateKey[dayCacheKey] ?? null : null;
    const daySchedule = buildCustomerBookingTimeSlots({
      dayWorkingHour: wh,
      serverSlots:
        cachedDaySlots && cachedDaySlots.length > 0 ? cachedDaySlots : null,
      durationMinutes: totalSelectedDurationMinutes,
      bookedAppointments: buildBookedForDate(dayItem.date),
      blockedIntervals: blocked,
      minAdvanceNoticeMinutes: effectiveMinAdvanceNoticeMinutes,
      dayOffsetFromToday: dayIdx,
    });
    const freeCount = daySchedule.allSlots.filter((s) => s.available).length;
    return {
      ...dayItem,
      isOpen: Boolean(wh?.isOpen),
      freeCount,
    };
  });

  const firstAvailableDay = upcomingDaysAvailability.find(
    (d) => d.isOpen && d.freeCount > 0
  );

  const canProceedToPayment = Boolean(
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

  const doesServiceMatchLine = (
    srv: (typeof bizServices)[number],
    lineSlug: string
  ): boolean => {
    if (!lineSlug || lineSlug === 'ALL') return true;
    if (srv.categorySlug && areServiceLineSlugsEquivalent(srv.categorySlug, lineSlug)) {
      return true;
    }
    const lineLabel = getServiceLineLabel(lineSlug).trim();
    const srvCat = (srv.category || '').trim();
    return Boolean(
      lineLabel &&
        srvCat &&
        (srvCat === lineLabel ||
          srvCat.includes(lineLabel) ||
          lineLabel.includes(srvCat))
    );
  };

  const activeBusinessLineSlugs = deduplicateCanonicalServiceLineSlugs([
    ...getBusinessAllCategorySlugs(business, bizServices),
    ...bizServices.map((s) => s.categorySlug).filter(Boolean),
    ...allHostSpecialists.flatMap((sp) =>
      'allowedCategorySlugs' in sp && Array.isArray(sp.allowedCategorySlugs)
        ? sp.allowedCategorySlugs
        : []
    ),
  ]);

  const effectiveLineFilter =
    selectedLineFilter === 'ALL' ||
    activeBusinessLineSlugs.includes(selectedLineFilter)
      ? selectedLineFilter
      : 'ALL';

  const servicesInSelectedLine = bizServices.filter((s) =>
    doesServiceMatchLine(s, effectiveLineFilter)
  );

  const serviceCategories = Array.from(
    new Set(servicesInSelectedLine.map((s) => s.category))
  );
  const normalizedServiceQ = serviceSearch.trim().toLowerCase();
  const visibleServices = servicesInSelectedLine.filter((s) => {
    const matchCat =
      serviceCatFilter === 'ALL' ? true : s.category === serviceCatFilter;
    const matchQ =
      !normalizedServiceQ ||
      s.title.toLowerCase().includes(normalizedServiceQ) ||
      s.description.toLowerCase().includes(normalizedServiceQ);
    return matchCat && matchQ;
  });

  const handleToggleService = (serviceId: string) => {
    const exists = selectedServiceIds.includes(serviceId);
    const nextIds = exists
      ? selectedServiceIds.filter((id) => id !== serviceId)
      : [...selectedServiceIds, serviceId];

    const nextPrimarySrv = nextIds[0]
      ? bizServices.find((s) => s.id === nextIds[0])
      : undefined;
    const compatibleSpecPatch: Partial<typeof bookingDraft> = {};
    if (nextPrimarySrv && allHostSpecialists.length > 0) {
      const currentOk =
        selectedSpecialist &&
        doesSpecialistOfferService(selectedSpecialist, nextPrimarySrv);
      if (!currentOk) {
        const matched = allHostSpecialists.find((sp) =>
          doesSpecialistOfferService(sp, nextPrimarySrv)
        );
        if (matched) {
          compatibleSpecPatch.specialistId = matched.id;
          compatibleSpecPatch.linkedSpecialistBusinessId =
            matched.linkedSpecialistBusinessId;
          compatibleSpecPatch.hostBusinessId = matched.linkedSpecialistBusinessId
            ? business.id
            : undefined;
          compatibleSpecPatch.timeSlot = '';
        }
      }
    }

    updateBookingDraft({
      serviceIds: nextIds,
      serviceId: nextIds[0] || '',
      selectedAddonKeys: pruneOrphanAddonKeys(nextIds, selectedAddonKeys),
      ...compatibleSpecPatch,
    });
  };

  const handleToggleAddon = (serviceId: string, addonId: string) => {
    const key = makeServiceAddonKey(serviceId, addonId);
    const nextAddons = selectedAddonKeys.includes(key)
      ? selectedAddonKeys.filter((item) => item !== key)
      : [...selectedAddonKeys, key];
    updateBookingDraft({ selectedAddonKeys: nextAddons });
  };

  const handleApplyDiscount = async () => {
    const cleaned = normalizeDiscountCode(discountInput);
    if (!cleaned) {
      setDiscountFeedback({
        tone: 'error',
        message: 'لطفاً کد تخفیف خود را وارد کنید.',
      });
      return;
    }
    setIsApplyingDiscount(true);
    setDiscountFeedback(null);
    const addonsTotal = selectedServicesSummary.selectedAddons.reduce(
      (sum, ad) => sum + Math.max(0, Math.round(Number(ad.addon.priceToman) || 0)),
      0
    );
    const servicePayload = selectedServicesSummary.services.map((s) => ({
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
            businessId: activeLinkedSpecBizId || business.id,
            code: cleaned,
            selectedServices: servicePayload,
            addonsTotalToman: addonsTotal,
            customerPhone: cleanPhone || undefined,
            appointmentDateJalali: bookingDraft.dateJalali,
            appointmentTimeSlot: bookingDraft.timeSlot,
          });
          if (apiRes.mode === 'real' && apiRes.result) {
            validationResult = apiRes.result;
          }
        } catch {
          // fallback
        }
      }

      if (!validationResult) {
        validationResult = validateAndCalculateDiscount({
          codeInput: cleaned,
          businessId: business.id,
          linkedSpecialistBusinessId: activeLinkedSpecBizId || undefined,
          discountCodes,
          selectedServices: servicePayload,
          addonsTotalToman: addonsTotal,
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
            validationResult.error || 'کد تخفیف واردشده معتبر یا قابل اعمال نیست.',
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
      setDiscountInput(resolvedCode);
      setDiscountFeedback({
        tone: 'success',
        message: `کد ${resolvedCode} اعمال شد (${formatPriceToman(validationResult.discountAmountToman)} کسر شد).`,
      });
    } finally {
      setIsApplyingDiscount(false);
    }
  };

  const handleRemoveDiscount = () => {
    setAppliedDiscount(null);
    setDiscountInput('');
    setDiscountFeedback(null);
    updateBookingDraft({
      discountCode: undefined,
      discountCodeId: undefined,
      discountAmountToman: undefined,
    });
  };

  const finishWithReceipt = (
    apt: AppointmentItem,
    paidDeposit: number,
    method: 'GATEWAY' | 'WALLET',
    tracking: string
  ) => {
    const resolvedStatus = apt.status || AppointmentStatus.Pending;
    setSlotHoldToken('');
    setSlotHoldExpiresAtMs(null);
    setSlotConflictBanner(null);
    setReceipt({
      appointmentId: apt.id,
      referenceCode: apt.referenceCode,
      businessName: apt.businessName,
      businessSlug: apt.businessSlug || business.slug,
      serviceTitle: apt.serviceTitle,
      specialistName: apt.specialistName,
      dateJalali: apt.dateJalali,
      timeSlot: apt.timeSlot,
      totalPriceToman: apt.priceToman,
      depositPaidToman: paidDeposit,
      remainingInSalonToman: Math.max(0, apt.priceToman - paidDeposit),
      paymentMethod: method,
      paymentTrackingCode: tracking,
      status: resolvedStatus,
    });
    setIsPendingApprovalModalOpen(
      resolvedStatus !== AppointmentStatus.Confirmed
    );
    goToStep(4);
  };

  const handleCompletePayment = async () => {
    if (!isRealLoggedInUser) {
      setGuestGateAction('تکمیل رزرو و پرداخت نوبت');
      return;
    }
    setFormError('');
    if (
      !bookingDraft.customerName.trim() ||
      bookingDraft.customerName.trim().length < 2
    ) {
      setFormError('لطفاً نام و نام خانوادگی خود را وارد کنید.');
      return;
    }
    const cleanPhone = normalizeIranMobileInput(bookingDraft.customerPhone);
    if (!/^09\d{9}$/.test(cleanPhone)) {
      setFormError('شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود.');
      return;
    }

    const currentQuota = resolveBusinessSubscriptionQuotaStatus({
      business,
      appointments,
    });
    if (currentQuota.isBookingPaused) {
      setFormError(
        'پذیرش نوبت آنلاین این مجموعه به علت اتمام مهلت اشتراک موقتاً متوقف شده است.'
      );
      return;
    }

    const isBlocked = customers.some(
      (c) =>
        c.isBlocked &&
        (c.businessId === business.id || c.businessId === business.slug) &&
        normalizeIranMobileInput(c.phone || '') === cleanPhone
    );
    if (isBlocked) {
      setFormError(
        'امکان رزرو آنلاین با این شماره موبایل در این مجموعه محدود شده است.'
      );
      return;
    }

    const blockedTimeViolation = findBlockedSlotViolation({
      blockedTimeSlots: (activeScheduleBusiness || business)?.blockedTimeSlots,
      dateJalali: bookingDraft.dateJalali,
      dayName: selectedDayObj?.dayName,
      timeSlot: bookingDraft.timeSlot,
      durationMinutes: totalSelectedDurationMinutes,
      serviceId: primaryService?.id,
      serviceIds: selectedServiceIds,
    });
    if (blockedTimeViolation || !canProceedToPayment) {
      setFormError(
        blockedTimeViolation
          ? `این بازه زمانی ${blockedTimeViolation} و امکان رزرو در آن وجود ندارد. لطفاً زمان دیگری انتخاب کنید.`
          : 'ساعت انتخاب‌شده دیگر در دسترس نیست. لطفاً بازه زمانی دیگری انتخاب کنید.'
      );
      return;
    }

    if (totalOnlinePayableToman === 0) {
      setIsSubmitting(true);
      try {
        const tracking = `DSC-${Math.floor(100000 + Math.random() * 900000)}`;
        const apt = await submitBooking({
          depositPaidToman: 0,
          paymentMethod: 'WALLET',
          paymentTrackingCode: tracking,
        });
        finishWithReceipt(apt, 0, 'WALLET', tracking);
      } catch (err) {
        setFormError(
          err instanceof Error ? err.message : 'خطا در ثبت نوبت. دوباره تلاش کنید.'
        );
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (paymentMethod === 'WALLET') {
      if (!hasEnoughWalletBalance) {
        setFormError(
          `موجودی کیف پول (${formatPriceToman(customerWalletBalanceToman)}) کافی نیست. می‌توانید با دکمه «شارژ فوری» همین جا کیف پول را شارژ کنید.`
        );
        return;
      }
      setIsSubmitting(true);
      let walletDebitedTrackingCode = '';
      try {
        const walletRes = payFromCustomerWallet(
          totalOnlinePayableToman,
          business.name,
          selectedServicesSummary.combinedTitle || primaryService?.title || ''
        );
        if (!walletRes.ok) {
          setFormError('موجودی کیف پول کافی نیست.');
          return;
        }
        walletDebitedTrackingCode = walletRes.trackingCode;
        const apt = await submitBooking({
          depositPaidToman: depositAmountToman,
          paymentMethod: 'WALLET',
          paymentTrackingCode: walletRes.trackingCode,
        });
        finishWithReceipt(
          apt,
          depositAmountToman,
          'WALLET',
          walletRes.trackingCode
        );
      } catch (err) {
        if (walletDebitedTrackingCode) {
          refundCustomerWallet(
            totalOnlinePayableToman,
            `بازگشت خودکار بیعانه ناموفق — ${business.name}`,
            'عدم ثبت نهایی نوبت روی سرور؛ مبلغ بلافاصله به کیف پول بازگردانده شد.',
            `RF-${walletDebitedTrackingCode}`
          );
        }
        setFormError(
          err instanceof Error
            ? `${err.message} (در صورت کسر از کیف پول، مبلغ بلافاصله به موجودی شما بازگردانده شد.)`
            : 'خطا در ثبت نوبت با کیف پول. مبلغ به کیف پول شما بازگردانده شد.'
        );
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (dataMode === 'mock') {
      setIsSubmitting(true);
      try {
        const tracking = `ZBL-${Math.floor(100000 + Math.random() * 900000)}`;
        const apt = await submitBooking({
          depositPaidToman: depositAmountToman,
          paymentMethod: 'GATEWAY',
          paymentTrackingCode: tracking,
        });
        finishWithReceipt(apt, depositAmountToman, 'GATEWAY', tracking);
      } catch (err) {
        setFormError(
          err instanceof Error ? err.message : 'خطا در ثبت نوبت. دوباره تلاش کنید.'
        );
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    setIsSubmitting(true);
    try {
      const orderId = `ZBL-MIN-${Date.now()}`;
      try {
        window.localStorage.setItem(
          PENDING_MINIMAL_BOOKING_KEY,
          JSON.stringify({
            orderId,
            depositAmountToman,
            bookingDraft,
          })
        );
      } catch {
        // ignore
      }
      const callbackUrl = `${window.location.origin}/me/book/${encodeURIComponent(business.slug)}?zibal_booking=1&orderId=${encodeURIComponent(orderId)}`;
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
          description: `بیعانه رزرو ${business.name} — ${selectedServicesSummary.combinedTitle || primaryService?.title || ''}`,
          orderId,
          callbackUrl,
          mobile: cleanPhone,
          customerPhone: cleanPhone,
          customerName: bookingDraft.customerName.trim(),
          bookingDraft: {
            ...bookingDraft,
            businessId: business.id,
            businessSlug: business.slug,
            businessName: business.name,
            ownerPhone: business.ownerPhone || business.phoneDisplay || '',
            serviceId: bookingDraft.serviceId || primaryService?.id,
            serviceIds:
              bookingDraft.serviceIds && bookingDraft.serviceIds.length > 0
                ? bookingDraft.serviceIds
                : primaryService?.id
                  ? [primaryService.id]
                  : [],
            specialistId:
              bookingDraft.specialistId || selectedDraftSpecialist?.id,
            serviceTitle:
              selectedServicesSummary.combinedTitle ||
              primaryService?.title ||
              'خدمات زیبایی',
            durationMinutes:
              selectedServicesSummary.totalDurationMinutes ||
              primaryService?.durationMinutes ||
              60,
            servicePriceToman: netServicePriceAfterDiscountToman,
            depositAmountToman,
            flashOfferToken:
              bookingDraft.flashOfferToken ||
              (isFlashOfferUsable ? activeFlashOffer?.token : undefined),
          },
        }),
      });
      const data = (await res.json()) as {
        paymentUrl?: string;
        trackId?: string;
        message?: string;
      };
      if (!res.ok || !data?.paymentUrl || !data?.trackId) {
        setFormError(
          data?.message || 'خطا در اتصال به درگاه پرداخت زیبال. دوباره تلاش کنید.'
        );
        return;
      }

      const inIframe = (() => {
        try {
          return window.self !== window.top;
        } catch {
          return true;
        }
      })();
      if (!inIframe) {
        window.location.href = data.paymentUrl;
        return;
      }
      setZibalRedirectCard({
        paymentUrl: data.paymentUrl,
        trackId: String(data.trackId),
        amountToman: totalOnlinePayableToman,
      });
    } catch {
      setFormError('خطا در برقراری ارتباط با درگاه پرداخت زیبال.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickWalletTopUp = async () => {
    setIsConnectingTopUp(true);
    setFormError('');
    const custPhone =
      authUser?.phone?.trim() || bookingDraft.customerPhone.trim();
    const custName =
      authUser?.fullName?.trim() || bookingDraft.customerName.trim();

    if (dataMode === 'mock') {
      const refCode = `ZBL-TOPUP-${Math.floor(100000 + Math.random() * 900000)}`;
      topUpCustomerWallet(quickTopUpAmount, refCode, custPhone, custName);
      setPaymentMethod('WALLET');
      setIsQuickTopUpOpen(false);
      setIsConnectingTopUp(false);
      showToast(
        `کیف پول شما به مبلغ ${formatPriceToman(quickTopUpAmount)} شارژ شد.`,
        'success'
      );
      return;
    }

    try {
      const orderId = `ZBL-MWL-${Date.now()}`;
      window.localStorage.setItem(
        PENDING_MINIMAL_WALLET_KEY,
        JSON.stringify({ orderId, amountToman: quickTopUpAmount })
      );
      const callbackUrl = `${window.location.origin}/me/book/${encodeURIComponent(business.slug)}?zibal_wallet=1&orderId=${encodeURIComponent(orderId)}`;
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
          description: `شارژ کیف پول تایم تو (${formatPriceToman(quickTopUpAmount)})`,
          orderId,
          callbackUrl,
          mobile: custPhone,
          customerPhone: custPhone,
          customerName: custName,
        }),
      });
      const data = (await res.json()) as {
        paymentUrl?: string;
        trackId?: string;
        message?: string;
      };
      if (!res.ok || !data?.paymentUrl) {
        setFormError(data?.message || 'خطا در اتصال به درگاه پرداخت زیبال.');
        return;
      }
      window.location.href = data.paymentUrl;
    } catch {
      setFormError('خطا در اتصال به درگاه پرداخت زیبال.');
    } finally {
      setIsConnectingTopUp(false);
    }
  };

  const activeServiceCount = Math.max(
    countBusinessActiveServices(business.id, business.slug, services),
    bizServices.length
  );
  const isFav = favoriteBusinessIds.includes(business.id);

  const openMinimalWorkshopModal = (workshop: BusinessWorkshopItem) => {
    if (!isRealLoggedInUser) {
      setGuestGateAction('ثبت‌نام در دوره و ورکشاپ');
      return;
    }
    setSelectedWorkshopForModal(workshop);
    setWorkshopSuccessReg(null);
    setWorkshopFormError('');
    setWorkshopZibalCard(null);
    if (authUser?.fullName && !workshopAttendeeName) {
      setWorkshopAttendeeName(authUser.fullName);
    }
    if (authUser?.phone && !workshopAttendeePhone) {
      setWorkshopAttendeePhone(authUser.phone);
    }
  };

  const closeMinimalWorkshopModal = () => {
    setSelectedWorkshopForModal(null);
    setWorkshopSuccessReg(null);
    setWorkshopFormError('');
    setWorkshopZibalCard(null);
    if (searchParams.has('workshop')) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('workshop');
      setSearchParams(nextParams, { replace: true });
    }
  };

  const handleMinimalWorkshopSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isRealLoggedInUser) {
      setGuestGateAction('ثبت‌نام در دوره و ورکشاپ');
      return;
    }
    if (!selectedWorkshopForModal || !business) return;
    setWorkshopFormError('');
    setWorkshopZibalCard(null);
    if (workshopAttendeeName.trim().length < 2) {
      setWorkshopFormError('لطفاً نام و نام خانوادگی هنرجو را وارد کنید.');
      return;
    }
    const cleanPhone = normalizeIranMobileInput(workshopAttendeePhone);
    if (!/^09\d{9}$/.test(cleanPhone)) {
      setWorkshopFormError('شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود.');
      return;
    }
    const pricing = getWorkshopPricingSummary(selectedWorkshopForModal);

    // ورکشاپ‌های رایگان (۰ تومان) بدون نیاز به درگاه مستقیماً ثبت می‌شوند
    if (pricing.payableNowToman <= 0) {
      const trackingCode = `WKS-${Math.floor(100000 + Math.random() * 900000)}`;
      const created = registerForWorkshop({
        workshopId: selectedWorkshopForModal.id,
        attendeeName: workshopAttendeeName.trim(),
        attendeePhone: cleanPhone,
        paymentStatus: pricing.paymentStatusOnSuccess,
        amountPaidToman: 0,
        trackingCode,
        notes: workshopAttendeeNote.trim() || undefined,
      });
      if (created) {
        setWorkshopSuccessReg({
          workshop: selectedWorkshopForModal,
          trackingCode: created.trackingCode || trackingCode,
          amountPaidToman: 0,
        });
        setWorkshopAttendeeNote('');
      }
      return;
    }

    // برای دوره‌ها و ورکشاپ‌های دارای هزینه یا بیعانه: فقط اتصال واقعی به درگاه زیبال
    setIsConnectingWorkshopZibal(true);
    try {
      const orderId = `ZBL-WKS-${Date.now()}`;
      const callbackUrl = `${window.location.origin}/me/book/${encodeURIComponent(
        business.slug
      )}?tab=workshops&workshop=${encodeURIComponent(
        selectedWorkshopForModal.id
      )}&zibal_workshop=1&orderId=${encodeURIComponent(orderId)}`;
      const orderPayload = {
        workshopId: selectedWorkshopForModal.id,
        workshopTitle: selectedWorkshopForModal.title,
        attendeeName: workshopAttendeeName.trim(),
        attendeePhone: cleanPhone,
        paymentStatus: pricing.paymentStatusOnSuccess,
        amountPaidToman: pricing.payableNowToman,
        notes: workshopAttendeeNote.trim() || undefined,
      };
      const res = await fetch('/api/v1/payments/zibal/request', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          purpose: 'workshop_registration',
          businessId: business.id,
          businessSlug: business.slug,
          businessName: business.name,
          amountToman: pricing.payableNowToman,
          description: `ثبت‌نام دوره «${selectedWorkshopForModal.title}» — ${business.name}`,
          orderId,
          mobile: cleanPhone,
          customerPhone: cleanPhone,
          customerName: workshopAttendeeName.trim(),
          callbackUrl,
          orderPayload,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        paymentUrl?: string | null;
        trackId?: string | null;
        message?: string;
      } | null;

      if (!res.ok || !data?.ok || !data?.paymentUrl) {
        setWorkshopFormError(
          data?.message ||
            'اتصال به درگاه پرداخت واقعی زیبال انجام نشد. لطفاً کلید مرچنت زیبال را بررسی کنید.'
        );
        return;
      }

      const trackIdStr = String(data.trackId || orderId);
      try {
        window.localStorage.setItem(
          PENDING_MINIMAL_WORKSHOP_KEY,
          JSON.stringify({
            orderId,
            trackId: trackIdStr,
            ...orderPayload,
          })
        );
      } catch {
        // ignore storage error
      }

      const isEmbeddedInIframe = (() => {
        try {
          return window.self !== window.top;
        } catch {
          return true;
        }
      })();

      if (isEmbeddedInIframe) {
        setWorkshopZibalCard({
          paymentUrl: data.paymentUrl,
          trackId: trackIdStr,
          amountToman: pricing.payableNowToman,
        });
      } else {
        window.location.href = data.paymentUrl;
      }
    } catch {
      setWorkshopFormError(
        'خطا در اتصال به درگاه پرداخت زیبال. لطفاً کمی بعد دوباره تلاش کنید.'
      );
    } finally {
      setIsConnectingWorkshopZibal(false);
    }
  };

  const switchSection = (nextSection: 'booking' | 'workshops') => {
    setActiveSection(nextSection);
    const nextParams = new URLSearchParams(searchParams);
    if (nextSection === 'workshops') {
      nextParams.set('tab', 'workshops');
    } else {
      nextParams.delete('tab');
      nextParams.delete('workshop');
    }
    setSearchParams(nextParams, { replace: true });
  };

  const handleHeaderBack = () => {
    if (activeSection === 'workshops') {
      navigate(-1);
      return;
    }
    if (step === 2) {
      goToStep(1);
      return;
    }
    if (step === 3) {
      goToStep(2);
      return;
    }
    navigate(-1);
  };

  return (
    <div
      data-testid="customer-minimal-booking-flow"
      className="min-h-screen w-full bg-[#F6F8FC] dark:bg-[#070D1F] pb-32 transition-colors"
    >
      <div className="w-full max-w-[480px] mx-auto px-4 pt-3.5 space-y-4">
        <CustomerMinimalSubHeader
          title={
            activeSection === 'booking' && step === 4
              ? 'تاییدیه نوبت'
              : business.name
          }
          onBack={
            activeSection === 'booking' && step === 4
              ? () => navigate('/me')
              : handleHeaderBack
          }
        />

        {/* سوییچر بین رزرو نوبت و دوره‌های آموزشی (وقتی مجموعه هر دو را دارد) */}
        {publicWorkshops.length > 0 &&
        bizServices.length > 0 &&
        (activeSection === 'workshops' || step === 1) ? (
          <div
            role="tablist"
            aria-label="انتخاب بخش مجموعه"
            data-testid="minimal-business-section-tabs"
            className="bg-[#ECEFF5] dark:bg-slate-800 rounded-[16px] p-1 grid grid-cols-2 gap-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeSection === 'booking'}
              onClick={() => switchSection('booking')}
              data-testid="minimal-section-tab-booking"
              className={`relative py-2.5 px-2 rounded-[12px] text-xs font-extrabold transition-colors cursor-pointer tabular-nums timeto-press ${
                activeSection === 'booking'
                  ? 'text-[#0057FF] dark:text-[#38BDF8]'
                  : 'text-[#64748B] dark:text-slate-400 hover:text-[#061138] dark:hover:text-white'
              }`}
            >
              {activeSection === 'booking' ? (
                <SlidingIndicatorPill
                  layoutGroupId="minimal-biz-section-tabs"
                  className="bg-white dark:bg-slate-900 shadow-[0_4px_12px_rgba(6,17,56,0.06)] z-0"
                />
              ) : null}
              <span className="relative z-10">
                رزرو نوبت ({toPersianDigits(activeServiceCount)})
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeSection === 'workshops'}
              onClick={() => switchSection('workshops')}
              data-testid="minimal-section-tab-workshops"
              className={`relative py-2.5 px-2 rounded-[12px] text-xs font-extrabold transition-colors cursor-pointer tabular-nums inline-flex items-center justify-center gap-1.5 timeto-press ${
                activeSection === 'workshops'
                  ? 'text-[#0057FF] dark:text-[#38BDF8]'
                  : 'text-[#64748B] dark:text-slate-400 hover:text-[#061138] dark:hover:text-white'
              }`}
            >
              {activeSection === 'workshops' ? (
                <SlidingIndicatorPill
                  layoutGroupId="minimal-biz-section-tabs"
                  className="bg-white dark:bg-slate-900 shadow-[0_4px_12px_rgba(6,17,56,0.06)] z-0"
                />
              ) : null}
              <GraduationCap className="relative z-10 w-3.5 h-3.5 shrink-0" />
              <span className="relative z-10">
                دوره‌ها ({toPersianDigits(publicWorkshops.length)})
              </span>
            </button>
          </div>
        ) : null}

        {/* نوار پیشرفت به هم پیوسته مراحل رزرو (نمایش از مرحله انتخاب متخصص و زمان) */}
        {activeSection === 'booking' && (step === 2 || step === 3) ? (
          <nav
            aria-label="مراحل رزرو"
            data-testid="minimal-booking-stepper"
            className="animate-timeto-stepper-reveal bg-white dark:bg-slate-900 rounded-[20px] border border-[#E8EEF6] dark:border-slate-800 px-3 py-3 shadow-[0_8px_22px_-14px_rgba(6,17,56,0.08)]"
          >
            <div className="relative grid grid-cols-3 items-start">
              <div
                aria-hidden="true"
                dir="rtl"
                className="pointer-events-none absolute top-[14.5px] inset-x-[16.666%] h-[3px] rounded-full bg-[#E2E8F0] dark:bg-slate-800 overflow-hidden"
              >
                <div
                  className="h-full w-full rounded-full bg-gradient-to-l from-[#10B981] to-[#0057FF] transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] origin-right will-change-transform"
                  style={{ transform: `scaleX(${Math.max(0, Math.min(1, stepperProgressPct / 100))})` }}
                />
              </div>

              {(
                [
                  { num: 1 as const, label: 'خدمات', Icon: Sparkles },
                  { num: 2 as const, label: 'متخصص و زمان', Icon: Calendar },
                  { num: 3 as const, label: 'پرداخت و تایید', Icon: CreditCard },
                ]
              ).map((item) => {
                const isCurrent = step === item.num;
                const isDone = step > item.num;
                const isReachable =
                  item.num === 1 ||
                  item.num < step ||
                  (item.num === 2 && selectedServiceIds.length > 0) ||
                  (item.num === 3 && canProceedToPayment);
                const StepIcon = item.Icon;

                return (
                  <button
                    key={item.num}
                    type="button"
                    disabled={!isReachable}
                    onClick={() => {
                      if (item.num === 1 || item.num < step) {
                        goToStep(item.num);
                      } else if (item.num === 2 && selectedServiceIds.length > 0) {
                        goToStep(2);
                      } else if (item.num === 3 && canProceedToPayment) {
                        goToStep(3);
                      }
                    }}
                    className={`relative z-10 flex flex-col items-center gap-1.5 min-w-0 px-1 focus:outline-none ${
                      isReachable ? 'cursor-pointer' : 'cursor-default'
                    }`}
                  >
                    <span
                      className={`w-8 h-8 rounded-full flex items-center justify-center border-2 transition-all duration-300 ${
                        isCurrent
                          ? 'bg-[#0057FF] border-[#0057FF] text-white shadow-[0_6px_16px_-4px_rgba(0,87,255,0.5)] ring-4 ring-[#0057FF]/15 dark:ring-[#0057FF]/25 scale-105'
                          : isDone
                            ? 'bg-[#10B981] border-[#10B981] text-white shadow-[0_4px_12px_-3px_rgba(16,185,129,0.45)]'
                            : 'bg-[#F8FAFC] dark:bg-slate-800 border-[#DCE5F2] dark:border-slate-700 text-[#94A3B8] dark:text-slate-400'
                      }`}
                    >
                      {isDone ? (
                        <Check
                          className="w-4 h-4 animate-timeto-step-check"
                          strokeWidth={2.75}
                        />
                      ) : (
                        <StepIcon className="w-3.5 h-3.5" />
                      )}
                    </span>
                    <span
                      className={`text-[10px] sm:text-[11px] font-extrabold whitespace-nowrap leading-none tracking-tight transition-colors ${
                        isCurrent
                          ? 'text-[#0057FF] dark:text-[#38BDF8]'
                          : isDone
                            ? 'text-[#059669] dark:text-emerald-400'
                            : 'text-[#64748B] dark:text-slate-400'
                      }`}
                    >
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </nav>
        ) : null}

        {isVerifyingZibal ? (
          <div className="bg-white dark:bg-slate-900 rounded-[22px] border border-[#E8EEF6] dark:border-slate-800 p-6 text-center space-y-3">
            <Loader2 className="w-7 h-7 animate-spin text-[#0057FF] mx-auto" />
            <p className="text-xs font-extrabold text-[#061138] dark:text-white">
              در حال استعلام و ثبت نهایی پرداخت از درگاه زیبال...
            </p>
          </div>
        ) : null}

        {/* کارت معرفی فشرده مجموعه (مشترک در گام ۱ رزرو و تب دوره‌ها) */}
        {(activeSection === 'booking' && step === 1) ||
        activeSection === 'workshops' ? (
          <div className="bg-white dark:bg-slate-900 rounded-[24px] border border-[#E8EEF6] dark:border-slate-800 overflow-hidden shadow-[0_8px_24px_-14px_rgba(6,17,56,0.08)]">
            <div className="relative aspect-[16/9] w-full bg-[#EEF3FA] dark:bg-slate-800">
              <img
                src={
                  business.coverUrl ||
                  business.avatarUrl ||
                  '/assets/beauty/salon-women-1.webp'
                }
                alt={business.name}
                decoding="async"
                fetchPriority="high"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#061138]/75 via-[#061138]/15 to-transparent" />

              <button
                type="button"
                onClick={() => {
                  if (!isRealLoggedInUser) {
                    setGuestGateAction('افزودن سالن به علاقه‌مندی‌ها');
                    return;
                  }
                  toggleFavoriteBusiness(business.id);
                }}
                aria-label="نشان کردن سالن"
                className="absolute top-3 left-3 w-9 h-9 rounded-full bg-white/90 dark:bg-slate-900/90 flex items-center justify-center shadow-sm cursor-pointer"
              >
                <Heart
                  className={`w-4 h-4 ${
                    isFav ? 'fill-[#EF4444] text-[#EF4444]' : 'text-[#475569]'
                  }`}
                />
              </button>

              <div className="absolute bottom-3 right-3 left-3 flex items-center justify-between gap-2 text-white">
                <div className="min-w-0 flex-1 text-right">
                  <div className="flex flex-nowrap items-center gap-1.5 text-[10.5px] sm:text-[11px] text-white/95 tabular-nums min-w-0">
                    <button
                      type="button"
                      onClick={() => setActiveSalonModal('REVIEWS')}
                      data-testid="minimal-salon-rating-trigger"
                      className="inline-flex items-center gap-1 font-extrabold bg-white/15 hover:bg-white/25 backdrop-blur-xs px-2 py-0.5 rounded-full transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                      title="مشاهده نظرات و ثبت امتیاز ستاره‌ای"
                    >
                      {(() => {
                        const ratingInfo = resolveBusinessRatingDisplay({
                          rating: business.rating,
                          reviewCount: business.reviewCount,
                          actualReviewsCount: bizReviews.length,
                        });
                        if (!ratingInfo.hasReviews) {
                          return (
                            <>
                              <Star className="w-3 h-3 text-amber-300/85 shrink-0" />
                              <span>بدون نظر</span>
                              <span className="text-[10px] text-white/80 font-bold">
                                (۰ نظر)
                              </span>
                            </>
                          );
                        }
                        return (
                          <>
                            <Star className="w-3 h-3 fill-[#F59E0B] text-[#F59E0B] shrink-0" />
                            <span>
                              {toPersianDigits(ratingInfo.rating.toFixed(1))}
                            </span>
                            <span className="text-[10px] text-white/80 font-bold">
                              ({toPersianDigits(ratingInfo.reviewCount)} نظر)
                            </span>
                          </>
                        );
                      })()}
                    </button>
                    <span className="shrink-0 text-white/70">·</span>
                    <span className="inline-flex items-center gap-0.5 min-w-0 truncate whitespace-nowrap">
                      <MapPin className="w-3 h-3 shrink-0" />
                      <span className="truncate">
                        {business.city}
                        {business.neighborhood ? `، ${business.neighborhood}` : ''}
                      </span>
                    </span>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-white/20 backdrop-blur-sm text-[10.5px] font-extrabold whitespace-nowrap tabular-nums shrink-0">
                  {activeSection === 'workshops'
                    ? `${toPersianDigits(publicWorkshops.length)} دوره فعال`
                    : `${toPersianDigits(activeServiceCount)} خدمت فعال`}
                </span>
              </div>
            </div>

            <div className="px-4 py-2.5 flex items-center justify-between border-t border-[#F1F5F9] dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowSalonInfo((prev) => !prev)}
                data-testid="minimal-salon-info-toggle"
                className="text-xs font-bold text-[#0057FF] dark:text-[#38BDF8] inline-flex items-center gap-1 cursor-pointer min-h-[36px]"
              >
                <Info className="w-3.5 h-3.5" />
                <span>{showSalonInfo ? 'بستن اطلاعات سالن' : 'درباره مجموعه و آدرس'}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${
                    showSalonInfo ? 'rotate-180' : ''
                  }`}
                />
              </button>
              <span className="text-[11px] text-[#64748B] dark:text-slate-400 tabular-nums">
                {activeSection === 'workshops'
                  ? 'ثبت‌نام آنلاین دوره فعال'
                  : `بیعانه آنلاین: ${toPersianDigits(depositPercent)}٪`}
              </span>
            </div>

              {showSalonInfo ? (
                <div
                  data-testid="minimal-salon-info-panel"
                  className="px-4 pb-4 pt-3 border-t border-[#F1F5F9] dark:border-slate-800 space-y-3 text-xs text-[#475569] dark:text-slate-300"
                >
                  {business.aboutText || business.shortDescription ? (
                    <p className="leading-relaxed">
                      {business.aboutText || business.shortDescription}
                    </p>
                  ) : null}

                  {/* ۴ آیکون ارتباط سریع: اینستاگرام، آدرس، مشاوره و اشتراک‌گذاری */}
                  <div
                    data-testid="minimal-salon-quick-actions"
                    className="grid grid-cols-4 gap-2 pt-0.5"
                  >
                    {instagramInfo ? (
                      <a
                        href={instagramInfo.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-testid="minimal-action-instagram"
                        title={`اینستاگرام @${instagramInfo.handle}`}
                        className="min-h-[60px] rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/80 hover:bg-[#EFF6FF] dark:hover:bg-slate-800 border border-[#E8EEF6] dark:border-slate-700/80 flex flex-col items-center justify-center gap-1.5 p-2 transition-colors"
                      >
                        <Instagram className="w-4 h-4 text-[#0057FF] dark:text-[#38BDF8]" />
                        <span className="text-[10.5px] font-bold text-[#061138] dark:text-slate-200">
                          اینستاگرام
                        </span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        data-testid="minimal-action-instagram"
                        onClick={() =>
                          showToast(
                            'شناسه اینستاگرام این مجموعه هنوز ثبت نشده است.',
                            'warning'
                          )
                        }
                        className="min-h-[60px] rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/80 hover:bg-[#EFF6FF] dark:hover:bg-slate-800 border border-[#E8EEF6] dark:border-slate-700/80 flex flex-col items-center justify-center gap-1.5 p-2 transition-colors cursor-pointer"
                      >
                        <Instagram className="w-4 h-4 text-[#0057FF] dark:text-[#38BDF8]" />
                        <span className="text-[10.5px] font-bold text-[#061138] dark:text-slate-200">
                          اینستاگرام
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      data-testid="minimal-action-address"
                      onClick={() => setActiveSalonModal('MAP')}
                      className="min-h-[60px] rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/80 hover:bg-[#EFF6FF] dark:hover:bg-slate-800 border border-[#E8EEF6] dark:border-slate-700/80 flex flex-col items-center justify-center gap-1.5 p-2 transition-colors cursor-pointer"
                    >
                      <MapPin className="w-4 h-4 text-[#0057FF] dark:text-[#38BDF8]" />
                      <span className="text-[10.5px] font-bold text-[#061138] dark:text-slate-200">
                        آدرس
                      </span>
                    </button>

                    <button
                      type="button"
                      data-testid="minimal-action-consultation"
                      onClick={() => {
                        if (!isRealLoggedInUser) {
                          setGuestGateAction('درخواست مشاوره از سالن');
                          return;
                        }
                        setConsultSubmitted(false);
                        setConsultPhone(authUser?.phone || '');
                        setActiveSalonModal('CONSULTATION');
                      }}
                      className="min-h-[60px] rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/80 hover:bg-[#EFF6FF] dark:hover:bg-slate-800 border border-[#E8EEF6] dark:border-slate-700/80 flex flex-col items-center justify-center gap-1.5 p-2 transition-colors cursor-pointer"
                    >
                      <MessageCircle className="w-4 h-4 text-[#0057FF] dark:text-[#38BDF8]" />
                      <span className="text-[10.5px] font-bold text-[#061138] dark:text-slate-200">
                        مشاوره
                      </span>
                    </button>

                    <button
                      type="button"
                      data-testid="minimal-action-share"
                      onClick={() => {
                        setShareLinkCopied(false);
                        setActiveSalonModal('SHARE');
                      }}
                      className="min-h-[60px] rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/80 hover:bg-[#EFF6FF] dark:hover:bg-slate-800 border border-[#E8EEF6] dark:border-slate-700/80 flex flex-col items-center justify-center gap-1.5 p-2 transition-colors cursor-pointer"
                    >
                      <Share2 className="w-4 h-4 text-[#0057FF] dark:text-[#38BDF8]" />
                      <span className="text-[10.5px] font-bold text-[#061138] dark:text-slate-200">
                        اشتراک‌گذاری
                      </span>
                    </button>
                  </div>

                  {/* دسترسی سریع به امتیازدهی ستاره‌ای و دیدگاه مشتریان */}
                  <button
                    type="button"
                    data-testid="minimal-info-reviews-trigger"
                    onClick={() => setActiveSalonModal('REVIEWS')}
                    className="w-full min-h-[44px] rounded-2xl bg-[#FFFBEB] dark:bg-amber-950/30 border border-[#FDE68A] dark:border-amber-800/50 px-3 py-2 flex items-center justify-between gap-2 text-right transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[#92400E] dark:text-amber-300">
                      {(() => {
                        const ratingInfo = resolveBusinessRatingDisplay({
                          rating: business.rating,
                          reviewCount: business.reviewCount,
                          actualReviewsCount: bizReviews.length,
                        });
                        if (!ratingInfo.hasReviews) {
                          return (
                            <>
                              <Star className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                              <span>هنوز دیدگاهی ثبت نشده است (۰ دیدگاه)</span>
                            </>
                          );
                        }
                        return (
                          <>
                            <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B] shrink-0" />
                            <span>
                              امتیاز {toPersianDigits(ratingInfo.rating.toFixed(1))} از ۵ ({toPersianDigits(ratingInfo.reviewCount)} دیدگاه)
                            </span>
                          </>
                        );
                      })()}
                    </span>
                    <span className="text-[11px] font-black text-[#0057FF] dark:text-[#38BDF8] inline-flex items-center gap-0.5 shrink-0">
                      <span>ثبت ستاره و نظر</span>
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </span>
                  </button>
                </div>
              ) : null}
          </div>
        ) : null}

        {/* نمای دوره‌ها و ورکشاپ‌های آموزشی درون همان محیط مینیمال */}
        {activeSection === 'workshops' ? (
          <div data-testid="minimal-workshops-view" className="space-y-3.5">
            {publicWorkshops.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-[22px] border border-[#E8EEF6] dark:border-slate-800 p-6 text-center space-y-3">
                <p className="text-xs font-extrabold text-[#061138] dark:text-white">
                  در حال حاضر دوره فعالی برای این مجموعه منتشر نشده است
                </p>
                {bizServices.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => switchSection('booking')}
                    className="px-5 py-2.5 rounded-full bg-[#061138] dark:bg-[#0057FF] text-white text-xs font-extrabold cursor-pointer"
                  >
                    مشاهده خدمات و رزرو نوبت
                  </button>
                ) : null}
              </div>
            ) : (
              publicWorkshops.map((w) => {
                const stats = computeWorkshopCapacityStats(
                  w,
                  workshopRegistrations
                );
                const pricing = getWorkshopPricingSummary(w);
                const isSyllabusOpen = expandedWorkshopSyllabusIds.includes(
                  w.id
                );
                return (
                  <article
                    key={w.id}
                    data-testid={`minimal-workshop-card-${w.id}`}
                    className="bg-white dark:bg-slate-900 rounded-[22px] border border-[#E8EEF6] dark:border-slate-800 p-4 space-y-3 shadow-[0_8px_24px_-14px_rgba(6,17,56,0.08)]"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0 space-y-1.5 text-right">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-2 py-0.5 rounded-lg bg-[#E0ECFF] dark:bg-blue-950/60 text-[#0057FF] dark:text-[#38BDF8] text-[10.5px] font-extrabold">
                            {getWorkshopModeLabel(w.mode)}
                          </span>
                          <span className="px-2 py-0.5 rounded-lg bg-[#F1F5F9] dark:bg-slate-800 text-[#475569] dark:text-slate-300 text-[10.5px] font-bold">
                            {w.categoryLabel}
                          </span>
                          {w.certificateIncluded ? (
                            <span className="px-2 py-0.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-[10.5px] font-bold inline-flex items-center gap-0.5">
                              <Award className="w-3 h-3" />
                              <span>ارائه گواهی‌نامه</span>
                            </span>
                          ) : null}
                        </div>
                        <h3 className="text-sm font-black text-[#061138] dark:text-white leading-snug">
                          {w.title}
                        </h3>
                        <p className="text-[11px] font-semibold text-[#64748B] dark:text-slate-400">
                          مدرس: {w.instructorName}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/80 border border-[#E8EEF6] dark:border-slate-700/80 p-3 space-y-1.5 text-[11px] text-[#475569] dark:text-slate-300 tabular-nums">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#0057FF] dark:text-[#38BDF8] shrink-0" />
                        <span>
                          {w.dateJalali} · {w.timeLabel} ({w.durationLabel})
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#0057FF] dark:text-[#38BDF8] shrink-0" />
                        <span className="truncate">{w.locationText}</span>
                      </div>
                    </div>

                    {w.syllabus ? (
                      <div className="space-y-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedWorkshopSyllabusIds((prev) =>
                              prev.includes(w.id)
                                ? prev.filter((id) => id !== w.id)
                                : [...prev, w.id]
                            )
                          }
                          className="text-[11px] font-bold text-[#0057FF] dark:text-[#38BDF8] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <span>
                            {isSyllabusOpen
                              ? 'بستن سرفصل‌های دوره'
                              : 'مشاهده سرفصل‌ها و توضیحات دوره'}
                          </span>
                          <ChevronDown
                            className={`w-3.5 h-3.5 transition-transform ${
                              isSyllabusOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                        {isSyllabusOpen ? (
                          <p className="text-[11.5px] text-[#475569] dark:text-slate-300 leading-6 whitespace-pre-line bg-[#FAFBFD] dark:bg-slate-800/50 rounded-2xl p-3 border border-[#E8EEF6] dark:border-slate-800">
                            {w.syllabus}
                          </p>
                        ) : null}
                      </div>
                    ) : null}

                    {(() => {
                      const safePreview = redactWorkshopCurriculumForPublic(w);
                      const modList = safePreview.academyConfig?.modules || [];
                      const totalLes = modList.reduce(
                        (s, m) => s + (m.lessons?.length || 0),
                        0
                      );
                      const freePreviews = modList.flatMap((m) =>
                        (m.lessons || []).filter((l) => l.isFreePreview)
                      );
                      const toolsCount =
                        safePreview.academyConfig?.requiredTools?.length || 0;
                      if (totalLes === 0 && toolsCount === 0) return null;
                      return (
                        <div className="rounded-2xl bg-[#F5F9FF] dark:bg-blue-950/20 border border-[#DBEAFE] dark:border-blue-900/40 p-3 space-y-1.5 text-[11px] text-[#334155] dark:text-slate-200">
                          <div className="flex flex-wrap items-center justify-between gap-2 font-extrabold text-[#0057FF] dark:text-[#38BDF8] tabular-nums">
                            <span>
                              کلاس آنلاین اختصاصی · {toPersianDigits(modList.length)} فصل ({toPersianDigits(totalLes)} جلسه)
                            </span>
                            {toolsCount > 0 ? (
                              <span>چک‌لیست {toPersianDigits(toolsCount)} ابزار</span>
                            ) : null}
                          </div>
                          {freePreviews.length > 0 ? (
                            <p className="text-[10.5px] text-[#475569] dark:text-slate-300">
                              پیش‌نمایش رایگان: {freePreviews.map((l) => l.title).slice(0, 2).join(' · ')}
                            </p>
                          ) : null}
                        </div>
                      );
                    })()}

                    <div className="pt-2.5 border-t border-[#F1F5F9] dark:border-slate-800 flex items-center justify-between gap-2 tabular-nums">
                      <div className="text-right space-y-0.5">
                        <p className="text-xs font-black text-[#061138] dark:text-white">
                          {pricing.primaryLabel}
                        </p>
                        {pricing.subLabel ? (
                          <p className="text-[10.5px] font-bold text-[#0057FF] dark:text-[#38BDF8]">
                            {pricing.subLabel}
                          </p>
                        ) : null}
                      </div>
                      <span
                        className={`text-[11px] font-extrabold ${
                          stats.isFull
                            ? 'text-rose-600'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {formatRemainingSeatsPersian(
                          stats.remainingSeats,
                          w.capacity
                        )}
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={stats.isFull}
                      onClick={() => openMinimalWorkshopModal(w)}
                      data-testid={`minimal-open-workshop-register-${w.id}`}
                      className="w-full h-11 rounded-full bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0057FF] disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-extrabold transition-colors cursor-pointer"
                    >
                      {stats.isFull
                        ? 'ظرفیت تکمیل شد'
                        : pricing.payableNowToman > 0
                          ? 'ثبت‌نام و رزرو صندلی'
                          : 'ثبت‌نام رایگان در دوره'}
                    </button>
                  </article>
                );
              })
            )}
          </div>
        ) : null}

        {/* گام ۱: انتخاب خدمات و افزودنی‌ها */}
        {activeSection === 'booking' && step === 1 ? (
          <div
            data-testid="minimal-booking-step-1"
            className={`space-y-4 ${stepAnimClass}`}
          >
            {/* استوری‌های فعال این مجموعه */}
            {bizStories.length > 0 ? (
              <section
                aria-label="استوری‌های این مجموعه"
                data-testid="minimal-salon-stories-strip"
                className="bg-white dark:bg-slate-900 rounded-[20px] border border-[#E8EEF6] dark:border-slate-800 px-3.5 py-3"
              >
                <div className="flex items-start gap-3.5 overflow-x-auto pb-0.5 no-scrollbar">
                  {bizStories.map((st, idx) => (
                    <InstagramStoryCircle
                      key={st.id}
                      size="sm"
                      title={st.title}
                      imageUrl={st.imageUrl}
                      fallbackAvatar={
                        business.avatarUrl ||
                        business.coverUrl ||
                        DEFAULT_STORY_COVER_URL
                      }
                      testId={`minimal-salon-story-circle-${idx}`}
                      onClick={() => setActiveStoryIndex(idx)}
                    />
                  ))}
                </div>
              </section>
            ) : null}

            {/* گالری نمونه‌کارهای مجموعه */}
            {bizGallery.length > 0 ? (
              <section
                aria-label="نمونه‌کارهای مجموعه"
                data-testid="minimal-salon-portfolio-gallery"
                className="space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 px-1">
                  <h3 className="text-xs font-black text-[#061138] dark:text-white">
                    نمونه‌کارهای این مجموعه
                  </h3>
                  <span className="text-[11px] font-bold text-[#64748B] dark:text-slate-400 tabular-nums">
                    {toPersianDigits(bizGallery.length)} تصویر
                  </span>
                </div>
                <div className="flex items-stretch gap-2.5 overflow-x-auto snap-x snap-mandatory pb-1 no-scrollbar">
                  {bizGallery.map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      data-testid={`minimal-gallery-card-${idx}`}
                      onClick={() => setLightboxPhotoIndex(idx)}
                      className="group relative w-40 sm:w-44 aspect-[4/3] shrink-0 snap-start rounded-2xl overflow-hidden bg-[#EEF3FA] dark:bg-slate-800 border border-[#E8EEF6] dark:border-slate-800 text-right cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0057FF]"
                    >
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#061138]/85 via-[#061138]/20 to-transparent" />
                      <div className="absolute bottom-2 inset-x-2.5 text-white">
                        <span className="text-[9.5px] font-bold text-white/80 block truncate">
                          {item.categoryLabel}
                        </span>
                        <p className="text-[11px] font-extrabold truncate">
                          {item.title}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            ) : null}

            {/* لاین‌های خدماتی مختلف کسب‌وکار (در صورت چندلاین بودن) */}
            {activeBusinessLineSlugs.length > 1 ? (
              <div
                data-testid="minimal-booking-service-lines"
                className="bg-white dark:bg-slate-900 rounded-[20px] border border-[#E8EEF6] dark:border-slate-800 p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 px-0.5">
                  <span className="text-[11.5px] font-black text-[#061138] dark:text-white">
                    انتخاب لاین خدماتی
                  </span>
                  <span className="text-[10.5px] font-bold text-[#64748B] dark:text-slate-400 tabular-nums">
                    {toPersianDigits(activeBusinessLineSlugs.length)} لاین فعال
                  </span>
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                  <button
                    type="button"
                    data-testid="minimal-line-tab-ALL"
                    onClick={() => {
                      setSelectedLineFilter('ALL');
                      setServiceCatFilter('ALL');
                    }}
                    className={`min-h-[36px] px-3 py-1.5 rounded-xl text-[11px] font-extrabold shrink-0 whitespace-nowrap transition-colors cursor-pointer border ${
                      effectiveLineFilter === 'ALL'
                        ? 'bg-[#0057FF] border-[#0057FF] text-white shadow-[0_4px_12px_-4px_rgba(0,87,255,0.45)]'
                        : 'bg-[#F8FAFC] dark:bg-slate-800 border-[#E2E8F0] dark:border-slate-700 text-[#475569] dark:text-slate-300 hover:border-[#93C5FD]'
                    }`}
                  >
                    همه لاین‌ها ({toPersianDigits(bizServices.length)})
                  </button>
                  {activeBusinessLineSlugs.map((lineSlug) => {
                    const lineCount = bizServices.filter((s) =>
                      doesServiceMatchLine(s, lineSlug)
                    ).length;
                    const isLineActive = effectiveLineFilter === lineSlug;
                    return (
                      <button
                        key={lineSlug}
                        type="button"
                        data-testid={`minimal-line-tab-${lineSlug}`}
                        onClick={() => {
                          setSelectedLineFilter(lineSlug);
                          setServiceCatFilter('ALL');
                        }}
                        className={`min-h-[36px] px-3 py-1.5 rounded-xl text-[11px] font-extrabold shrink-0 whitespace-nowrap transition-colors cursor-pointer border ${
                          isLineActive
                            ? 'bg-[#0057FF] border-[#0057FF] text-white shadow-[0_4px_12px_-4px_rgba(0,87,255,0.45)]'
                            : 'bg-[#F8FAFC] dark:bg-slate-800 border-[#E2E8F0] dark:border-slate-700 text-[#475569] dark:text-slate-300 hover:border-[#93C5FD]'
                        }`}
                      >
                        {getServiceLineLabel(lineSlug)} ({toPersianDigits(lineCount)})
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {/* جستجو و فیلتر خدمات */}
            {bizServices.length > 4 ? (
              <div className="space-y-2.5">
                <div className="relative">
                  <Search className="w-4 h-4 text-[#94A3B8] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={serviceSearch}
                    onChange={(e) => setServiceSearch(e.target.value)}
                    placeholder="جستجوی خدمت در این مجموعه..."
                    className="w-full h-11 pr-10 pl-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E5ECF6] dark:border-slate-800 text-xs font-semibold text-[#061138] dark:text-white focus:border-[#0057FF] focus:outline-none"
                  />
                </div>
                {activeBusinessLineSlugs.length <= 1 && serviceCategories.length > 1 ? (
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                    <button
                      type="button"
                      onClick={() => setServiceCatFilter('ALL')}
                      className={`px-3 py-1.5 rounded-full text-[11px] font-bold shrink-0 cursor-pointer ${
                        serviceCatFilter === 'ALL'
                          ? 'bg-[#0057FF] text-white'
                          : 'bg-white dark:bg-slate-900 text-[#475569] dark:text-slate-300 border border-[#E5ECF6] dark:border-slate-800'
                      }`}
                    >
                      همه خدمات
                    </button>
                    {serviceCategories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setServiceCatFilter(cat)}
                        className={`px-3 py-1.5 rounded-full text-[11px] font-bold shrink-0 cursor-pointer ${
                          serviceCatFilter === cat
                            ? 'bg-[#0057FF] text-white'
                            : 'bg-white dark:bg-slate-900 text-[#475569] dark:text-slate-300 border border-[#E5ECF6] dark:border-slate-800'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* لیست خدمات قابل انتخاب چندگانه */}
            <div className="space-y-2.5">
              {visibleServices.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 rounded-[20px] border border-[#E8EEF6] dark:border-slate-800 p-6 text-center space-y-2">
                  <p className="text-xs font-extrabold text-[#061138] dark:text-white">
                    خدمتی در این بخش یافت نشد
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedLineFilter('ALL');
                      setServiceCatFilter('ALL');
                      setServiceSearch('');
                    }}
                    className="text-[11px] font-bold text-[#0057FF] dark:text-[#38BDF8] cursor-pointer"
                  >
                    نمایش همه خدمات مجموعه
                  </button>
                </div>
              ) : null}
              {visibleServices.map((srv) => {
                const isSelected = selectedServiceIds.includes(srv.id);
                const isExpanded = expandedServiceIds.includes(srv.id);
                const cleanDescription = getMeaningfulServiceDescription(srv);
                const packageItems = (srv.packageIncludes ?? []).filter((item) =>
                  Boolean(item && item.trim())
                );
                const showDetailsTrigger = shouldShowServiceDetailsTrigger(srv);
                return (
                  <div
                    key={srv.id}
                    data-testid={`minimal-service-card-${srv.id}`}
                    className={`rounded-[20px] border transition-all overflow-hidden ${
                      isSelected
                        ? 'bg-[#F0F6FF] dark:bg-blue-950/40 border-[#0057FF] shadow-[0_6px_18px_-10px_rgba(0,87,255,0.28)]'
                        : 'bg-white dark:bg-slate-900 border-[#E8EEF6] dark:border-slate-800'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleService(srv.id)}
                      className="w-full p-3.5 text-right flex items-start justify-between gap-3 cursor-pointer"
                    >
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border ${
                              isSelected
                                ? 'bg-[#0057FF] border-[#0057FF] text-white'
                                : 'border-[#CBD5E1] dark:border-slate-600'
                            }`}
                          >
                            {isSelected ? <Check className="w-3 h-3" /> : null}
                          </span>
                          <h3 className="text-xs sm:text-sm font-black text-[#061138] dark:text-white truncate">
                            {srv.title}
                          </h3>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 pr-7 text-[11px] text-[#64748B] dark:text-slate-400 tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-[#0057FF] dark:text-[#38BDF8] shrink-0" />
                            <span>{formatDurationMinutes(srv.durationMinutes)}</span>
                          </span>
                          <span>·</span>
                          <span className="font-extrabold text-[#061138] dark:text-white inline-flex flex-wrap items-center gap-1.5">
                            <span>{formatServicePriceDisplay(srv)}</span>
                            {srv.pricingType === 'RANGE' ? (
                              <span className="text-[10px] font-bold text-[#B45309] dark:text-amber-400">
                                (بازه‌ای)
                              </span>
                            ) : srv.pricingType === 'STARTING_FROM' ? (
                              <span className="text-[10px] font-bold text-[#0369A1] dark:text-[#38BDF8]">
                                (قیمت پایه)
                              </span>
                            ) : null}
                          </span>
                        </div>
                      </div>

                      {showDetailsTrigger ? (
                        <span
                          role="button"
                          tabIndex={0}
                          onClick={(e) => {
                            e.stopPropagation();
                            setExpandedServiceIds((prev) =>
                              prev.includes(srv.id)
                                ? prev.filter((id) => id !== srv.id)
                                : [...prev, srv.id]
                            );
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              e.stopPropagation();
                              setExpandedServiceIds((prev) =>
                                prev.includes(srv.id)
                                  ? prev.filter((id) => id !== srv.id)
                                  : [...prev, srv.id]
                              );
                            }
                          }}
                          className="text-[11px] font-bold text-[#0057FF] dark:text-[#38BDF8] shrink-0 pt-0.5 inline-flex items-center gap-1"
                        >
                          <span>
                            {isExpanded
                              ? 'بستن'
                              : packageItems.length > 0
                                ? `شامل ${toPersianDigits(packageItems.length)} مورد`
                                : 'توضیحات'}
                          </span>
                          <ChevronDown
                            className={`w-3.5 h-3.5 transition-transform ${
                              isExpanded ? 'rotate-180' : ''
                            }`}
                          />
                        </span>
                      ) : null}
                    </button>

                    {isExpanded && showDetailsTrigger ? (
                      <div className="px-4 pb-3.5 pt-2.5 border-t border-[#E2E8F0]/60 dark:border-slate-800 space-y-2.5 text-[11.5px]">
                        {cleanDescription ? (
                          <p className="leading-relaxed text-[#475569] dark:text-slate-300 whitespace-pre-line">
                            {cleanDescription}
                          </p>
                        ) : null}

                        {packageItems.length > 0 ? (
                          <div className="space-y-1.5">
                            <span className="text-[11px] font-extrabold text-[#0057FF] dark:text-[#38BDF8] block">
                              این پکیج شامل موارد زیر است:
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {packageItems.map((item, idx) => (
                                <span
                                  key={`${srv.id}-pkg-${idx}`}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-[#061138] dark:text-slate-200 text-[11px] font-bold"
                                >
                                  <CheckCircle2 className="w-3 h-3 text-[#10B981] shrink-0" />
                                  <span>{item}</span>
                                </span>
                              ))}
                            </div>
                          </div>
                        ) : null}
                      </div>
                    ) : null}

                    {/* افزودنی‌های خدمت در صورت انتخاب شدن */}
                    {isSelected && srv.addons && srv.addons.length > 0 ? (
                      <div className="px-4 pb-3 pt-2 border-t border-[#DBEAFE] dark:border-blue-900/50 space-y-1.5">
                        <p className="text-[10.5px] font-bold text-[#0057FF] dark:text-[#38BDF8]">
                          افزودنی‌های اختیاری این خدمت:
                        </p>
                        {srv.addons.map((ad) => {
                          const key = makeServiceAddonKey(srv.id, ad.id);
                          const addonChecked = selectedAddonKeys.includes(key);
                          return (
                            <label
                              key={ad.id}
                              className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#061138] dark:text-slate-200 cursor-pointer py-1"
                            >
                              <span className="inline-flex items-center gap-2 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={addonChecked}
                                  onChange={() =>
                                    handleToggleAddon(srv.id, ad.id)
                                  }
                                  className="w-4 h-4 accent-[#0057FF] shrink-0"
                                />
                                <span className="truncate">{ad.title}</span>
                                {ad.durationMinutes ? (
                                  <span className="text-[10px] font-bold text-[#64748B] dark:text-slate-400 tabular-nums shrink-0">
                                    +{toPersianDigits(ad.durationMinutes)} دقیقه
                                  </span>
                                ) : null}
                              </span>
                              <span className="tabular-nums text-[#0057FF] dark:text-[#38BDF8] shrink-0">
                                {ad.priceToman > 0
                                  ? `+${formatPriceToman(ad.priceToman)}`
                                  : 'رایگان'}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* گام ۲: انتخاب متخصص، روز و ساعت مراجعه */}
        {activeSection === 'booking' && step === 2 ? (
          <div
            data-testid="minimal-booking-step-2"
            className={`space-y-4 ${stepAnimClass}`}
          >
            {/* انتخاب متخصص (در صورت وجود بیش از ۱ متخصص واجد شرایط برای خدمت انتخابی) */}
            {eligibleStep2Specialists.length > 1 ? (
              <div className="bg-white dark:bg-slate-900 rounded-[22px] border border-[#E8EEF6] dark:border-slate-800 p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-black text-[#061138] dark:text-white">
                  <UserCheck className="w-4 h-4 text-[#0057FF]" />
                  <span>انتخاب متخصص</span>
                </div>
                <div className="flex gap-2.5 overflow-x-auto pb-1 no-scrollbar">
                  {eligibleStep2Specialists.map((sp) => {
                    const isSpecActive = selectedSpecialist?.id === sp.id;
                    return (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() =>
                          updateBookingDraft({
                            specialistId: sp.id,
                            linkedSpecialistBusinessId:
                              sp.linkedSpecialistBusinessId,
                            hostBusinessId: sp.linkedSpecialistBusinessId
                              ? business.id
                              : undefined,
                            timeSlot: '',
                          })
                        }
                        className={`min-w-[120px] p-2.5 rounded-2xl border text-center space-y-1.5 transition-all cursor-pointer shrink-0 ${
                          isSpecActive
                            ? 'bg-[#EFF6FF] dark:bg-blue-950/40 border-[#0057FF]'
                            : 'bg-[#F8FAFC] dark:bg-slate-800 border-[#E2E8F0] dark:border-slate-700'
                        }`}
                      >
                        <img
                          src={sp.avatarUrl || TIMETO_CUSTOMER_AVATARS[0].src}
                          alt={sp.fullName}
                          className="w-11 h-11 rounded-full object-cover mx-auto border border-white dark:border-slate-700"
                        />
                        <p className="text-[11.5px] font-black text-[#061138] dark:text-white truncate">
                          {sp.fullName}
                        </p>
                        <p className="text-[10px] text-[#64748B] dark:text-slate-400 truncate">
                          {sp.roleTitle}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {/* تقویم افقی ۱۴ روز آینده */}
            <div className="bg-white dark:bg-slate-900 rounded-[22px] border border-[#E8EEF6] dark:border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-black text-[#061138] dark:text-white">
                  <Calendar className="w-4 h-4 text-[#0057FF]" />
                  <span>انتخاب روز مراجعه</span>
                </div>
                {firstAvailableDay &&
                firstAvailableDay.date !== bookingDraft.dateJalali ? (
                  <button
                    type="button"
                    onClick={() =>
                      updateBookingDraft({
                        dateJalali: firstAvailableDay.date,
                        timeSlot: '',
                      })
                    }
                    className="text-[11px] font-bold text-[#0057FF] dark:text-[#38BDF8] hover:underline cursor-pointer"
                  >
                    اولین روز خالی ({firstAvailableDay.dayName})
                  </button>
                ) : null}
              </div>

              <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                {upcomingDaysAvailability.map((d) => {
                  const isSel = d.date === bookingDraft.dateJalali;
                  return (
                    <button
                      key={d.date}
                      type="button"
                      onClick={() =>
                        updateBookingDraft({
                          dateJalali: d.date,
                          timeSlot: '',
                        })
                      }
                      data-testid={`minimal-day-btn-${d.date}`}
                      className={`min-w-[82px] py-2.5 px-2 rounded-2xl border text-center space-y-1 transition-all cursor-pointer shrink-0 ${
                        isSel
                          ? 'bg-[#061138] dark:bg-[#0057FF] border-[#061138] dark:border-[#0057FF] text-white shadow-sm'
                          : !d.isOpen || d.freeCount === 0
                            ? 'bg-[#F8FAFC] dark:bg-slate-800/50 border-[#E2E8F0] dark:border-slate-800 text-[#94A3B8]'
                            : 'bg-white dark:bg-slate-900 border-[#E2E8F0] dark:border-slate-800 text-[#061138] dark:text-white'
                      }`}
                    >
                      <p className="text-[10.5px] font-bold">{d.dayName}</p>
                      <p className="text-xs font-black tabular-nums">
                        {d.date}
                      </p>
                      <p
                        className={`text-[10px] font-bold tabular-nums ${
                          isSel
                            ? 'text-white/85'
                            : d.isOpen && d.freeCount > 0
                              ? 'text-[#059669] dark:text-emerald-400'
                              : 'text-[#94A3B8]'
                        }`}
                      >
                        {!d.isOpen
                          ? 'تعطیل'
                          : d.freeCount > 0
                            ? `${toPersianDigits(d.freeCount)} خالی`
                            : 'تکمیل'}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ساعت‌های خالی این روز */}
            <div className="bg-white dark:bg-slate-900 rounded-[22px] border border-[#E8EEF6] dark:border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between text-xs font-black text-[#061138] dark:text-white">
                <span className="inline-flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#0057FF]" />
                  <span>ساعت مراجعه</span>
                </span>
                <span className="text-[11px] font-bold text-[#64748B] dark:text-slate-400 tabular-nums">
                  مدت: {formatDurationMinutes(totalSelectedDurationMinutes)}
                </span>
              </div>

              {effectiveMinAdvanceNoticeMinutes > 0 ? (
                <div
                  data-testid="minimal-advance-notice-policy"
                  className="rounded-xl bg-[#F4F7FE] dark:bg-slate-800/70 border border-[#DBEAFE] dark:border-slate-700 px-3 py-2 text-[11px] leading-5 text-[#334155] dark:text-slate-300 font-semibold"
                >
                  طبق قانون این مجموعه، رزرو آنلاین حداقل تا{' '}
                  <strong className="font-black text-[#0057FF] dark:text-[#60A5FA]">
                    {formatMinAdvanceNoticePersian(effectiveMinAdvanceNoticeMinutes)}
                  </strong>{' '}
                  قبل از شروع نوبت امکان‌پذیر است؛ ساعت‌های غیرمجاز به‌صورت غیرفعال نمایش داده شده‌اند.
                </div>
              ) : null}

              {isLoadingSlots ? (
                <div className="py-6 text-center text-xs text-[#64748B]">
                  در حال بارگذاری ساعت‌های آزاد...
                </div>
              ) : slotsLoadError ? (
                <div
                  role="alert"
                  data-testid="minimal-slots-load-error"
                  className="rounded-xl bg-[#FEF2F2] dark:bg-red-950/35 border border-[#FECACA] dark:border-red-900/60 px-3.5 py-4 text-center space-y-2.5"
                >
                  <p className="text-xs font-bold text-[#991B1B] dark:text-red-300 leading-5">
                    {slotsLoadError}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSlotsRefreshTick((t) => t + 1)}
                    className="inline-flex items-center justify-center min-h-[40px] px-4 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-extrabold cursor-pointer transition-colors"
                  >
                    تلاش مجدد
                  </button>
                </div>
              ) : !effectiveDayWorkingHour?.isOpen ? (
                <div className="py-6 text-center text-xs font-bold text-[#94A3B8]">
                  این روز تعطیل است؛ لطفاً روز دیگری را انتخاب کنید.
                </div>
              ) : timeSlotOptions.length === 0 ? (
                <div className="py-6 text-center text-xs font-bold text-[#94A3B8]">
                  برای این روز نوبتی تعریف نشده است؛ روز دیگری را انتخاب کنید.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {timeSlotOptions.filter((s) => s.available).length === 0 ? (
                    <div className="rounded-xl bg-[#FFFBEB] dark:bg-amber-950/30 border border-[#FDE68A] dark:border-amber-800/50 px-3 py-2 text-[11px] font-bold text-[#92400E] dark:text-amber-300 text-center">
                      {effectiveMinAdvanceNoticeMinutes > 0 &&
                      timeSlotOptions.some((s) =>
                        (s.reason || '').includes('حداقل فاصله زمانی')
                      )
                        ? `به‌دلیل قانون حداقل فاصله زمانی رزرو (${formatMinAdvanceNoticePersian(effectiveMinAdvanceNoticeMinutes)})، ساعت آزادی برای این روز باقی نمانده است؛ لطفاً روز بعد را انتخاب کنید.`
                        : 'ساعت قابل رزروی برای این روز باقی نمانده است؛ لطفاً روز دیگری را انتخاب کنید.'}
                    </div>
                  ) : null}
                  {slotConflictBanner ? (
                    <div
                      data-testid="minimal-slot-conflict-banner"
                      className="rounded-xl bg-[#FFFBEB] dark:bg-amber-950/35 border border-[#FCD34D] dark:border-amber-800/60 px-3 py-2.5 space-y-2"
                    >
                      <div className="flex items-start gap-2 text-[11px] font-bold text-[#92400E] dark:text-amber-300 leading-relaxed">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{slotConflictBanner.message}</span>
                      </div>
                      {slotConflictBanner.suggestedSlots.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-bold text-[#B45309] dark:text-amber-400">
                            ساعت‌های خالی نزدیک:
                          </span>
                          {slotConflictBanner.suggestedSlots.map((sug) => (
                            <button
                              key={sug}
                              type="button"
                              onClick={() => {
                                updateBookingDraft({ timeSlot: sug });
                                setSlotConflictBanner(null);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-[#F59E0B]/60 text-[#92400E] dark:text-amber-200 text-[10.5px] font-black tabular-nums cursor-pointer hover:bg-[#FEF3C7]"
                            >
                              {toPersianDigits(sug)}
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                  <div
                    data-testid="minimal-time-slots-grid"
                    className="grid grid-cols-3 gap-2"
                  >
                    {timeSlotOptions.map((slot) => {
                      const isSelected = bookingDraft.timeSlot === slot.time;
                      const isHeld = Boolean(slot.isHeld && !slot.available);
                      return (
                        <button
                          key={slot.time}
                          type="button"
                          disabled={!slot.available}
                          title={
                            slot.available
                              ? `رزرو ساعت ${toPersianDigits(slot.time)}`
                              : slot.reason || 'غیرقابل رزرو'
                          }
                          aria-label={
                            slot.available
                              ? `ساعت ${toPersianDigits(slot.time)}`
                              : `ساعت ${toPersianDigits(slot.time)} غیرفعال: ${slot.reason || 'غیرقابل رزرو'}`
                          }
                          onClick={() => {
                            setSlotConflictBanner(null);
                            updateBookingDraft({ timeSlot: slot.time });
                          }}
                          data-testid={`minimal-slot-${slot.time}`}
                          className={`min-h-[44px] py-1 rounded-xl text-xs font-extrabold tabular-nums transition-all flex flex-col items-center justify-center leading-tight ${
                            isHeld
                              ? 'bg-[#FFFBEB] dark:bg-amber-950/30 border border-[#FDE68A] dark:border-amber-800/50 text-[#B45309] dark:text-amber-300 cursor-not-allowed'
                              : !slot.available
                                ? 'bg-[#F1F5F9] dark:bg-slate-800/50 text-[#94A3B8] line-through cursor-not-allowed opacity-70'
                                : isSelected
                                  ? 'bg-[#0057FF] text-white shadow-[0_6px_14px_rgba(0,87,255,0.28)] cursor-pointer'
                                  : 'bg-[#F3F6FC] dark:bg-slate-800 text-[#061138] dark:text-slate-100 hover:border hover:border-[#0057FF] cursor-pointer'
                          }`}
                        >
                          <span>{toPersianDigits(slot.time)}</span>
                          {isHeld ? (
                            <span className="text-[9px] font-bold text-[#D97706] dark:text-amber-400 mt-0.5">
                              در حال رزرو
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : null}

        {/* گام ۳: تایید مشخصات، کد تخفیف و پرداخت آنلاین یا کیف پول */}
        {activeSection === 'booking' && step === 3 ? (
          <div
            data-testid="minimal-booking-step-3"
            className={`space-y-4 ${stepAnimClass}`}
          >
            {slotHoldExpiresAtMs && slotHoldRemainingSec > 0 ? (
              <div
                data-testid="minimal-slot-hold-timer"
                className={`rounded-2xl px-3.5 py-2.5 border flex items-center justify-between gap-2 text-xs ${
                  slotHoldRemainingSec <= 60
                    ? 'bg-[#FFFBEB] dark:bg-amber-950/35 border-[#FCD34D] dark:border-amber-800/60 text-[#92400E] dark:text-amber-200'
                    : 'bg-[#EFF6FF] dark:bg-blue-950/30 border-[#BFDBFE] dark:border-blue-900/60 text-[#1E3A8A] dark:text-blue-200'
                }`}
              >
                <div className="flex items-center gap-2 font-bold min-w-0">
                  <Clock className="w-4 h-4 shrink-0" />
                  <span className="truncate">
                    این ساعت موقتاً برای شما نگه داشته شده است
                  </span>
                </div>
                <span className="font-black tabular-nums text-sm shrink-0">
                  {formatCountdownPersian(slotHoldRemainingSec)}
                </span>
              </div>
            ) : null}
            {isFlashOfferUsable && activeFlashOffer ? (
              <div className="rounded-[20px] border border-amber-200 dark:border-amber-900/60 bg-amber-50/80 dark:bg-amber-950/30 px-4 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <div className="text-xs font-black text-amber-900 dark:text-amber-300">
                    پیشنهاد ساعت خالی فوری فعال است
                  </div>
                  <div className="text-[11px] font-semibold text-amber-800/90 dark:text-amber-200/80">
                    {flashOfferDiscountToman > 0
                      ? `${formatPriceToman(flashOfferDiscountToman)} تخفیف ویژه به صورت خودکار اعمال شد`
                      : 'پیش از پایان مهلت، پرداخت بیعانه را تکمیل کنید'}
                  </div>
                </div>
                <span
                  dir="ltr"
                  className="text-sm font-black text-amber-900 dark:text-amber-300 tabular-nums shrink-0"
                >
                  {
                    formatFlashCountdownPersian(
                      activeFlashOffer.expiresAtMs,
                      flashNowMs
                    ).compactClock
                  }
                </span>
              </div>
            ) : null}

            {/* خلاصه نوبت انتخابی */}
            <div className="bg-white dark:bg-slate-900 rounded-[22px] border border-[#E8EEF6] dark:border-slate-800 p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-black text-sm text-[#061138] dark:text-white">
                  {business.name}
                </span>
                <button
                  type="button"
                  onClick={() => goToStep(2)}
                  className="text-[11px] font-bold text-[#0057FF] dark:text-[#38BDF8] cursor-pointer"
                >
                  تغییر زمان
                </button>
              </div>
              <p className="text-[#475569] dark:text-slate-300 font-semibold">
                {selectedServicesSummary.combinedTitle || primaryService?.title}
              </p>
              <div className="flex flex-wrap items-center gap-3 text-[11.5px] text-[#64748B] dark:text-slate-400 tabular-nums pt-1 border-t border-[#F1F5F9] dark:border-slate-800">
                <span>متخصص: {selectedSpecialist?.fullName || business.ownerName}</span>
                <span>·</span>
                <span>
                  {bookingDraft.dateJalali} ساعت {toPersianDigits(bookingDraft.timeSlot)}
                </span>
              </div>
            </div>

            {/* مشخصات مراجع */}
            <div className="bg-white dark:bg-slate-900 rounded-[22px] border border-[#E8EEF6] dark:border-slate-800 p-4 space-y-3">
              <h2 className="text-xs font-black text-[#061138] dark:text-white">
                مشخصات مراجع
              </h2>
              <div className="space-y-2.5">
                <input
                  type="text"
                  value={bookingDraft.customerName}
                  onChange={(e) =>
                    updateBookingDraft({ customerName: e.target.value })
                  }
                  placeholder="نام و نام خانوادگی"
                  data-testid="minimal-booking-customer-name"
                  className="w-full h-11 px-4 rounded-xl bg-[#F3F6FC] dark:bg-slate-800 text-xs font-bold text-[#061138] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0057FF]/30"
                />
                <input
                  type="tel"
                  dir="ltr"
                  value={bookingDraft.customerPhone}
                  onChange={(e) =>
                    updateBookingDraft({
                      customerPhone: normalizeIranMobileInput(e.target.value),
                    })
                  }
                  placeholder="09123456789"
                  data-testid="minimal-booking-customer-phone"
                  className="w-full h-11 px-4 rounded-xl bg-[#F3F6FC] dark:bg-slate-800 text-xs font-bold text-[#061138] dark:text-white tabular-nums text-left focus:outline-none focus:ring-2 focus:ring-[#0057FF]/30"
                />
                <textarea
                  rows={2}
                  value={bookingDraft.customerNotes}
                  onChange={(e) =>
                    updateBookingDraft({ customerNotes: e.target.value })
                  }
                  placeholder="توضیحات اختیاری برای متخصص (مثلاً حساسیت پوستی یا مدل دلخواه)..."
                  className="w-full p-3 rounded-xl bg-[#F3F6FC] dark:bg-slate-800 text-xs font-semibold text-[#061138] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0057FF]/30"
                />
              </div>
            </div>

            {/* کد تخفیف */}
            <div className="bg-white dark:bg-slate-900 rounded-[22px] border border-[#E8EEF6] dark:border-slate-800 p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-black text-[#061138] dark:text-white">
                <Tag className="w-4 h-4 text-[#0057FF]" />
                <span>کد تخفیف دارید؟</span>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  dir="ltr"
                  value={discountInput}
                  onChange={(e) => setDiscountInput(e.target.value)}
                  disabled={Boolean(appliedDiscount)}
                  placeholder="کد تخفیف..."
                  data-testid="minimal-discount-input"
                  className="flex-1 h-10 px-3 rounded-xl bg-[#F3F6FC] dark:bg-slate-800 text-xs font-bold text-[#061138] dark:text-white uppercase focus:outline-none"
                />
                {appliedDiscount ? (
                  <button
                    type="button"
                    onClick={handleRemoveDiscount}
                    className="px-4 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 text-xs font-extrabold cursor-pointer"
                  >
                    حذف
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isApplyingDiscount}
                    onClick={() => void handleApplyDiscount()}
                    data-testid="minimal-discount-apply-btn"
                    className="px-4 h-10 rounded-xl bg-[#061138] dark:bg-[#0057FF] text-white text-xs font-extrabold cursor-pointer"
                  >
                    {isApplyingDiscount ? '...' : 'اعمال'}
                  </button>
                )}
              </div>
              {discountFeedback ? (
                <p
                  className={`text-[11px] font-bold ${
                    discountFeedback.tone === 'success'
                      ? 'text-[#059669] dark:text-emerald-400'
                      : 'text-[#DC2626] dark:text-red-400'
                  }`}
                >
                  {discountFeedback.message}
                </p>
              ) : null}
            </div>

            {/* جدول محاسبه بیعانه و جزئیات مالی */}
            <div className="bg-white dark:bg-slate-900 rounded-[22px] border border-[#E8EEF6] dark:border-slate-800 p-4 space-y-2.5 text-xs tabular-nums">
              <div className="flex items-center justify-between text-[#64748B] dark:text-slate-400">
                <span>مجموع مبلغ خدمات</span>
                <span className="font-bold text-[#061138] dark:text-white">
                  {formatPriceToman(rawTotalServicePriceToman)}
                </span>
              </div>
              {effectiveDiscountAmountToman > 0 ? (
                <div className="flex items-center justify-between text-[#059669] dark:text-emerald-400">
                  <span>تخفیف اعمال‌شده</span>
                  <span className="font-bold">
                    -{formatPriceToman(effectiveDiscountAmountToman)}
                  </span>
                </div>
              ) : null}
              <div className="flex items-center justify-between text-[#64748B] dark:text-slate-400">
                <span>بیعانه آنلاین ({toPersianDigits(depositPercent)}٪)</span>
                <span className="font-bold text-[#061138] dark:text-white">
                  {formatPriceToman(depositAmountToman)}
                </span>
              </div>
              {customerGatewayAndTaxFeeToman > 0 ? (
                <div className="flex items-center justify-between text-[#64748B] dark:text-slate-400">
                  <span>کارمزد درگاه و مالیات</span>
                  <span className="font-bold text-[#061138] dark:text-white">
                    {formatPriceToman(customerGatewayAndTaxFeeToman)}
                  </span>
                </div>
              ) : null}
              <div className="pt-2 border-t border-[#F1F5F9] dark:border-slate-800 flex items-center justify-between font-black text-sm text-[#0057FF] dark:text-[#38BDF8]">
                <span>مبلغ قابل پرداخت اکنون</span>
                <span>{formatPriceToman(totalOnlinePayableToman)}</span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#64748B] dark:text-slate-400">
                <span>مانده تسویه در سالن</span>
                <span className="font-bold">
                  {formatPriceToman(remainingInSalonToman)}
                </span>
              </div>
              <div className="mt-1 rounded-xl bg-[#F4F7FE] dark:bg-slate-800/70 border border-[#DBEAFE] dark:border-slate-700 px-3 py-2 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-[#0057FF] dark:text-[#60A5FA] shrink-0 mt-0.5" />
                <p className="text-[11px] leading-relaxed text-[#334155] dark:text-slate-300 font-semibold">
                  {cancelPolicySummary.summaryText}{' '}
                  در صورت لغو از سمت سالن، کل مبلغ پرداختی به کیف پول شما برمی‌گردد.
                </p>
              </div>
            </div>

            {/* انتخاب روش پرداخت: درگاه زیبال یا کیف پول */}
            <div className="bg-white dark:bg-slate-900 rounded-[22px] border border-[#E8EEF6] dark:border-slate-800 p-4 space-y-2.5">
              <h2 className="text-xs font-black text-[#061138] dark:text-white">
                روش پرداخت
              </h2>
              <button
                type="button"
                onClick={() => setPaymentMethod('GATEWAY')}
                data-testid="minimal-pay-gateway"
                className={`w-full p-3.5 rounded-2xl border flex items-center justify-between text-right cursor-pointer transition-all ${
                  paymentMethod === 'GATEWAY'
                    ? 'bg-[#EFF6FF] dark:bg-blue-950/40 border-[#0057FF]'
                    : 'bg-[#F8FAFC] dark:bg-slate-800 border-[#E2E8F0] dark:border-slate-700'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <CreditCard className="w-4 h-4 text-[#0057FF]" />
                  <span>
                    <span className="block text-xs font-black text-[#061138] dark:text-white">
                      درگاه پرداخت اینترنتی زیبال
                    </span>
                    <span className="block text-[10.5px] text-[#64748B] dark:text-slate-400">
                      پرداخت امن با کلیه کارت‌های عضو شتاب
                    </span>
                  </span>
                </span>
                <span
                  className={`w-4 h-4 rounded-full border-2 ${
                    paymentMethod === 'GATEWAY'
                      ? 'border-[#0057FF] bg-[#0057FF]'
                      : 'border-[#CBD5E1]'
                  }`}
                />
              </button>

              <div
                className={`p-3.5 rounded-2xl border transition-all space-y-2 ${
                  paymentMethod === 'WALLET'
                    ? 'bg-[#EFF6FF] dark:bg-blue-950/40 border-[#0057FF]'
                    : 'bg-[#F8FAFC] dark:bg-slate-800 border-[#E2E8F0] dark:border-slate-700'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setPaymentMethod('WALLET')}
                  data-testid="minimal-pay-wallet"
                  className="w-full flex items-center justify-between text-right cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Wallet className="w-4 h-4 text-[#0057FF]" />
                    <span>
                      <span className="block text-xs font-black text-[#061138] dark:text-white">
                        کیف پول من در تایم تو
                      </span>
                      <span className="block text-[10.5px] text-[#64748B] dark:text-slate-400 tabular-nums">
                        موجودی: {formatPriceToman(customerWalletBalanceToman)}
                      </span>
                    </span>
                  </span>
                  <span
                    className={`w-4 h-4 rounded-full border-2 ${
                      paymentMethod === 'WALLET'
                        ? 'border-[#0057FF] bg-[#0057FF]'
                        : 'border-[#CBD5E1]'
                    }`}
                  />
                </button>

                {!hasEnoughWalletBalance ? (
                  <div className="flex items-center justify-between pt-1 text-[11px]">
                    <span className="text-[#D97706] font-bold">
                      موجودی کمتر از مبلغ بیعانه است
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setQuickTopUpAmount(
                          Math.max(
                            50000,
                            totalOnlinePayableToman - customerWalletBalanceToman
                          )
                        );
                        setIsQuickTopUpOpen(true);
                      }}
                      className="inline-flex items-center gap-1 font-extrabold text-[#0057FF] dark:text-[#38BDF8] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>شارژ فوری کیف پول</span>
                    </button>
                  </div>
                ) : null}
              </div>
            </div>

            {zibalRedirectCard ? (
              <div className="bg-[#EFF6FF] dark:bg-blue-950/40 rounded-[20px] border border-[#93C5FD] p-4 text-center space-y-2.5">
                <p className="text-xs font-black text-[#061138] dark:text-white">
                  درگاه پرداخت زیبال آماده است
                </p>
                <a
                  href={zibalRedirectCard.paymentUrl}
                  target="_top"
                  className="w-full h-11 rounded-full bg-[#0057FF] text-white text-xs font-extrabold inline-flex items-center justify-center"
                >
                  انتقال به صفحه پرداخت ({formatPriceToman(zibalRedirectCard.amountToman)})
                </a>
              </div>
            ) : null}

            {formError ? (
              <p
                role="alert"
                className="text-xs font-bold text-[#DC2626] dark:text-red-400 bg-[#FEF2F2] dark:bg-red-950/30 rounded-2xl p-3 text-center"
              >
                {formError}
              </p>
            ) : null}
          </div>
        ) : null}

        {/* گام ۴: رسید تاییدیه نهایی درون محیط مینیمال */}
        {activeSection === 'booking' && step === 4 && receipt ? (
          <div
            data-testid="minimal-booking-receipt"
            className={`space-y-4 ${stepAnimClass}`}
          >
            <div className="bg-white dark:bg-slate-900 rounded-[26px] border border-[#E8EEF6] dark:border-slate-800 p-6 text-center space-y-4 shadow-[0_14px_34px_-16px_rgba(6,17,56,0.12)]">
              {receipt.status === AppointmentStatus.Confirmed ? (
                <div className="w-16 h-16 mx-auto rounded-full bg-[#ECFDF5] dark:bg-emerald-950/60 text-[#10B981] flex items-center justify-center">
                  <Check className="w-8 h-8" strokeWidth={3} />
                </div>
              ) : (
                <div className="w-16 h-16 mx-auto rounded-full bg-[#FFFBEB] dark:bg-amber-950/50 border border-[#FDE68A] dark:border-amber-800/60 text-[#D97706] dark:text-amber-400 flex items-center justify-center">
                  <Clock className="w-8 h-8" strokeWidth={2.5} />
                </div>
              )}

              <div className="space-y-1.5">
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-extrabold ${
                    receipt.status === AppointmentStatus.Confirmed
                      ? 'text-[#059669] dark:text-emerald-400'
                      : 'text-[#B45309] dark:text-amber-400'
                  }`}
                >
                  {receipt.status === AppointmentStatus.Confirmed
                    ? 'تایید نهایی توسط سالن'
                    : 'وضعیت: در انتظار تایید صاحب سالن'}
                </span>
                <h2 className="text-base font-black text-[#061138] dark:text-white">
                  {receipt.status === AppointmentStatus.Confirmed
                    ? 'نوبت شما با موفقیت ثبت و تایید شد!'
                    : 'پرداخت انجام شد و درخواست نوبت ثبت گردید'}
                </h2>
                <p className="text-xs text-[#64748B] dark:text-slate-400 leading-6">
                  {receipt.status === AppointmentStatus.Confirmed
                    ? 'جزئیات نوبت در بخش «نوبت‌های من» همیشه در دسترس شماست.'
                    : 'نوبت شما ثبت شد؛ وضعیت پس از تایید صاحب سالن در بخش «نوبت‌های من» به‌روزرسانی می‌شود.'}
                </p>
              </div>

              <div className="rounded-2xl bg-[#F3F6FC] dark:bg-slate-800 p-4 space-y-2.5 text-xs tabular-nums text-right">
                <div className="flex items-center justify-between">
                  <span className="text-[#64748B] dark:text-slate-400">کد پیگیری نوبت</span>
                  <span className="font-mono font-black text-[#0057FF] dark:text-[#38BDF8]">
                    {receipt.referenceCode}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#64748B] dark:text-slate-400">مجموعه</span>
                  <span className="font-black text-[#061138] dark:text-white">
                    {receipt.businessName}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#64748B] dark:text-slate-400">خدمت</span>
                  <span className="font-bold text-[#061138] dark:text-white truncate max-w-[60%]">
                    {receipt.serviceTitle}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#64748B] dark:text-slate-400">تاریخ و ساعت</span>
                  <span className="font-black text-[#061138] dark:text-white">
                    {receipt.dateJalali} · {toPersianDigits(receipt.timeSlot)}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[#E2E8F0] dark:border-slate-700">
                  <span className="text-[#64748B] dark:text-slate-400">پرداخت‌شده</span>
                  <span className="font-black text-[#059669] dark:text-emerald-400">
                    {formatPriceToman(receipt.depositPaidToman)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#64748B] dark:text-slate-400">مانده در سالن</span>
                  <span className="font-bold text-[#061138] dark:text-white">
                    {formatPriceToman(receipt.remainingInSalonToman)}
                  </span>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  data-testid="minimal-receipt-add-calendar-btn"
                  onClick={() => {
                    const ok = downloadAppointmentIcs({
                      referenceCode: receipt.referenceCode,
                      businessName: receipt.businessName,
                      serviceTitle: receipt.serviceTitle,
                      dateJalali: receipt.dateJalali,
                      timeSlot: receipt.timeSlot,
                      durationMinutes: totalSelectedDurationMinutes || 60,
                      location: business?.address || receipt.businessName,
                    });
                    if (ok) {
                      showToast('فایل یادآور تقویم دانلود شد ✓');
                    } else {
                      showToast('امکان ساخت فایل تقویم برای این تاریخ وجود نداشت.', 'info');
                    }
                  }}
                  className="w-full h-11 rounded-full bg-[#EFF6FF] dark:bg-blue-950/50 border border-[#BFDBFE] dark:border-blue-800/70 hover:bg-[#DBEAFE] text-[#0057FF] dark:text-[#60A5FA] text-xs font-extrabold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <CalendarPlus className="w-4 h-4" />
                  <span>افزودن به تقویم گوشی</span>
                </button>
                <Link
                  to="/me/appointments"
                  data-testid="minimal-receipt-appointments-link"
                  className="w-full h-11 rounded-full bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0057FF] text-white text-xs font-extrabold flex items-center justify-center transition-colors"
                >
                  مشاهده نوبت‌های من
                </Link>
                <Link
                  to="/me"
                  className="w-full h-11 rounded-full bg-[#F3F6FC] dark:bg-slate-800 text-[#061138] dark:text-white text-xs font-extrabold flex items-center justify-center"
                >
                  بازگشت به داشبورد
                </Link>
              </div>
            </div>

            <BookingPendingApprovalModal
              isOpen={
                isPendingApprovalModalOpen &&
                receipt.status !== AppointmentStatus.Confirmed
              }
              businessName={receipt.businessName}
              serviceTitle={receipt.serviceTitle}
              dateJalali={receipt.dateJalali}
              timeSlot={receipt.timeSlot}
              referenceCode={receipt.referenceCode}
              onClose={() => setIsPendingApprovalModalOpen(false)}
              onViewAppointments={() => {
                setIsPendingApprovalModalOpen(false);
                navigate('/me/appointments');
              }}
            />
          </div>
        ) : null}
      </div>

      {/* نوار اقدام پایین تک‌دکمه‌ای و خلوت در مراحل ۱ تا ۳ رزرو نوبت */}
      {activeSection === 'booking' && step < 4 ? (
        <div className="fixed bottom-0 inset-x-0 z-40 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] pt-2.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-[#E8EEF6] dark:border-slate-800">
          <div className="max-w-[480px] mx-auto flex items-center justify-between gap-3">
            <div className="min-w-0 text-right tabular-nums">
              {step === 3 ? (
                <>
                  <p className="text-[10.5px] text-[#64748B] dark:text-slate-400">
                    مبلغ بیعانه قابل پرداخت
                  </p>
                  <p className="text-xs sm:text-sm font-black text-[#0057FF] dark:text-[#38BDF8]">
                    {formatPriceToman(totalOnlinePayableToman)}
                  </p>
                </>
              ) : selectedServiceIds.length === 0 ? (
                <>
                  <p className="text-[10.5px] text-[#64748B] dark:text-slate-400">
                    هنوز خدمتی انتخاب نشده
                  </p>
                  <p className="text-xs font-extrabold text-[#061138] dark:text-white truncate">
                    لطفاً خدمت دلخواه را انتخاب کنید
                  </p>
                </>
              ) : (
                <>
                  <p className="text-[10.5px] text-[#64748B] dark:text-slate-400">
                    {toPersianDigits(selectedServiceIds.length)} خدمت ·{' '}
                    {formatDurationMinutes(totalSelectedDurationMinutes)}
                  </p>
                  <p className="text-xs sm:text-sm font-black text-[#061138] dark:text-white truncate">
                    {rawTotalServicePriceToman > 0
                      ? formatPriceToman(rawTotalServicePriceToman)
                      : 'نوبت حضوری'}
                  </p>
                </>
              )}
            </div>

            {step === 1 ? (
              <button
                type="button"
                disabled={selectedServiceIds.length === 0}
                onClick={() => goToStep(2)}
                data-testid="minimal-booking-next-step1"
                className={`px-5 h-11 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors shrink-0 ${
                  selectedServiceIds.length === 0
                    ? 'bg-[#E2E8F0] dark:bg-slate-800 text-[#94A3B8] dark:text-slate-500 cursor-not-allowed'
                    : 'bg-[#0057FF] hover:bg-[#0044CC] text-white cursor-pointer'
                }`}
              >
                <span>
                  {selectedServiceIds.length === 0
                    ? 'انتخاب خدمت'
                    : 'ادامه به انتخاب زمان'}
                </span>
                <ChevronLeft className="w-4 h-4" />
              </button>
            ) : step === 2 ? (
              <button
                type="button"
                disabled={!canProceedToPayment || isAcquiringHold}
                onClick={() => void handleProceedFromStep2()}
                data-testid="minimal-booking-next-step2"
                className="px-6 h-11 rounded-full bg-[#0057FF] hover:bg-[#0044CC] disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
              >
                {isAcquiringHold ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : null}
                <span>
                  {isAcquiringHold
                    ? 'در حال بررسی و رزرو موقت...'
                    : 'ادامه به تایید و پرداخت'}
                </span>
                {!isAcquiringHold ? <ChevronLeft className="w-4 h-4" /> : null}
              </button>
            ) : (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void handleCompletePayment()}
                data-testid="minimal-booking-pay-submit"
                className="px-6 h-11 rounded-full bg-[#0057FF] hover:bg-[#0044CC] disabled:opacity-55 text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>
                  {isSubmitting
                    ? 'در حال ثبت...'
                    : totalOnlinePayableToman === 0
                      ? 'ثبت نهایی نوبت'
                      : paymentMethod === 'WALLET'
                        ? 'پرداخت از کیف پول'
                        : 'پرداخت آنلاین و ثبت نوبت'}
                </span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <CustomerMinimalBottomNav />
      )}

      {/* مودال شارژ فوری کیف پول هنگام پرداخت */}
      {isQuickTopUpOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setIsQuickTopUpOpen(false)}
          className="fixed inset-0 z-[80] bg-[#061138]/55 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[360px] bg-white dark:bg-slate-900 rounded-[24px] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-[#061138] dark:text-white">
                شارژ فوری کیف پول
              </h3>
              <button
                type="button"
                onClick={() => setIsQuickTopUpOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#64748B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[100000, 200000, 500000, 1000000].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setQuickTopUpAmount(amt)}
                  className={`py-2.5 rounded-xl border text-xs font-extrabold tabular-nums cursor-pointer ${
                    quickTopUpAmount === amt
                      ? 'bg-[#0057FF] text-white border-[#0057FF]'
                      : 'bg-[#F8FAFC] dark:bg-slate-800 text-[#061138] dark:text-white border-[#E2E8F0] dark:border-slate-700'
                  }`}
                >
                  {formatPriceToman(amt)}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={isConnectingTopUp}
              onClick={() => void handleQuickWalletTopUp()}
              className="w-full h-11 rounded-full bg-[#061138] dark:bg-[#0057FF] text-white text-xs font-extrabold cursor-pointer"
            >
              {isConnectingTopUp ? 'در حال انتقال...' : 'پرداخت و شارژ کیف پول'}
            </button>
          </div>
        </div>
      ) : null}

      {/* مودال آدرس و مسیریابی */}
      {activeSalonModal === 'MAP' ? (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="minimal-salon-map-modal"
          onClick={() => setActiveSalonModal(null)}
          className="fixed inset-0 z-[80] bg-[#061138]/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] bg-white dark:bg-slate-900 rounded-t-[28px] sm:rounded-[28px] p-5 space-y-4 shadow-2xl border border-[#E8EEF6] dark:border-slate-800"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-black text-[#061138] dark:text-white">
                نشانی و مسیریابی {business.name}
              </h3>
              <button
                type="button"
                onClick={() => setActiveSalonModal(null)}
                aria-label="بستن"
                className="w-9 h-9 rounded-full bg-[#F1F5F9] dark:bg-slate-800 flex items-center justify-center text-[#475569] dark:text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/80 border border-[#E8EEF6] dark:border-slate-700 p-3.5 space-y-2 text-xs">
              <p className="font-extrabold text-[#061138] dark:text-white flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#0057FF] dark:text-[#38BDF8] shrink-0" />
                <span>
                  {business.city}
                  {business.neighborhood ? ` · ${business.neighborhood}` : ''}
                </span>
              </p>
              <p className="text-[#475569] dark:text-slate-300 leading-relaxed">
                {business.address || 'نشانی دقیق پس از ثبت نوبت در رسید شما درج می‌شود.'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={async () => {
                  const fullAddr = [
                    business.city,
                    business.neighborhood,
                    business.address,
                  ]
                    .filter(Boolean)
                    .join('، ');
                  try {
                    await navigator.clipboard.writeText(fullAddr);
                    showToast('نشانی کامل مجموعه کپی شد.');
                  } catch {
                    showToast('امکان کپی خودکار وجود نداشت.', 'warning');
                  }
                }}
                className="h-11 rounded-full bg-[#F1F5F9] dark:bg-slate-800 text-[#061138] dark:text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-4 h-4" />
                <span>کپی نشانی</span>
              </button>
              <a
                href={
                  business.address && business.address.trim().length >= 5
                    ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
                        [business.city || 'اصفهان', business.neighborhood, business.address]
                          .filter(Boolean)
                          .join('، ')
                      )}`
                    : `https://www.google.com/maps?q=${business.mapLat ?? 32.6362},${business.mapLng ?? 51.665}`
                }
                target="_blank"
                rel="noopener noreferrer"
                className="h-11 rounded-full bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <span>مسیریابی نقشه</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      ) : null}

      {/* مودال درخواست مشاوره رایگان */}
      {activeSalonModal === 'CONSULTATION' ? (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="minimal-salon-consultation-modal"
          onClick={() => setActiveSalonModal(null)}
          className="fixed inset-0 z-[80] bg-[#061138]/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] bg-white dark:bg-slate-900 rounded-t-[28px] sm:rounded-[28px] p-5 space-y-4 shadow-2xl border border-[#E8EEF6] dark:border-slate-800"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-black text-[#061138] dark:text-white">
                درخواست مشاوره رایگان با {business.name}
              </h3>
              <button
                type="button"
                onClick={() => setActiveSalonModal(null)}
                aria-label="بستن"
                className="w-9 h-9 rounded-full bg-[#F1F5F9] dark:bg-slate-800 flex items-center justify-center text-[#475569] dark:text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {consultSubmitted ? (
              <div className="p-4 rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/40 border border-[#A7F3D0] dark:border-emerald-800/60 text-center space-y-2 text-xs">
                <CheckCircle2 className="w-8 h-8 text-[#10B981] mx-auto" />
                <p className="font-extrabold text-[#065F46] dark:text-emerald-300 text-sm">
                  درخواست مشاوره شما برای پذیرش سالن ارسال شد
                </p>
                <p className="text-[#047857] dark:text-emerald-400 leading-relaxed">
                  کارشناسان «{business.name}» در ساعات کاری با شماره شما تماس می‌گیرند.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveSalonModal(null)}
                  className="mt-2 h-10 px-6 rounded-full bg-[#065F46] text-white text-xs font-extrabold cursor-pointer"
                >
                  بستن
                </button>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!consultQuestion.trim()) {
                    showToast(
                      'لطفاً سوال یا خدمت مورد نظر خود را برای مشاوره بنویسید.',
                      'warning'
                    );
                    return;
                  }
                  setConsultSubmitted(true);
                  setConsultQuestion('');
                  showToast('درخواست مشاوره شما با موفقیت ثبت شد.');
                }}
                className="space-y-3 text-xs"
              >
                <div className="space-y-1">
                  <label className="block font-bold text-[#061138] dark:text-slate-200">
                    شماره تماس جهت پاسخگویی
                  </label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={consultPhone}
                    onChange={(e) => setConsultPhone(e.target.value)}
                    placeholder="09131234567"
                    className="w-full h-11 px-3.5 rounded-2xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs font-bold text-[#061138] dark:text-white focus:border-[#0057FF] focus:outline-none"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="block font-bold text-[#061138] dark:text-slate-200">
                    موضوع یا سوال مشاوره
                  </label>
                  <textarea
                    rows={3}
                    value={consultQuestion}
                    onChange={(e) => setConsultQuestion(e.target.value)}
                    placeholder="سوال خود درباره رنگ، مدل، هزینه یا زمان‌بندی خدمت را بنویسید..."
                    className="w-full p-3.5 rounded-2xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs font-semibold text-[#061138] dark:text-white focus:border-[#0057FF] focus:outline-none"
                    required
                  />
                </div>
                <button
                  type="submit"
                  className="w-full h-11 rounded-full bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0057FF] text-white text-xs font-extrabold cursor-pointer transition-colors"
                >
                  ارسال درخواست مشاوره
                </button>
              </form>
            )}
          </div>
        </div>
      ) : null}

      {/* مودال اشتراک‌گذاری صفحه و QR سالن */}
      {activeSalonModal === 'SHARE' ? (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="minimal-salon-share-modal"
          onClick={() => setActiveSalonModal(null)}
          className="fixed inset-0 z-[80] bg-[#061138]/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[400px] bg-white dark:bg-slate-900 rounded-t-[28px] sm:rounded-[28px] p-5 space-y-4 shadow-2xl border border-[#E8EEF6] dark:border-slate-800 text-center"
          >
            <div className="flex items-center justify-between gap-2 text-right">
              <h3 className="text-sm font-black text-[#061138] dark:text-white">
                اشتراک‌گذاری {business.name}
              </h3>
              <button
                type="button"
                onClick={() => setActiveSalonModal(null)}
                aria-label="بستن"
                className="w-9 h-9 rounded-full bg-[#F1F5F9] dark:bg-slate-800 flex items-center justify-center text-[#475569] dark:text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {shareQrDataUrl ? (
              <div className="mx-auto w-44 h-44 rounded-3xl bg-white p-3 border border-[#E8EEF6] shadow-xs flex items-center justify-center">
                <img
                  src={shareQrDataUrl}
                  alt={`کد QR ${business.name}`}
                  className="w-full h-full object-contain"
                />
              </div>
            ) : null}

            <div className="rounded-2xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#E8EEF6] dark:border-slate-700 px-3 py-2.5 text-[11px] font-mono text-[#475569] dark:text-slate-300 truncate" dir="ltr">
              {shareShortLink.actualUrl}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(shareShortLink.actualUrl);
                    setShareLinkCopied(true);
                    showToast('لینک صفحه سالن کپی شد.');
                    window.setTimeout(() => setShareLinkCopied(false), 2000);
                  } catch {
                    showToast('امکان کپی خودکار وجود نداشت.', 'warning');
                  }
                }}
                className="h-11 rounded-full bg-[#F1F5F9] dark:bg-slate-800 text-[#061138] dark:text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {shareLinkCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{shareLinkCopied ? 'کپی شد' : 'کپی لینک'}</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (navigator.share) {
                    try {
                      await navigator.share({
                        title: business.name,
                        text: `رزرو آنلاین نوبت در ${business.name}`,
                        url: shareShortLink.actualUrl,
                      });
                      return;
                    } catch {
                      // fallback below
                    }
                  }
                  try {
                    await navigator.clipboard.writeText(shareShortLink.actualUrl);
                    setShareLinkCopied(true);
                    showToast('لینک اشتراک‌گذاری کپی شد.');
                  } catch {
                    showToast('امکان اشتراک‌گذاری وجود نداشت.', 'warning');
                  }
                }}
                className="h-11 rounded-full bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                <span>ارسال به دیگران</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* مودال امتیازدهی ۱ تا ۵ ستاره و دیدگاه‌های مشتریان */}
      {activeSalonModal === 'REVIEWS' ? (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="minimal-salon-reviews-modal"
          onClick={() => setActiveSalonModal(null)}
          className="fixed inset-0 z-[80] bg-[#061138]/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[460px] max-h-[88vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-t-[28px] sm:rounded-[28px] p-5 space-y-4 shadow-2xl border border-[#E8EEF6] dark:border-slate-800"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-black text-[#061138] dark:text-white">
                امتیاز و دیدگاه مشتریان {business.name}
              </h3>
              <button
                type="button"
                onClick={() => setActiveSalonModal(null)}
                aria-label="بستن"
                className="w-9 h-9 rounded-full bg-[#F1F5F9] dark:bg-slate-800 flex items-center justify-center text-[#475569] dark:text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* خلاصه امتیاز */}
            {(() => {
              const ratingInfo = resolveBusinessRatingDisplay({
                rating: business.rating,
                reviewCount: business.reviewCount,
                actualReviewsCount: bizReviews.length,
              });
              return (
                <div className="rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/80 border border-[#E8EEF6] dark:border-slate-700 p-4 flex items-center justify-between gap-4">
                  <div className="text-center shrink-0">
                    <p className="text-2xl font-black text-[#061138] dark:text-white tabular-nums">
                      {ratingInfo.hasReviews
                        ? toPersianDigits(ratingInfo.rating.toFixed(1))
                        : '—'}
                    </p>
                    <div className="flex items-center justify-center gap-0.5 mt-1">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`w-3.5 h-3.5 ${
                            ratingInfo.hasReviews && s <= Math.round(ratingInfo.rating)
                              ? 'fill-[#F59E0B] text-[#F59E0B]'
                              : 'text-slate-300 dark:text-slate-600'
                          }`}
                        />
                      ))}
                    </div>
                    <p className="text-[10.5px] text-[#64748B] dark:text-slate-400 mt-1 tabular-nums">
                      {toPersianDigits(ratingInfo.reviewCount)} دیدگاه
                    </p>
                  </div>
                  <div className="flex-1 space-y-1.5 text-[10.5px] tabular-nums">
                    {[
                      {
                        label: '۵ ستاره',
                        pct:
                          bizReviews.length > 0
                            ? Math.round(
                                (bizReviews.filter((r) => r.rating === 5).length /
                                  bizReviews.length) *
                                  100
                              )
                            : 0,
                      },
                      {
                        label: '۴ ستاره',
                        pct:
                          bizReviews.length > 0
                            ? Math.round(
                                (bizReviews.filter((r) => r.rating === 4).length /
                                  bizReviews.length) *
                                  100
                              )
                            : 0,
                      },
                      {
                        label: '۳ و کمتر',
                        pct:
                          bizReviews.length > 0
                            ? Math.round(
                                (bizReviews.filter((r) => r.rating <= 3).length /
                                  bizReviews.length) *
                                  100
                              )
                            : 0,
                      },
                    ].map((bar) => (
                      <div key={bar.label} className="flex items-center gap-2">
                        <span className="w-12 text-[#64748B] dark:text-slate-400">
                          {bar.label}
                        </span>
                        <div className="flex-1 h-1.5 rounded-full bg-white dark:bg-slate-700 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#F59E0B]"
                            style={{ width: `${bar.pct}%` }}
                          />
                        </div>
                        <span className="w-8 text-left font-bold text-[#061138] dark:text-white">
                          {toPersianDigits(bar.pct)}٪
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            {/* باکس ثبت ستاره و نظر */}
            <div className="rounded-2xl border border-[#E8EEF6] dark:border-slate-800 p-4 space-y-3">
              <h4 className="text-xs font-black text-[#061138] dark:text-white">
                ثبت امتیاز ستاره‌ای به {business.name}
              </h4>
              {!authUser ? (
                <div className="space-y-2.5 text-xs text-[#475569] dark:text-slate-300">
                  <p className="leading-relaxed">
                    برای ثبت ستاره و نظر واقعی، ابتدا با شماره موبایل خود وارد شوید تا عضویت مشتری شما در این مجموعه بررسی شود.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSalonModal(null);
                      navigate(
                        `/login?redirect=${encodeURIComponent(`/me/book/${business.slug}`)}`
                      );
                    }}
                    className="w-full h-10 rounded-full bg-[#061138] dark:bg-[#0057FF] text-white text-xs font-extrabold cursor-pointer"
                  >
                    ورود به حساب کاربری
                  </button>
                </div>
              ) : !isVerifiedCustomerOfBusiness ? (
                <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 space-y-1.5 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed">
                  <p className="font-extrabold">
                    ثبت امتیاز فقط پس از داشتن نوبت یا پرونده مشتری در این سالن فعال می‌شود
                  </p>
                  <p>
                    برای جلوگیری از امتیازهای غیرواقعی، سیستم پس از ثبت اولین نوبت شما در «{business.name}» بخش انتخاب ۱ تا ۵ ستاره را برایتان باز می‌کند.
                  </p>
                </div>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!isRealLoggedInUser) {
                      setActiveSalonModal(null);
                      setGuestGateAction('ثبت امتیاز و دیدگاه');
                      return;
                    }
                    if (reviewRating < 1 || reviewRating > 5) {
                      showToast(
                        'لطفاً ابتدا بین ۱ تا ۵ ستاره انتخاب کنید.',
                        'warning'
                      );
                      return;
                    }
                    const finalComment =
                      reviewComment.trim() ||
                      `ثبت امتیاز ${toPersianDigits(reviewRating)} ستاره توسط مشتری مجموعه`;
                    setIsSubmittingReview(true);
                    try {
                      const ok = await addReview({
                        businessId: business.id,
                        specialistSlug: selectedSpecialist?.slug,
                        serviceTitle:
                          reviewServiceTitle ||
                          bizServices[0]?.title ||
                          'خدمات زیبایی',
                        rating: reviewRating,
                        comment: finalComment,
                      });
                      if (ok) {
                        setReviewRating(0);
                        setReviewComment('');
                      }
                    } finally {
                      setIsSubmittingReview(false);
                    }
                  }}
                  className="space-y-3 text-xs"
                >
                  {bizServices.length > 0 ? (
                    <select
                      value={reviewServiceTitle || bizServices[0]?.title || ''}
                      onChange={(e) => setReviewServiceTitle(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs font-bold text-[#061138] dark:text-white focus:border-[#0057FF] focus:outline-none"
                    >
                      {bizServices.map((s) => (
                        <option key={s.id} value={s.title}>
                          {s.title}
                        </option>
                      ))}
                    </select>
                  ) : null}

                  <div className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700">
                    <div
                      className="flex items-center gap-1"
                      onMouseLeave={() => setReviewHoverRating(0)}
                    >
                      {[1, 2, 3, 4, 5].map((starVal) => {
                        const activeStars = reviewHoverRating || reviewRating;
                        const filled = starVal <= activeStars;
                        return (
                          <button
                            key={starVal}
                            type="button"
                            onMouseEnter={() => setReviewHoverRating(starVal)}
                            onClick={() => setReviewRating(starVal)}
                            data-testid={`minimal-star-btn-${starVal}`}
                            aria-label={`ثبت ${toPersianDigits(starVal)} ستاره`}
                            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all cursor-pointer border ${
                              filled
                                ? 'bg-amber-400/20 border-amber-400 text-amber-500 scale-105'
                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-300 dark:text-slate-600'
                            }`}
                          >
                            <Star
                              className={`w-4 h-4 ${
                                filled
                                  ? 'fill-amber-400 text-amber-500'
                                  : 'fill-transparent'
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>
                    <span className="text-[11px] font-extrabold text-[#475569] dark:text-slate-300">
                      {reviewRating === 0
                        ? 'ستاره بزنید'
                        : `${toPersianDigits(reviewRating)} ستاره`}
                    </span>
                  </div>

                  <textarea
                    rows={2}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="دیدگاه شما درباره کیفیت خدمات (اختیاری)..."
                    className="w-full p-3 rounded-2xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs font-semibold text-[#061138] dark:text-white focus:border-[#0057FF] focus:outline-none"
                  />

                  {reviewComment.trim().length > 0 &&
                  !validateReviewContent(reviewComment).valid ? (
                    <p className="text-[11px] text-rose-600 font-bold flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>{validateReviewContent(reviewComment).reason}</span>
                    </p>
                  ) : null}

                  <button
                    type="submit"
                    disabled={
                      isSubmittingReview ||
                      reviewRating < 1 ||
                      (reviewComment.trim().length > 0 &&
                        !validateReviewContent(reviewComment).valid)
                    }
                    className="w-full h-11 rounded-full bg-[#0057FF] hover:bg-[#0044CC] disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer transition-colors"
                  >
                    {isSubmittingReview
                      ? 'در حال ثبت...'
                      : 'ثبت امتیاز و دیدگاه'}
                  </button>
                </form>
              )}
            </div>

            {/* لیست دیدگاه‌های ثبت‌شده */}
            <div className="space-y-2.5">
              {bizReviews.length === 0 ? (
                <p className="text-center text-xs text-[#64748B] dark:text-slate-400 py-3">
                  هنوز دیدگاهی برای این مجموعه ثبت نشده است.
                </p>
              ) : (
                bizReviews.slice(0, 8).map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/70 border border-[#E8EEF6] dark:border-slate-800 p-3.5 space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-[#061138] dark:text-white">
                        {rev.authorName}
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#F59E0B] tabular-nums">
                        <Star className="w-3 h-3 fill-[#F59E0B] text-[#F59E0B]" />
                        {toPersianDigits(rev.rating)}
                      </span>
                    </div>
                    <p className="text-[10.5px] text-[#64748B] dark:text-slate-400">
                      {rev.serviceTitle} · {rev.dateJalali}
                    </p>
                    <p className="text-[#334155] dark:text-slate-200 leading-relaxed">
                      {rev.comment}
                    </p>
                    {rev.salonReply ? (
                      <div className="mt-2 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-[11px] text-[#475569] dark:text-slate-300">
                        <span className="font-extrabold text-[#0057FF] dark:text-[#38BDF8]">
                          پاسخ مجموعه:{' '}
                        </span>
                        {rev.salonReply}
                      </div>
                    ) : null}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* مودال ثبت‌نام دوره و ورکشاپ درون محیط مینیمال */}
      {selectedWorkshopForModal ? (() => {
        const w = selectedWorkshopForModal;
        const pricing = getWorkshopPricingSummary(w);
        const stats = computeWorkshopCapacityStats(w, workshopRegistrations);
        return (
          <div
            role="dialog"
            aria-modal="true"
            data-testid="minimal-workshop-register-modal"
            onClick={closeMinimalWorkshopModal}
            className="fixed inset-0 z-[80] bg-[#061138]/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[440px] max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-t-[28px] sm:rounded-[28px] p-5 space-y-4 shadow-2xl border border-[#E8EEF6] dark:border-slate-800"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-black text-[#061138] dark:text-white truncate">
                  {workshopSuccessReg
                    ? 'تاییدیه ثبت‌نام دوره'
                    : `ثبت‌نام در ${w.title}`}
                </h3>
                <button
                  type="button"
                  onClick={closeMinimalWorkshopModal}
                  aria-label="بستن"
                  className="w-9 h-9 rounded-full bg-[#F1F5F9] dark:bg-slate-800 flex items-center justify-center text-[#475569] dark:text-slate-300 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {workshopSuccessReg ? (
                <div
                  data-testid="minimal-workshop-registration-success"
                  className="space-y-4 text-center"
                >
                  <div className="w-14 h-14 mx-auto rounded-full bg-[#ECFDF5] dark:bg-emerald-950/60 text-[#10B981] flex items-center justify-center">
                    <CheckCircle2 className="w-7 h-7" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-sm font-black text-[#061138] dark:text-white">
                      صندلی شما با موفقیت رزرو شد
                    </h4>
                    <p className="text-xs text-[#64748B] dark:text-slate-400">
                      {workshopSuccessReg.workshop.title}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#F3F6FC] dark:bg-slate-800 p-4 space-y-2 text-xs tabular-nums text-right">
                    <div className="flex items-center justify-between">
                      <span className="text-[#64748B] dark:text-slate-400">
                        کد پیگیری ثبت‌نام
                      </span>
                      <span
                        dir="ltr"
                        className="font-mono font-black text-[#0057FF] dark:text-[#38BDF8]"
                      >
                        {workshopSuccessReg.trackingCode}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#64748B] dark:text-slate-400">
                        تاریخ و ساعت برگزاری
                      </span>
                      <span className="font-bold text-[#061138] dark:text-white">
                        {workshopSuccessReg.workshop.dateJalali} ·{' '}
                        {workshopSuccessReg.workshop.timeLabel}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#64748B] dark:text-slate-400">
                        مبلغ پرداخت‌شده
                      </span>
                      <span className="font-black text-[#059669] dark:text-emerald-400">
                        {workshopSuccessReg.amountPaidToman > 0
                          ? formatPriceToman(workshopSuccessReg.amountPaidToman)
                          : 'رایگان'}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Link
                      to="/me/appointments?tab=workshops"
                      data-testid="minimal-workshop-go-classroom"
                      className="w-full h-11 rounded-full bg-[#0057FF] hover:bg-blue-600 text-white text-xs font-extrabold flex items-center justify-center transition-colors"
                    >
                      ورود به کلاس درس و دوره‌های من
                    </Link>
                    <button
                      type="button"
                      onClick={closeMinimalWorkshopModal}
                      className="w-full h-11 rounded-full bg-[#061138] dark:bg-slate-800 hover:bg-[#0057FF] text-white text-xs font-extrabold cursor-pointer transition-colors"
                    >
                      بازگشت به لیست دوره‌ها
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleMinimalWorkshopSubmit}
                  data-testid="minimal-workshop-register-form"
                  className="space-y-4"
                >
                  <div className="rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/80 border border-[#E8EEF6] dark:border-slate-700 p-3.5 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-[#061138] dark:text-white">
                        {getWorkshopModeLabel(w.mode)} · {w.dateJalali}
                      </span>
                      <span className="font-black text-[#0057FF] dark:text-[#38BDF8] tabular-nums">
                        {pricing.primaryLabel}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                      مدرس: {w.instructorName} · {w.timeLabel} ({w.durationLabel})
                    </p>
                    <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {formatRemainingSeatsPersian(
                        stats.remainingSeats,
                        w.capacity
                      )}
                      {pricing.subLabel ? ` · ${pricing.subLabel}` : ''}
                    </p>
                    {w.installmentCount && w.installmentCount > 1 && w.pricingType === 'PAID_DEPOSIT' ? (
                      <p className="text-[10.5px] font-bold text-[#0057FF] dark:text-[#38BDF8]">
                        پرداخت قسطی در {toPersianDigits(w.installmentCount)} قسط · دسترسی فوری پس از پرداخت قسط اول
                      </p>
                    ) : null}
                  </div>

                  <div className="space-y-3 text-xs">
                    <div className="space-y-1">
                      <label className="block font-bold text-[#061138] dark:text-slate-200">
                        نام و نام خانوادگی هنرجو *
                      </label>
                      <input
                        type="text"
                        value={workshopAttendeeName}
                        onChange={(e) => setWorkshopAttendeeName(e.target.value)}
                        placeholder="مثلاً نگین محمدی"
                        data-testid="minimal-workshop-attendee-name-input"
                        className="w-full h-11 px-3.5 rounded-2xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs font-bold text-[#061138] dark:text-white focus:border-[#0057FF] focus:outline-none"
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block font-bold text-[#061138] dark:text-slate-200">
                        شماره موبایل (برای ارسال هماهنگی و لینک کلاس) *
                      </label>
                      <input
                        type="tel"
                        dir="ltr"
                        value={workshopAttendeePhone}
                        onChange={(e) =>
                          setWorkshopAttendeePhone(e.target.value)
                        }
                        placeholder="09123456789"
                        data-testid="minimal-workshop-attendee-phone-input"
                        className="w-full h-11 px-3.5 rounded-2xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs font-bold text-[#061138] dark:text-white text-left tabular-nums focus:border-[#0057FF] focus:outline-none"
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block font-bold text-[#061138] dark:text-slate-200">
                        یادداشت یا سطح مهارت فعلی (اختیاری)
                      </label>
                      <input
                        type="text"
                        value={workshopAttendeeNote}
                        onChange={(e) => setWorkshopAttendeeNote(e.target.value)}
                        placeholder="مثلاً مبتدی / سابقه ۱ سال کار"
                        className="w-full h-11 px-3.5 rounded-2xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs font-medium text-[#061138] dark:text-white focus:border-[#0057FF] focus:outline-none"
                      />
                    </div>
                  </div>

                  {workshopFormError ? (
                    <p
                      role="alert"
                      className="text-xs font-bold text-[#DC2626] dark:text-red-400 bg-[#FEF2F2] dark:bg-red-950/30 rounded-2xl p-3 text-center"
                    >
                      {workshopFormError}
                    </p>
                  ) : null}

                  {workshopZibalCard ? (
                    <div className="rounded-2xl bg-[#F0F7FF] dark:bg-blue-950/30 border border-[#BFDBFE] dark:border-blue-800 p-3.5 text-center space-y-2.5">
                      <p className="text-xs font-extrabold text-[#061138] dark:text-white">
                        درگاه پرداخت زیبال آماده است ({formatCompactPriceToman(workshopZibalCard.amountToman)})
                      </p>
                      <a
                        href={workshopZibalCard.paymentUrl}
                        target="_top"
                        rel="noopener noreferrer"
                        className="w-full h-11 rounded-full bg-[#0057FF] hover:bg-[#061138] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <span>ورود به صفحه پرداخت امن زیبال</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  ) : (
                    <button
                      type="submit"
                      disabled={stats.isFull || isConnectingWorkshopZibal}
                      data-testid="minimal-workshop-register-confirm-btn"
                      className="w-full h-11 rounded-full bg-[#0057FF] hover:bg-[#0044CC] disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer transition-colors"
                    >
                      {isConnectingWorkshopZibal
                        ? 'در حال اتصال به درگاه زیبال...'
                        : pricing.payableNowToman > 0
                          ? `تایید و پرداخت آنلاین ${formatCompactPriceToman(
                              pricing.payableNowToman
                            )}`
                          : 'تکمیل ثبت‌نام رایگان'}
                    </button>
                  )}
                </form>
              )}
            </div>
          </div>
        );
      })() : null}

      {/* مودال تمام‌صفحه ۹:۱۶ مشاهده استوری مجموعه */}
      {bizStories.length > 0 ? (
        <InstagramStoryViewerModal
          stories={bizStories}
          activeIndex={activeStoryIndex}
          onChangeIndex={setActiveStoryIndex}
          displayName={business.name}
          avatarUrl={
            business.avatarUrl || business.coverUrl || DEFAULT_STORY_COVER_URL
          }
          businessSlug={business.slug}
          specialistsCount={allHostSpecialists.length}
          buildStoryBookingUrl={(story) =>
            buildMinimalStoryBookingUrl({
              businessSlug: business.slug,
              linkedServiceId: story.linkedServiceId,
            })
          }
          onBookingLinkClick={(e) => {
            e.preventDefault();
            const activeSt =
              activeStoryIndex !== null ? bizStories[activeStoryIndex] : null;
            if (activeSt?.linkedServiceId) {
              const matchedSrv = bizServices.find(
                (s) => s.id === activeSt.linkedServiceId
              );
              if (matchedSrv) {
                const nextIds = selectedServiceIds.includes(matchedSrv.id)
                  ? selectedServiceIds
                  : [matchedSrv.id];
                updateBookingDraft({
                  serviceId: matchedSrv.id,
                  serviceIds: nextIds,
                });
                showToast(
                  `خدمت «${matchedSrv.title}» انتخاب شد؛ زمان مراجعه را تایید کنید.`
                );
              }
            }
            setActiveSection('booking');
            goToStep(1, { replaceHistory: true });
            setActiveStoryIndex(null);
          }}
        />
      ) : null}

      {/* مودال نمایش بزرگ نمونه‌کار (لایت‌باکس) */}
      {lightboxPhotoIndex !== null && bizGallery[lightboxPhotoIndex] ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={bizGallery[lightboxPhotoIndex].title}
          data-testid="minimal-gallery-lightbox-modal"
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
          onClick={() => setLightboxPhotoIndex(null)}
        >
          <div
            className="w-full max-w-[460px] rounded-3xl bg-white dark:bg-slate-900 border border-[#E8EEF6] dark:border-slate-800 overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 flex items-center justify-between gap-3 border-b border-[#F1F5F9] dark:border-slate-800">
              <div className="min-w-0 text-right">
                <h4 className="text-xs sm:text-sm font-black text-[#061138] dark:text-white truncate">
                  {bizGallery[lightboxPhotoIndex].title}
                </h4>
                <p className="text-[11px] font-bold text-[#64748B] dark:text-slate-400 truncate tabular-nums">
                  {bizGallery[lightboxPhotoIndex].categoryLabel}
                  {' · '}
                  {toPersianDigits(lightboxPhotoIndex + 1)} از{' '}
                  {toPersianDigits(bizGallery.length)}
                </p>
              </div>
              <button
                type="button"
                aria-label="بستن تصویر"
                onClick={() => setLightboxPhotoIndex(null)}
                className="w-11 h-11 rounded-full hover:bg-[#F1F5F9] dark:hover:bg-slate-800 text-[#475569] dark:text-slate-300 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative bg-[#061138] aspect-[4/3] max-h-[65vh] w-full flex items-center justify-center">
              <img
                src={bizGallery[lightboxPhotoIndex].imageUrl}
                alt={bizGallery[lightboxPhotoIndex].title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>

            {bizGallery.length > 1 ? (
              <div className="px-4 py-3 flex items-center justify-between gap-2 border-t border-[#F1F5F9] dark:border-slate-800">
                <button
                  type="button"
                  data-testid="minimal-gallery-lightbox-prev"
                  onClick={() =>
                    setLightboxPhotoIndex(
                      (lightboxPhotoIndex - 1 + bizGallery.length) %
                        bizGallery.length
                    )
                  }
                  className="min-h-[44px] px-4 rounded-xl bg-[#F3F6FC] dark:bg-slate-800 hover:bg-[#E2E8F0] dark:hover:bg-slate-700 text-xs font-extrabold text-[#061138] dark:text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                  <span>قبلی</span>
                </button>
                <button
                  type="button"
                  data-testid="minimal-gallery-lightbox-next"
                  onClick={() =>
                    setLightboxPhotoIndex(
                      (lightboxPhotoIndex + 1) % bizGallery.length
                    )
                  }
                  className="min-h-[44px] px-4 rounded-xl bg-[#F3F6FC] dark:bg-slate-800 hover:bg-[#E2E8F0] dark:hover:bg-slate-700 text-xs font-extrabold text-[#061138] dark:text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <span>بعدی</span>
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      <GuestRegistrationGateModal
        open={Boolean(guestGateAction)}
        actionLabel={guestGateAction || 'انجام این اقدام'}
        redirectHref={guestLoginHref}
        onClose={() => setGuestGateAction(null)}
        onProceedToAuth={(href) => {
          setGuestGateAction(null);
          navigate(href);
        }}
      />
    </div>
  );
};
