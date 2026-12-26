import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  DEFAULT_PAYMENT_GATEWAY_CONFIG,
  SAMPLE_AD_PACKAGES,
  SAMPLE_AFFILIATIONS,
  SAMPLE_APPOINTMENTS,
  SAMPLE_BUSINESSES,
  SAMPLE_CAMPAIGNS,
  SAMPLE_CATEGORIES,
  SAMPLE_CUSTOMERS,
  SAMPLE_GALLERY,
  SAMPLE_PAYMENT_ORDERS,
  SAMPLE_REVIEWS,
  SAMPLE_SERVICES,
  SAMPLE_SPECIALISTS,
  SAMPLE_STORIES,
  SAMPLE_SUBSCRIPTION_PLANS,
  SAMPLE_WORKSHOPS,
} from '../mocks/sampleData';
import {
  ApiClientError,
  AuthenticatedSessionUser,
  getSavedSessionToken,
  realApiClient,
  saveSessionTokenToStorage,
} from '../services/apiClient';
import {
  buildAppointmentDedupeSignature,
  isUnauthorizedSessionError,
  resolveBootstrapAppointmentsUpdate,
  resolveMergedAppointmentStatus,
  shouldCustomerBootstrapOverwriteAppointments,
  shouldKeepLocalSavedAppointmentOnSync,
} from '../utils/appointmentSync';
import {
  formatMsToJalaliPersian,
  isInvalidOrPlaceholderJalaliDate,
  resolveAccurateJoinedJalali,
} from '../utils/adminDateUtils';
import {
  normalizeDiscountCode,
  validateAndCalculateDiscount,
} from '../utils/discountCodeLogic';
import {
  clearRealBootstrapSnapshot,
  mergeWorkspaceServicesPreservingOthers,
  readRealBootstrapSnapshot,
  writeRealBootstrapSnapshot,
} from '../utils/bootstrapHydration';
import {
  buildSafeServiceCategorySlug,
  reconcilePersistedServiceInList,
  sharedServiceCreateQueue,
} from '../utils/serviceIntegrity';
import {
  isAutoPreviewDemoUser,
  isLightweightMarketingRoute,
} from '../utils/landingRedirectLogic';
import {
  BUSINESS_WELCOME_NOTICE_MESSAGE,
  BUSINESS_WELCOME_NOTICE_TITLE,
  normalizePlatformBusinessNotice,
} from '../utils/businessNotifications';
import {
  AdPackageItem,
  AdminNotificationItem,
  AdminNotificationSettings,
  AdminPromoCodeItem,
  AdminUserRecord,
  AffiliationSettlementMode,
  AppointmentItem,
  AppointmentStatus,
  ApprovalStatus,
  BookingDraft,
  BusinessItem,
  BusinessSpecialistAffiliation,
  BusinessStoryItem,
  BusinessType,
  BusinessWorkshopItem,
  CategoryItem,
  CustomerRecord,
  CustomerWalletTransactionItem,
  DiscountCodeItem,
  DailyIncomeLogItem,
  GalleryItem,
  MarketingCampaignItem,
  OnboardingDraft,
  PaymentGatewayConfig,
  PaymentOrderItem,
  PlatformBusinessNoticeItem,
  PromoCommissionType,
  PromoDiscountType,
  ReferralOwnerType,
  ReferralRedemptionItem,
  ReferralSettingsConfig,
  ReviewItem,
  ServiceItem,
  SettlementRequestItem,
  SmsMessageLogItem,
  SpecialistItem,
  SponsoredPlacementSlot,
  SubscriptionPlanItem,
  SubscriptionStatus,
  SupportTicketItem,
  WorkingHourItem,
  WorkshopAcademyConfig,
  WorkshopHomeworkSubmission,
  WorkshopLessonQuestion,
  WorkshopRegistrationItem,
} from '../types';
import {
  buildWorkshopInstallmentSchedule,
  getTodayJalaliString,
  sanitizeCourseMediaUrl,
} from '../utils/workshopLogic';
import {
  buildAffiliationInviteShareMessage,
  doesBusinessMatchCategorySlug,
  getBusinessTypeDisplayLabel,
  normalizeBusinessCategorySlugs,
  resolveAffiliationFinancialUpdate,
  resolveAppointmentSettlementRouting,
  resolveSettlementProposalDecision,
  validateAffiliationTransition,
} from '../utils/clinicAffiliationLogic';
import { getBeautyPhotoUrl } from '../components/ui/VisualMediaIllustration';
import {
  computeSelectedServicesSummary,
  findWorkingHourForDay,
  formatPriceToman,
  getUpcomingJalaliDays,
  isTimeSlotWithinWorkingHours,
  normalizeJalaliDateKey,
  toEnglishDigitsClient,
  toPersianDigits,
} from '../utils/formatters';
import { validateReviewContent } from '../utils/reviewModeration';
import {
  calculateBookingFinancialBreakdown,
  computeBusinessFinancialDossier,
  computeSmsDeduction,
  FREE_TRIAL_DAYS_QUOTA,
  isAppointmentEligibleForSettlement,
  normalizeDepositPercent,
  resolveAppointmentFinancialBreakdown,
  resolveBusinessCommissionMeta,
  resolveBusinessSubscriptionQuotaStatus,
  resolveCanonicalSmsPackage,
  TIMETO_MONTHLY_PACKAGES,
  validateServiceAntiFraud,
} from '../utils/financialEngine';
import {
  clearPendingReferralCodeFromStorage,
  DEFAULT_REFERRAL_SETTINGS,
  evaluateAdminPromoCode,
  generateBusinessReferralCode,
  getPendingReferralCodeFromStorage,
  isBusinessEligibleForReferralDiscount,
  normalizeReferralCodeInput,
  ResolvedReferralOwner,
  resolveReferralCodeOwner,
  sanitizeReferralSettings,
} from '../utils/referralEngine';
import {
  calculateCancellationRefundForAppointment,
  extractCustomerMobile11,
  resolveAdminBusinessGrantDecision,
  resolveAppointmentCancellationRefund,
  resolveMergedBusinessApprovalStatus,
  shouldAllowAuthModalOpen,
  upsertCustomerOnManualBooking,
  validateManualBookingPhoneInput,
} from '../utils/panelBusinessLogic';
import { findBlockedSlotViolation } from '../utils/timeBlockerLogic';
import {
  AccountRoleChoice,
  AuthFlowScreen,
  getSavedMemoryAccounts,
  LAST_SAVED_CREDENTIAL_KEY,
  PERSISTED_SESSION_USER_KEY,
  removeMemoryAccount,
  saveMemoryAccount,
  updateMemoryAccountPhoneOrProfile,
} from '../components/auth/timetoAuthFlow';
import { saveVisitorRole } from '../components/home/timetoHomeData';
import {
  BusinessAppointmentSnapshot,
  detectBusinessAppointmentTransitions,
  dispatchBusinessPushNotification,
  shouldWaitBeforeInitializingNotificationSnapshot,
} from '../utils/businessNotifications';
import {
  CustomerAppointmentSnapshot,
  detectCustomerAppointmentTransitions,
  dispatchCustomerPushNotification,
  findUpcomingCustomerReminders,
} from '../utils/customerNotifications';
import {
  doesBusinessBelongToUser,
  isBusinessOnboardingComplete,
  markBusinessOnboardingPassed,
  resolveCurrentUserBusiness,
} from '../utils/businessResolution';
import { sanitizeBusinessAvatarUrl } from '../data/timetoAvatars';
import {
  computeAppointmentReminderSchedule,
  findDueAppointmentReminders,
  findSlotConflict,
  jalaliDateTimeToTimestampMs,
} from '../utils/manualBookingEngine';
import { clearCustomerAuthDraftStorage } from '../utils/customerPortalLogic';
import {
  clearOnboardingProgressStorage,
  readOnboardingProgressFromStorage,
} from '../utils/businessOnboardingCatalog';

let uniqueIdCounter = 0;
function makeUniqueId(prefix: string): string {
  uniqueIdCounter += 1;
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${Date.now()}-${uniqueIdCounter}-${rand}`;
}

const READ_BUSINESS_NOTICES_STORAGE_KEY = 'timeto_read_business_notices_v1';

function getLocalReadNoticeMap(): Record<string, string[]> {
  try {
    const raw = window.localStorage.getItem(READ_BUSINESS_NOTICES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, string[]>)
      : {};
  } catch {
    return {};
  }
}

function recordLocalReadNotice(noticeId: string, businessId: string): void {
  try {
    const map = getLocalReadNoticeMap();
    const prev = Array.isArray(map[noticeId]) ? map[noticeId] : [];
    if (!prev.includes(businessId)) {
      map[noticeId] = [...prev, businessId];
      window.localStorage.setItem(
        READ_BUSINESS_NOTICES_STORAGE_KEY,
        JSON.stringify(map)
      );
    }
  } catch {
    // ignore
  }
}

function applyLocalReadNotices(
  list: PlatformBusinessNoticeItem[]
): PlatformBusinessNoticeItem[] {
  const map = getLocalReadNoticeMap();
  return list.map((n) => {
    const localIds = Array.isArray(map[n.id]) ? map[n.id] : [];
    const existing = Array.isArray(n.readByBusinessIds) ? n.readByBusinessIds : [];
    if (localIds.length === 0) {
      return {
        ...n,
        readByBusinessIds: existing,
      };
    }
    return {
      ...n,
      readByBusinessIds: Array.from(new Set([...existing, ...localIds])),
    };
  });
}

export interface AuthModalOpenOptions {
  initialScreen?: AuthFlowScreen;
  defaultRole?: AccountRoleChoice;
  defaultProviderSubType?: 'SALON' | 'SPECIALIST';
  redirectTo?: string;
  promptReason?: string;
}

export interface ToastNotice {
  id: number;
  message: string;
  tone: 'success' | 'info' | 'warning' | 'danger';
}

interface PrototypeDataContextValue {
  dataMode: 'mock' | 'real';
  databaseError: string | null;
  isLoadingInitialData: boolean;
  isBusinessWorkspaceLoading: boolean;
  isUserBusinessOnboardingCompleted: (
    user?: AuthenticatedSessionUser | null
  ) => boolean;
  authUser: AuthenticatedSessionUser | null;
  isLoggingOut: boolean;
  ownedBusinessId: string | null;
  selectPreviewBusiness: (businessId: string) => void;
  isAuthModalOpen: boolean;
  isBusinessServicesOverview: boolean;
  setIsBusinessServicesOverview: (isOverview: boolean) => void;
  authModalOptions: AuthModalOpenOptions;
  openAuthModal: (options?: AuthModalOpenOptions) => void;
  closeAuthModal: () => void;
  completeUnifiedAuthSession: (payload: {
    phone: string;
    password?: string;
    firstName?: string;
    lastName?: string;
    fullName: string;
    gender?: 'FEMALE' | 'MALE';
    birthDay?: string;
    birthMonth?: string;
    birthYear?: string;
    birthDateJalali?: string;
    role: AccountRoleChoice;
    avatarUrl?: string;
    salonInfo?: {
      businessName: string;
      businessType: BusinessType;
      slug?: string;
      categorySlug?: string;
      categorySlugs?: string[];
      medicalLicenseNumber?: string;
      requestedHostBusinessId?: string;
      typeLabel?: string;
      city: string;
      neighborhood: string;
    };
  }) => Promise<AuthenticatedSessionUser>;
  requestOtpLogin: (phone: string) => Promise<{ challengeId?: string }>;
  verifyOtpLogin: (
    phone: string,
    code: string
  ) => Promise<AuthenticatedSessionUser>;
  loginWithPassword: (
    phone: string,
    password: string
  ) => Promise<AuthenticatedSessionUser>;
  setAccountPassword: (password: string) => Promise<boolean>;
  resetPasswordWithOtp: (
    phone: string,
    code: string,
    newPassword: string
  ) => Promise<boolean>;
  logoutUser: (options?: { silent?: boolean }) => Promise<void>;
  updateCustomerProfile: (patch: {
    fullName?: string;
    phone?: string;
    defaultCity?: string;
    avatarUrl?: string | null;
    gender?: 'FEMALE' | 'MALE';
    birthDay?: string;
    birthMonth?: string;
    birthYear?: string;
    birthDateJalali?: string;
  }) => Promise<boolean>;
  updateAdminUserRecord: (
    phone: string,
    patch: {
      fullName?: string;
      newPhone?: string;
      city?: string;
      role?: 'CUSTOMER' | 'BUSINESS_OWNER';
    }
  ) => boolean;
  deleteAdminUserRecord: (phone: string) => void;
  refreshRealData: () => Promise<void>;
  ensureFullDataHydrated: () => Promise<void>;
  syncAdminLiveNow: () => Promise<void>;
  lastSyncedAtIso: string | null;
  selectedCity: string;
  setSelectedCity: (city: string) => void;
  favoriteBusinessIds: string[];
  toggleFavoriteBusiness: (businessId: string) => void;
  favoriteSpecialistIds: string[];
  toggleFavoriteSpecialist: (specialistId: string) => void;
  businesses: BusinessItem[];
  currentBusiness: BusinessItem | null;
  affiliations: BusinessSpecialistAffiliation[];
  inviteSpecialistByHost: (input: {
    hostBusinessId: string;
    specialistBusinessId?: string;
    specialistPhone: string;
    specialistName: string;
    specialistRoleTitle?: string;
    settlementMode: AffiliationSettlementMode;
    commissionPercent?: number;
    allowedCategorySlugs?: string[];
  }) => Promise<BusinessSpecialistAffiliation | null>;
  requestJoinHostBusiness: (input: {
    specialistBusinessId: string;
    hostBusinessId: string;
    settlementMode?: AffiliationSettlementMode;
    commissionPercent?: number;
    allowedCategorySlugs?: string[];
    showAffiliationPublicly?: boolean;
  }) => Promise<BusinessSpecialistAffiliation | null>;
  respondToAffiliation: (input: {
    affiliationId: string;
    actorBusinessId: string;
    action:
      | 'ACCEPT'
      | 'DECLINE'
      | 'PAUSE'
      | 'RESUME'
      | 'REMOVE'
      | 'APPROVE_SETTLEMENT'
      | 'REJECT_SETTLEMENT';
  }) => Promise<boolean>;
  updateAffiliationSettings: (input: {
    affiliationId: string;
    actorBusinessId: string;
    patch: Partial<
      Pick<
        BusinessSpecialistAffiliation,
        | 'settlementMode'
        | 'commissionPercent'
        | 'allowedCategorySlugs'
        | 'showAffiliationPublicly'
      >
    >;
  }) => Promise<boolean>;
  updateBusinessProfile: (
    businessId: string,
    patch: Partial<BusinessItem>,
    options?: { silentToast?: boolean }
  ) => Promise<boolean>;
  updateBusinessWorkingHours: (
    businessId: string,
    hours: WorkingHourItem[]
  ) => Promise<boolean>;
  updateBusinessApproval: (businessId: string, status: ApprovalStatus) => void;
  adminReviewedBizIds: string[];
  grantBusinessPlanOrAdByAdmin: (input: {
    businessId: string;
    grantType: 'PLAN' | 'SPONSORED_AD' | 'BOTH' | 'VIP_AMBASSADOR';
    planId?: string;
    durationDays: number;
    isTrialGift?: boolean;
    sendNotice?: boolean;
    sponsoredPlacement?: SponsoredPlacementSlot;
    sponsoredLabel?: string;
    bonusSmsCount?: number;
    isVipPartner?: boolean;
    vipCommissionPercent?: number;
  }) => void;
  permanentlyDeleteBusiness: (businessId: string) => void;
  platformBusinessNotices: PlatformBusinessNoticeItem[];
  sendPlatformBusinessNotice: (input: {
    targetBusinessId: 'ALL' | string;
    targetBusinessName?: string;
    title: string;
    message: string;
  }) => PlatformBusinessNoticeItem;
  markPlatformBusinessNoticeRead: (noticeId: string, businessId?: string) => void;
  deletePlatformBusinessNotice: (noticeId: string) => void;
  services: ServiceItem[];
  addService: (item: Omit<ServiceItem, 'id'>) => boolean;
  updateService: (id: string, patch: Partial<ServiceItem>) => void;
  deleteService: (id: string) => void;
  reorderBusinessServices: (
    businessId: string,
    orderedServiceIds: string[]
  ) => void;
  specialists: SpecialistItem[];
  addSpecialist: (item: Omit<SpecialistItem, 'id'>) => void;
  updateSpecialist: (id: string, patch: Partial<SpecialistItem>) => void;
  deleteSpecialist: (id: string) => Promise<boolean>;
  appointments: AppointmentItem[];
  updateAppointmentStatus: (
    id: string,
    status: AppointmentStatus,
    cancelledByRole?: 'CUSTOMER' | 'BUSINESS_OWNER',
    customRefundAmountToman?: number
  ) => void;
  createManualAppointment: (input: {
    businessId?: string;
    customerName: string;
    customerPhone: string;
    serviceId?: string;
    serviceTitle: string;
    specialistId?: string;
    specialistName?: string;
    dateJalali: string;
    timeSlot: string;
    durationMinutes: number;
    priceToman: number;
    inPersonDepositToman?: number;
    notes?: string;
    autoReminderEnabled: boolean;
    reminderOffsetsHours?: number[];
    sendConfirmationSmsNow?: boolean;
    allowOutsideHours?: boolean;
    overwriteExistingCustomerName?: boolean;
  }) => Promise<{ ok: boolean; appointment?: AppointmentItem; error?: string }>;
  sendSingleAppointmentReminder: (appointmentId: string) => Promise<boolean>;
  customerWalletBalanceToman: number;
  customerWalletTransactions: CustomerWalletTransactionItem[];
  topUpCustomerWallet: (
    amountToman: number,
    trackingCode?: string,
    targetPhone?: string,
    targetName?: string
  ) => CustomerWalletTransactionItem;
  payFromCustomerWallet: (
    amountToman: number,
    title: string,
    description: string
  ) => { ok: boolean; trackingCode: string };
  refundCustomerWallet: (
    amountToman: number,
    title: string,
    description: string,
    trackingCode?: string
  ) => CustomerWalletTransactionItem | null;
  requestCustomerWalletWithdrawal: (
    amountToman: number,
    bankCardOrSheba: string
  ) => CustomerWalletTransactionItem | null;
  settleAppointmentInPerson: (
    appointmentId: string,
    customAmountToman?: number,
    customFinalTotalServicePriceToman?: number
  ) => void;
  dailyIncomeLogs: DailyIncomeLogItem[];
  addDailyIncomeLog: (
    input: Omit<DailyIncomeLogItem, 'id' | 'createdAtJalali'>
  ) => DailyIncomeLogItem;
  deleteDailyIncomeLog: (id: string) => void;
  categories: CategoryItem[];
  addCategory: (item: Omit<CategoryItem, 'id'>) => void;
  updateCategory: (id: string, patch: Partial<CategoryItem>) => void;
  deleteCategory: (id: string) => void;
  reorderCategory: (id: string, direction: 'UP' | 'DOWN') => void;
  gallery: GalleryItem[];
  addGalleryItem: (item: Omit<GalleryItem, 'id'>) => void;
  removeGalleryItem: (id: string) => void;
  businessStories: BusinessStoryItem[];
  addBusinessStory: (
    item: Omit<BusinessStoryItem, 'id' | 'createdAtJalali' | 'createdAtMs'>
  ) => BusinessStoryItem;
  deleteBusinessStory: (id: string) => void;
  workshops: BusinessWorkshopItem[];
  workshopRegistrations: WorkshopRegistrationItem[];
  unlockWorkshopsAddon: (businessId: string, durationDays?: number) => void;
  addBusinessWorkshop: (
    item: Omit<BusinessWorkshopItem, 'id' | 'createdAtJalali' | 'createdAtMs'>
  ) => BusinessWorkshopItem;
  updateBusinessWorkshop: (
    id: string,
    patch: Partial<BusinessWorkshopItem>
  ) => void;
  deleteBusinessWorkshop: (id: string) => void;
  registerForWorkshop: (input: {
    workshopId: string;
    attendeeName: string;
    attendeePhone: string;
    paymentStatus: 'FREE' | 'PAID' | 'DEPOSIT_PAID';
    amountPaidToman: number;
    trackingCode?: string;
    notes?: string;
  }) => WorkshopRegistrationItem | null;
  toggleWorkshopRegistrationAttended: (registrationId: string) => void;
  issueWorkshopCertificate: (registrationId: string) => void;
  updateWorkshopAcademyConfig: (
    workshopId: string,
    academyConfig: WorkshopAcademyConfig
  ) => Promise<boolean>;
  toggleWorkshopStudentLessonDone: (
    registrationId: string,
    lessonId: string
  ) => Promise<void>;
  toggleWorkshopStudentToolChecked: (
    registrationId: string,
    toolId: string
  ) => Promise<void>;
  submitWorkshopHomework: (
    registrationId: string,
    input: {
      lessonId?: string;
      lessonTitle?: string;
      note: string;
      imageUrl?: string;
    }
  ) => Promise<WorkshopRegistrationItem | null>;
  reviewWorkshopHomework: (
    registrationId: string,
    homeworkId: string,
    input: { status: 'APPROVED' | 'NEEDS_REVISION'; feedback?: string }
  ) => Promise<void>;
  askWorkshopLessonQuestion: (
    registrationId: string,
    input: {
      lessonId: string;
      lessonTitle?: string;
      questionText: string;
    }
  ) => Promise<BusinessWorkshopItem | null>;
  answerWorkshopLessonQuestion: (
    workshopId: string,
    questionId: string,
    answerText: string
  ) => Promise<BusinessWorkshopItem | null>;
  payWorkshopInstallment: (
    registrationId: string,
    installmentNumber?: number,
    trackingCode?: string
  ) => Promise<WorkshopRegistrationItem | null>;
  updateWorkshopRegistrationAdmin: (
    registrationId: string,
    patch: {
      manualAccessOverride?: boolean;
      resetDeviceLock?: boolean;
      spotPlayerLicenseKey?: string;
      attended?: boolean;
      markInstallmentPaidNumber?: number;
    }
  ) => Promise<WorkshopRegistrationItem | null>;
  sendWorkshopInstallmentReminderSms: (
    registrationId: string
  ) => Promise<{ sent: boolean; message?: string }>;
  verifyWorkshopClassroomAccess: (
    registrationId: string,
    deviceToken: string,
    deviceLabel?: string
  ) => Promise<{
    registration: WorkshopRegistrationItem;
    workshop: BusinessWorkshopItem;
    deviceLockedOut: boolean;
    isBusinessActor: boolean;
  } | null>;
  refreshMyWorkshopsFromServer: () => Promise<void>;
  refreshBusinessWorkshopsFromServer: (businessId: string) => Promise<void>;
  campaigns: MarketingCampaignItem[];
  addCampaign: (item: Omit<MarketingCampaignItem, 'id'>) => void;
  discountCodes: DiscountCodeItem[];
  addDiscountCode: (
    input: Omit<
      DiscountCodeItem,
      'id' | 'usedCount' | 'createdAtMs' | 'createdAtJalali'
    >
  ) => Promise<{ ok: boolean; item?: DiscountCodeItem; error?: string }>;
  updateDiscountCode: (
    id: string,
    patch: Partial<DiscountCodeItem>
  ) => Promise<boolean>;
  deleteDiscountCode: (id: string) => Promise<boolean>;
  recordDiscountCodeUsage: (codeOrId: string, businessId: string) => void;
  customers: CustomerRecord[];
  addCustomer: (input: {
    fullName: string;
    phone: string;
    city?: string;
    favoriteService?: string;
    totalVisits?: number;
    totalSpentToman?: number;
    lastVisitJalali?: string;
    notes?: string;
    businessId?: string;
  }) => CustomerRecord | null;
  addCustomersBulk: (
    items: Array<{
      fullName: string;
      phone: string;
      favoriteService?: string;
      notes?: string;
      totalVisits?: number;
      totalSpentToman?: number;
    }>,
    businessId?: string
  ) => { addedCount: number; updatedCount: number };
  updateCustomer: (id: string, patch: Partial<CustomerRecord>) => void;
  deleteCustomer: (id: string, phone?: string) => void;
  deletedCustomerKeys: string[];
  adminUsers: AdminUserRecord[];
  reviews: ReviewItem[];
  addReview: (input: {
    businessId: string;
    specialistSlug?: string;
    serviceTitle: string;
    rating: number;
    comment: string;
  }) => Promise<boolean>;
  replyToReview: (reviewId: string, replyText: string) => Promise<boolean>;
  reportReviewAbuse: (reviewId: string, reason: string) => Promise<boolean>;
  deleteReviewByAdmin: (reviewId: string) => Promise<boolean>;
  plans: SubscriptionPlanItem[];
  updatePlan: (planId: string, patch: Partial<SubscriptionPlanItem>) => void;
  adPackages: AdPackageItem[];
  updateAdPackage: (pkgId: string, patch: Partial<AdPackageItem>) => void;
  paymentConfig: PaymentGatewayConfig;
  updatePaymentConfig: (patch: Partial<PaymentGatewayConfig>) => void;
  paymentOrders: PaymentOrderItem[];
  referralRedemptions: ReferralRedemptionItem[];
  referralSettings: ReferralSettingsConfig;
  adminPromoCodes: AdminPromoCodeItem[];
  refreshAdminReferralsOverview: () => Promise<{
    settings: ReferralSettingsConfig;
    promoCodes: AdminPromoCodeItem[];
    redemptions: ReferralRedemptionItem[];
  }>;
  saveAdminReferralSettings: (
    patch: Partial<ReferralSettingsConfig>
  ) => Promise<ReferralSettingsConfig>;
  upsertAdminPromoCode: (
    payload: {
      id?: string;
      code: string;
      title: string;
      discountType: PromoDiscountType;
      discountValue: number;
      maxDiscountToman?: number | null;
      allowedPlanIds: string[];
      maxTotalUses?: number | null;
      oncePerBusiness: boolean;
      expiresAtJalali?: string | null;
      isActive: boolean;
      assignedOwnerName?: string;
      assignedOwnerPhone?: string;
      assignedEntityType?: ReferralOwnerType;
      assignedEntityId?: string;
      commissionType: PromoCommissionType;
      commissionValue: number;
      notes?: string;
    }
  ) => Promise<AdminPromoCodeItem>;
  deleteAdminPromoCode: (
    id: string
  ) => Promise<{ ok: boolean; softDisabled: boolean }>;
  updateReferralRedemptionPayout: (
    id: string,
    payload: { payoutStatus: 'PENDING' | 'PAID'; payoutNote?: string }
  ) => Promise<ReferralRedemptionItem | null>;
  applyBusinessReferralCode: (
    businessId: string,
    rawCode: string,
    planId?: string
  ) => { ok: boolean; error?: string; owner?: ResolvedReferralOwner };
  verifyAndApplyBusinessReferralCode: (
    businessId: string,
    rawCode: string,
    planId?: string
  ) => Promise<{ ok: boolean; error?: string; owner?: ResolvedReferralOwner }>;
  clearBusinessReferralCode: (businessId: string) => void;
  submitPaymentOrder: (
    input: Omit<PaymentOrderItem, 'id' | 'createdAtJalali' | 'status'>,
    autoApprove?: boolean
  ) => PaymentOrderItem;
  reviewPaymentOrder: (
    orderId: string,
    decision: 'APPROVED' | 'REJECTED'
  ) => void;
  settlementRequests: SettlementRequestItem[];
  requestWalletSettlement: (businessId?: string) => SettlementRequestItem | null;
  markSettlementPaid: (settlementId: string, trackingCode?: string) => void;
  settleBusinessDossierByAdmin: (
    businessId: string,
    trackingCode?: string
  ) => SettlementRequestItem | null;
  runNightlyBatchSettlement: () => number;
  recordSponsoredClick: (businessId: string) => void;
  sendAppointmentReminders: (businessId?: string) => Promise<number>;
  smsLogs: SmsMessageLogItem[];
  sendBusinessCustomerSms: (input: {
    businessId?: string;
    recipientPhones: string[];
    messageText: string;
    templateTitle?: string;
  }) => Promise<boolean>;
  adminNotifications: AdminNotificationItem[];
  markAdminNotificationRead: (id: string) => void;
  clearAllAdminNotifications: () => void;
  adminNotificationSettings: AdminNotificationSettings;
  updateAdminNotificationSettings: (
    patch: Partial<AdminNotificationSettings>
  ) => void;
  supportTickets: SupportTicketItem[];
  submitSupportTicket: (input: {
    senderName?: string;
    senderPhone?: string;
    categoryLabel: string;
    subject: string;
    message: string;
    senderRole?: 'CUSTOMER' | 'BUSINESS_OWNER';
    businessId?: string;
    businessName?: string;
  }) => SupportTicketItem;
  replySupportTicket: (
    ticketId: string,
    replyText: string,
    status?: 'ANSWERED' | 'CLOSED'
  ) => void;
  activePlanId: string;
  setActivePlanId: (planId: string) => void;
  onboardingDraft: OnboardingDraft;
  updateOnboardingDraft: (patch: Partial<OnboardingDraft>) => void;
  submitBusinessOnboarding: (
    overridePatch?: Partial<OnboardingDraft>
  ) => Promise<boolean>;
  bookingDraft: BookingDraft;
  updateBookingDraft: (patch: Partial<BookingDraft>) => void;
  completeSimulatedBooking: (
    paymentMeta?: {
      depositPaidToman: number;
      paymentMethod: 'GATEWAY' | 'WALLET';
      paymentTrackingCode: string;
    },
    overrideDraft?: Partial<BookingDraft> & {
      businessId?: string;
      businessName?: string;
    }
  ) => AppointmentItem;
  submitBooking: (
    paymentMeta?: {
      depositPaidToman: number;
      paymentMethod: 'GATEWAY' | 'WALLET';
      paymentTrackingCode: string;
      prePersistedAppointment?: AppointmentItem;
    },
    overrideDraft?: Partial<BookingDraft> & {
      businessId?: string;
      businessName?: string;
    }
  ) => Promise<AppointmentItem>;
  toast: ToastNotice | null;
  showToast: (
    message: string,
    tone?: 'success' | 'info' | 'warning' | 'danger'
  ) => void;
  dismissToast: () => void;
}

const INITIAL_ONBOARDING_DRAFT: OnboardingDraft = {
  businessType: BusinessType.WomenSalon,
  businessName: '',
  categorySlug: 'hair-color',
  slug: '',
  ownerName: '',
  phone: '',
  instagramHandle: '',
  avatarUrl: '',
  city: 'اصفهان',
  neighborhood: '',
  address: '',
  mapLat: 32.6288,
  mapLng: 51.6621,
  shortDescription: '',
  teamEnvironment: 'SOLO',
  includeOwnerAsSpecialist: true,
  services: [],
  staff: [],
  workingHours: [
    { dayName: 'شنبه', isOpen: true, openTime: '۰۹:۳۰', closeTime: '۱۹:۳۰' },
    { dayName: 'یکشنبه', isOpen: true, openTime: '۰۹:۳۰', closeTime: '۱۹:۳۰' },
    { dayName: 'دوشنبه', isOpen: true, openTime: '۰۹:۳۰', closeTime: '۱۹:۳۰' },
    { dayName: 'سه‌شنبه', isOpen: true, openTime: '۰۹:۳۰', closeTime: '۱۹:۳۰' },
    { dayName: 'چهارشنبه', isOpen: true, openTime: '۰۹:۳۰', closeTime: '۱۹:۳۰' },
    { dayName: 'پنج‌شنبه', isOpen: true, openTime: '۱۰:۰۰', closeTime: '۱۸:۰۰' },
    { dayName: 'جمعه', isOpen: false, openTime: '۱۰:۰۰', closeTime: '۱۶:۰۰' },
  ],
  licenseCode: '',
  nationalIdNumber: '',
  selectedPlanId: 'plan-free-start',
  lateCancellationPenaltyPercent: 30,
  bankCardNumber: '',
  bankShebaNumber: '',
  bankAccountHolder: '',
};

const INITIAL_BOOKING_DRAFT: BookingDraft = {
  businessSlug: '',
  serviceId: '',
  serviceIds: [],
  specialistId: '',
  dateJalali: getUpcomingJalaliDays(1)[0]?.dateJalali || '۱۴۰۳/۰۸/۲۱',
  timeSlot: '۱۱:۰۰',
  customerName: '',
  customerPhone: '',
  customerNotes: '',
  lastReferenceCode: undefined,
};

const PrototypeDataContext = createContext<PrototypeDataContextValue | null>(
  null
);

const TIMETO_SERVER_TRUTH_EPOCH_KEY = 'timeto_server_truth_epoch_v20';
const STALE_ENTITY_CACHE_KEYS = [
  'timeto_registered_accounts_v2',
  'timeto_saved_appointments_v1',
  'timeto_local_services_v1',
  'timeto_local_specialists_v1',
  'timeto_biz_overrides_v2',
  'timeto_local_onboarded_businesses_v1',
  'timeto_cached_registered_users_v1',
  'timeto_settlement_requests_v1',
  'timeto_daily_income_logs_v1',
];

function ensureCleanServerTruthCacheEpoch(): void {
  if (typeof window === 'undefined') return;
  try {
    const currentEpoch = window.localStorage.getItem(TIMETO_SERVER_TRUTH_EPOCH_KEY);
    if (currentEpoch !== '1') {
      for (const key of STALE_ENTITY_CACHE_KEYS) {
        window.localStorage.removeItem(key);
      }
      window.localStorage.setItem(TIMETO_SERVER_TRUTH_EPOCH_KEY, '1');
    }
  } catch {
    // ignore storage errors
  }
}

ensureCleanServerTruthCacheEpoch();

export const PrototypeDataProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  ensureCleanServerTruthCacheEpoch();
  const [initialRealSnapshot] = useState(() => readRealBootstrapSnapshot());
  const [dataMode, setDataMode] = useState<'mock' | 'real'>('real');
  const [databaseError, setDatabaseError] = useState<string | null>(null);
  const shouldSkipInitialBootstrapAtBoot = (): boolean => {
    if (typeof window === 'undefined') return false;
    if (!isLightweightMarketingRoute(window.location.pathname)) {
      return false;
    }
    if (window.location.search.includes('zibal_order=')) {
      return false;
    }
    try {
      const hasLocalSession = Boolean(
        getSavedSessionToken() ||
          window.localStorage.getItem(PERSISTED_SESSION_USER_KEY) ||
          window.localStorage.getItem('timeto_owned_business_id_v1')
      );
      if (hasLocalSession) return false;
    } catch {
      // ignore storage errors
    }
    return true;
  };
  const hasWarmBootCache = Boolean(
    initialRealSnapshot && initialRealSnapshot.businesses.length > 0
  );
  const [isLoadingInitialData, setIsLoadingInitialData] = useState<boolean>(
    () => !shouldSkipInitialBootstrapAtBoot() && !hasWarmBootCache
  );
  const [isBusinessWorkspaceLoading, setIsBusinessWorkspaceLoading] =
    useState<boolean>(() => {
      if (typeof window === 'undefined') return false;
      if (shouldSkipInitialBootstrapAtBoot()) return false;
      try {
        const savedRaw = window.localStorage.getItem(PERSISTED_SESSION_USER_KEY);
        const savedUser = savedRaw ? (JSON.parse(savedRaw) as AuthenticatedSessionUser) : null;
        const hasOwnerIntent = Boolean(
          (savedUser?.roles && savedUser.roles.includes('BUSINESS_OWNER')) ||
            window.localStorage.getItem('timeto_owned_business_id_v1')
        );
        return hasOwnerIntent;
      } catch {
        return false;
      }
    });
  const hasHydratedFullDataRef = useRef<boolean>(false);
  const isHydratingFullDataRef = useRef<boolean>(false);
  const logoutEpochRef = useRef<number>(0);
  const mutationEpochRef = useRef<number>(0);
  const inFlightMutationsRef = useRef<number>(0);
  const lastMutationCompletedAtRef = useRef<number>(0);
  const businessProfileSaveQueueRef = useRef<Promise<unknown>>(
    Promise.resolve()
  );
  const serviceUpdateQueueMapRef = useRef<Map<string, Promise<unknown>>>(
    new Map()
  );
  const serviceMutationSeqRef = useRef<Map<string, number>>(new Map());

  const beginServerMutation = () => {
    inFlightMutationsRef.current += 1;
    mutationEpochRef.current += 1;
  };

  const endServerMutation = () => {
    inFlightMutationsRef.current = Math.max(
      0,
      inFlightMutationsRef.current - 1
    );
    mutationEpochRef.current += 1;
    lastMutationCompletedAtRef.current = Date.now();
  };
  const inFlightAdminSyncPromiseRef = useRef<Promise<void> | null>(null);
  const lastAdminSyncAtRef = useRef<number>(0);
  const syncFocusDebounceTimerRef = useRef<number | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState<boolean>(false);
  const [authUser, setAuthUserState] =
    useState<AuthenticatedSessionUser | null>(() => {
      try {
        const saved = window.localStorage.getItem(PERSISTED_SESSION_USER_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && parsed.phone && Array.isArray(parsed.roles)) {
            return parsed as AuthenticatedSessionUser;
          }
        }
      } catch {
        // ignore
      }
      return null;
    });
  const authUserRef = useRef<AuthenticatedSessionUser | null>(authUser);

  const setAuthUser = (next: AuthenticatedSessionUser | null) => {
    authUserRef.current = next;
    setAuthUserState(next);
    try {
      if (next) {
        window.localStorage.setItem(
          PERSISTED_SESSION_USER_KEY,
          JSON.stringify(next)
        );
      } else {
        window.localStorage.removeItem(PERSISTED_SESSION_USER_KEY);
      }
    } catch {
      // ignore
    }
  };

  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [isBusinessServicesOverview, setIsBusinessServicesOverview] =
    useState<boolean>(true);
  const [authModalOptions, setAuthModalOptions] =
    useState<AuthModalOpenOptions>({
      initialScreen: 'LOGIN',
      defaultRole: 'CUSTOMER',
    });

  const openAuthModal = (options?: AuthModalOpenOptions) => {
    const requestedScreen = options?.initialScreen ?? 'LOGIN';
    if (
      !shouldAllowAuthModalOpen({
        authUser,
        currentBusiness,
        initialScreen: requestedScreen,
      })
    ) {
      setIsAuthModalOpen(false);
      return;
    }
    setAuthModalOptions({
      initialScreen: requestedScreen,
      defaultRole: options?.defaultRole ?? 'CUSTOMER',
      defaultProviderSubType: options?.defaultProviderSubType,
      redirectTo: options?.redirectTo,
      promptReason: options?.promptReason,
    });
    setIsAuthModalOpen(true);
  };

  const closeAuthModal = () => {
    setIsAuthModalOpen(false);
  };

  const [selectedCity, setSelectedCity] = useState<string>('ALL');
  const [favoriteBusinessIds, setFavoriteBusinessIds] = useState<string[]>(() => {
    try {
      const sessRaw = window.localStorage.getItem(PERSISTED_SESSION_USER_KEY);
      const sessUser = sessRaw ? JSON.parse(sessRaw) : null;
      const phoneKey = sessUser?.phone
        ? `timeto_fav_biz_${sessUser.phone}`
        : 'timeto_fav_biz_guest';
      const saved = window.localStorage.getItem(phoneKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });
  const [favoriteSpecialistIds, setFavoriteSpecialistIds] = useState<string[]>(() => {
    try {
      const sessRaw = window.localStorage.getItem(PERSISTED_SESSION_USER_KEY);
      const sessUser = sessRaw ? JSON.parse(sessRaw) : null;
      const phoneKey = sessUser?.phone
        ? `timeto_fav_spc_${sessUser.phone}`
        : 'timeto_fav_spc_guest';
      const saved = window.localStorage.getItem(phoneKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  useEffect(() => {
    try {
      const bizKey = authUser?.phone
        ? `timeto_fav_biz_${authUser.phone}`
        : 'timeto_fav_biz_guest';
      const spcKey = authUser?.phone
        ? `timeto_fav_spc_${authUser.phone}`
        : 'timeto_fav_spc_guest';
      const savedBiz = window.localStorage.getItem(bizKey);
      const savedSpc = window.localStorage.getItem(spcKey);
      setFavoriteBusinessIds(savedBiz ? JSON.parse(savedBiz) : []);
      setFavoriteSpecialistIds(savedSpc ? JSON.parse(savedSpc) : []);
    } catch {
      setFavoriteBusinessIds([]);
      setFavoriteSpecialistIds([]);
    }
  }, [authUser?.phone]);
  const pendingApprovalOverridesRef = useRef<
    Map<string, { status: ApprovalStatus; updatedAtMs: number }>
  >(new Map());

  const getPendingApprovalOverride = (
    id?: string,
    slug?: string
  ): ApprovalStatus | undefined => {
    const now = Date.now();
    const ttlMs = 25000;
    const keys = [id, slug].filter((k): k is string => Boolean(k && k.trim()));
    for (const key of keys) {
      const entry = pendingApprovalOverridesRef.current.get(key);
      if (!entry) continue;
      if (now - entry.updatedAtMs <= ttlMs) {
        return entry.status;
      }
      pendingApprovalOverridesRef.current.delete(key);
    }
    return undefined;
  };

  const mergeBusinessOverrides = (
    list: BusinessItem[],
    extraRegisteredUsers?: AdminUserRecord[],
    authoritativeFromServer = false
  ): BusinessItem[] => {
    try {
      const excludedSampleIds = new Set([
        'biz-1',
        'biz-2',
        'biz-3',
        'biz-4',
        'biz-5',
        'biz-6',
        'biz-7',
        'biz-8',
      ]);
      const permDeletedRaw = authoritativeFromServer
        ? null
        : window.localStorage.getItem(
            'timeto_permanently_deleted_biz_ids_v1'
          );
      const permDeletedIds = new Set<string>(
        permDeletedRaw ? JSON.parse(permDeletedRaw) : []
      );
      const overridesRaw = authoritativeFromServer
        ? null
        : window.localStorage.getItem('timeto_biz_overrides_v2');
      const overrides = overridesRaw ? JSON.parse(overridesRaw) : {};
      const stickyWhRaw = window.localStorage.getItem('timeto_biz_wh_saved_v1');
      const stickyWhMap: Record<
        string,
        { workingHours: WorkingHourItem[]; savedAt?: number }
      > = stickyWhRaw ? JSON.parse(stickyWhRaw) : {};
      const localOnbRaw = authoritativeFromServer
        ? null
        : window.localStorage.getItem('timeto_local_onboarded_businesses_v1');
      const localOnbList: BusinessItem[] = localOnbRaw
        ? JSON.parse(localOnbRaw)
        : [];

      let resolvedRegisteredUsers: AdminUserRecord[] = [];
      if (Array.isArray(extraRegisteredUsers) && extraRegisteredUsers.length > 0) {
        resolvedRegisteredUsers = extraRegisteredUsers;
        try {
          window.localStorage.setItem(
            'timeto_cached_registered_users_v1',
            JSON.stringify(extraRegisteredUsers)
          );
        } catch {
          // ignore
        }
      } else {
        try {
          const cachedUsersRaw = window.localStorage.getItem(
            'timeto_cached_registered_users_v1'
          );
          if (cachedUsersRaw) {
            resolvedRegisteredUsers = JSON.parse(cachedUsersRaw);
          }
        } catch {
          // ignore
        }
      }

      const usedSlugs = new Set<string>();
      const ensureUniqueSlug = (rawSlug: string, fallbackId: string): string => {
        const base = (rawSlug || fallbackId || 'salon')
          .trim()
          .replace(/\s+/g, '-');
        if (!usedSlugs.has(base)) {
          usedSlugs.add(base);
          return base;
        }
        const unique = `${base}-${fallbackId.slice(-4)}`;
        usedSlugs.add(unique);
        return unique;
      };

      const applyLiveDayCounters = (item: BusinessItem): BusinessItem => {
        const nowMs = Date.now();
        let next = {
          ...item,
          trialDaysRemaining: undefined,
        };
        if (next.sponsoredExpiresAtMs && next.sponsoredExpiresAtMs > 0) {
          const remSponDays = Math.max(
            0,
            Math.ceil((next.sponsoredExpiresAtMs - nowMs) / (24 * 60 * 60 * 1000))
          );
          next.sponsoredDaysRemaining = remSponDays;
          if (remSponDays === 0) {
            next.isSponsored = false;
          }
        }
        return next;
      };

      const isBlockedTestOrDeletedSalon = (
        nameRaw?: string,
        slugRaw?: string,
        idRaw?: string
      ): boolean => {
        const idStr = String(idRaw || '').trim();
        if (
          excludedSampleIds.has(idStr) ||
          permDeletedIds.has(idStr) ||
          /^biz-[1-8]$/.test(idStr)
        ) {
          return true;
        }
        const slugStr = String(slugRaw || '').trim().toLowerCase();
        if (
          slugStr === 'royal-golzar' ||
          slugStr === 'royal-golzar-isfahan' ||
          slugStr === 'atelier-soren-tehran' ||
          slugStr.includes('fatemeh-sadeghi') ||
          permDeletedIds.has(slugStr)
        ) {
          return true;
        }
        const nameStr = String(nameRaw || '')
          .replace(/ي/g, 'ی')
          .replace(/ك/g, 'ک')
          .replace(/\s+/g, ' ')
          .trim();
        if (!nameStr) return true;
        if (
          permDeletedIds.has(nameStr) ||
          nameStr.includes('سالن شیر') ||
          nameStr.includes('سالن زیبایی شیر') ||
          nameStr.includes('سالن ارکیده') ||
          nameStr.includes('سالن زیبایی ارکیده') ||
          nameStr.includes('رویال گلزار') ||
          nameStr.includes('مریم فرهادی') ||
          nameStr.includes('فاطمه صادقی') ||
          nameStr === 'شیر' ||
          nameStr === 'ارکیده'
        ) {
          return true;
        }
        return false;
      };

      const byIdOrSlug = new Map<string, BusinessItem>();
      const hasServerList = list.length > 0;
      const todayJalaliStr = getUpcomingJalaliDays(1)[0]?.dateJalali || '۱۴۰۵/۰۸/۲۷';

      for (const b of list) {
        if (
          !b ||
          b.isSampleShowcase ||
          isBlockedTestOrDeletedSalon(b.name, b.slug, b.id)
        ) {
          continue;
        }
        const rawOv = overrides[b.id] || overrides[b.slug] || {};
        const {
          walletBalanceToman: _ignoredWalletOv,
          ...safeOv
        } = rawOv as Partial<BusinessItem>;
        const isJaziniSalon =
          !String(b.name || '').includes('مهتاب') &&
          !String(b.ownerName || '').includes('مهتاب') &&
          (String(b.name || '').includes('امیرحسین') ||
            String(b.name || '').includes('امیر حسین') ||
            String(b.ownerName || '').includes('امیرحسین') ||
            String(b.ownerName || '').includes('امیر حسین') ||
            String(b.name || '').includes('جزینی') ||
            String(b.slug || '').toLowerCase().includes('jazini'));
        const isMahtabRejected =
          String(b.name || '').includes('مهتاب جزینی') ||
          String(b.ownerName || '').includes('مهتاب جزینی') ||
          String(b.name || '').includes('مهتاب');

        const stickyWhEntry =
          stickyWhMap[b.id] || stickyWhMap[b.slug] || undefined;
        const hasStickyWorkingHours = Boolean(
          stickyWhEntry &&
            Array.isArray(stickyWhEntry.workingHours) &&
            stickyWhEntry.workingHours.length > 0
        );
        const serverHasWorkingHours =
          Boolean(b.workingHoursConfigured) &&
          Array.isArray(b.workingHours) &&
          b.workingHours.length > 0;

        const mergedWorkingHours =
          Array.isArray(safeOv.workingHours) && safeOv.workingHours.length > 0
            ? safeOv.workingHours
            : !serverHasWorkingHours && hasStickyWorkingHours
              ? stickyWhEntry!.workingHours
              : b.workingHours;

        const mergedWorkingHoursConfigured =
          serverHasWorkingHours || b.workingHoursConfigured === true
            ? true
            : safeOv.workingHoursConfigured === true
              ? true
              : hasStickyWorkingHours
                ? true
                : typeof safeOv.workingHoursConfigured === 'boolean'
                  ? safeOv.workingHoursConfigured
                  : b.workingHoursConfigured;

        const mergedCategoryNorm = normalizeBusinessCategorySlugs(
          safeOv.categorySlug || b.categorySlug,
          Array.isArray(safeOv.categorySlugs) && safeOv.categorySlugs.length > 0
            ? safeOv.categorySlugs
            : b.categorySlugs
        );
        const safeMergedName =
          typeof safeOv.name === 'string' && safeOv.name.trim().length > 0
            ? safeOv.name
            : b.name;
        const safeMergedAddress =
          typeof safeOv.address === 'string' && safeOv.address.trim().length > 0
            ? safeOv.address
            : b.address;
        const rawMerged: BusinessItem = {
          ...b,
          ...safeOv,
          avatarUrl: sanitizeBusinessAvatarUrl(
            safeOv.avatarUrl !== undefined ? safeOv.avatarUrl : b.avatarUrl
          ),
          onboardingPassed:
            safeOv.onboardingPassed === true || b.onboardingPassed === true
              ? true
              : b.onboardingPassed,
          categorySlug: mergedCategoryNorm.primaryCategorySlug,
          categorySlugs: mergedCategoryNorm.categorySlugs,
          medicalLicenseNumber:
            safeOv.medicalLicenseNumber !== undefined
              ? safeOv.medicalLicenseNumber
              : b.medicalLicenseNumber,
          workingHours: mergedWorkingHours,
          workingHoursConfigured: mergedWorkingHoursConfigured,
          cancellationDeadlineHours:
            typeof safeOv.cancellationDeadlineHours === 'number' &&
            Number.isFinite(safeOv.cancellationDeadlineHours)
              ? safeOv.cancellationDeadlineHours
              : typeof b.cancellationDeadlineHours === 'number' &&
                  Number.isFinite(b.cancellationDeadlineHours)
                ? b.cancellationDeadlineHours
                : undefined,
          lateCancellationPenaltyPercent:
            typeof safeOv.lateCancellationPenaltyPercent === 'number' &&
            Number.isFinite(safeOv.lateCancellationPenaltyPercent)
              ? safeOv.lateCancellationPenaltyPercent
              : typeof b.lateCancellationPenaltyPercent === 'number' &&
                  Number.isFinite(b.lateCancellationPenaltyPercent)
                ? b.lateCancellationPenaltyPercent
                : undefined,
          minAdvanceNoticeMinutes:
            typeof safeOv.minAdvanceNoticeMinutes === 'number' &&
            Number.isFinite(safeOv.minAdvanceNoticeMinutes)
              ? safeOv.minAdvanceNoticeMinutes
              : typeof b.minAdvanceNoticeMinutes === 'number' &&
                  Number.isFinite(b.minAdvanceNoticeMinutes)
                ? b.minAdvanceNoticeMinutes
                : undefined,
          maxFutureBookingDays:
            typeof safeOv.maxFutureBookingDays === 'number' &&
            Number.isFinite(safeOv.maxFutureBookingDays)
              ? safeOv.maxFutureBookingDays
              : typeof b.maxFutureBookingDays === 'number' &&
                  Number.isFinite(b.maxFutureBookingDays)
                ? b.maxFutureBookingDays
                : undefined,
          name: safeMergedName || 'سالن زیبایی',
          city: safeOv.city || b.city || 'اصفهان',
          neighborhood: safeOv.neighborhood || b.neighborhood || '',
          address: safeMergedAddress || '',
          ownerName: safeOv.ownerName || b.ownerName,
          ownerPhone: safeOv.ownerPhone || b.ownerPhone || b.phoneDisplay,
          shortDescription:
            safeOv.shortDescription !== undefined
              ? safeOv.shortDescription
              : b.shortDescription,
          aboutText:
            safeOv.aboutText !== undefined
              ? safeOv.aboutText
              : safeOv.shortDescription !== undefined
                ? safeOv.shortDescription
                : b.aboutText,
          depositEnabled:
            typeof safeOv.depositEnabled === 'boolean'
              ? safeOv.depositEnabled
              : typeof b.depositEnabled === 'boolean'
                ? b.depositEnabled
                : isJaziniSalon
                  ? true
                  : undefined,
          depositPercent:
            safeOv.depositPercent !== undefined
              ? normalizeDepositPercent(safeOv.depositPercent)
              : typeof b.depositPercent === 'number' &&
                  b.depositPercent >= 1 &&
                  b.depositPercent <= 100
                ? normalizeDepositPercent(b.depositPercent)
                : isJaziniSalon
                  ? 30
                  : undefined,
          isVipPartner:
            typeof safeOv.isVipPartner === 'boolean'
              ? safeOv.isVipPartner
              : b.isVipPartner,
          vipCommissionPercent:
            typeof safeOv.vipCommissionPercent === 'number'
              ? safeOv.vipCommissionPercent
              : b.vipCommissionPercent,
          bankShebaNumber: safeOv.bankShebaNumber || b.bankShebaNumber,
          bankCardNumber: safeOv.bankCardNumber || b.bankCardNumber,
          bankAccountHolder: safeOv.bankAccountHolder || b.bankAccountHolder,
          contractAccepted:
            typeof safeOv.contractAccepted === 'boolean'
              ? safeOv.contractAccepted
              : b.contractAccepted,
          contractAcceptedAtJalali:
            safeOv.contractAcceptedAtJalali || b.contractAcceptedAtJalali,
          trialDaysRemaining:
            typeof safeOv.trialDaysRemaining === 'number'
              ? safeOv.trialDaysRemaining
              : b.trialDaysRemaining,
          freeTrialStartedAtMs:
            typeof safeOv.freeTrialStartedAtMs === 'number'
              ? safeOv.freeTrialStartedAtMs
              : b.freeTrialStartedAtMs,
          freeTrialDurationDays:
            typeof safeOv.freeTrialDurationDays === 'number'
              ? safeOv.freeTrialDurationDays
              : b.freeTrialDurationDays ?? FREE_TRIAL_DAYS_QUOTA,
          freeTrialBonusBookings:
            typeof safeOv.freeTrialBonusBookings === 'number' &&
            Number.isFinite(safeOv.freeTrialBonusBookings)
              ? Math.max(0, Math.round(safeOv.freeTrialBonusBookings))
              : b.freeTrialBonusBookings ?? 0,
          createdAtMs:
            typeof safeOv.createdAtMs === 'number'
              ? safeOv.createdAtMs
              : b.createdAtMs,
          planExpiresAtMs:
            typeof safeOv.planExpiresAtMs === 'number'
              ? safeOv.planExpiresAtMs
              : b.planExpiresAtMs,
          businessReferralCode:
            safeOv.businessReferralCode ||
            b.businessReferralCode ||
            generateBusinessReferralCode(b.ownerPhone || b.phoneDisplay || b.id),
          referralCode: safeOv.referralCode ?? b.referralCode,
          referredByCode: safeOv.referredByCode ?? b.referredByCode,
          referredByName: safeOv.referredByName ?? b.referredByName,
          referredByType: safeOv.referredByType ?? b.referredByType,
          referredByEntityId: safeOv.referredByEntityId ?? b.referredByEntityId,
          referredByPhone: safeOv.referredByPhone ?? b.referredByPhone,
          referralDiscountRedeemed:
            typeof safeOv.referralDiscountRedeemed === 'boolean'
              ? safeOv.referralDiscountRedeemed
              : b.referralDiscountRedeemed,
          isSampleShowcase: false,
        };
        if (
          isBlockedTestOrDeletedSalon(
            rawMerged.name,
            rawMerged.slug,
            rawMerged.id
          )
        ) {
          continue;
        }

        const cleanOwnerPhone = toEnglishDigitsClient(
          String(rawMerged.ownerPhone || rawMerged.phoneDisplay || '')
        ).replace(/\D/g, '');
        const matchedRegUser = resolvedRegisteredUsers.find((u) => {
          const uPhone = toEnglishDigitsClient(
            String(u.phone || u.phoneMasked || '')
          ).replace(/\D/g, '');
          return (
            (cleanOwnerPhone && uPhone === cleanOwnerPhone) ||
            (u.fullName && rawMerged.ownerName && u.fullName.trim() === rawMerged.ownerName.trim())
          );
        });

        const candidateDateStr = String(
          b.createdAtJalali ||
            matchedRegUser?.joinedJalali ||
            safeOv.createdAtJalali ||
            rawMerged.createdAtJalali ||
            ''
        ).trim();
        const isFakeDate = isInvalidOrPlaceholderJalaliDate(candidateDateStr);
        const fixedCreatedJalali = isFakeDate
          ? matchedRegUser?.joinedJalali &&
            !isInvalidOrPlaceholderJalaliDate(matchedRegUser.joinedJalali)
            ? matchedRegUser.joinedJalali
            : todayJalaliStr
          : candidateDateStr;

        const pendingStatus = getPendingApprovalOverride(b.id, b.slug);
        const resolvedApprovalStatus = resolveMergedBusinessApprovalStatus({
          baseStatus: b.approvalStatus,
          overrideStatus: safeOv.approvalStatus,
          pendingApprovalStatus: pendingStatus,
          authoritativeFromServer,
          isForceRejected: isMahtabRejected,
        });
        const merged: BusinessItem = applyLiveDayCounters({
          ...rawMerged,
          createdAtJalali: fixedCreatedJalali,
          slug: ensureUniqueSlug(rawMerged.slug, b.id),
          approvalStatus: resolvedApprovalStatus,
          verifiedBadge:
            resolvedApprovalStatus === 'APPROVED'
              ? true
              : resolvedApprovalStatus === 'REJECTED'
                ? false
                : Boolean(rawMerged.verifiedBadge),
        });
        byIdOrSlug.set(b.id, merged);
      }

      // فقط وقتی لیست قطعی سرور از دیتابیس دریافت شده، حافظه محلی را با لیست سرور همگام کن
      if (authoritativeFromServer && hasServerList) {
        try {
          window.localStorage.setItem(
            'timeto_local_onboarded_businesses_v1',
            JSON.stringify(
              Array.from(byIdOrSlug.values()).filter(
                (x) => x.approvalStatus !== 'REJECTED'
              )
            )
          );
        } catch {
          // ignore
        }
      } else {
        // در حالت دمو/محلی یا قبل از دریافت سرور، کسب‌وکارهای ثبت‌شده محلی را با وضعیت تایید/رد دقیق حفظ و ادغام کن
        for (const lb of localOnbList) {
          if (
            !lb ||
            lb.isSampleShowcase ||
            isBlockedTestOrDeletedSalon(lb.name, lb.slug, lb.id) ||
            String(lb.name || '').includes('مهتاب') ||
            String(lb.ownerName || '').includes('مهتاب')
          ) {
            continue;
          }
          const alreadyExists = Array.from(byIdOrSlug.values()).some(
            (x) =>
              x.id === lb.id ||
              x.slug === lb.slug ||
              (x.name.trim() === lb.name.trim() && !x.isSampleShowcase)
          );
          if (!alreadyExists) {
            const lbOverride = (overrides[lb.id] ||
              overrides[lb.slug] ||
              {}) as Partial<BusinessItem>;
            const rawMergedLb = { ...lb, ...lbOverride };
            if (
              isBlockedTestOrDeletedSalon(
                rawMergedLb.name,
                rawMergedLb.slug,
                rawMergedLb.id
              )
            ) {
              continue;
            }
            const resolvedLbApproval = resolveMergedBusinessApprovalStatus({
              baseStatus: lb.approvalStatus,
              overrideStatus: lbOverride.approvalStatus,
              pendingApprovalStatus: getPendingApprovalOverride(lb.id, lb.slug),
              authoritativeFromServer: false,
              isForceRejected: false,
            });
            const mergedLb: BusinessItem = applyLiveDayCounters({
              ...rawMergedLb,
              city: rawMergedLb.city || 'اصفهان',
              neighborhood: rawMergedLb.neighborhood || 'چهارباغ بالا',
              rating: Number(rawMergedLb.rating) || 5.0,
              startingPriceToman: Number(rawMergedLb.startingPriceToman) || 0,
              approvalStatus: resolvedLbApproval,
              verifiedBadge:
                resolvedLbApproval === 'APPROVED'
                  ? true
                  : resolvedLbApproval === 'REJECTED'
                    ? false
                    : Boolean(rawMergedLb.verifiedBadge),
            });
            byIdOrSlug.set(lb.id, mergedLb);
          }
        }
      }

      return Array.from(byIdOrSlug.values());
    } catch {
      return list.filter(
        (b) =>
          b &&
          !b.isSampleShowcase &&
          !/^biz-[1-8]$/.test(b.id) &&
          !String(b.name || '').includes('سالن شیر') &&
          !String(b.name || '').includes('سالن ارکیده')
      );
    }
  };

  const [businesses, setBusinessesState] = useState<BusinessItem[]>(
    () => initialRealSnapshot?.businesses ?? []
  );
  const businessesRef = useRef<BusinessItem[]>(businesses);
  const setBusinesses: React.Dispatch<React.SetStateAction<BusinessItem[]>> = (
    updater
  ) => {
    setBusinessesState((prev) => {
      const next =
        typeof updater === 'function'
          ? (updater as (p: BusinessItem[]) => BusinessItem[])(prev)
          : updater;
      businessesRef.current = next;
      return next;
    });
  };
  const [affiliations, setAffiliations] = useState<
    BusinessSpecialistAffiliation[]
  >(() => {
    try {
      const raw = window.localStorage.getItem('timeto_affiliations_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });
  const persistAffiliationsLocal = (list: BusinessSpecialistAffiliation[]) => {
    try {
      window.localStorage.setItem(
        'timeto_affiliations_v1',
        JSON.stringify(list)
      );
    } catch {
      // ignore
    }
  };

  const DISCOUNT_CODES_STORAGE_KEY = 'timeto_discount_codes_v1';
  const [discountCodes, setDiscountCodes] = useState<DiscountCodeItem[]>(() => {
    try {
      const raw = window.localStorage.getItem(DISCOUNT_CODES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });
  const persistDiscountCodesLocal = (list: DiscountCodeItem[]) => {
    try {
      window.localStorage.setItem(
        DISCOUNT_CODES_STORAGE_KEY,
        JSON.stringify(list)
      );
    } catch {
      // ignore
    }
  };
  const applySavedServiceSortOrder = (list: ServiceItem[]): ServiceItem[] => {
    try {
      let extMetaMap: Record<string, Partial<ServiceItem>> = {};
      let deletedSrvIds = new Set<string>();
      let createdServices: ServiceItem[] = [];
      try {
        const rawMeta = window.localStorage.getItem('timeto_service_ext_meta_v1');
        if (rawMeta) {
          extMetaMap = JSON.parse(rawMeta) || {};
        }
        const rawDeleted = window.localStorage.getItem('timeto_deleted_service_ids_v1');
        if (rawDeleted) {
          deletedSrvIds = new Set<string>(JSON.parse(rawDeleted) || []);
        }
        const rawCreated = window.localStorage.getItem('timeto_created_services_v1');
        if (rawCreated) {
          createdServices = JSON.parse(rawCreated) || [];
        }
      } catch {
        // ignore storage errors
      }

      const byId = new Map<string, ServiceItem>();
      for (const srv of list) {
        if (!srv || !srv.id || deletedSrvIds.has(srv.id)) continue;
        const override = extMetaMap[srv.id] || {};
        byId.set(srv.id, {
          ...srv,
          ...override,
          pricingType: override.pricingType ?? srv.pricingType ?? 'FIXED',
          maxPriceToman:
            (override.pricingType ?? srv.pricingType) === 'RANGE'
              ? override.maxPriceToman ?? srv.maxPriceToman
              : undefined,
          packageIncludes: override.packageIncludes ?? srv.packageIncludes,
          addons: override.addons ?? srv.addons,
        });
      }
      for (const created of createdServices) {
        if (!created || !created.id || deletedSrvIds.has(created.id)) continue;
        if (!byId.has(created.id)) {
          const override = extMetaMap[created.id] || {};
          byId.set(created.id, {
            ...created,
            ...override,
          });
        }
      }

      const mergedList = Array.from(byId.values());
      const rawOrder = window.localStorage.getItem('timeto_service_sort_order_v1');
      if (!rawOrder) return mergedList;
      const orderMap = JSON.parse(rawOrder) as Record<string, number>;
      if (!orderMap || typeof orderMap !== 'object') return mergedList;
      const withOrder = mergedList.map((srv, idx) => ({
        ...srv,
        sortOrder:
          typeof orderMap[srv.id] === 'number'
            ? orderMap[srv.id]
            : typeof srv.sortOrder === 'number'
              ? srv.sortOrder
              : 10000 + idx,
      }));
      return [...withOrder].sort(
        (a, b) => (a.sortOrder ?? 10000) - (b.sortOrder ?? 10000)
      );
    } catch {
      return list;
    }
  };

  const [services, setServices] = useState<ServiceItem[]>(() => {
    if (initialRealSnapshot?.services && initialRealSnapshot.services.length > 0) {
      return applySavedServiceSortOrder(initialRealSnapshot.services);
    }
    return [];
  });
  const [specialists, setSpecialists] = useState<SpecialistItem[]>(
    () => initialRealSnapshot?.specialists ?? []
  );
  const syncStartingPricesWithServices = (
    bizList: BusinessItem[],
    srvList: ServiceItem[]
  ): BusinessItem[] => {
    return bizList.map((b) => {
      const bizPrices = srvList
        .filter(
          (s) =>
            s &&
            s.isActive !== false &&
            s.priceToman > 0 &&
            (s.businessId === b.id || s.businessId === b.slug)
        )
        .map((s) => Number(s.priceToman));
      if (bizPrices.length === 0) return b;
      const minPrice = Math.min(...bizPrices);
      if (b.startingPriceToman === minPrice) return b;
      return { ...b, startingPriceToman: minPrice };
    });
  };

  const mergeSavedAppointments = (
    incoming: AppointmentItem[],
    bizLookup?: BusinessItem[],
    authoritativeFromServer?: boolean,
    servicesLookup?: ServiceItem[]
  ): AppointmentItem[] => {
    try {
      const bizPool = bizLookup && bizLookup.length > 0 ? bizLookup : businesses;
      const srvPool =
        servicesLookup && servicesLookup.length > 0 ? servicesLookup : services;
      const srvById = new Map<string, ServiceItem>();
      for (const srv of srvPool) {
        if (srv?.id) srvById.set(srv.id, srv);
      }

      const savedRaw = window.localStorage.getItem('timeto_saved_appointments_v1');
      const savedList: AppointmentItem[] = savedRaw ? JSON.parse(savedRaw) : [];
      const map = new Map<string, AppointmentItem>();
      const isInvalidOrRejectedApt = (item: AppointmentItem) => {
        if (
          !item ||
          !item.id ||
          /^biz-[1-8]$/.test(item.businessId) ||
          /^apt-(?:[1-9]|1[0-2]|100[1-9])$/.test(item.id) ||
          item.businessSlug === 'royal-golzar' ||
          String(item.businessName || '').includes('مهتاب')
        ) {
          return true;
        }
        const matchedBiz = bizPool.find(
          (b) =>
            b.id === item.businessId ||
            b.slug === item.businessSlug ||
            b.name === item.businessName
        );
        if (
          matchedBiz &&
          (matchedBiz.approvalStatus === 'REJECTED' ||
            String(matchedBiz.name || '').includes('مهتاب') ||
            String(matchedBiz.ownerName || '').includes('مهتاب'))
        ) {
          return true;
        }
        return false;
      };
      const normalizeAptFinancials = (item: AppointmentItem): AppointmentItem => {
        const isMoeidPanahi =
          String(item.customerName || '').includes('معید') ||
          String(item.customerName || '').includes('پناهی');
        const jaziniBiz = bizPool.find(
          (b) =>
            !String(b.name || '').includes('مهتاب') &&
            (String(b.name || '').includes('امیرحسین') ||
              String(b.name || '').includes('امیر حسین') ||
              String(b.name || '').includes('جزینی') ||
              String(b.ownerName || '').includes('امیرحسین') ||
              String(b.ownerName || '').includes('جزینی'))
        );

        const correctedItem: AppointmentItem =
          isMoeidPanahi && jaziniBiz
            ? {
                ...item,
                businessId: jaziniBiz.id,
                businessSlug: jaziniBiz.slug,
                businessName: jaziniBiz.name,
              }
            : item;

        const matchedBiz = bizPool.find(
          (b) =>
            b.id === correctedItem.businessId ||
            b.slug === correctedItem.businessSlug ||
            b.name === correctedItem.businessName
        );
        const matchedService = correctedItem.serviceId
          ? srvById.get(correctedItem.serviceId)
          : undefined;

        const resolved = resolveAppointmentFinancialBreakdown({
          appointment: correctedItem,
          business: matchedBiz,
          service: matchedService,
        });
        const fixedItem: AppointmentItem = {
          ...correctedItem,
          businessId: matchedBiz?.id || correctedItem.businessId,
          businessSlug: matchedBiz?.slug || correctedItem.businessSlug,
          businessName: matchedBiz?.name || correctedItem.businessName,
          priceToman: resolved.totalServicePriceToman,
          depositPaidToman: resolved.baseDepositToman,
          platformCommissionToman: resolved.platformCommissionToman,
          customerGatewayAndTaxFeeToman: resolved.customerGatewayAndTaxFeeToman,
          salonNetDepositCreditedToman: resolved.salonNetDepositCreditedToman,
        };
        if (
          fixedItem.specialistName === 'مریم فرهادی' ||
          fixedItem.specialistId === 'spc-1'
        ) {
          const cleanOwner =
            matchedBiz?.ownerName &&
            matchedBiz.ownerName.trim() !== 'مریم فرهادی'
              ? matchedBiz.ownerName.trim()
              : matchedBiz?.name || fixedItem.businessName || 'متخصص مرکز';
          return {
            ...fixedItem,
            specialistName: cleanOwner,
          };
        }
        return fixedItem;
      };

      const savedByRefOrId = new Map<string, AppointmentItem>();
      const savedBySignature = new Map<string, AppointmentItem>();
      for (const sItem of savedList) {
        if (sItem && sItem.id) {
          savedByRefOrId.set(sItem.id, sItem);
          if (sItem.referenceCode) {
            savedByRefOrId.set(sItem.referenceCode, sItem);
          }
          savedBySignature.set(buildAppointmentDedupeSignature(sItem), sItem);
        }
      }

      const incomingRefs = new Set<string>();
      const incomingSigs = new Set<string>();
      for (const item of incoming) {
        if (!isInvalidOrRejectedApt(item)) {
          const itemSig = buildAppointmentDedupeSignature(item);
          if (
            map.has(item.id) ||
            (item.referenceCode && incomingRefs.has(item.referenceCode))
          ) {
            continue;
          }
          const localMatch =
            savedByRefOrId.get(item.id) ||
            (item.referenceCode ? savedByRefOrId.get(item.referenceCode) : undefined) ||
            savedBySignature.get(itemSig);
          const enriched: AppointmentItem = localMatch
            ? {
                ...item,
                status: resolveMergedAppointmentStatus({
                  serverStatus: item.status,
                  localStatus: localMatch.status,
                  authoritativeFromServer: Boolean(authoritativeFromServer),
                }),
                customerPhone:
                  item.customerPhone || localMatch.customerPhone,
                paymentMethod:
                  item.paymentMethod || localMatch.paymentMethod,
                paymentTrackingCode:
                  item.paymentTrackingCode || localMatch.paymentTrackingCode,
                inPersonSettled:
                  item.inPersonSettled ?? localMatch.inPersonSettled,
                inPersonSettledAmountToman:
                  item.inPersonSettledAmountToman ??
                  localMatch.inPersonSettledAmountToman,
                inPersonSettledAtJalali:
                  item.inPersonSettledAtJalali ??
                  localMatch.inPersonSettledAtJalali,
                refundedToWalletToman:
                  item.refundedToWalletToman ?? localMatch.refundedToWalletToman,
                bookingSource:
                  item.bookingSource || localMatch.bookingSource,
                createdAtMs:
                  item.createdAtMs ?? localMatch.createdAtMs,
                autoReminderEnabled:
                  item.autoReminderEnabled ?? localMatch.autoReminderEnabled,
                reminderOffsetsHours:
                  item.reminderOffsetsHours ?? localMatch.reminderOffsetsHours,
                scheduledReminderAtMs:
                  item.scheduledReminderAtMs ?? localMatch.scheduledReminderAtMs,
                reminderStatus:
                  item.reminderStatus ?? localMatch.reminderStatus,
              }
            : item;
          map.set(item.id, normalizeAptFinancials(enriched));
          if (item.referenceCode) {
            incomingRefs.add(item.referenceCode);
          }
          incomingSigs.add(itemSig);
        }
      }

      const existingRefs = new Set<string>();
      const existingSigs = new Set<string>(incomingSigs);
      for (const val of map.values()) {
        if (val.referenceCode) existingRefs.add(val.referenceCode);
        existingSigs.add(buildAppointmentDedupeSignature(val));
      }

      for (const item of savedList) {
        if (isInvalidOrRejectedApt(item)) continue;
        const itemSig = buildAppointmentDedupeSignature(item);
        if (
          map.has(item.id) ||
          (item.referenceCode && existingRefs.has(item.referenceCode)) ||
          existingSigs.has(itemSig)
        ) {
          continue;
        }
        // حفظ نوبت‌های دستی ثبت‌شده و نوبت‌های در حال همگام‌سازی تا در پولینگ پس‌زمینه نپرند
        if (
          shouldKeepLocalSavedAppointmentOnSync({
            item,
            authoritativeFromServer: Boolean(authoritativeFromServer),
          })
        ) {
          map.set(item.id, normalizeAptFinancials(item));
          if (item.referenceCode) existingRefs.add(item.referenceCode);
          existingSigs.add(itemSig);
        }
      }

      return Array.from(map.values());
    } catch {
      return incoming;
    }
  };

  const persistSavedAppointments = (list: AppointmentItem[]) => {
    try {
      window.localStorage.setItem(
        'timeto_saved_appointments_v1',
        JSON.stringify(list)
      );
    } catch {
      // ignore
    }
  };

  const [appointments, setAppointments] = useState<AppointmentItem[]>(() =>
    initialRealSnapshot
      ? mergeSavedAppointments(
          [],
          initialRealSnapshot.businesses,
          false,
          initialRealSnapshot.services
        )
      : []
  );
  const mergeCategoriesWithDefaults = (
    incoming: CategoryItem[]
  ): CategoryItem[] => {
    let baseList: CategoryItem[] = [...SAMPLE_CATEGORIES];
    try {
      const savedRaw = window.localStorage.getItem('timeto_custom_categories_v2');
      if (savedRaw) {
        const savedList: CategoryItem[] = JSON.parse(savedRaw);
        if (Array.isArray(savedList) && savedList.length > 0) {
          const bySlug = new Set(savedList.map((c) => c.slug));
          const missingDefaults = SAMPLE_CATEGORIES.filter(
            (c) => !bySlug.has(c.slug)
          );
          baseList = [...savedList, ...missingDefaults];
        }
      }
    } catch {
      // ignore
    }

    const result: CategoryItem[] = [...baseList];
    for (const dbCat of incoming) {
      const idx = result.findIndex(
        (c) => c.slug === dbCat.slug || c.title === dbCat.title
      );
      if (idx >= 0) {
        result[idx] = {
          ...result[idx],
          ...dbCat,
          iconName: dbCat.iconName || result[idx].iconName || 'Sparkles',
        };
      } else {
        result.push(dbCat);
      }
    }
    return result;
  };

  const [categories, setCategories] = useState<CategoryItem[]>(() =>
    mergeCategoriesWithDefaults(
      initialRealSnapshot?.categories?.length
        ? initialRealSnapshot.categories
        : SAMPLE_CATEGORIES
    )
  );
  const mergeSavedGallery = (baseList: GalleryItem[]): GalleryItem[] => {
    try {
      const savedRaw = window.localStorage.getItem('timeto_saved_gallery_v1');
      const deletedRaw = window.localStorage.getItem(
        'timeto_deleted_gallery_ids_v1'
      );
      const savedList: GalleryItem[] = savedRaw ? JSON.parse(savedRaw) : [];
      const deletedSet = new Set<string>(
        deletedRaw ? JSON.parse(deletedRaw) : []
      );
      const map = new Map<string, GalleryItem>();
      for (const g of baseList) {
        if (g && g.id && !deletedSet.has(g.id) && !/^biz-[1-8]$/.test(g.businessId)) {
          map.set(g.id, g);
        }
      }
      if (Array.isArray(savedList)) {
        for (const sg of savedList) {
          if (sg && sg.id && !deletedSet.has(sg.id)) {
            const existing = map.get(sg.id);
            map.set(sg.id, existing ? { ...existing, ...sg } : sg);
          }
        }
      }
      return Array.from(map.values());
    } catch {
      return baseList;
    }
  };

  const [gallery, setGallery] = useState<GalleryItem[]>(() =>
    initialRealSnapshot
      ? mergeSavedGallery(
          initialRealSnapshot.gallery?.length
            ? initialRealSnapshot.gallery
            : SAMPLE_GALLERY
        )
      : mergeSavedGallery(SAMPLE_GALLERY)
  );
  const [campaigns, setCampaigns] = useState<MarketingCampaignItem[]>(() => {
    try {
      const saved = window.localStorage.getItem('timeto_saved_campaigns_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  const mergeManualCustomers = (baseList: CustomerRecord[]): CustomerRecord[] => {
    try {
      const savedRaw = window.localStorage.getItem('timeto_manual_customers_v1');
      const deletedRaw = window.localStorage.getItem(
        'timeto_deleted_customer_ids_v1'
      );
      const savedList: CustomerRecord[] = savedRaw ? JSON.parse(savedRaw) : [];
      const deletedIds = new Set<string>(
        deletedRaw ? JSON.parse(deletedRaw) : []
      );
      const map = new Map<string, CustomerRecord>();
      for (const item of baseList) {
        if (!deletedIds.has(item.id)) {
          map.set(item.id, item);
        }
      }
      for (const item of savedList) {
        if (item && item.id && !deletedIds.has(item.id)) {
          map.set(item.id, item);
        }
      }
      return Array.from(map.values());
    } catch {
      return baseList;
    }
  };

  const [deletedCustomerKeys, setDeletedCustomerKeys] = useState<string[]>(() => {
    try {
      const deletedRaw = window.localStorage.getItem(
        'timeto_deleted_customer_ids_v1'
      );
      const parsed = deletedRaw ? JSON.parse(deletedRaw) : [];
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  });

  const [customers, setCustomers] = useState<CustomerRecord[]>(() =>
    initialRealSnapshot ? mergeManualCustomers([]) : []
  );
  const [rawAdminUsers, setAdminUsers] = useState<AdminUserRecord[]>([]);
  const [accountsRevision, setAccountsRevision] = useState<number>(0);
  const [ownedBusinessId, setOwnedBusinessId] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem('timeto_owned_business_id_v1');
    } catch {
      return null;
    }
  });

  const selectPreviewBusiness = (businessId: string) => {
    setOwnedBusinessId(businessId);
    try {
      window.localStorage.setItem('timeto_owned_business_id_v1', businessId);
    } catch {
      // ignore
    }
  };
  const [reviews, setReviews] = useState<ReviewItem[]>(
    () => initialRealSnapshot?.reviews ?? []
  );
  const [plans, setPlans] = useState<SubscriptionPlanItem[]>(() => {
    try {
      const saved = window.localStorage.getItem('timeto_custom_plans_v2');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    if (initialRealSnapshot?.plans && initialRealSnapshot.plans.length > 0) {
      return initialRealSnapshot.plans;
    }
    return SAMPLE_SUBSCRIPTION_PLANS;
  });
  const [adPackages, setAdPackages] = useState<AdPackageItem[]>(() => {
    try {
      const saved = window.localStorage.getItem('timeto_custom_ad_packages_v2');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return SAMPLE_AD_PACKAGES;
  });
  const [paymentConfig, setPaymentConfig] = useState<PaymentGatewayConfig>(() => {
    try {
      const saved = window.localStorage.getItem('timeto_payment_config_v2');
      if (saved) {
        return { ...DEFAULT_PAYMENT_GATEWAY_CONFIG, ...JSON.parse(saved) };
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_PAYMENT_GATEWAY_CONFIG;
  });
  const [paymentOrders, setPaymentOrders] = useState<PaymentOrderItem[]>(() => {
    try {
      const saved = window.localStorage.getItem('timeto_payment_orders_v2');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });
  const [lastSyncedAtIso, setLastSyncedAtIso] = useState<string | null>(null);
  const [smsLogs, setSmsLogs] = useState<SmsMessageLogItem[]>(() => {
    try {
      const saved = window.localStorage.getItem('timeto_sms_logs_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [adminNotifications, setAdminNotifications] = useState<
    AdminNotificationItem[]
  >(() => {
    try {
      const saved = window.localStorage.getItem('timeto_admin_notifications_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [adminNotificationSettings, setAdminNotificationSettings] =
    useState<AdminNotificationSettings>(() => {
      const defaults: AdminNotificationSettings = {
        adminPhone: '09138201042',
        adminUsername: 'admin',
        adminDisplayName: 'مدیر کل تایم تو',
        smsOnNewBusiness: true,
        smsOnNewPaymentOrder: true,
        smsOnNewBooking: true,
        inAppNotificationsEnabled: true,
      };
      try {
        const saved = window.localStorage.getItem(
          'timeto_admin_notify_settings_v1'
        );
        if (saved) {
          return { ...defaults, ...JSON.parse(saved) };
        }
      } catch {
        // ignore
      }
      return defaults;
    });
  const [supportTickets, setSupportTickets] = useState<SupportTicketItem[]>(
    () => {
      try {
        const saved = window.localStorage.getItem('timeto_support_tickets_v1');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch {
        // ignore
      }
      return [];
    }
  );
  const [platformBusinessNotices, setPlatformBusinessNotices] = useState<
    PlatformBusinessNoticeItem[]
  >(() => {
    try {
      const saved = window.localStorage.getItem(
        'timeto_platform_business_notices_v1'
      );
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.map((item) => normalizePlatformBusinessNotice(item));
        }
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [settlementRequests, setSettlementRequests] = useState<
    SettlementRequestItem[]
  >(() => {
    try {
      const saved = window.localStorage.getItem(
        'timeto_settlement_requests_v1'
      );
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [dailyIncomeLogs, setDailyIncomeLogs] = useState<DailyIncomeLogItem[]>(
    () => {
      try {
        const saved = window.localStorage.getItem(
          'timeto_daily_income_logs_v1'
        );
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch {
        // ignore
      }
      return [];
    }
  );
  const [adminReviewedBizIds, setAdminReviewedBizIds] = useState<string[]>(
    () => {
      try {
        const saved = window.localStorage.getItem(
          'timeto_admin_reviewed_biz_ids_v1'
        );
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch {
        // ignore
      }
      return [];
    }
  );
  const [referralRedemptions, setReferralRedemptions] = useState<
    ReferralRedemptionItem[]
  >(() => {
    try {
      const saved = window.localStorage.getItem('timeto_referral_redemptions_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });
  const persistReferralRedemptions = (next: ReferralRedemptionItem[]) => {
    try {
      window.localStorage.setItem(
        'timeto_referral_redemptions_v1',
        JSON.stringify(next)
      );
    } catch {
      // ignore
    }
  };
  const [referralSettings, setReferralSettings] = useState<ReferralSettingsConfig>(
    () => {
      try {
        const saved = window.localStorage.getItem('timeto_referral_settings_v1');
        if (saved) {
          return sanitizeReferralSettings(JSON.parse(saved));
        }
      } catch {
        // ignore
      }
      return DEFAULT_REFERRAL_SETTINGS;
    }
  );
  const persistReferralSettings = (next: ReferralSettingsConfig) => {
    try {
      window.localStorage.setItem(
        'timeto_referral_settings_v1',
        JSON.stringify(next)
      );
    } catch {
      // ignore
    }
  };
  const [adminPromoCodes, setAdminPromoCodes] = useState<AdminPromoCodeItem[]>(
    () => {
      try {
        const saved = window.localStorage.getItem('timeto_admin_promo_codes_v1');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch {
        // ignore
      }
      return [];
    }
  );
  const persistAdminPromoCodes = (next: AdminPromoCodeItem[]) => {
    try {
      window.localStorage.setItem(
        'timeto_admin_promo_codes_v1',
        JSON.stringify(next)
      );
    } catch {
      // ignore
    }
  };
  const [activePlanId, setActivePlanId] = useState<string>('plan-free-start');
  const [onboardingDraft, setOnboardingDraft] = useState<OnboardingDraft>(() => {
    const pendingRef = getPendingReferralCodeFromStorage();
    try {
      const saved = window.localStorage.getItem('timeto_onboarding_draft_v2');
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<OnboardingDraft>;
        if (parsed && typeof parsed === 'object') {
          return {
            ...INITIAL_ONBOARDING_DRAFT,
            ...parsed,
            referralCode: parsed.referralCode || pendingRef || undefined,
          };
        }
      }
    } catch {
      // ignore
    }
    return {
      ...INITIAL_ONBOARDING_DRAFT,
      ...(pendingRef ? { referralCode: pendingRef } : {}),
    };
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(
        'timeto_onboarding_draft_v2',
        JSON.stringify(onboardingDraft)
      );
    } catch {
      // ignore
    }
  }, [onboardingDraft]);
  const [bookingDraft, setBookingDraft] = useState<BookingDraft>(() => {
    try {
      const saved = window.localStorage.getItem('timeto_booking_draft_v2');
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<BookingDraft>;
        if (parsed && typeof parsed === 'object') {
          return { ...INITIAL_BOOKING_DRAFT, ...parsed };
        }
      }
    } catch {
      // ignore
    }
    return INITIAL_BOOKING_DRAFT;
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(
        'timeto_booking_draft_v2',
        JSON.stringify(bookingDraft)
      );
    } catch {
      // ignore
    }
  }, [bookingDraft]);

  useEffect(() => {
    fetch('/api/v1/payments/zibal/config')
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            merchantId?: string;
            isCustomMerchant?: boolean;
          } | null
        ) => {
          if (data?.isCustomMerchant && data.merchantId) {
            setPaymentConfig((prev) => {
              if (prev.zibalMerchantId === data.merchantId) return prev;
              const next = {
                ...prev,
                zibalMerchantId: data.merchantId,
                zarinpalMerchantId: data.merchantId,
              };
              try {
                window.localStorage.setItem(
                  'timeto_payment_config_v2',
                  JSON.stringify(next)
                );
              } catch {
                // ignore
              }
              return next;
            });
          } else if (
            paymentConfig.zibalMerchantId &&
            paymentConfig.zibalMerchantId !== 'zibal' &&
            getSavedSessionToken()
          ) {
            const token = getSavedSessionToken();
            fetch('/api/v1/payments/zibal/config', {
              method: 'POST',
              credentials: 'include',
              headers: {
                'Content-Type': 'application/json',
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
              },
              body: JSON.stringify({
                merchantId: paymentConfig.zibalMerchantId,
              }),
            }).catch(() => {});
          }
        }
      )
      .catch(() => {});
  }, []);

  const [toast, setToast] = useState<ToastNotice | null>(null);

  const showToast = (
    message: string,
    tone: 'success' | 'info' | 'warning' | 'danger' = 'success'
  ) => {
    setToast({ id: Date.now(), message, tone });
  };

  const dismissToast = () => setToast(null);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast(null);
    }, 3200);
    return () => window.clearTimeout(timer);
  }, [toast?.id]);

  const currentBusiness: BusinessItem | null = React.useMemo(() => {
    return resolveCurrentUserBusiness({
      authUser,
      ownedBusinessId,
      businesses,
      fallbackWorkingHours: INITIAL_ONBOARDING_DRAFT.workingHours,
    });
  }, [ownedBusinessId, authUser, businesses]);

  // پاک‌سازی خودکار ownedBusinessId در صورت تغییر کاربر به حساب غیرمالک آن کسب‌وکار
  useEffect(() => {
    if (!ownedBusinessId) return;
    if (!authUser) {
      setOwnedBusinessId(null);
      try {
        window.localStorage.removeItem('timeto_owned_business_id_v1');
      } catch {
        // ignore
      }
      return;
    }
    const isAdmin =
      Boolean(authUser.isPlatformAdmin) &&
      authUser.roles.includes('PLATFORM_ADMIN');
    if (isAdmin) return;

    const ownsMatched =
      (authUser.businessMemberships || []).some(
        (m) =>
          m.businessId === ownedBusinessId ||
          m.businessUuid === ownedBusinessId
      ) ||
      businesses.some((b) => {
        if (b.id !== ownedBusinessId || b.isSampleShowcase) return false;
        const uPhone = toEnglishDigitsClient(String(authUser.phone || '')).replace(/\D/g, '');
        const bPhone = toEnglishDigitsClient(
          String(b.ownerPhone || b.phoneDisplay || '')
        ).replace(/\D/g, '');
        return Boolean(uPhone && bPhone && uPhone === bPhone);
      });

    if (!ownsMatched && businesses.length > 0) {
      setOwnedBusinessId(null);
      try {
        window.localStorage.removeItem('timeto_owned_business_id_v1');
      } catch {
        // ignore
      }
    }
  }, [authUser, ownedBusinessId, businesses]);

  const loadAuthenticatedRoleData = async (
    currentUser: AuthenticatedSessionUser,
    baselineServices?: ServiceItem[],
    preferredBusinessId?: string
  ) => {
    const canCustomerBootstrapOverwrite =
      shouldCustomerBootstrapOverwriteAppointments(currentUser.roles);
    const isOwner = currentUser.roles.includes('BUSINESS_OWNER');
    const isAdmin = currentUser.roles.includes('PLATFORM_ADMIN');
    if (isOwner) {
      setIsBusinessWorkspaceLoading(true);
    }
    try {

    // اجرای همزمان درخواست‌های نقش‌های کاربر به‌جای زنجیره پشت‌سرهم برای سرعت بیشتر
    const [meOutcome, walletOutcome, wsOutcome, adminOutcome, myWorkshopsOutcome] =
      await Promise.allSettled([
        realApiClient.fetchCustomerBootstrap(),
        realApiClient.fetchMyWallet(),
        isOwner
          ? realApiClient.fetchBusinessWorkspace(preferredBusinessId)
          : Promise.resolve(null),
        isAdmin ? realApiClient.fetchAdminOverview() : Promise.resolve(null),
        realApiClient.fetchMyWorkshops(),
      ]);

    if (myWorkshopsOutcome.status === 'fulfilled' && myWorkshopsOutcome.value) {
      const mw = myWorkshopsOutcome.value;
      if (Array.isArray(mw.registrations)) {
        setWorkshopRegistrations((prev) => {
          const map = new Map<string, WorkshopRegistrationItem>();
          for (const r of mw.registrations) {
            if (r?.id) map.set(r.id, r);
          }
          for (const p of prev) {
            if (p?.id && !map.has(p.id)) map.set(p.id, p);
          }
          const next = Array.from(map.values());
          try {
            window.localStorage.setItem(
              'timeto_workshop_registrations_v1',
              JSON.stringify(next)
            );
          } catch {
            // ignore
          }
          return next;
        });
      }
      if (Array.isArray(mw.workshops) && mw.workshops.length > 0) {
        setWorkshops((prev) => {
          const map = new Map<string, BusinessWorkshopItem>();
          for (const p of prev) {
            if (p?.id) map.set(p.id, p);
          }
          for (const w of mw.workshops) {
            if (w?.id) map.set(w.id, w);
          }
          const next = Array.from(map.values());
          try {
            window.localStorage.setItem(
              'timeto_business_workshops_v1',
              JSON.stringify(next)
            );
          } catch {
            // ignore
          }
          return next;
        });
      }
    }

    if (meOutcome.status === 'fulfilled') {
      const meRes = meOutcome.value;
      setFavoriteBusinessIds(meRes.data.favoriteBusinessIds);
      if (canCustomerBootstrapOverwrite || meRes.data.appointments.length > 0) {
        setAppointments((prev) => {
          const authoritativeCustomerOverwrite =
            canCustomerBootstrapOverwrite && meRes.data.appointments.length > 0;
          const merged = mergeSavedAppointments(
            meRes.data.appointments.length > 0
              ? canCustomerBootstrapOverwrite
                ? meRes.data.appointments
                : [...meRes.data.appointments, ...prev]
              : prev,
            undefined,
            authoritativeCustomerOverwrite
          );
          persistSavedAppointments(merged);
          return merged;
        });
      }
    }

    if (walletOutcome.status === 'fulfilled') {
      const walletRes = walletOutcome.value;
      const serverPhone = normalizeCustomerPhoneKey(currentUser.phone);
      if (serverPhone && Array.isArray(walletRes.data?.transactions)) {
        setAllCustomerWalletTxs((prev) => {
          const otherPhoneTxs = prev.filter(
            (tx) => normalizeCustomerPhoneKey(tx.customerPhone) !== serverPhone
          );
          const next = [...walletRes.data.transactions, ...otherPhoneTxs];
          persistCustomerWalletTxs(next);
          return next;
        });
      }
    }

    let latestLoadedServices: ServiceItem[] = baselineServices ?? services;
    if (isOwner) {
      if (wsOutcome.status === 'fulfilled' && wsOutcome.value) {
        const wsRes = wsOutcome.value;
        const rawOwnedBiz = wsRes.data.business;
        const mergedOwnedBiz = rawOwnedBiz
          ? mergeBusinessOverrides([rawOwnedBiz], undefined, true)[0] ||
            rawOwnedBiz
          : null;

        // ادغام ایمن خدمات فضای کاری سالن بدون پاک کردن خدمات سایر سالن‌های بازارچه
        const nextMergedServices = applySavedServiceSortOrder(
          mergeWorkspaceServicesPreservingOthers({
            previousServices: latestLoadedServices,
            workspaceServices: wsRes.data.services,
            workspaceBusinessId: mergedOwnedBiz?.id,
            workspaceBusinessSlug: mergedOwnedBiz?.slug,
          })
        );
        latestLoadedServices = nextMergedServices;
        setServices((prev) => {
          const mergedWithPrev = applySavedServiceSortOrder(
            mergeWorkspaceServicesPreservingOthers({
              previousServices: prev.length > 0 ? prev : nextMergedServices,
              workspaceServices: wsRes.data.services,
              workspaceBusinessId: mergedOwnedBiz?.id,
              workspaceBusinessSlug: mergedOwnedBiz?.slug,
            })
          );
          try {
            window.localStorage.setItem(
              'timeto_local_services_v1',
              JSON.stringify(mergedWithPrev)
            );
          } catch {
            // ignore
          }
          return mergedWithPrev;
        });

        const prevBusinessesSnapshot = businessesRef.current;
        const bizMap = new Map(prevBusinessesSnapshot.map((b) => [b.id, b]));
        let resolvedOwnedForPointer: BusinessItem | null = mergedOwnedBiz;
        if (mergedOwnedBiz) {
          const existingPrev =
            bizMap.get(mergedOwnedBiz.id) ||
            Array.from(bizMap.values()).find(
              (b) => b.slug && b.slug === mergedOwnedBiz.slug
            );
          const safeOwnedBiz: BusinessItem = existingPrev
            ? {
                ...mergedOwnedBiz,
                workingHoursConfigured:
                  mergedOwnedBiz.workingHoursConfigured ||
                  (existingPrev.workingHoursConfigured &&
                    String(mergedOwnedBiz.approvalStatus || '') !==
                      'PENDING_INCOMPLETE')
                    ? true
                    : mergedOwnedBiz.workingHoursConfigured,
                workingHours:
                  Array.isArray(mergedOwnedBiz.workingHours) &&
                  mergedOwnedBiz.workingHours.length > 0
                    ? mergedOwnedBiz.workingHours
                    : existingPrev.workingHours,
                address: mergedOwnedBiz.address?.trim()
                  ? mergedOwnedBiz.address
                  : existingPrev.address,
                name: mergedOwnedBiz.name?.trim()
                  ? mergedOwnedBiz.name
                  : existingPrev.name,
              }
            : mergedOwnedBiz;
          resolvedOwnedForPointer = safeOwnedBiz;
          bizMap.set(safeOwnedBiz.id, safeOwnedBiz);
        }
        const updatedBusinessesSnapshot = syncStartingPricesWithServices(
          Array.from(bizMap.values()),
          nextMergedServices
        );
        setBusinesses((prev) => {
          const map = new Map(prev.map((b) => [b.id, b]));
          if (resolvedOwnedForPointer) {
            map.set(resolvedOwnedForPointer.id, resolvedOwnedForPointer);
          }
          return syncStartingPricesWithServices(
            Array.from(map.values()),
            nextMergedServices
          );
        });

        if (resolvedOwnedForPointer) {
          const hasAlreadyCompletedOther = updatedBusinessesSnapshot.some(
            (b) =>
              b.id !== resolvedOwnedForPointer!.id &&
              doesBusinessBelongToUser(b, currentUser) &&
              isBusinessOnboardingComplete(b)
          );
          if (
            preferredBusinessId ||
            isBusinessOnboardingComplete(resolvedOwnedForPointer) ||
            !hasAlreadyCompletedOther
          ) {
            setOwnedBusinessId(resolvedOwnedForPointer.id);
          }
        }

        const freshBizPool = resolvedOwnedForPointer
          ? [
              resolvedOwnedForPointer,
              ...updatedBusinessesSnapshot.filter(
                (b) => b.id !== resolvedOwnedForPointer!.id
              ),
            ]
          : updatedBusinessesSnapshot;

        setSpecialists((prev) => {
          const map = new Map(prev.map((sp) => [sp.id, sp]));
          for (const sp of wsRes.data.specialists) {
            map.set(sp.id, sp);
          }
          return Array.from(map.values());
        });
        setGallery((prev) =>
          mergeSavedGallery([...wsRes.data.gallery, ...prev])
        );
        setAppointments((prev) => {
          const mergedWsApts = mergeSavedAppointments(
            [...wsRes.data.appointments, ...prev],
            freshBizPool,
            !isAdmin
          );
          persistSavedAppointments(mergedWsApts);
          return mergedWsApts;
        });
        setCustomers(mergeManualCustomers(wsRes.data.customers));
        setCampaigns(wsRes.data.campaigns);
        if (resolvedOwnedForPointer?.id) {
          void realApiClient
            .fetchBusinessWorkshopsManage(resolvedOwnedForPointer.id)
            .then((bizWs) => {
              if (Array.isArray(bizWs.workshops) && bizWs.workshops.length > 0) {
                setWorkshops((prev) => {
                  const map = new Map<string, BusinessWorkshopItem>();
                  for (const p of prev) if (p?.id) map.set(p.id, p);
                  for (const w of bizWs.workshops) if (w?.id) map.set(w.id, w);
                  return Array.from(map.values());
                });
              }
              if (Array.isArray(bizWs.registrations) && bizWs.registrations.length > 0) {
                setWorkshopRegistrations((prev) => {
                  const map = new Map<string, WorkshopRegistrationItem>();
                  for (const r of bizWs.registrations) if (r?.id) map.set(r.id, r);
                  for (const p of prev) if (p?.id && !map.has(p.id)) map.set(p.id, p);
                  return Array.from(map.values());
                });
              }
            })
            .catch(() => undefined);
        }
      } else if (wsOutcome.status === 'rejected') {
        const err = wsOutcome.reason;
        if (isUnauthorizedSessionError(err) && !isAdmin) {
          saveSessionTokenToStorage(null);
          setAuthUser(null);
        }
        // در صورت عدم دسترسی یا نبود کسب‌وکار، مشتریان ثبت‌شده دستی حفظ می‌شوند
        setCustomers((prev) => mergeManualCustomers(prev));
      }
    }

    if (isAdmin) {
      if (adminOutcome.status === 'fulfilled' && adminOutcome.value) {
        const adminRes = adminOutcome.value;
        const syncedAdminBusinesses = syncStartingPricesWithServices(
          mergeBusinessOverrides(
            adminRes.data.businesses,
            adminRes.data.users,
            true
          ),
          latestLoadedServices.length > 0 ? latestLoadedServices : services
        );
        setBusinesses(syncedAdminBusinesses);
        setCategories(mergeCategoriesWithDefaults(adminRes.data.categories));
        if (
          adminRes.data.plans.length > 0 &&
          !window.localStorage.getItem('timeto_custom_plans_v2')
        ) {
          setPlans(adminRes.data.plans);
        }
        if (Array.isArray(adminRes.data.users)) {
          setAdminUsers(adminRes.data.users);
        }
        if (Array.isArray(adminRes.data.appointments)) {
          const adminAppointments = adminRes.data.appointments;
          setAppointments(() => {
            const authoritativeApts = mergeSavedAppointments(
              adminAppointments,
              syncedAdminBusinesses,
              true
            );
            persistSavedAppointments(authoritativeApts);
            return authoritativeApts;
          });
        }
        if (Array.isArray(adminRes.adminNotifications)) {
          setAdminNotifications((prev) => {
            const byId = new Map<string, AdminNotificationItem>();
            for (const item of adminRes.adminNotifications as AdminNotificationItem[]) {
              if (item && item.id) byId.set(item.id, item);
            }
            for (const p of prev) {
              if (!byId.has(p.id)) byId.set(p.id, p);
            }
            const merged = Array.from(byId.values());
            try {
              window.localStorage.setItem(
                'timeto_admin_notifications_v1',
                JSON.stringify(merged)
              );
            } catch {
              // ignore
            }
            return merged;
          });
        }
      } else if (adminOutcome.status === 'rejected') {
        const err = adminOutcome.reason;
        if (isUnauthorizedSessionError(err)) {
          saveSessionTokenToStorage(null);
          setAuthUser(null);
          showToast(
            'نشست مدیر کل منقضی شده است؛ لطفاً مجدداً وارد شوید.',
            'warning'
          );
        }
      }
    }
    } finally {
      if (isOwner) {
        setIsBusinessWorkspaceLoading(false);
      }
    }
  };

  const getPersistedSessionUser = (): AuthenticatedSessionUser | null => {
    try {
      const saved = window.localStorage.getItem(PERSISTED_SESSION_USER_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.phone && Array.isArray(parsed.roles)) {
          return parsed as AuthenticatedSessionUser;
        }
      }
    } catch {
      // ignore
    }
    return null;
  };

  const refreshRealData = async () => {
    hasHydratedFullDataRef.current = true;
    isHydratingFullDataRef.current = true;
    const logoutEpochAtStart = logoutEpochRef.current;
    const hasWarmCache = Boolean(
      initialRealSnapshot && initialRealSnapshot.businesses.length > 0
    );
    if (!hasWarmCache) {
      setIsLoadingInitialData(true);
    }
    const localPersistedUser = getPersistedSessionUser();
    const localOwnedBizId = (() => {
      try {
        return window.localStorage.getItem('timeto_owned_business_id_v1');
      } catch {
        return null;
      }
    })();
    const hasSessionCredentials = Boolean(
      getSavedSessionToken() || localPersistedUser?.phone
    );

    try {
      // موج اول یکپارچه و موازی: بوت‌استرپ، تنظیمات مشترک، همگام‌سازی حساب و وضعیت نشست هم‌زمان ارسال می‌شوند
      // تا در شبکه‌های با تاخیر بالا (با یا بدون VPN) تنها یک رفت‌وبرگشت شبکه‌ای داشته باشیم
      const [response, sharedRes, syncRes, sessionStatusResult] =
        await Promise.all([
          realApiClient.fetchBootstrap(),
          realApiClient
            .fetchPlatformSharedState()
            .catch(() => ({ data: undefined })),
          hasSessionCredentials
            ? realApiClient
                .syncRegisteredAccounts({
                  accounts: [],
                  issueSessionForPhone: localPersistedUser?.phone || undefined,
                  appointments: [],
                })
                .catch(() => null)
            : Promise.resolve(null),
          realApiClient
            .getSessionStatus()
            .then((data) => ({ ok: true as const, data }))
            .catch((error: unknown) => ({ ok: false as const, error })),
        ]);
      const sharedData = sharedRes?.data;
      if (response.mode === 'real' && response.data) {
        setDataMode('real');
        setDatabaseError(null);

        const nextCategories = mergeCategoriesWithDefaults(
          response.data.categories
        );
        setCategories(nextCategories);

        // تلفیق قطعی خدمات از bootstrap و sync قبل از نخستین رندر واقعی (جلوگیری از نمایش کاذب ۰ خدمت)
        const nextServices = (() => {
          const map = new Map<string, ServiceItem>();
          for (const s of response.data!.services) {
            if (
              s &&
              s.id &&
              !/^biz-[1-8]$/.test(s.businessId) &&
              !/^srv-[1-8]\d\d$/.test(s.id)
            ) {
              map.set(s.id, s);
            }
          }
          if (syncRes && Array.isArray(syncRes.services)) {
            for (const s of syncRes.services) {
              if (
                s &&
                s.id &&
                !/^biz-[1-8]$/.test(s.businessId) &&
                !/^srv-[1-8]\d\d$/.test(s.id)
              ) {
                map.set(s.id, s);
              }
            }
          }
          const resolvedSrvs = applySavedServiceSortOrder(
            Array.from(map.values())
          );
          try {
            window.localStorage.setItem(
              'timeto_local_services_v1',
              JSON.stringify(resolvedSrvs)
            );
          } catch {
            // ignore
          }
          return resolvedSrvs;
        })();

        const rawBusinessesSource =
          syncRes &&
          Array.isArray(syncRes.businesses) &&
          syncRes.businesses.length > 0
            ? syncRes.businesses
            : response.data.businesses;
        const rawRegisteredUsers =
          syncRes && Array.isArray(syncRes.registeredUsers)
            ? syncRes.registeredUsers
            : response.data.registeredUsers ?? [];

        const nextBusinesses = syncStartingPricesWithServices(
          mergeBusinessOverrides(
            rawBusinessesSource,
            rawRegisteredUsers,
            true
          ),
          nextServices
        );

        const nextSpecialists = (() => {
          const map = new Map<string, SpecialistItem>();
          for (const sp of response.data!.specialists) {
            if (
              sp &&
              sp.id &&
              !/^biz-[1-8]$/.test(sp.businessId) &&
              !/^spc-[1-8]$/.test(sp.id) &&
              sp.fullName?.trim() !== 'مریم فرهادی'
            ) {
              map.set(sp.id, sp);
            }
          }
          if (syncRes && Array.isArray(syncRes.specialists)) {
            for (const sp of syncRes.specialists) {
              if (
                sp &&
                sp.id &&
                !/^biz-[1-8]$/.test(sp.businessId) &&
                !/^spc-[1-8]$/.test(sp.id) &&
                sp.fullName?.trim() !== 'مریم فرهادی'
              ) {
                map.set(sp.id, sp);
              }
            }
          }
          const resolvedSpcs = Array.from(map.values());
          try {
            window.localStorage.setItem(
              'timeto_local_specialists_v1',
              JSON.stringify(resolvedSpcs)
            );
          } catch {
            // ignore
          }
          return resolvedSpcs;
        })();

        const nextReviews = (() => {
          let deletedRevIds = new Set<string>();
          let localRevs: ReviewItem[] = [];
          let revMeta: Record<string, Partial<ReviewItem>> = {};
          try {
            const delRaw =
              window.localStorage.getItem('timeto_deleted_review_ids_v1') || '[]';
            deletedRevIds = new Set<string>(JSON.parse(delRaw));
            const savedRaw =
              window.localStorage.getItem('timeto_local_reviews_v1') || '[]';
            localRevs = JSON.parse(savedRaw);
            const metaRaw =
              window.localStorage.getItem('timeto_review_moderation_meta_v1') ||
              '{}';
            revMeta = JSON.parse(metaRaw);
          } catch {
            // ignore
          }
          const map = new Map<string, ReviewItem>();
          for (const r of response.data!.reviews) {
            if (
              r &&
              r.id &&
              !deletedRevIds.has(r.id) &&
              !/^biz-[1-8]$/.test(r.businessId) &&
              !/^rev-[1-8]$/.test(r.id)
            ) {
              map.set(r.id, { ...r, ...(revMeta[r.id] || {}) });
            }
          }
          for (const r of localRevs) {
            if (
              r &&
              r.id &&
              !deletedRevIds.has(r.id) &&
              !/^biz-[1-8]$/.test(r.businessId)
            ) {
              map.set(r.id, { ...r, ...(revMeta[r.id] || {}) });
            }
          }
          return Array.from(map.values());
        })();

        const nextGallery = mergeSavedGallery([
          ...(response.data!.gallery || []),
          ...SAMPLE_GALLERY,
        ]);
        const nextPlans =
          response.data.plans.length > 0 &&
          !window.localStorage.getItem('timeto_custom_plans_v2')
            ? response.data.plans
            : plans;

        setServices(nextServices);
        setBusinesses(nextBusinesses);
        setSpecialists((prev) => {
          if (inFlightMutationsRef.current <= 0) {
            return nextSpecialists;
          }
          const byId = new Map(nextSpecialists.map((sp) => [sp.id, sp]));
          for (const localSp of prev) {
            if (localSp && localSp.id && !byId.has(localSp.id)) {
              byId.set(localSp.id, localSp);
            }
          }
          return Array.from(byId.values());
        });
        setReviews(nextReviews);
        setGallery(nextGallery);
        if (
          response.data.plans.length > 0 &&
          !window.localStorage.getItem('timeto_custom_plans_v2')
        ) {
          setPlans(response.data.plans);
        }
        if (Array.isArray(response.data.workshops)) {
          setWorkshops((prev) => {
            const byId = new Map<string, BusinessWorkshopItem>();
            for (const s of SAMPLE_WORKSHOPS) {
              if (s?.id) byId.set(s.id, s);
            }
            for (const p of prev) {
              if (p?.id) byId.set(p.id, p);
            }
            for (const w of response.data!.workshops || []) {
              if (w?.id) {
                // Keep richer unlocked academyConfig if already loaded for student/owner
                const existing = byId.get(w.id);
                const hasUnlockedMedia = existing?.academyConfig?.modules?.some((m) =>
                  m.lessons.some((l) => Boolean(l.mediaUrl))
                );
                byId.set(
                  w.id,
                  hasUnlockedMedia && existing?.academyConfig
                    ? { ...w, academyConfig: existing.academyConfig }
                    : w
                );
              }
            }
            return mergeSampleWorkshopsList(Array.from(byId.values()), SAMPLE_WORKSHOPS);
          });
        }

        if (Array.isArray(response.data.affiliations)) {
          setAffiliations((prev) => {
            const byId = new Map<string, BusinessSpecialistAffiliation>();
            for (const item of response.data!.affiliations || []) {
              if (item && item.id) byId.set(item.id, item);
            }
            for (const localItem of prev) {
              if (localItem && localItem.id && !byId.has(localItem.id)) {
                if (localItem.id.startsWith('aff-local-')) {
                  byId.set(localItem.id, localItem);
                }
              }
            }
            const merged = Array.from(byId.values());
            persistAffiliationsLocal(merged);
            return merged;
          });
        }

        if (syncRes && Array.isArray(syncRes.appointments)) {
          const syncedApts = syncRes.appointments;
          setAppointments(() => {
            const merged = mergeSavedAppointments(
              syncedApts,
              nextBusinesses,
              true,
              nextServices
            );
            persistSavedAppointments(merged);
            return merged;
          });
        } else {
          setAppointments((prev) => {
            const resolved = resolveBootstrapAppointmentsUpdate({
              bootstrapAppointments: response.data!.appointments,
              previousAppointments: prev,
              mergeAuthoritative: (serverApts) =>
                mergeSavedAppointments(
                  serverApts,
                  nextBusinesses,
                  true,
                  nextServices
                ),
            });
            if (resolved.shouldPersist) {
              persistSavedAppointments(resolved.appointments);
            }
            return resolved.appointments;
          });
        }

        const resolvedPaymentConfig =
          syncRes?.paymentConfig ||
          sharedData?.paymentConfig ||
          response.data.paymentConfig;
        if (
          resolvedPaymentConfig &&
          typeof resolvedPaymentConfig === 'object'
        ) {
          setPaymentConfig((prev) => {
            const next = {
              ...prev,
              ...(resolvedPaymentConfig as Partial<PaymentGatewayConfig>),
            };
            try {
              window.localStorage.setItem(
                'timeto_payment_config_v2',
                JSON.stringify(next)
              );
            } catch {
              // ignore
            }
            return next;
          });
        }

        const resolvedSettlements = Array.isArray(syncRes?.settlementRequests)
          ? syncRes.settlementRequests
          : Array.isArray(sharedData?.settlementRequests)
            ? sharedData.settlementRequests
            : response.data.settlementRequests;
        if (Array.isArray(resolvedSettlements)) {
          setSettlementRequests(() => {
            const byId = new Map<string, SettlementRequestItem>();
            for (const s of resolvedSettlements || []) {
              if (s && s.id) byId.set(s.id, s);
            }
            const merged = Array.from(byId.values());
            try {
              window.localStorage.setItem(
                'timeto_settlement_requests_v1',
                JSON.stringify(merged)
              );
            } catch {
              // ignore
            }
            return merged;
          });
        }

        const resolvedNotices = Array.isArray(syncRes?.platformBusinessNotices)
          ? syncRes.platformBusinessNotices
          : Array.isArray(sharedData?.platformBusinessNotices)
            ? sharedData.platformBusinessNotices
            : response.data.platformBusinessNotices;
        if (Array.isArray(resolvedNotices)) {
          setPlatformBusinessNotices(() => {
            const byId = new Map<string, PlatformBusinessNoticeItem>();
            for (const n of resolvedNotices || []) {
              if (n && n.id) byId.set(n.id, normalizePlatformBusinessNotice(n));
            }
            const merged = applyLocalReadNotices(Array.from(byId.values()));
            try {
              window.localStorage.setItem(
                'timeto_platform_business_notices_v1',
                JSON.stringify(merged)
              );
            } catch {
              // ignore
            }
            return merged;
          });
        }

        const resolvedPaymentOrders = Array.isArray(syncRes?.paymentOrders)
          ? syncRes.paymentOrders
          : Array.isArray(sharedData?.paymentOrders)
            ? sharedData.paymentOrders
            : null;
        if (Array.isArray(resolvedPaymentOrders)) {
          setPaymentOrders(() => {
            const byId = new Map<string, PaymentOrderItem>();
            for (const rawOrd of resolvedPaymentOrders || []) {
              if (!rawOrd || !rawOrd.id) continue;
              const rawRec = rawOrd as unknown as Record<string, unknown>;
              const rawType = String(
                rawRec.itemType || rawRec.orderType || 'PLAN'
              ).toUpperCase();
              const normalizedItemType: PaymentOrderItem['itemType'] =
                rawType === 'WORKSHOPS_ADDON'
                  ? 'WORKSHOPS_ADDON'
                  : rawType === 'AD_PACKAGE'
                    ? 'AD_PACKAGE'
                    : rawType === 'SMS_PACK'
                      ? 'SMS_PACK'
                      : 'PLAN';
              const normalizedOrd: PaymentOrderItem = {
                ...rawOrd,
                itemType: normalizedItemType,
                itemId: String(rawRec.itemId || normalizedItemType.toLowerCase()),
                itemTitle: String(
                  rawRec.itemTitle || rawRec.title || 'سفارش سرویس تایم تو'
                ),
                requestedSmsCount:
                  typeof rawOrd.requestedSmsCount === 'number'
                    ? rawOrd.requestedSmsCount
                    : typeof rawRec.smsCount === 'number'
                      ? rawRec.smsCount
                      : undefined,
                requestedDurationDays:
                  typeof rawOrd.requestedDurationDays === 'number'
                    ? rawOrd.requestedDurationDays
                    : typeof rawRec.durationDays === 'number'
                      ? rawRec.durationDays
                      : undefined,
              };
              byId.set(normalizedOrd.id, normalizedOrd);
            }
            const merged = Array.from(byId.values());
            try {
              window.localStorage.setItem(
                'timeto_payment_orders_v2',
                JSON.stringify(merged)
              );
            } catch {
              // ignore
            }
            return merged;
          });
        }

        if (Array.isArray(sharedData?.referralRedemptions)) {
          setReferralRedemptions((prev) => {
            const byId = new Map<string, ReferralRedemptionItem>();
            for (const item of prev) {
              if (item && item.id) byId.set(item.id, item);
            }
            for (const item of sharedData.referralRedemptions || []) {
              if (item && item.id) byId.set(item.id, item);
            }
            const merged = Array.from(byId.values()).sort(
              (a, b) => (b.redeemedAtMs || 0) - (a.redeemedAtMs || 0)
            );
            persistReferralRedemptions(merged);
            return merged;
          });
        }

        if (sharedData?.referralSettings) {
          const nextRefSettings = sanitizeReferralSettings(
            sharedData.referralSettings
          );
          setReferralSettings(nextRefSettings);
          persistReferralSettings(nextRefSettings);
        }

        setCustomers(mergeManualCustomers([]));
        setCampaigns([]);
        setAdminUsers(rawRegisteredUsers);
        setOwnedBusinessId(localOwnedBizId);
        setLastSyncedAtIso(new Date().toISOString());

        // ذخیره فوری اسنپ‌شات واقعی جهت جلوگیری از فلاش داده نمونه در مراجعات بعدی
        writeRealBootstrapSnapshot({
          businesses: nextBusinesses,
          services: nextServices,
          specialists: nextSpecialists,
          categories: nextCategories,
          reviews: nextReviews,
          gallery: nextGallery,
          plans: nextPlans,
        });

        // هرگز پیش‌نویس نوبت انتخاب‌شده توسط مشتری را با سالن اول لیست بازنویسی نکنیم!
        setBookingDraft((prev) => ({
          ...prev,
          businessSlug: prev.businessSlug || '',
          serviceId: prev.serviceId || '',
          serviceIds: prev.serviceIds && prev.serviceIds.length > 0 ? prev.serviceIds : [],
          specialistId: prev.specialistId || '',
          customerName: prev.customerName || localPersistedUser?.fullName || '',
          customerPhone: prev.customerPhone || localPersistedUser?.phone || '',
          lastReferenceCode: undefined,
        }));

        // اگر کاربر حین دریافت پاسخ اولیه دکمه خروج را زده باشد، هرگز نشست قبلی را بازگردانی نکن
        if (logoutEpochRef.current !== logoutEpochAtStart) {
          return;
        }

        // بررسی دائمی نشست فعال سرور بدون خطای 401 کنسول و بدون معطلی اضافه روی رندر اولیه
        if (sessionStatusResult.ok) {
          const sessionStatus = sessionStatusResult.data;
          if (sessionStatus.authenticated && sessionStatus.user) {
            const sessionUser = sessionStatus.user;
            const effectiveUser =
              localPersistedUser &&
              localPersistedUser.phone !== sessionUser.phone
                ? sessionUser
                : {
                    ...sessionUser,
                    fullName:
                      localPersistedUser?.fullName &&
                      localPersistedUser.fullName !== 'کاربر تایم تو'
                        ? localPersistedUser.fullName
                        : sessionUser.fullName,
                    roles: localPersistedUser?.roles?.length
                      ? Array.from(
                          new Set([
                            ...sessionUser.roles,
                            ...localPersistedUser.roles,
                          ])
                        )
                      : sessionUser.roles,
                    isPlatformAdmin: Boolean(
                      sessionUser.isPlatformAdmin ||
                        localPersistedUser?.isPlatformAdmin
                    ),
                  };
            setAuthUser(effectiveUser);
            setBookingDraft((prev) => ({
              ...prev,
              customerName: effectiveUser.fullName || prev.customerName,
              customerPhone: effectiveUser.phone || prev.customerPhone,
            }));
            // رندر صفحه را معطل دریافت داده‌های ثانویه (نوبت‌ها/کیف پول) نکنیم
            if (effectiveUser.roles.includes('BUSINESS_OWNER')) {
              setIsBusinessWorkspaceLoading(true);
            } else {
              setIsBusinessWorkspaceLoading(false);
            }
            setIsLoadingInitialData(false);
            void loadAuthenticatedRoleData(effectiveUser, nextServices);
          } else {
            if (getSavedSessionToken()) {
              saveSessionTokenToStorage(null);
            }
            if (localPersistedUser) {
              try {
                window.localStorage.removeItem(PERSISTED_SESSION_USER_KEY);
                window.localStorage.removeItem('timeto_owned_business_id_v1');
              } catch {
                // ignore
              }
              showToast(
                'نشست کاربری شما منقضی شده است؛ لطفاً مجدداً وارد شوید.',
                'warning'
              );
            }
            setAuthUser(null);
            setOwnedBusinessId(null);
            setIsBusinessWorkspaceLoading(false);
          }
        } else {
          const err = sessionStatusResult.error;
          if (isUnauthorizedSessionError(err) || !localPersistedUser) {
            if (isUnauthorizedSessionError(err)) {
              saveSessionTokenToStorage(null);
              try {
                window.localStorage.removeItem(PERSISTED_SESSION_USER_KEY);
                window.localStorage.removeItem('timeto_owned_business_id_v1');
              } catch {
                // ignore
              }
            }
            setAuthUser(null);
            setIsBusinessWorkspaceLoading(false);
          } else {
            setAuthUser(localPersistedUser);
            if (localPersistedUser.roles.includes('BUSINESS_OWNER')) {
              setIsBusinessWorkspaceLoading(true);
            } else {
              setIsBusinessWorkspaceLoading(false);
            }
            setIsLoadingInitialData(false);
            void loadAuthenticatedRoleData(localPersistedUser, nextServices);
          }
        }
      } else if (response.mode === 'mock') {
        setIsBusinessWorkspaceLoading(false);
        clearRealBootstrapSnapshot();
        setDataMode('mock');
        setDatabaseError(null);
        setBusinesses((prev) =>
          prev.length > 0 ? prev : mergeBusinessOverrides(SAMPLE_BUSINESSES)
        );
        setServices((prev) =>
          prev.length > 0 ? prev : applySavedServiceSortOrder(SAMPLE_SERVICES)
        );
        setSpecialists((prev) =>
          prev.length > 0 ? prev : SAMPLE_SPECIALISTS
        );
        setAppointments((prev) =>
          prev.length > 0
            ? prev
            : mergeSavedAppointments(
                SAMPLE_APPOINTMENTS,
                SAMPLE_BUSINESSES,
                false,
                SAMPLE_SERVICES
              )
        );
        setGallery((prev) =>
          prev.length > 0 ? prev : mergeSavedGallery(SAMPLE_GALLERY)
        );
        setCustomers((prev) =>
          prev.length > 0 ? prev : mergeManualCustomers(SAMPLE_CUSTOMERS)
        );
        setReviews((prev) => (prev.length > 0 ? prev : SAMPLE_REVIEWS));
        setAffiliations((prev) =>
          prev.length > 0 ? prev : SAMPLE_AFFILIATIONS
        );
        setWorkshops((prev) => mergeSampleWorkshopsList(prev, SAMPLE_WORKSHOPS));
        setDiscountCodes((prev) => {
          if (prev.length > 0) return prev;
          const defaultBizId = SAMPLE_BUSINESSES[0]?.id || 'biz-1';
          const now = Date.now();
          return [
            {
              id: 'dc-sample-welcome15',
              businessId: defaultBizId,
              code: 'TIMETO15',
              title: 'تخفیف خوش‌آمدگویی خدمات منتخب',
              discountType: 'PERCENT',
              discountValue: 15,
              maxDiscountToman: 250000,
              applyToAllServices: true,
              applicableServiceIds: [],
              isTimeLimited: true,
              expiresAtMs: now + 7 * 24 * 60 * 60 * 1000,
              maxTotalUses: 30,
              usedCount: 0,
              firstVisitOnly: false,
              isActive: true,
              createdAtJalali: formatMsToJalaliPersian(now),
              createdAtMs: now,
            },
          ];
        });
        setLastSyncedAtIso(new Date().toISOString());
        if (localPersistedUser) {
          setAuthUser(localPersistedUser);
          setBookingDraft((prev) => ({
            ...prev,
            customerName: localPersistedUser.fullName || prev.customerName,
            customerPhone: localPersistedUser.phone || prev.customerPhone,
          }));
        } else {
          const previewUser: AuthenticatedSessionUser = {
            sessionId: 'sess-preview-admin',
            userId: 'usr-preview-admin',
            phone: '09131112233',
            fullName: 'مهسا رضایی',
            defaultCity: 'اصفهان',
            isPlatformAdmin: true,
            roles: ['CUSTOMER', 'BUSINESS_OWNER', 'PLATFORM_ADMIN'],
            businessMemberships: [
              {
                businessUuid: 'biz-real-ayra',
                businessId: 'biz-real-ayra',
                businessSlug: 'ayra-laser-isfahan',
                memberRole: 'OWNER',
              },
              {
                businessUuid: 'biz-real-jazini',
                businessId: 'biz-real-jazini',
                businessSlug: 'amirhossein-jazini-barber',
                memberRole: 'OWNER',
              },
            ],
          };
          setAuthUser(previewUser);
          setBookingDraft((prev) => ({
            ...prev,
            customerName: prev.customerName || previewUser.fullName,
            customerPhone: prev.customerPhone || previewUser.phone,
          }));
        }
      } else {
        setIsBusinessWorkspaceLoading(false);
        setDataMode('real');
        setDatabaseError('پاسخ سرور نامعتبر است؛ به داده‌های آزمایشی بازگشت داده نمی‌شود.');
      }
    } catch (err) {
      setIsBusinessWorkspaceLoading(false);
      const errorMessage =
        err instanceof ApiClientError || err instanceof Error
          ? err.message
          : 'ارتباط با سرور یا پایگاه داده PostgreSQL برقرار نشد؛ به داده‌های آزمایشی (Mock) بازگشت داده نمی‌شود.';
      setDataMode('real');
      // اگر نسخه کش‌شده روی دستگاه نمایش داده شده، خطای موقت شبکه یا تاخیر VPN نباید صفحه را قفل کند
      if (!hasWarmCache) {
        setDatabaseError(errorMessage);
        showToast(errorMessage, 'danger');
      }
    } finally {
      isHydratingFullDataRef.current = false;
      setIsLoadingInitialData(false);
    }
  };

  const ensureFullDataHydrated = async () => {
    if (hasHydratedFullDataRef.current || isHydratingFullDataRef.current) {
      return;
    }
    await refreshRealData();
  };

  const syncAdminLiveNow = async (force = false) => {
    if (typeof window === 'undefined') return;
    if (dataMode !== 'real') {
      setLastSyncedAtIso(new Date().toISOString());
      return;
    }
    const activeUser = authUserRef.current;
    const hasActiveAuthSession = Boolean(
      (activeUser && !isAutoPreviewDemoUser(activeUser)) || getSavedSessionToken()
    );
    if (!hasActiveAuthSession) {
      return;
    }
    // جلوگیری از بازنویسی تغییرات در حال ذخیره یا تازه‌ذخیره‌شده توسط همگام‌سازی پس‌زمینه (مثلاً هنگام بازگشت فوکوس از پنجره انتخاب عکس)
    if (
      inFlightMutationsRef.current > 0 ||
      Date.now() - lastMutationCompletedAtRef.current < 4000
    ) {
      return;
    }
    if (inFlightAdminSyncPromiseRef.current) {
      return inFlightAdminSyncPromiseRef.current;
    }
    if (!force && Date.now() - lastAdminSyncAtRef.current < 5000) {
      return;
    }
    const epochBeforeSync = mutationEpochRef.current;
    const runSync = (async () => {
      try {
        lastAdminSyncAtRef.current = Date.now();
        const syncRes = await realApiClient.syncRegisteredAccounts({
          accounts: [],
          appointments: [],
        });
        // اگر در حین دریافت پاسخ از سرور کاربر تغییری ذخیره کرده باشد، این پاسخ قدیمی را نادیده می‌گیریم تا تغییرات کاربر برنگردند
        if (
          mutationEpochRef.current !== epochBeforeSync ||
          inFlightMutationsRef.current > 0
        ) {
          return;
        }
        if (Array.isArray(syncRes.registeredUsers)) {
          setAdminUsers(syncRes.registeredUsers);
        }
      let latestSyncedServices: ServiceItem[] | null = null;
      if (Array.isArray(syncRes.services) && syncRes.services.length > 0) {
        const srvMap = new Map<string, ServiceItem>();
        for (const s of syncRes.services || []) {
          if (s && s.id && !/^biz-[1-8]$/.test(s.businessId)) {
            srvMap.set(s.id, s);
          }
        }
        const resolvedSrvs = applySavedServiceSortOrder(
          Array.from(srvMap.values())
        );
        latestSyncedServices = resolvedSrvs;
        setServices(resolvedSrvs);
      }
      let latestSyncedBusinesses: BusinessItem[] | null = null;
      if (
        Array.isArray(syncRes.businesses) &&
        syncRes.businesses.length > 0
      ) {
        const mergedBiz = mergeBusinessOverrides(
          syncRes.businesses,
          syncRes.registeredUsers,
          true
        );
        latestSyncedBusinesses = latestSyncedServices
          ? syncStartingPricesWithServices(mergedBiz, latestSyncedServices)
          : mergedBiz;
        setBusinesses(latestSyncedBusinesses);
      }
      if (
        Array.isArray(syncRes.specialists) &&
        syncRes.specialists.length > 0
      ) {
        setSpecialists(
          syncRes.specialists.filter(
            (sp) => sp && sp.id && !/^biz-[1-8]$/.test(sp.businessId)
          )
        );
      }
      if (Array.isArray(syncRes.appointments)) {
        setAppointments(() => {
          const merged = mergeSavedAppointments(
            syncRes.appointments || [],
            latestSyncedBusinesses || syncRes.businesses || [],
            true,
            latestSyncedServices || undefined
          );
          persistSavedAppointments(merged);
          return merged;
        });
      }
      if (
        syncRes.paymentConfig &&
        typeof syncRes.paymentConfig === 'object'
      ) {
        setPaymentConfig((prev) => ({
          ...prev,
          ...(syncRes.paymentConfig as Partial<PaymentGatewayConfig>),
        }));
      }
      if (Array.isArray(syncRes.settlementRequests)) {
        setSettlementRequests(() => {
          const byId = new Map<string, SettlementRequestItem>();
          for (const s of syncRes.settlementRequests || []) {
            if (s && s.id) byId.set(s.id, s);
          }
          const merged = Array.from(byId.values());
          try {
            window.localStorage.setItem(
              'timeto_settlement_requests_v1',
              JSON.stringify(merged)
            );
          } catch {
            // ignore
          }
          return merged;
        });
      }
      if (Array.isArray(syncRes.paymentOrders)) {
        setPaymentOrders(() => {
          const byId = new Map<string, PaymentOrderItem>();
          for (const rawOrd of syncRes.paymentOrders || []) {
            if (!rawOrd || !rawOrd.id) continue;
            const rawRec = rawOrd as unknown as Record<string, unknown>;
            const rawType = String(
              rawRec.itemType || rawRec.orderType || 'PLAN'
            ).toUpperCase();
            const normalizedItemType: PaymentOrderItem['itemType'] =
              rawType === 'WORKSHOPS_ADDON'
                ? 'WORKSHOPS_ADDON'
                : rawType === 'AD_PACKAGE'
                  ? 'AD_PACKAGE'
                  : rawType === 'SMS_PACK'
                    ? 'SMS_PACK'
                    : 'PLAN';
            const normalizedOrd: PaymentOrderItem = {
              ...rawOrd,
              itemType: normalizedItemType,
              itemId: String(rawRec.itemId || normalizedItemType.toLowerCase()),
              itemTitle: String(
                rawRec.itemTitle || rawRec.title || 'سفارش سرویس تایم تو'
              ),
              requestedSmsCount:
                typeof rawOrd.requestedSmsCount === 'number'
                  ? rawOrd.requestedSmsCount
                  : typeof rawRec.smsCount === 'number'
                    ? rawRec.smsCount
                    : undefined,
              requestedDurationDays:
                typeof rawOrd.requestedDurationDays === 'number'
                  ? rawOrd.requestedDurationDays
                  : typeof rawRec.durationDays === 'number'
                    ? rawRec.durationDays
                    : undefined,
            };
            byId.set(normalizedOrd.id, normalizedOrd);
          }
          const merged = Array.from(byId.values());
          try {
            window.localStorage.setItem(
              'timeto_payment_orders_v2',
              JSON.stringify(merged)
            );
          } catch {
            // ignore
          }
          return merged;
        });
      }
      if (Array.isArray(syncRes.platformBusinessNotices)) {
        setPlatformBusinessNotices(() => {
          const byId = new Map<string, PlatformBusinessNoticeItem>();
          for (const n of syncRes.platformBusinessNotices || []) {
            if (n && n.id) byId.set(n.id, n);
          }
          return applyLocalReadNotices(Array.from(byId.values()));
        });
      }
      setLastSyncedAtIso(new Date().toISOString());
    } catch (err) {
      if (isUnauthorizedSessionError(err) && (authUserRef.current || getSavedSessionToken())) {
        saveSessionTokenToStorage(null);
        setAuthUser(null);
        showToast(
          'نشست کاربری شما روی سرور منقضی شده است؛ لطفاً مجدداً وارد شوید.',
          'warning'
        );
      }
    } finally {
      inFlightAdminSyncPromiseRef.current = null;
    }
    })();
    inFlightAdminSyncPromiseRef.current = runSync;
    return runSync;
  };

  useEffect(() => {
    if (!shouldSkipInitialBootstrapAtBoot()) {
      void refreshRealData();
      return;
    }
    // بارگذاری سبک برای صفحات معرفی و لندینگ: تنها بررسی بی‌خطای نشست (HTTP 200)؛ در صورت وجود نشست معتبر، داده‌ها کامل دریافت می‌شوند
    let cancelled = false;
    const probeSessionQuietly = async () => {
      try {
        const sessionStatus = await realApiClient.getSessionStatus();
        if (cancelled) return;
        if (sessionStatus.authenticated && sessionStatus.user) {
          setAuthUser(sessionStatus.user);
          void refreshRealData();
        }
      } catch {
        // ignore network errors on passive landing probe
      }
    };
    const winWithIdle = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    };
    if (typeof winWithIdle.requestIdleCallback === 'function') {
      winWithIdle.requestIdleCallback(
        () => {
          void probeSessionQuietly();
        },
        { timeout: 1500 }
      );
    } else {
      window.setTimeout(() => {
        void probeSessionQuietly();
      }, 200);
    }
    return () => {
      cancelled = true;
    };
  }, []);

  // بروزرسانی مداوم اسنپ‌شات واقعی هنگام افزودن یا ویرایش خدمات و اطلاعات در حالت سرور واقعی
  useEffect(() => {
    if (dataMode !== 'real' || isLoadingInitialData || businesses.length === 0) {
      return;
    }
    const timer = window.setTimeout(() => {
      writeRealBootstrapSnapshot({
        businesses,
        services,
        specialists,
        categories,
        reviews,
        gallery,
        plans,
      });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [
    dataMode,
    isLoadingInitialData,
    businesses,
    services,
    specialists,
    categories,
    reviews,
    gallery,
    plans,
  ]);

  // تایید خودکار بازگشت از درگاه زیبال برای خرید بسته‌های پیامک، اشتراک و تبلیغات کسب‌وکار
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const zibalOrder = params.get('zibal_order');
    const isBookingReturn = params.get('zibal_booking') === '1';
    if (!zibalOrder || isBookingReturn) return;

    const trackId = params.get('trackId') || '';
    const successParam = params.get('success');
    const cleanUrl = () => {
      try {
        const nextUrl = new URL(window.location.href);
        nextUrl.searchParams.delete('zibal_order');
        nextUrl.searchParams.delete('trackId');
        nextUrl.searchParams.delete('success');
        nextUrl.searchParams.delete('status');
        nextUrl.searchParams.delete('orderId');
        window.history.replaceState({}, '', `${nextUrl.pathname}${nextUrl.search}${nextUrl.hash}`);
      } catch {
        // ignore
      }
    };

    if (successParam === '0') {
      cleanUrl();
      try {
        window.localStorage.removeItem('timeto_pending_business_zibal_order_v1');
      } catch {
        // ignore
      }
      showToast('پرداخت در درگاه زیبال لغو شد و مبلغی کسر نگردید.', 'warning');
      return;
    }

    let pendingLocal: {
      orderId?: string;
      trackId?: string;
      businessId?: string;
      businessName?: string;
      amountToman?: number;
      purpose?: 'sms_pack' | 'subscription_plan' | 'ad_package' | 'workshops_addon';
      orderPayload?: Record<string, unknown>;
    } | null = null;
    try {
      const raw = window.localStorage.getItem('timeto_pending_business_zibal_order_v1');
      if (raw) pendingLocal = JSON.parse(raw);
    } catch {
      pendingLocal = null;
    }

    const effectiveTrackId = trackId || pendingLocal?.trackId || '';
    if (!effectiveTrackId) {
      cleanUrl();
      return;
    }

    void (async () => {
      try {
        const verifyRes = await fetch('/api/v1/payments/zibal/verify', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            trackId: effectiveTrackId,
            orderId: zibalOrder,
          }),
        });
        const verifyData = (await verifyRes.json().catch(() => null)) as {
          ok?: boolean;
          verified?: boolean;
          businessOrderFulfilled?: boolean;
          refNumber?: string;
          orderMeta?: {
            purpose?: string;
            businessId?: string;
            businessName?: string;
            amountToman?: number;
            orderPayload?: Record<string, unknown>;
          } | null;
          message?: string;
        } | null;

        cleanUrl();
        try {
          window.localStorage.removeItem('timeto_pending_business_zibal_order_v1');
        } catch {
          // ignore
        }

        if (verifyData?.verified) {
          const meta = verifyData.orderMeta || pendingLocal;
          const payload =
            (meta && 'orderPayload' in meta && meta.orderPayload) ||
            pendingLocal?.orderPayload ||
            {};
          const targetBizId =
            meta?.businessId || pendingLocal?.businessId || currentBusiness?.id || '';
          const targetBizName =
            meta?.businessName || pendingLocal?.businessName || currentBusiness?.name || '';
          const purpose = meta?.purpose || pendingLocal?.purpose;

          if (verifyData.businessOrderFulfilled) {
            if (purpose === 'subscription_plan') {
              const planToken = String(
                payload.targetPlanId || payload.itemId || ''
              ).toLowerCase();
              const nextActivePlanId = planToken.includes('vip')
                ? 'plan-vip-brand'
                : planToken.includes('pro') || planToken.includes('professional')
                  ? 'plan-professional'
                  : 'plan-independent';
              setActivePlanId(nextActivePlanId);
            }
            await refreshRealData();
            const planLabelText =
              typeof payload.packageTitle === 'string' && payload.packageTitle.trim()
                ? payload.packageTitle.trim()
                : 'پکیج اشتراک ماهانه';
            showToast(
              purpose === 'workshops_addon'
                ? `پرداخت با موفقیت تایید شد (کد پیگیری: ${verifyData.refNumber || effectiveTrackId})؛ افزونه دوره‌ها و ورکشاپ‌ها فوراً فعال گردید و به مدیر کل گزارش شد ✓`
                : purpose === 'subscription_plan'
                  ? `پرداخت با موفقیت تایید شد (کد پیگیری: ${verifyData.refNumber || effectiveTrackId})؛ «${planLabelText}» فوراً روی حساب شما فعال گردید ✓`
                  : `پرداخت با موفقیت تایید شد (کد پیگیری: ${verifyData.refNumber || effectiveTrackId}) و سرویس شما فوراً فعال گردید ✓`
            );
          } else if (targetBizId && purpose) {
            const itemType: PaymentOrderItem['itemType'] =
              purpose === 'sms_pack'
                ? 'SMS_PACK'
                : purpose === 'subscription_plan'
                  ? 'PLAN'
                  : purpose === 'workshops_addon'
                    ? 'WORKSHOPS_ADDON'
                    : 'AD_PACKAGE';
            const shouldAutoApprove = true;
            submitPaymentOrder(
              {
                businessId: targetBizId,
                businessName: targetBizName || 'کسب‌وکار تایم تو',
                itemType,
                itemId: String(payload.itemId || payload.targetPlanId || zibalOrder),
                itemTitle: String(payload.packageTitle || 'سفارش سرویس تایم تو'),
                amountToman: Number(meta?.amountToman || pendingLocal?.amountToman || 0),
                originalAmountToman:
                  typeof payload.originalAmountToman === 'number'
                    ? payload.originalAmountToman
                    : undefined,
                referralCode:
                  typeof payload.referralCode === 'string'
                    ? payload.referralCode
                    : undefined,
                referralDiscountToman:
                  typeof payload.referralDiscountToman === 'number'
                    ? payload.referralDiscountToman
                    : undefined,
                referrerName:
                  typeof payload.referrerName === 'string'
                    ? payload.referrerName
                    : undefined,
                referrerType:
                  payload.referrerType === 'CUSTOMER' ||
                  payload.referrerType === 'BUSINESS'
                    ? payload.referrerType
                    : undefined,
                referrerEntityId:
                  typeof payload.referrerEntityId === 'string'
                    ? payload.referrerEntityId
                    : undefined,
                referrerPhone:
                  typeof payload.referrerPhone === 'string'
                    ? payload.referrerPhone
                    : undefined,
                paymentMethod: 'ZIBAL',
                trackingCode: verifyData.refNumber || effectiveTrackId,
                requestedSmsCount:
                  typeof payload.smsCount === 'number'
                    ? payload.smsCount
                    : Number(payload.smsCount) || undefined,
                requestedPlacement:
                  typeof payload.adPlacement === 'string'
                    ? (payload.adPlacement as SponsoredPlacementSlot)
                    : undefined,
                requestedDurationDays:
                  typeof payload.durationDays === 'number'
                    ? payload.durationDays
                    : Number(payload.durationDays) || undefined,
                requestedLabel:
                  typeof payload.requestedLabel === 'string'
                    ? payload.requestedLabel
                    : undefined,
              },
              shouldAutoApprove
            );
            await refreshRealData();
          } else {
            await refreshRealData();
            showToast('پرداخت شما تایید و سرویس فعال شد ✓');
          }
        } else {
          showToast(
            verifyData?.message || 'تراکنش توسط درگاه زیبال تایید نشد.',
            'warning'
          );
        }
      } catch {
        cleanUrl();
      }
    })();
  }, []);

  useEffect(() => {
    const isAuthenticatedRealUser = Boolean(
      (authUser && !isAutoPreviewDemoUser(authUser)) || getSavedSessionToken()
    );
    if (
      typeof window === 'undefined' ||
      dataMode !== 'real' ||
      isLoadingInitialData ||
      !isAuthenticatedRealUser
    ) {
      return;
    }
    const scheduleDebouncedSync = () => {
      if (syncFocusDebounceTimerRef.current !== null) {
        window.clearTimeout(syncFocusDebounceTimerRef.current);
      }
      syncFocusDebounceTimerRef.current = window.setTimeout(() => {
        syncFocusDebounceTimerRef.current = null;
        void syncAdminLiveNow();
      }, 350);
    };
    const onWindowFocus = () => {
      scheduleDebouncedSync();
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        scheduleDebouncedSync();
      }
    };
    window.addEventListener('focus', onWindowFocus);
    document.addEventListener('visibilitychange', onVisibilityChange);
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void syncAdminLiveNow();
      }
    }, 30000);
    return () => {
      if (syncFocusDebounceTimerRef.current !== null) {
        window.clearTimeout(syncFocusDebounceTimerRef.current);
        syncFocusDebounceTimerRef.current = null;
      }
      window.removeEventListener('focus', onWindowFocus);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.clearInterval(intervalId);
    };
  }, [dataMode, isLoadingInitialData, authUser]);

  const buildSessionUserFromMemory = (
    phone: string,
    overrideName?: string,
    overrideRole?: AccountRoleChoice
  ): AuthenticatedSessionUser => {
    const accounts = getSavedMemoryAccounts();
    const memoryAcc = accounts[phone];
    const isSuperAdmin =
      phone === '09138201042' || phone === adminNotificationSettings.adminPhone;
    const role: AccountRoleChoice =
      overrideRole ?? memoryAcc?.role ?? 'CUSTOMER';
    const fullName =
      overrideName ||
      memoryAcc?.fullName ||
      (isSuperAdmin
        ? adminNotificationSettings.adminDisplayName || 'مدیر کل تایم تو'
        : 'کاربر تایم تو');

    const roles: Array<'CUSTOMER' | 'BUSINESS_OWNER' | 'PLATFORM_ADMIN'> =
      isSuperAdmin
        ? ['CUSTOMER', 'PLATFORM_ADMIN']
        : role === 'BUSINESS_OWNER'
          ? ['CUSTOMER', 'BUSINESS_OWNER']
          : ['CUSTOMER'];

    return {
      userId: isSuperAdmin ? 'admin-user-1' : `usr-${phone}`,
      sessionId: `sess-${Date.now()}`,
      phone,
      fullName,
      gender: memoryAcc?.gender,
      defaultCity: memoryAcc?.city || 'اصفهان',
      roles,
      isPlatformAdmin: isSuperAdmin,
      businessMemberships: memoryAcc?.businessId
        ? [
            {
              businessUuid: memoryAcc.businessId,
              businessId: memoryAcc.businessId,
              businessSlug: memoryAcc.businessId,
              memberRole: 'OWNER',
            },
          ]
        : [],
    };
  };

  const requestOtpLogin = async (
    phone: string
  ): Promise<{ challengeId?: string }> => {
    if (dataMode === 'real') {
      const res = await realApiClient.requestOtp(phone);
      showToast(res.message, 'info');
      return { challengeId: res.challengeId };
    }
    showToast('کد تأیید ۶ رقمی ارسال شد.', 'info');
    return { challengeId: 'mock-challenge' };
  };

  const verifyOtpLogin = async (
    phone: string,
    code: string
  ): Promise<AuthenticatedSessionUser> => {
    if (dataMode === 'real') {
      const res = await realApiClient.verifyOtp(phone, code);
      const accounts = getSavedMemoryAccounts();
      const mem = accounts[phone];
      const mergedUser: AuthenticatedSessionUser = mem
        ? {
            ...res.user,
            fullName: mem.fullName || res.user.fullName,
            roles:
              mem.role === 'BUSINESS_OWNER' &&
              !res.user.roles.includes('BUSINESS_OWNER')
                ? [...res.user.roles, 'BUSINESS_OWNER']
                : res.user.roles,
          }
        : res.user;
      setAuthUser(mergedUser);
      clearCustomerAuthDraftStorage();
      const progress = readOnboardingProgressFromStorage();
      if (progress) {
        const normalizedLoginPhone = normalizeIranMobile(mergedUser.phone || phone);
        const normalizedProgressPhone = normalizeIranMobile(progress.phone || '');
        const existingBiz = mem?.businessId
          ? businesses.find((b) => b.id === mem.businessId)
          : undefined;
        const bizCompleted = Boolean(
          existingBiz &&
            !existingBiz.isSampleShowcase &&
            existingBiz.workingHoursConfigured &&
            existingBiz.address
        );
        if (
          (normalizedProgressPhone &&
            normalizedLoginPhone &&
            normalizedProgressPhone !== normalizedLoginPhone) ||
          progress.phase === 'REGISTER' ||
          bizCompleted
        ) {
          clearOnboardingProgressStorage();
        }
      }
      const resolvedOwnBizId =
        mergedUser.businessMemberships?.[0]?.businessId ||
        mem?.businessId ||
        null;
      setOwnedBusinessId(resolvedOwnBizId);
      try {
        if (resolvedOwnBizId) {
          window.localStorage.setItem(
            'timeto_owned_business_id_v1',
            resolvedOwnBizId
          );
        } else {
          window.localStorage.removeItem('timeto_owned_business_id_v1');
        }
      } catch {
        // ignore
      }
      saveVisitorRole(
        mergedUser.roles.includes('BUSINESS_OWNER')
          ? 'BUSINESS_OWNER'
          : 'CUSTOMER'
      );
      setBookingDraft((prev) => ({
        ...prev,
        customerName: mergedUser.fullName || prev.customerName,
        customerPhone: mergedUser.phone || prev.customerPhone,
      }));
      await loadAuthenticatedRoleData(mergedUser);
      showToast(res.message, 'success');
      return mergedUser;
    }

    const sessionUser = buildSessionUserFromMemory(phone);
    const accounts = getSavedMemoryAccounts();
    const mem = accounts[phone];
    clearCustomerAuthDraftStorage();
    const progress = readOnboardingProgressFromStorage();
    if (progress) {
      const normalizedLoginPhone = normalizeIranMobile(sessionUser.phone || phone);
      const normalizedProgressPhone = normalizeIranMobile(progress.phone || '');
      const existingBiz = mem?.businessId
        ? businesses.find((b) => b.id === mem.businessId)
        : undefined;
      const bizCompleted = Boolean(
        existingBiz &&
          !existingBiz.isSampleShowcase &&
          existingBiz.workingHoursConfigured &&
          existingBiz.address
      );
      if (
        (normalizedProgressPhone &&
          normalizedLoginPhone &&
          normalizedProgressPhone !== normalizedLoginPhone) ||
        progress.phase === 'REGISTER' ||
        bizCompleted
      ) {
        clearOnboardingProgressStorage();
      }
    }
    const resolvedMockBizId =
      sessionUser.businessMemberships?.[0]?.businessId ||
      mem?.businessId ||
      null;
    setOwnedBusinessId(resolvedMockBizId);
    try {
      if (resolvedMockBizId) {
        window.localStorage.setItem(
          'timeto_owned_business_id_v1',
          resolvedMockBizId
        );
      } else {
        window.localStorage.removeItem('timeto_owned_business_id_v1');
      }
    } catch {
      // ignore
    }
    saveVisitorRole(
      sessionUser.roles.includes('BUSINESS_OWNER')
        ? 'BUSINESS_OWNER'
        : 'CUSTOMER'
    );
    setAuthUser(sessionUser);
    setBookingDraft((prev) => ({
      ...prev,
      customerName: sessionUser.fullName || prev.customerName,
      customerPhone: sessionUser.phone || prev.customerPhone,
    }));
    showToast('ورود با کد یک‌بارمصرف انجام شد.');
    return sessionUser;
  };

  const loginWithPassword = async (
    phoneOrUsername: string,
    password: string
  ): Promise<AuthenticatedSessionUser> => {
    const trimmedInput = phoneOrUsername.trim();
    const configuredUsername = (
      adminNotificationSettings.adminUsername || 'admin'
    )
      .trim()
      .toLowerCase();
    const resolvedPhone =
      trimmedInput.toLowerCase() === configuredUsername ||
      trimmedInput.toLowerCase() === 'admin'
        ? adminNotificationSettings.adminPhone || '09138201042'
        : trimmedInput;

    const accounts = getSavedMemoryAccounts();
    const memAccount = accounts[resolvedPhone];

    if (dataMode === 'real') {
      const res = await realApiClient.loginWithPassword(
        resolvedPhone,
        password
      );
      try {
        const storedRaw =
          window.localStorage.getItem('timeto_local_passwords_v1') || '{}';
        const stored = JSON.parse(storedRaw);
        if (stored && typeof stored === 'object') {
          delete stored[resolvedPhone];
          delete stored[trimmedInput];
          window.localStorage.setItem(
            'timeto_local_passwords_v1',
            JSON.stringify(stored)
          );
        }
      } catch {
        // ignore storage cleanup errors
      }
      const mergedUser: AuthenticatedSessionUser = memAccount
        ? {
            ...res.user,
            fullName: memAccount.fullName || res.user.fullName,
            roles:
              memAccount.role === 'BUSINESS_OWNER' &&
              !res.user.roles.includes('BUSINESS_OWNER')
                ? [...res.user.roles, 'BUSINESS_OWNER']
                : res.user.roles,
          }
        : res.user;
      const resolvedPassBizId =
        mergedUser.businessMemberships?.[0]?.businessId ||
        memAccount?.businessId ||
        null;
      setOwnedBusinessId(resolvedPassBizId);
      try {
        if (resolvedPassBizId) {
          window.localStorage.setItem(
            'timeto_owned_business_id_v1',
            resolvedPassBizId
          );
        } else {
          window.localStorage.removeItem('timeto_owned_business_id_v1');
        }
      } catch {
        // ignore
      }
      setAuthUser(mergedUser);
      clearCustomerAuthDraftStorage();
      const progress = readOnboardingProgressFromStorage();
      if (progress) {
        const normalizedLoginPhone = normalizeIranMobile(
          mergedUser.phone || resolvedPhone
        );
        const normalizedProgressPhone = normalizeIranMobile(progress.phone || '');
        const existingBiz = memAccount?.businessId
          ? businesses.find((b) => b.id === memAccount.businessId)
          : undefined;
        const bizCompleted = Boolean(
          existingBiz &&
            !existingBiz.isSampleShowcase &&
            existingBiz.workingHoursConfigured &&
            existingBiz.address
        );
        if (
          (normalizedProgressPhone &&
            normalizedLoginPhone &&
            normalizedProgressPhone !== normalizedLoginPhone) ||
          progress.phase === 'REGISTER' ||
          bizCompleted
        ) {
          clearOnboardingProgressStorage();
        }
      }
      saveVisitorRole(
        mergedUser.roles.includes('BUSINESS_OWNER')
          ? 'BUSINESS_OWNER'
          : 'CUSTOMER'
      );
      setBookingDraft((prev) => ({
        ...prev,
        customerName: mergedUser.fullName || prev.customerName,
        customerPhone: mergedUser.phone || prev.customerPhone,
      }));
      await loadAuthenticatedRoleData(mergedUser);
      showToast(res.message, 'success');
      return mergedUser;
    }

    // در حالت دمو/آفلاین (mock) رمز محلی بررسی می‌شود؛ در حالت real فقط سرور مرجع است
    try {
      const storedRaw =
        window.localStorage.getItem('timeto_local_passwords_v1') || '{}';
      const stored = JSON.parse(storedRaw);
      const savedPass =
        memAccount?.password || stored[resolvedPhone] || stored[trimmedInput];
      if (savedPass && savedPass !== password) {
        throw new Error(
          'شماره موبایل / نام کاربری یا رمز عبور وارد شده صحیح نیست.'
        );
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes('صحیح نیست')) {
        throw err;
      }
    }

    const sessionUser = buildSessionUserFromMemory(resolvedPhone);
    clearCustomerAuthDraftStorage();
    const progress = readOnboardingProgressFromStorage();
    if (progress) {
      const normalizedLoginPhone = normalizeIranMobile(
        sessionUser.phone || resolvedPhone
      );
      const normalizedProgressPhone = normalizeIranMobile(progress.phone || '');
      const existingBiz = memAccount?.businessId
        ? businesses.find((b) => b.id === memAccount.businessId)
        : undefined;
      const bizCompleted = Boolean(
        existingBiz &&
          !existingBiz.isSampleShowcase &&
          existingBiz.workingHoursConfigured &&
          existingBiz.address
      );
      if (
        (normalizedProgressPhone &&
          normalizedLoginPhone &&
          normalizedProgressPhone !== normalizedLoginPhone) ||
        progress.phase === 'REGISTER' ||
        bizCompleted
      ) {
        clearOnboardingProgressStorage();
      }
    }
    const resolvedMockPassBizId =
      sessionUser.businessMemberships?.[0]?.businessId ||
      memAccount?.businessId ||
      null;
    setOwnedBusinessId(resolvedMockPassBizId);
    try {
      if (resolvedMockPassBizId) {
        window.localStorage.setItem(
          'timeto_owned_business_id_v1',
          resolvedMockPassBizId
        );
      } else {
        window.localStorage.removeItem('timeto_owned_business_id_v1');
      }
    } catch {
      // ignore
    }
    saveVisitorRole(
      sessionUser.roles.includes('BUSINESS_OWNER')
        ? 'BUSINESS_OWNER'
        : 'CUSTOMER'
    );
    setAuthUser(sessionUser);
    setBookingDraft((prev) => ({
      ...prev,
      customerName: sessionUser.fullName || prev.customerName,
      customerPhone: sessionUser.phone || prev.customerPhone,
    }));
    showToast('ورود با رمز عبور با موفقیت انجام شد.');
    return sessionUser;
  };

  const completeUnifiedAuthSession = async (payload: {
    phone: string;
    password?: string;
    firstName?: string;
    lastName?: string;
    fullName: string;
    gender?: 'FEMALE' | 'MALE';
    birthDay?: string;
    birthMonth?: string;
    birthYear?: string;
    birthDateJalali?: string;
    role: AccountRoleChoice;
    avatarUrl?: string;
    salonInfo?: {
      businessName: string;
      businessType: BusinessType;
      slug?: string;
      categorySlug?: string;
      categorySlugs?: string[];
      medicalLicenseNumber?: string;
      requestedHostBusinessId?: string;
      typeLabel?: string;
      city: string;
      neighborhood: string;
    };
  }): Promise<AuthenticatedSessionUser> => {
    let createdBusinessId: string | undefined;
    let createdBusinessSlug: string | undefined;

    if (payload.role === 'BUSINESS_OWNER') {
      const existingAccounts = getSavedMemoryAccounts();
      const prevAccount = existingAccounts[payload.phone];
      const cleanPayloadPhone = toEnglishDigitsClient(payload.phone).replace(
        /\D/g,
        ''
      );
      const existingBizForPhone = businesses.find((b) => {
        if (b.isSampleShowcase || /^biz-[1-8]$/.test(b.id)) return false;
        const bOwnerPhone = toEnglishDigitsClient(
          String(b.ownerPhone || b.phoneDisplay || '')
        ).replace(/\D/g, '');
        return (
          (prevAccount?.businessId && b.id === prevAccount.businessId) ||
          (cleanPayloadPhone && bOwnerPhone === cleanPayloadPhone)
        );
      });

      if (existingBizForPhone) {
        createdBusinessId = existingBizForPhone.id;
        createdBusinessSlug = existingBizForPhone.slug;
        setOwnedBusinessId(existingBizForPhone.id);
        try {
          window.localStorage.setItem(
            'timeto_owned_business_id_v1',
            existingBizForPhone.id
          );
        } catch {
          // ignore
        }
      } else if (prevAccount?.businessId) {
        createdBusinessId = prevAccount.businessId;
        createdBusinessSlug = prevAccount.slug;
        setOwnedBusinessId(prevAccount.businessId);
        try {
          window.localStorage.setItem(
            'timeto_owned_business_id_v1',
            prevAccount.businessId
          );
        } catch {
          // ignore
        }
      } else {
        const newBizId = `biz-owner-${cleanPayloadPhone || Date.now()}`;
        createdBusinessId = newBizId;
        const salonName =
          payload.salonInfo?.businessName?.trim() ||
          `سالن زیبایی ${payload.fullName}`;
        const salonType =
          payload.salonInfo?.businessType ?? BusinessType.WomenSalon;
        const salonCity = payload.salonInfo?.city?.trim() || 'اصفهان';
        const salonNeighborhood =
          payload.salonInfo?.neighborhood?.trim() || '';
        const isLaserCenter =
          payload.salonInfo?.categorySlug === 'laser-hair-removal' ||
          salonName.includes('لیزر') ||
          String(payload.salonInfo?.typeLabel || '').includes('لیزر');

        const slugSuffix = Math.random().toString(36).slice(2, 6);
        const requestedCustomSlug = payload.salonInfo?.slug
          ?.trim()
          .toLowerCase()
          .replace(/[^a-z0-9-]/g, '');
        const generatedSlug =
          requestedCustomSlug && requestedCustomSlug.length >= 3
            ? requestedCustomSlug
            : `salon-${cleanPayloadPhone.slice(-4) || Math.floor(1000 + Math.random() * 8999)}-${slugSuffix}`;
        createdBusinessSlug = generatedSlug;

        const normalizedCategoryResult = normalizeBusinessCategorySlugs(
          payload.salonInfo?.categorySlug ||
            (salonType === BusinessType.BeautyClinic
              ? 'skin-facial'
              : isLaserCenter
                ? 'laser-hair-removal'
                : 'hair-color'),
          payload.salonInfo?.categorySlugs
        );
        const primaryCatSlug = normalizedCategoryResult.primaryCategorySlug;
        const normalizedCategorySlugs = normalizedCategoryResult.categorySlugs;
        const isClinicOrLaser =
          salonType === BusinessType.BeautyClinic ||
          isLaserCenter ||
          normalizedCategorySlugs.includes('laser-hair-removal');

        const pendingRefCandidate =
          onboardingDraft.referralCode || getPendingReferralCodeFromStorage();
        const refMatch = pendingRefCandidate
          ? resolveReferralCodeOwner({
              code: pendingRefCandidate,
              businesses,
              customers,
              adminUsers,
              promoCodes: adminPromoCodes,
              referralSettings,
              redemptions: referralRedemptions,
              currentUserPhone: payload.phone,
              currentUserName: payload.fullName,
            })
          : null;

        const registrationNowMs = Date.now();
        const newBiz: BusinessItem = {
          id: newBizId,
          slug: generatedSlug,
          name: salonName,
          type: salonType,
          typeLabel:
            payload.salonInfo?.typeLabel ||
            (salonType === BusinessType.BeautyClinic
              ? 'کلینیک زیبایی'
              : isLaserCenter
                ? 'مرکز لیزر موهای زائد'
                : getBusinessTypeDisplayLabel(salonType)),
          categorySlug: primaryCatSlug,
          categorySlugs: normalizedCategorySlugs,
          medicalLicenseNumber: payload.salonInfo?.medicalLicenseNumber?.trim() || undefined,
          targetGender: isClinicOrLaser ? 'BOTH' : undefined,
          city: salonCity,
          neighborhood: salonNeighborhood,
          address: '',
          phoneDisplay: payload.phone,
          ownerName: payload.fullName,
          ownerPhone: payload.phone,
          createdAtJalali: getUpcomingJalaliDays(1)[0]?.dateJalali || 'امروز',
          createdAtMs: registrationNowMs,
          rating: 5.0,
          reviewCount: 0,
          startingPriceToman: 0,
          shortDescription: '',
          aboutText: '',
          verifiedBadge: false,
          approvalStatus: 'APPROVED',
          subscriptionPlan: 'شروع رایگان (پایه)',
          subscriptionStatus: SubscriptionStatus.Trial,
          trialDaysRemaining: FREE_TRIAL_DAYS_QUOTA,
          freeTrialStartedAtMs: registrationNowMs,
          freeTrialDurationDays: FREE_TRIAL_DAYS_QUOTA,
          extraSmsBalance: 0,
          smsSentCount: 0,
          workingHours: INITIAL_ONBOARDING_DRAFT.workingHours.map((h) => ({
            ...h,
          })),
          workingHoursConfigured: false,
          contractAccepted: false,
          visualTheme: 'violet',
          featured: false,
          isSampleShowcase: false,
          avatarUrl: sanitizeBusinessAvatarUrl(payload.avatarUrl),
          businessReferralCode: generateBusinessReferralCode(payload.phone || newBizId),
          referralCode: refMatch?.valid
            ? refMatch.owner?.code
            : normalizeReferralCodeInput(pendingRefCandidate) || undefined,
          referredByCode: refMatch?.valid ? refMatch.owner?.code : undefined,
          referredByName: refMatch?.valid ? refMatch.owner?.referrerName : undefined,
          referredByType: refMatch?.valid ? refMatch.owner?.referrerType : undefined,
          referredByEntityId: refMatch?.valid ? refMatch.owner?.referrerEntityId : undefined,
          referredByPhone: refMatch?.valid ? refMatch.owner?.referrerPhone : undefined,
          referralDiscountRedeemed: false,
        };
        clearPendingReferralCodeFromStorage();

        sendPlatformBusinessNotice({
          targetBusinessId: newBizId,
          targetBusinessName: salonName,
          title: BUSINESS_WELCOME_NOTICE_TITLE,
          message: BUSINESS_WELCOME_NOTICE_MESSAGE,
        });

        try {
          const localOnbRaw =
            window.localStorage.getItem(
              'timeto_local_onboarded_businesses_v1'
            ) || '[]';
          const localOnbList: BusinessItem[] = JSON.parse(localOnbRaw);
          window.localStorage.setItem(
            'timeto_local_onboarded_businesses_v1',
            JSON.stringify([
              newBiz,
              ...localOnbList.filter((x) => x.id !== newBiz.id),
            ])
          );
          window.localStorage.setItem('timeto_owned_business_id_v1', newBizId);
        } catch {
          // ignore
        }

        const newNotif: AdminNotificationItem = {
          id: `notif-${Date.now()}`,
          type: 'NEW_BUSINESS',
          title: `ثبت‌نام ${getBusinessTypeDisplayLabel(salonType)} جدید: ${newBiz.name}`,
          message: `${payload.fullName} (${payload.phone}) کسب‌وکار «${newBiz.name}» را ثبت کرد.`,
          businessId: newBiz.id,
          businessName: newBiz.name,
          ownerName: payload.fullName,
          ownerPhone: payload.phone,
          city: newBiz.city,
          createdAtJalali:
            getUpcomingJalaliDays(1)[0]?.dateJalali ||
            formatMsToJalaliPersian(Date.now()),
          isRead: false,
        };

        setAdminNotifications((prev) => {
          const next = [newNotif, ...prev];
          try {
            window.localStorage.setItem(
              'timeto_admin_notifications_v1',
              JSON.stringify(next)
            );
          } catch {
            // ignore
          }
          return next;
        });

        setBusinesses((prev) => [
          newBiz,
          ...prev.filter((b) => b.id !== newBiz.id),
        ]);
        setOwnedBusinessId(newBizId);

        // جلوگیری از ورود تکراری متخصص مستقل: ثبت خودکار پروفایل تخصصی خود فرد با لاین‌های انتخاب‌شده در ثبت‌نام
        if (salonType === BusinessType.IndependentSpecialist) {
          const autoSpecId = `sp-self-${newBizId}`;
          const autoSpec: SpecialistItem = {
            id: autoSpecId,
            businessId: newBizId,
            slug: `spec-${generatedSlug}`,
            fullName: payload.fullName || salonName,
            roleTitle: newBiz.typeLabel || 'متخصص زیبایی',
            experienceYears: 2,
            rating: 5.0,
            reviewCount: 0,
            specialties: normalizedCategorySlugs,
            bio: '',
            avatarUrl: sanitizeBusinessAvatarUrl(payload.avatarUrl),
            isIndependent: true,
            isActive: true,
            linkedSpecialistBusinessId: newBizId,
          };
          setSpecialists((prev) => {
            const next = [
              autoSpec,
              ...prev.filter((sp) => sp.id !== autoSpecId && sp.businessId !== newBizId),
            ];
            persistLocalSpecialists(next);
            return next;
          });
        }

        // اتصال خودکار دعوت‌های در انتظار هم‌شماره و ثبت درخواست عضویت در سالن/کلینیک انتخاب‌شده
        if (salonType === BusinessType.IndependentSpecialist) {
          setAffiliations((prev) => {
            let changed = false;
            const next = prev.map((a) => {
              const aPhone = toEnglishDigitsClient(a.specialistPhone || '').replace(
                /\D/g,
                ''
              );
              if (aPhone && aPhone === cleanPayloadPhone && !a.specialistBusinessId) {
                changed = true;
                return {
                  ...a,
                  specialistBusinessId: newBizId,
                  specialistName: payload.fullName || a.specialistName,
                };
              }
              return a;
            });
            if (payload.salonInfo?.requestedHostBusinessId) {
              const hostId = payload.salonInfo.requestedHostBusinessId.trim();
              const alreadyExists = next.some(
                (a) =>
                  a.hostBusinessId === hostId &&
                  (a.specialistBusinessId === newBizId ||
                    toEnglishDigitsClient(a.specialistPhone).replace(/\D/g, '') ===
                      cleanPayloadPhone)
              );
              if (!alreadyExists && hostId) {
                changed = true;
                const reqAff: BusinessSpecialistAffiliation = {
                  id: `aff-local-${Date.now()}`,
                  hostBusinessId: hostId,
                  specialistBusinessId: newBizId,
                  specialistPhone: cleanPayloadPhone,
                  specialistName: payload.fullName || salonName,
                  roleTitle: newBiz.typeLabel,
                  status: 'REQUESTED_BY_SPECIALIST',
                  initiatedBy: 'SPECIALIST',
                  settlementMode: 'INDEPENDENT_PAYOUT',
                  commissionPercent: 0,
                  allowedCategorySlugs: normalizedCategorySlugs,
                  showAffiliationPublicly: true,
                  createdAtJalali:
                    getUpcomingJalaliDays(1)[0]?.dateJalali || 'امروز',
                  updatedAtIso: new Date().toISOString(),
                };
                next.unshift(reqAff);
                if (dataMode === 'real') {
                  void realApiClient
                    .createAffiliation({
                      hostBusinessId: hostId,
                      specialistBusinessId: newBizId,
                      specialistPhone: cleanPayloadPhone,
                      specialistName: payload.fullName || salonName,
                      specialistRoleTitle: newBiz.typeLabel,
                      direction: 'REQUESTED_BY_SPECIALIST',
                      settlementMode: 'INDEPENDENT_PAYOUT',
                      commissionPercent: 0,
                      allowedCategorySlugs: normalizedCategorySlugs,
                      showAffiliationPublicly: true,
                      createdAtJalali: reqAff.createdAtJalali,
                    })
                    .catch(() => {});
                }
              }
            }
            if (changed) {
              persistAffiliationsLocal(next);
              return next;
            }
            return prev;
          });
        }
      }
    }

    try {
      const deletedRaw =
        window.localStorage.getItem('timeto_deleted_admin_phones_v1') || '[]';
      const deletedPhones: string[] = JSON.parse(deletedRaw);
      if (deletedPhones.includes(payload.phone)) {
        window.localStorage.setItem(
          'timeto_deleted_admin_phones_v1',
          JSON.stringify(deletedPhones.filter((p) => p !== payload.phone))
        );
      }
    } catch {
      // ignore
    }

    // اعلان‌های مدیریت صرفاً شامل ثبت کسب‌وکارهای جدید و رزروهای انجام‌شده است (ثبت‌نام مشتری عادی اعلان نمی‌شود)

    const resolvedCategorySlug =
      payload.salonInfo?.categorySlug ||
      (String(payload.salonInfo?.businessName || '').includes('لیزر') ||
      String(payload.salonInfo?.typeLabel || '').includes('لیزر')
        ? 'laser-hair-removal'
        : undefined);

    const explicitPassword =
      payload.password && payload.password.trim() !== 'Timeto@1234'
        ? payload.password.trim()
        : undefined;

    const existingMemoryAccountsForPreserve = getSavedMemoryAccounts();
    const prevMemForPreserve = existingMemoryAccountsForPreserve[payload.phone];
    const cleanPhoneForPreserve = normalizeIranMobile(payload.phone);
    const sameActiveAuthUser =
      authUser && normalizeIranMobile(authUser.phone) === cleanPhoneForPreserve
        ? authUser
        : null;
    const preserveOwnerRole =
      payload.role === 'BUSINESS_OWNER' ||
      prevMemForPreserve?.role === 'BUSINESS_OWNER' ||
      Boolean(sameActiveAuthUser?.roles.includes('BUSINESS_OWNER')) ||
      Boolean((sameActiveAuthUser?.businessMemberships || []).length > 0);
    const effectiveStoredRole: AccountRoleChoice = preserveOwnerRole
      ? 'BUSINESS_OWNER'
      : payload.role;
    const preservedBusinessId =
      createdBusinessId ||
      prevMemForPreserve?.businessId ||
      sameActiveAuthUser?.businessMemberships?.[0]?.businessId;
    const preservedBusinessSlug =
      createdBusinessSlug ||
      prevMemForPreserve?.slug ||
      sameActiveAuthUser?.businessMemberships?.[0]?.businessSlug;

    saveMemoryAccount({
      phone: payload.phone,
      ...(explicitPassword ? { password: explicitPassword } : {}),
      firstName: payload.firstName || payload.fullName.split(' ')[0] || '',
      lastName:
        payload.lastName ||
        payload.fullName.split(' ').slice(1).join(' ') ||
        '',
      fullName: payload.fullName,
      gender: payload.gender,
      role: effectiveStoredRole,
      avatarUrl: payload.avatarUrl,
      businessId: preservedBusinessId,
      businessName:
        payload.salonInfo?.businessName || prevMemForPreserve?.businessName,
      businessType:
        payload.salonInfo?.businessType || prevMemForPreserve?.businessType,
      categorySlug: resolvedCategorySlug || prevMemForPreserve?.categorySlug,
      typeLabel: payload.salonInfo?.typeLabel || prevMemForPreserve?.typeLabel,
      slug: preservedBusinessSlug,
      city: payload.salonInfo?.city || prevMemForPreserve?.city || 'اصفهان',
      neighborhood:
        payload.salonInfo?.neighborhood || prevMemForPreserve?.neighborhood,
      updatedAt: Date.now(),
    });
    setAccountsRevision((r) => r + 1);

    saveVisitorRole(payload.role);
    if (payload.role === 'CUSTOMER') {
      clearCustomerAuthDraftStorage();
    }
    let sessionUser = buildSessionUserFromMemory(
      payload.phone,
      payload.fullName,
      effectiveStoredRole
    );
    if (sameActiveAuthUser) {
      sessionUser = {
        ...sessionUser,
        userId: sameActiveAuthUser.userId || sessionUser.userId,
        sessionId: sameActiveAuthUser.sessionId || sessionUser.sessionId,
        roles: Array.from(
          new Set([...sameActiveAuthUser.roles, ...sessionUser.roles])
        ),
        isPlatformAdmin: Boolean(
          sameActiveAuthUser.isPlatformAdmin || sessionUser.isPlatformAdmin
        ),
        businessMemberships:
          sameActiveAuthUser.businessMemberships.length > 0
            ? sameActiveAuthUser.businessMemberships
            : sessionUser.businessMemberships,
      };
    }
    if (payload.gender) {
      sessionUser = { ...sessionUser, gender: payload.gender };
    }
    if (payload.birthDay || payload.birthMonth || payload.birthYear || payload.birthDateJalali) {
      sessionUser = {
        ...sessionUser,
        ...(payload.birthDay ? { birthDay: payload.birthDay } : {}),
        ...(payload.birthMonth ? { birthMonth: payload.birthMonth } : {}),
        ...(payload.birthYear ? { birthYear: payload.birthYear } : {}),
        ...(payload.birthDateJalali ? { birthDateJalali: payload.birthDateJalali } : {}),
      };
    }
    setAuthUser(sessionUser);
    setBookingDraft((prev) => ({
      ...prev,
      customerName: payload.fullName || prev.customerName,
      customerPhone: payload.phone || prev.customerPhone,
    }));

    // ثبت دائمی کاربر جدید (مشتری یا صاحب سالن) در دیتابیس PostgreSQL و صدور نشست واقعی سرور
    if (dataMode === 'real') {
      try {
        const cleanCurrentPhone = normalizeIranMobile(payload.phone);
        const allLocalAccounts = Object.values(getSavedMemoryAccounts()).map(
          (acc) => {
            const accCleanPhone = normalizeIranMobile(acc.phone);
            const isCurrentAccount = accCleanPhone === cleanCurrentPhone;
            return {
              phone: acc.phone,
              fullName: acc.fullName,
              city: acc.city || 'اصفهان',
              role: (acc.role === 'BUSINESS_OWNER' ? 'owner' : 'customer') as
                | 'owner'
                | 'customer',
              // هرگز رمز عبور سایر حساب‌های محلی را به سرور ارسال و بازنویسی نکن
              ...(isCurrentAccount && explicitPassword
                ? { password: explicitPassword }
                : {}),
              businessId: acc.businessId,
              businessName: acc.businessName,
              businessType: acc.businessType,
              categorySlug: acc.categorySlug,
              typeLabel: acc.typeLabel,
              slug: acc.slug,
              approvalStatus: acc.approvalStatus,
              neighborhood: acc.neighborhood,
              avatarUrl: acc.avatarUrl,
            };
          }
        );
        const syncPayload = {
          accounts: allLocalAccounts.length
            ? allLocalAccounts
            : [
                {
                  phone: payload.phone,
                  fullName: payload.fullName,
                  city: payload.salonInfo?.city || 'اصفهان',
                  role: (payload.role === 'BUSINESS_OWNER'
                    ? 'owner'
                    : 'customer') as 'owner' | 'customer',
                  ...(explicitPassword ? { password: explicitPassword } : {}),
                  businessId: createdBusinessId,
                  businessName: payload.salonInfo?.businessName,
                  businessType: payload.salonInfo?.businessType,
                  categorySlug: resolvedCategorySlug,
                  typeLabel: payload.salonInfo?.typeLabel,
                  slug: createdBusinessSlug,
                  neighborhood: payload.salonInfo?.neighborhood,
                  avatarUrl: payload.avatarUrl,
                },
              ],
          issueSessionForPhone: payload.phone,
        };
        let syncRes: Awaited<
          ReturnType<typeof realApiClient.syncRegisteredAccounts>
        >;
        try {
          syncRes = await realApiClient.syncRegisteredAccounts(syncPayload);
        } catch {
          await new Promise((r) => window.setTimeout(r, 450));
          syncRes = await realApiClient.syncRegisteredAccounts(syncPayload);
        }
        if (Array.isArray(syncRes.registeredUsers)) {
          setAdminUsers(syncRes.registeredUsers);
        }
        if (
          Array.isArray(syncRes.businesses) &&
          syncRes.businesses.length > 0
        ) {
          const syncedList = mergeBusinessOverrides(
            syncRes.businesses,
            syncRes.registeredUsers,
            true
          );
          setBusinesses(syncedList);
          if (payload.role === 'BUSINESS_OWNER') {
            const matchedServerBiz = syncedList.find((b) => {
              if (b.isSampleShowcase || /^biz-[1-8]$/.test(b.id)) return false;
              const bPhone = toEnglishDigitsClient(
                String(b.ownerPhone || b.phoneDisplay || '')
              ).replace(/\D/g, '');
              return (
                (syncRes.user?.businessMemberships || []).some(
                  (m) =>
                    m.businessId === b.id ||
                    m.businessSlug === b.slug ||
                    m.businessUuid === b.id
                ) ||
                (cleanCurrentPhone && bPhone === cleanCurrentPhone) ||
                (createdBusinessId && b.id === createdBusinessId) ||
                (createdBusinessSlug && b.slug === createdBusinessSlug)
              );
            });
            if (matchedServerBiz) {
              setOwnedBusinessId(matchedServerBiz.id);
              try {
                window.localStorage.setItem(
                  'timeto_owned_business_id_v1',
                  matchedServerBiz.id
                );
              } catch {
                // ignore
              }
            }
          }
        }
        if (syncRes.user) {
          sessionUser = {
            ...syncRes.user,
            fullName: payload.fullName || syncRes.user.fullName,
            avatarUrl: payload.avatarUrl || syncRes.user.avatarUrl,
            roles:
              payload.role === 'BUSINESS_OWNER' &&
              !syncRes.user.roles.includes('BUSINESS_OWNER')
                ? [...syncRes.user.roles, 'BUSINESS_OWNER']
                : syncRes.user.roles,
          };
          setAuthUser(sessionUser);
        }
      } catch {
        // در ادامه تلاش مستقیم برای ذخیره رمز با نشست فعال OTP انجام می‌شود
      }

      // تضمین ذخیره قطعی نام، آواتار، جنسیت و تاریخ تولد کاربر در سرور برای مراجعات بعدی
      if (payload.fullName && payload.fullName.trim().length >= 2) {
        try {
          const profileRes = await realApiClient.updateMyProfile({
            fullName: payload.fullName.trim(),
            avatarUrl: payload.avatarUrl || undefined,
            ...(payload.gender ? { gender: payload.gender } : {}),
            ...(payload.birthDay !== undefined ? { birthDay: payload.birthDay } : {}),
            ...(payload.birthMonth !== undefined ? { birthMonth: payload.birthMonth } : {}),
            ...(payload.birthYear !== undefined ? { birthYear: payload.birthYear } : {}),
            ...(payload.birthDateJalali !== undefined
              ? { birthDateJalali: payload.birthDateJalali }
              : {}),
          });
          if (profileRes?.user) {
            sessionUser = {
              ...sessionUser,
              ...profileRes.user,
              fullName: payload.fullName.trim() || profileRes.user.fullName,
              avatarUrl: payload.avatarUrl || sessionUser.avatarUrl,
              gender: payload.gender || profileRes.user.gender || sessionUser.gender,
              birthDay:
                payload.birthDay ?? profileRes.user.birthDay ?? sessionUser.birthDay,
              birthMonth:
                payload.birthMonth ??
                profileRes.user.birthMonth ??
                sessionUser.birthMonth,
              birthYear:
                payload.birthYear ?? profileRes.user.birthYear ?? sessionUser.birthYear,
              birthDateJalali:
                payload.birthDateJalali ??
                profileRes.user.birthDateJalali ??
                sessionUser.birthDateJalali,
              roles: Array.from(
                new Set([...(sessionUser.roles || []), ...(profileRes.user.roles || [])])
              ),
            };
            setAuthUser(sessionUser);
          }
        } catch {
          // اگر قبلاً از طریق syncRegisteredAccounts ذخیره شده باشد مشکلی ایجاد نمی‌شود
        }
      }

      // تضمین ثبت قطعی رمز عبور در جدول user_passwords سرور با نشست فعال کاربر
      if (explicitPassword && explicitPassword.length >= 4) {
        try {
          await realApiClient.setAccountPassword(explicitPassword);
        } catch {
          // اگر قبلاً از طریق syncRegisteredAccounts ثبت شده باشد مشکلی ایجاد نمی‌شود
        }
      }
    }

    return sessionUser;
  };

  const setAccountPassword = async (password: string): Promise<boolean> => {
    if (password.trim().length < 4) {
      showToast('رمز عبور باید حداقل ۴ کاراکتر باشد.', 'warning');
      return false;
    }
    if (dataMode === 'real') {
      try {
        const res = await realApiClient.setAccountPassword(password.trim());
        showToast(res.message, 'success');
        return true;
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'خطا در ذخیره رمز عبور روی سرور. لطفاً مجدداً وارد شوید و دوباره تلاش کنید.';
        showToast(msg, 'danger');
        return false;
      }
    }

    if (authUser?.phone) {
      try {
        const storedRaw =
          window.localStorage.getItem('timeto_local_passwords_v1') || '{}';
        const stored = JSON.parse(storedRaw);
        stored[authUser.phone] = password;
        window.localStorage.setItem(
          'timeto_local_passwords_v1',
          JSON.stringify(stored)
        );
      } catch {
        // ignore
      }
    }
    showToast('رمز عبور ثابت شما در حافظه ذخیره شد.');
    return true;
  };

  const resetPasswordWithOtp = async (
    phone: string,
    code: string,
    newPassword: string
  ): Promise<boolean> => {
    if (newPassword.trim().length < 4) {
      showToast('رمز عبور جدید باید حداقل ۴ کاراکتر باشد.', 'warning');
      return false;
    }
    if (dataMode === 'real') {
      const res = await realApiClient.resetPasswordWithOtp(
        phone,
        code,
        newPassword.trim()
      );
      setAuthUser(res.user);
      try {
        const storedRaw =
          window.localStorage.getItem('timeto_local_passwords_v1') || '{}';
        const stored = JSON.parse(storedRaw);
        if (stored && typeof stored === 'object') {
          delete stored[phone];
          window.localStorage.setItem(
            'timeto_local_passwords_v1',
            JSON.stringify(stored)
          );
        }
      } catch {
        // ignore
      }
      await loadAuthenticatedRoleData(res.user);
      showToast(res.message, 'success');
      return true;
    }

    try {
      const storedRaw =
        window.localStorage.getItem('timeto_local_passwords_v1') || '{}';
      const stored = JSON.parse(storedRaw);
      stored[phone] = newPassword;
      window.localStorage.setItem(
        'timeto_local_passwords_v1',
        JSON.stringify(stored)
      );
      const accounts = getSavedMemoryAccounts();
      if (accounts[phone]) {
        saveMemoryAccount({
          ...accounts[phone],
          password: newPassword,
          updatedAt: Date.now(),
        });
      }
    } catch {
      // ignore
    }
    await loginWithPassword(phone, newPassword);
    showToast('رمز عبور جدید شما با موفقیت ثبت شد و وارد حساب شدید.');
    return true;
  };

  const logoutUser = async (options?: { silent?: boolean }): Promise<void> => {
    const isSilent = Boolean(options?.silent);
    if (!isSilent) {
      setIsLoggingOut(true);
    }
    // پاک‌سازی هم‌زمان (Synchronous) وضعیت نشست و پیش‌نویس‌های ثبت‌نام قبل از ناوبری
    // تا کاربر بلافاصله پس از زدن دکمه خروج، دوباره به پنل یا مرحله نیمه‌کاره برنگردد
    const tokenToRevoke = getSavedSessionToken();
    logoutEpochRef.current += 1;
    mutationEpochRef.current += 1;
    if (typeof window !== 'undefined') {
      const win = window as Window & {
        __timetoEarlySession?: Promise<Response> | null;
      };
      win.__timetoEarlySession = null;
    }
    saveSessionTokenToStorage(null);
    setAuthUser(null);
    setOwnedBusinessId(null);
    setIsAuthModalOpen(false);
    setOnboardingDraft(INITIAL_ONBOARDING_DRAFT);
    clearCustomerAuthDraftStorage();
    clearOnboardingProgressStorage();
    try {
      window.localStorage.removeItem(PERSISTED_SESSION_USER_KEY);
      window.localStorage.removeItem('timeto_owned_business_id_v1');
      window.localStorage.removeItem(LAST_SAVED_CREDENTIAL_KEY);
      window.localStorage.removeItem('timeto_onboarding_draft_v2');
      window.localStorage.removeItem('timeto_onboarding_progress_v1');
    } catch {
      // ignore
    }
    try {
      if (dataMode === 'real') {
        try {
          await realApiClient.logout(tokenToRevoke);
        } catch {
          // نادیده گرفتن خطا در صورت انقضای قبلی نشست
        }
      }
      if (!isSilent) {
        showToast('از حساب کاربری خارج شدید.', 'info');
      }
    } finally {
      if (!isSilent) {
        window.setTimeout(() => {
          setIsLoggingOut(false);
        }, 180);
      }
    }
  };

  const updateCustomerProfile = async (patch: {
    fullName?: string;
    phone?: string;
    defaultCity?: string;
    avatarUrl?: string | null;
    gender?: 'FEMALE' | 'MALE';
    birthDay?: string;
    birthMonth?: string;
    birthYear?: string;
    birthDateJalali?: string;
  }): Promise<boolean> => {
    const currentPhone = authUser?.phone || '';
    const requestedPhone = patch.phone
      ? normalizeIranMobile(patch.phone)
      : currentPhone;

    if (patch.phone && !/^09\d{9}$/.test(requestedPhone)) {
      showToast(
        'شماره موبایل باید ۱۱ رقم معتبر و با پیش‌شماره ۰۹ باشد.',
        'warning'
      );
      return false;
    }

    const resolvedAvatarValue =
      patch.avatarUrl === undefined
        ? authUser?.avatarUrl
        : patch.avatarUrl && patch.avatarUrl.trim()
          ? patch.avatarUrl.trim()
          : undefined;

    if (currentPhone) {
      const memUpdate = updateMemoryAccountPhoneOrProfile(currentPhone, {
        newPhone: requestedPhone || currentPhone,
        fullName: patch.fullName,
        city: patch.defaultCity,
        ...(patch.avatarUrl !== undefined
          ? { avatarUrl: resolvedAvatarValue ?? '' }
          : {}),
      });
      if (!memUpdate.ok) {
        showToast(
          memUpdate.error || 'خطا در بروزرسانی شماره موبایل یا مشخصات.',
          'warning'
        );
        return false;
      }
    }

    if (
      requestedPhone &&
      currentPhone &&
      requestedPhone !== currentPhone &&
      rawAdminUsers.some(
        (u) => normalizeIranMobile(u.phone || u.phoneMasked) === requestedPhone
      )
    ) {
      showToast(
        'این شماره موبایل قبلاً برای حساب دیگری ثبت شده است.',
        'warning'
      );
      return false;
    }

    try {
      const overridesRaw =
        window.localStorage.getItem('timeto_admin_user_overrides_v1') || '{}';
      const overrides = JSON.parse(overridesRaw);
      const targetPhoneKey = requestedPhone || currentPhone;
      if (targetPhoneKey) {
        if (currentPhone && currentPhone !== targetPhoneKey) {
          delete overrides[currentPhone];
        }
        overrides[targetPhoneKey] = {
          ...(overrides[targetPhoneKey] || {}),
          ...(patch.fullName ? { fullName: patch.fullName.trim() } : {}),
          ...(patch.defaultCity ? { city: patch.defaultCity.trim() } : {}),
          phone: targetPhoneKey,
        };
        window.localStorage.setItem(
          'timeto_admin_user_overrides_v1',
          JSON.stringify(overrides)
        );
      }
    } catch {
      // ignore
    }

    if (dataMode === 'real') {
      try {
        const res = await realApiClient.updateMyProfile({
          fullName: patch.fullName,
          defaultCity: patch.defaultCity,
          ...(patch.avatarUrl !== undefined ? { avatarUrl: patch.avatarUrl } : {}),
          ...(patch.gender !== undefined ? { gender: patch.gender } : {}),
          ...(patch.birthDay !== undefined ? { birthDay: patch.birthDay } : {}),
          ...(patch.birthMonth !== undefined ? { birthMonth: patch.birthMonth } : {}),
          ...(patch.birthYear !== undefined ? { birthYear: patch.birthYear } : {}),
          ...(patch.birthDateJalali !== undefined
            ? { birthDateJalali: patch.birthDateJalali }
            : {}),
        });
        const updatedUser: AuthenticatedSessionUser = {
          ...res.user,
          fullName: patch.fullName?.trim() || res.user.fullName,
          phone: requestedPhone || res.user.phone,
          defaultCity: patch.defaultCity?.trim() || res.user.defaultCity,
          avatarUrl:
            patch.avatarUrl !== undefined
              ? resolvedAvatarValue
              : res.user.avatarUrl ?? authUser?.avatarUrl,
          gender: patch.gender ?? res.user.gender ?? authUser?.gender,
          birthDay:
            patch.birthDay !== undefined
              ? patch.birthDay || undefined
              : res.user.birthDay ?? authUser?.birthDay,
          birthMonth:
            patch.birthMonth !== undefined
              ? patch.birthMonth || undefined
              : res.user.birthMonth ?? authUser?.birthMonth,
          birthYear:
            patch.birthYear !== undefined
              ? patch.birthYear || undefined
              : res.user.birthYear ?? authUser?.birthYear,
          birthDateJalali:
            patch.birthDateJalali !== undefined
              ? patch.birthDateJalali || undefined
              : res.user.birthDateJalali ?? authUser?.birthDateJalali,
        };
        setAuthUser(updatedUser);
        setBookingDraft((prev) => ({
          ...prev,
          customerName: updatedUser.fullName || prev.customerName,
          customerPhone: updatedUser.phone || prev.customerPhone,
        }));
        setAccountsRevision((r) => r + 1);
        showToast('مشخصات کاربری با موفقیت بروزرسانی شد.', 'success');
        return true;
      } catch {
        // در صورت خطای شبکه یا حساب محلی، تغییرات روی نشست و حافظه اعمال شود
      }
    }

    if (authUser) {
      const updatedSession: AuthenticatedSessionUser = {
        ...authUser,
        fullName: patch.fullName?.trim() || authUser.fullName,
        phone: requestedPhone || authUser.phone,
        defaultCity: patch.defaultCity?.trim() || authUser.defaultCity,
        avatarUrl: resolvedAvatarValue,
        gender: patch.gender ?? authUser.gender,
        birthDay:
          patch.birthDay !== undefined
            ? patch.birthDay || undefined
            : authUser.birthDay,
        birthMonth:
          patch.birthMonth !== undefined
            ? patch.birthMonth || undefined
            : authUser.birthMonth,
        birthYear:
          patch.birthYear !== undefined
            ? patch.birthYear || undefined
            : authUser.birthYear,
        birthDateJalali:
          patch.birthDateJalali !== undefined
            ? patch.birthDateJalali || undefined
            : authUser.birthDateJalali,
      };
      setAuthUser(updatedSession);
      setBookingDraft((prev) => ({
        ...prev,
        customerName: updatedSession.fullName || prev.customerName,
        customerPhone: updatedSession.phone || prev.customerPhone,
      }));
    }
    setAccountsRevision((r) => r + 1);
    showToast('تغییرات پروفایل کاربری ذخیره شد.');
    return true;
  };

  const toggleFavoriteBusiness = (businessId: string) => {
    if (!authUser) {
      openAuthModal({
        initialScreen: 'LOGIN',
        defaultRole: 'CUSTOMER',
        promptReason:
          'برای ذخیره سالن در لیست علاقه‌مندی‌های حساب کاربری خود، ابتدا وارد شوید.',
      });
      return;
    }

    setFavoriteBusinessIds((prev) => {
      const exists = prev.includes(businessId);
      const next = exists
        ? prev.filter((id) => id !== businessId)
        : [...prev, businessId];
      try {
        const phoneKey = `timeto_fav_biz_${authUser.phone}`;
        window.localStorage.setItem(phoneKey, JSON.stringify(next));
        window.localStorage.setItem(
          'beautyhub_fav_businesses',
          JSON.stringify(next)
        );
      } catch {
        // ignore storage errors
      }
      const targetBiz = businesses.find((b) => b.id === businessId);
      showToast(
        exists
          ? `${targetBiz ? `«${targetBiz.name}»` : 'سالن'} از لیست علاقه‌مندی‌ها حذف شد.`
          : `${targetBiz ? `«${targetBiz.name}»` : 'سالن'} در علاقه‌مندی‌های پروفایل شما ذخیره شد.`,
        exists ? 'info' : 'success'
      );
      return next;
    });

    if (dataMode === 'real') {
      void realApiClient.toggleFavoriteBusiness(businessId).catch(() => {
        // همگام‌سازی محلی قبلاً انجام شده است
      });
    }
  };

  const toggleFavoriteSpecialist = (specialistId: string) => {
    if (!authUser) {
      openAuthModal({
        initialScreen: 'LOGIN',
        defaultRole: 'CUSTOMER',
        promptReason:
          'برای ذخیره متخصص در لیست علاقه‌مندی‌های حساب کاربری خود، ابتدا وارد شوید.',
      });
      return;
    }

    setFavoriteSpecialistIds((prev) => {
      const exists = prev.includes(specialistId);
      const next = exists
        ? prev.filter((id) => id !== specialistId)
        : [...prev, specialistId];
      try {
        const phoneKey = `timeto_fav_spc_${authUser.phone}`;
        window.localStorage.setItem(phoneKey, JSON.stringify(next));
        window.localStorage.setItem(
          'beautyhub_fav_specialists',
          JSON.stringify(next)
        );
      } catch {
        // ignore storage errors
      }
      const targetSpc = specialists.find((s) => s.id === specialistId);
      showToast(
        exists
          ? `${targetSpc ? `«${targetSpc.fullName}»` : 'متخصص'} از لیست علاقه‌مندی‌ها حذف شد.`
          : `${targetSpc ? `«${targetSpc.fullName}»` : 'متخصص'} در علاقه‌مندی‌های پروفایل شما ذخیره شد.`,
        exists ? 'info' : 'success'
      );
      return next;
    });
  };

  const updateBusinessProfile = async (
    businessId: string,
    patch: Partial<BusinessItem>,
    options?: { silentToast?: boolean }
  ): Promise<boolean> => {
    const existingBizInState = businesses.find(
      (b) => b.id === businessId || b.slug === businessId
    );
    const resolvedBizId = existingBizInState?.id || businessId;
    const normalizedLocalPatch: Partial<BusinessItem> = {
      ...patch,
      ...(patch.avatarUrl === '' ? { avatarUrl: undefined } : {}),
      ...(patch.coverUrl === '' ? { coverUrl: undefined } : {}),
    };
    const persistLocalBusinessPatch = () => {
      try {
        const overridesRaw =
          window.localStorage.getItem('timeto_biz_overrides_v2') || '{}';
        const overrides = JSON.parse(overridesRaw);
        const existingEntry = { ...(overrides[resolvedBizId] || {}) };
        delete existingEntry.walletBalanceToman;
        const { walletBalanceToman: _ignoredWallet, ...safePatch } =
          normalizedLocalPatch;
        const preservedStatus =
          patch.approvalStatus ??
          existingBizInState?.approvalStatus ??
          existingEntry.approvalStatus;
        overrides[resolvedBizId] = {
          ...existingEntry,
          ...safePatch,
          ...(preservedStatus ? { approvalStatus: preservedStatus } : {}),
        };
        window.localStorage.setItem(
          'timeto_biz_overrides_v2',
          JSON.stringify(overrides)
        );

        const localOnbRaw =
          window.localStorage.getItem('timeto_local_onboarded_businesses_v1') ||
          '[]';
        const localOnbList: BusinessItem[] = JSON.parse(localOnbRaw);
        if (
          localOnbList.some(
            (lb) => lb.id === resolvedBizId || lb.slug === businessId
          )
        ) {
          window.localStorage.setItem(
            'timeto_local_onboarded_businesses_v1',
            JSON.stringify(
              localOnbList.map((lb) =>
                lb.id === resolvedBizId || lb.slug === businessId
                  ? {
                      ...lb,
                      ...normalizedLocalPatch,
                      approvalStatus:
                        patch.approvalStatus ??
                        lb.approvalStatus ??
                        existingBizInState?.approvalStatus ??
                        'PENDING_REVIEW',
                    }
                  : lb
              )
            )
          );
        }
      } catch {
        // ignore storage errors
      }
    };

    const clearLocalBusinessOverride = () => {
      try {
        const overridesRaw =
          window.localStorage.getItem('timeto_biz_overrides_v2') || '{}';
        const overrides = JSON.parse(overridesRaw);
        if (overrides[resolvedBizId]) {
          delete overrides[resolvedBizId];
          window.localStorage.setItem(
            'timeto_biz_overrides_v2',
            JSON.stringify(overrides)
          );
        }
      } catch {
        // ignore
      }
    };

    // ثبت شروع تغییر برای مسدود کردن بازنویسی‌های هم‌زمان پس‌زمینه
    beginServerMutation();
    persistLocalBusinessPatch();

    setBusinesses((prev) => {
      const existsInPrev = prev.some(
        (b) => b.id === resolvedBizId || b.slug === businessId
      );
      const baseList =
        !existsInPrev &&
        currentBusiness &&
        (currentBusiness.id === resolvedBizId ||
          currentBusiness.slug === businessId)
          ? [currentBusiness, ...prev]
          : prev;
      return baseList.map((b) =>
        b.id === resolvedBizId || b.slug === businessId
          ? {
              ...b,
              ...normalizedLocalPatch,
              approvalStatus:
                patch.approvalStatus ?? b.approvalStatus ?? 'PENDING_REVIEW',
            }
          : b
      );
    });

    // اگر صاحب سالن تصویر پروفایل سالن را تغییر داد یا حذف کرد، عکس متخصص اصلی هم همگام شود
    if (typeof patch.avatarUrl === 'string') {
      const nextSpAvatar = patch.avatarUrl.trim() || undefined;
      setSpecialists((prev) => {
        const bizSpecs = prev.filter(
          (sp) => sp.businessId === resolvedBizId || sp.businessId === businessId
        );
        const next = prev.map((sp) => {
          if (sp.businessId !== resolvedBizId && sp.businessId !== businessId) {
            return sp;
          }
          if (bizSpecs.length === 1 || !sp.avatarUrl || nextSpAvatar === undefined) {
            return { ...sp, avatarUrl: nextSpAvatar };
          }
          return sp;
        });
        try {
          window.localStorage.setItem(
            'timeto_local_specialists_v1',
            JSON.stringify(next)
          );
        } catch {
          // ignore
        }
        return next;
      });
    }

    if (dataMode === 'real') {
      const runServerSave = async (): Promise<boolean> => {
        try {
          try {
            await realApiClient.updateBusinessProfile(resolvedBizId, patch);
          } catch (firstErr) {
            const status =
              firstErr instanceof ApiClientError ? firstErr.status : 0;
            // خطاهای قطعی کاربر/نشست/حجم فایل نیاز به تکرار ندارند
            if (
              status === 400 ||
              status === 401 ||
              status === 403 ||
              status === 413
            ) {
              throw firstErr;
            }
            await new Promise((r) => setTimeout(r, 350));
            await realApiClient.updateBusinessProfile(resolvedBizId, patch);
          }
          clearLocalBusinessOverride();
          if (!options?.silentToast) {
            showToast('اطلاعات پروفایل و موقعیت نقشه کسب‌وکار ذخیره شد.');
          }
          return true;
        } catch (err) {
          const msg =
            err instanceof ApiClientError && err.message
              ? err.message
              : err instanceof Error && err.message
                ? err.message
                : 'ذخیره تغییرات در سرور انجام نشد. لطفاً اتصال اینترنت را بررسی و دوباره تلاش کنید.';
          showToast(msg, 'danger');
          return false;
        } finally {
          endServerMutation();
        }
      };

      // اجرای ترتیبی درخواست‌های پروفایل برای جلوگیری از تداخل آپلود عکس و دکمه ذخیره
      const queuedSave = businessProfileSaveQueueRef.current.then(
        runServerSave,
        runServerSave
      );
      businessProfileSaveQueueRef.current = queuedSave.catch(() => false);
      return queuedSave;
    }

    endServerMutation();
    if (!options?.silentToast) {
      showToast('اطلاعات پروفایل و موقعیت نقشه کسب‌وکار بروزرسانی شد.');
    }
    return true;
  };

  const prevCurrentBusinessIdRef = React.useRef<string | undefined>(
    currentBusiness?.id
  );
  useEffect(() => {
    const prevId = prevCurrentBusinessIdRef.current;
    const nextId = currentBusiness?.id;
    prevCurrentBusinessIdRef.current = nextId;
    if (prevId && nextId && prevId !== nextId) {
      setActivePlanId('plan-free-start');
    }
  }, [currentBusiness?.id]);

  const updatePlan = (planId: string, patch: Partial<SubscriptionPlanItem>) => {
    setPlans((prev) => {
      const next = prev.map((p) => (p.id === planId ? { ...p, ...patch } : p));
      try {
        window.localStorage.setItem(
          'timeto_custom_plans_v2',
          JSON.stringify(next)
        );
      } catch {
        // ignore
      }
      return next;
    });
    if (dataMode === 'real') {
      void fetch(`/api/v1/plans/${encodeURIComponent(planId)}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      })
        .then(async (res) => {
          if (!res.ok) {
            showToast(
              'ذخیره تغییر پلن در سرور انجام نشد؛ دسترسی مدیریت یا اتصال را بررسی کنید.',
              'warning'
            );
            return;
          }
          showToast('پلن اشتراک در سرور ذخیره و برای تمام کاربران فعال شد ✓');
        })
        .catch(() => {
          showToast('خطا در ارتباط با سرور هنگام ذخیره پلن اشتراک.', 'warning');
        });
      return;
    }
    showToast('پلن اشتراک با موفقیت ویرایش و ذخیره شد.');
  };

  const updateAdPackage = (pkgId: string, patch: Partial<AdPackageItem>) => {
    setAdPackages((prev) => {
      const next = prev.map((pkg) =>
        pkg.id === pkgId ? { ...pkg, ...patch } : pkg
      );
      try {
        window.localStorage.setItem(
          'timeto_custom_ad_packages_v2',
          JSON.stringify(next)
        );
      } catch {
        // ignore
      }
      return next;
    });
    showToast('تعرفه و مشخصات بسته تبلیغاتی بروزرسانی شد.');
  };

  const updatePaymentConfig = (patch: Partial<PaymentGatewayConfig>) => {
    setPaymentConfig((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem(
          'timeto_payment_config_v2',
          JSON.stringify(next)
        );
      } catch {
        // ignore
      }
      if (next.zibalMerchantId) {
        const token = getSavedSessionToken();
        fetch('/api/v1/payments/zibal/config', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ merchantId: next.zibalMerchantId }),
        }).catch(() => {});
      }
      if (dataMode === 'real') {
        void realApiClient
          .savePlatformSharedState({ paymentConfig: next })
          .catch(() => {});
      }
      return next;
    });
    showToast('تنظیمات درگاه پرداخت و نرخ کارمزد در پایگاه داده ذخیره شد.');
  };

  const refreshAdminReferralsOverview = async (): Promise<{
    settings: ReferralSettingsConfig;
    promoCodes: AdminPromoCodeItem[];
    redemptions: ReferralRedemptionItem[];
  }> => {
    if (dataMode === 'real') {
      const res = await realApiClient.fetchAdminReferralsOverview();
      const nextSettings = sanitizeReferralSettings(res.settings || referralSettings);
      const nextPromos = Array.isArray(res.promoCodes) ? res.promoCodes : [];
      const nextRedemptions = Array.isArray(res.redemptions) ? res.redemptions : [];
      setReferralSettings(nextSettings);
      persistReferralSettings(nextSettings);
      setAdminPromoCodes(nextPromos);
      persistAdminPromoCodes(nextPromos);
      setReferralRedemptions(nextRedemptions);
      persistReferralRedemptions(nextRedemptions);
      return {
        settings: nextSettings,
        promoCodes: nextPromos,
        redemptions: nextRedemptions,
      };
    }
    return {
      settings: referralSettings,
      promoCodes: adminPromoCodes,
      redemptions: referralRedemptions,
    };
  };

  const saveAdminReferralSettings = async (
    patch: Partial<ReferralSettingsConfig>
  ): Promise<ReferralSettingsConfig> => {
    const merged = sanitizeReferralSettings({
      ...referralSettings,
      ...patch,
      updatedAt: new Date().toISOString(),
      updatedByName: authUser?.fullName || 'مدیر کل',
    });
    if (dataMode === 'real') {
      const res = await realApiClient.saveAdminReferralSettings(merged);
      const saved = sanitizeReferralSettings(res.settings || merged);
      setReferralSettings(saved);
      persistReferralSettings(saved);
      showToast('تنظیمات معرفی سراسری با موفقیت ذخیره شد ✓');
      return saved;
    }
    setReferralSettings(merged);
    persistReferralSettings(merged);
    showToast('تنظیمات معرفی سراسری ذخیره شد ✓');
    return merged;
  };

  const upsertAdminPromoCode = async (payload: {
    id?: string;
    code: string;
    title: string;
    discountType: PromoDiscountType;
    discountValue: number;
    maxDiscountToman?: number | null;
    allowedPlanIds: string[];
    maxTotalUses?: number | null;
    oncePerBusiness: boolean;
    expiresAtJalali?: string | null;
    isActive: boolean;
    assignedOwnerName?: string;
    assignedOwnerPhone?: string;
    assignedEntityType?: ReferralOwnerType;
    assignedEntityId?: string;
    commissionType: PromoCommissionType;
    commissionValue: number;
    notes?: string;
  }): Promise<AdminPromoCodeItem> => {
    const { id, ...body } = payload;
    if (dataMode === 'real') {
      const res = id
        ? await realApiClient.updateAdminPromoCode(id, body)
        : await realApiClient.createAdminPromoCode(body);
      const saved = res.item;
      setAdminPromoCodes((prev) => {
        const exists = prev.some((p) => p.id === saved.id);
        const next = exists
          ? prev.map((p) => (p.id === saved.id ? saved : p))
          : [saved, ...prev];
        persistAdminPromoCodes(next);
        return next;
      });
      showToast(id ? 'کد تخفیف ویرایش شد ✓' : 'کد تخفیف جدید ساخته شد ✓');
      return saved;
    }

    const normCode = normalizeReferralCodeInput(body.code);
    if (!normCode) {
      throw new Error('کد تخفیف نمی‌تواند خالی باشد.');
    }
    const existing = adminPromoCodes.find(
      (p) => normalizeReferralCodeInput(p.code) === normCode && p.id !== id
    );
    if (existing) {
      throw new Error('این کد تخفیف قبلاً ثبت شده است.');
    }
    const nowMs = Date.now();
    const todayJalali = getUpcomingJalaliDays(1)[0]?.dateJalali || 'امروز';
    const prevItem = id ? adminPromoCodes.find((p) => p.id === id) : undefined;
    const saved: AdminPromoCodeItem = {
      id: id || makeUniqueId('promo'),
      code: normCode,
      title: body.title.trim() || normCode,
      discountType: body.discountType,
      discountValue: Math.max(0, Number(body.discountValue) || 0),
      maxDiscountToman: body.maxDiscountToman ?? null,
      allowedPlanIds: body.allowedPlanIds || [],
      maxTotalUses: body.maxTotalUses ?? null,
      oncePerBusiness: Boolean(body.oncePerBusiness),
      expiresAtJalali: body.expiresAtJalali || null,
      isActive: Boolean(body.isActive),
      assignedOwnerName: body.assignedOwnerName?.trim() || '',
      assignedOwnerPhone: body.assignedOwnerPhone?.trim() || '',
      assignedEntityType: body.assignedEntityType || 'MARKETER',
      assignedEntityId: body.assignedEntityId || '',
      commissionType: body.commissionType || 'NONE',
      commissionValue: Math.max(0, Number(body.commissionValue) || 0),
      usedCount: prevItem?.usedCount || 0,
      totalDiscountGivenToman: prevItem?.totalDiscountGivenToman || 0,
      totalCommissionAccruedToman: prevItem?.totalCommissionAccruedToman || 0,
      notes: body.notes?.trim() || '',
      createdAtJalali: prevItem?.createdAtJalali || todayJalali,
      createdAtMs: prevItem?.createdAtMs || nowMs,
      updatedAtMs: nowMs,
    };
    setAdminPromoCodes((prev) => {
      const exists = prev.some((p) => p.id === saved.id);
      const next = exists
        ? prev.map((p) => (p.id === saved.id ? saved : p))
        : [saved, ...prev];
      persistAdminPromoCodes(next);
      return next;
    });
    showToast(id ? 'کد تخفیف ویرایش شد ✓' : 'کد تخفیف جدید ساخته شد ✓');
    return saved;
  };

  const deleteAdminPromoCode = async (
    id: string
  ): Promise<{ ok: boolean; softDisabled: boolean }> => {
    if (dataMode === 'real') {
      const res = await realApiClient.deleteAdminPromoCode(id);
      if (Array.isArray(res.promoCodes)) {
        setAdminPromoCodes(res.promoCodes);
        persistAdminPromoCodes(res.promoCodes);
      }
      showToast(
        res.softDisabled
          ? 'این کد سابقه استفاده دارد؛ برای حفظ تاریخچه، غیرفعال شد.'
          : 'کد تخفیف با موفقیت حذف شد.'
      );
      return { ok: true, softDisabled: res.softDisabled };
    }
    const target = adminPromoCodes.find((p) => p.id === id);
    const hasHistory =
      Boolean(target && target.usedCount > 0) ||
      referralRedemptions.some((r) => r.promoCodeId === id);
    setAdminPromoCodes((prev) => {
      const next = hasHistory
        ? prev.map((p) => (p.id === id ? { ...p, isActive: false } : p))
        : prev.filter((p) => p.id !== id);
      persistAdminPromoCodes(next);
      return next;
    });
    showToast(
      hasHistory
        ? 'این کد سابقه استفاده دارد؛ برای حفظ تاریخچه، غیرفعال شد.'
        : 'کد تخفیف با موفقیت حذف شد.'
    );
    return { ok: true, softDisabled: hasHistory };
  };

  const updateReferralRedemptionPayout = async (
    id: string,
    payload: { payoutStatus: 'PENDING' | 'PAID'; payoutNote?: string }
  ): Promise<ReferralRedemptionItem | null> => {
    const todayJalali = getUpcomingJalaliDays(1)[0]?.dateJalali || 'امروز';
    if (dataMode === 'real') {
      const res = await realApiClient.updateReferralRedemptionPayout(id, payload);
      const saved = res.item;
      setReferralRedemptions((prev) => {
        const next = prev.map((r) => (r.id === saved.id ? saved : r));
        persistReferralRedemptions(next);
        return next;
      });
      showToast(
        payload.payoutStatus === 'PAID'
          ? 'وضعیت پورسانت به «تسویه‌شده» تغییر کرد ✓'
          : 'وضعیت پورسانت به «در انتظار تسویه» برگشت.'
      );
      return saved;
    }
    let updatedItem: ReferralRedemptionItem | null = null;
    setReferralRedemptions((prev) => {
      const next = prev.map((r) => {
        if (r.id !== id) return r;
        updatedItem = {
          ...r,
          payoutStatus: payload.payoutStatus,
          paidAtJalali:
            payload.payoutStatus === 'PAID' ? todayJalali : undefined,
          payoutNote:
            payload.payoutNote !== undefined
              ? payload.payoutNote.trim()
              : r.payoutNote,
        };
        return updatedItem;
      });
      persistReferralRedemptions(next);
      return next;
    });
    showToast(
      payload.payoutStatus === 'PAID'
        ? 'وضعیت پورسانت به «تسویه‌شده» تغییر کرد ✓'
        : 'وضعیت پورسانت به «در انتظار تسویه» برگشت.'
    );
    return updatedItem;
  };

  const buildReferralAppliedToast = (owner: ResolvedReferralOwner): string => {
    if (owner.sourceType === 'ADMIN_PROMO') {
      const discountLabel =
        owner.discountType === 'FIXED'
          ? `${(owner.discountValue || 0).toLocaleString('fa-IR')} تومان تخفیف`
          : `${(owner.discountValue || 0).toLocaleString('fa-IR')}٪ تخفیف`;
      return `کد تخفیف «${owner.promoTitle || owner.code}» تایید شد و ${discountLabel} اعمال گردید ✓`;
    }
    const pct = sanitizeReferralSettings(referralSettings).firstPlanDiscountPercent;
    const referrerRoleText =
      owner.referrerType === 'BUSINESS' ? 'کسب‌وکار همکار' : 'کاربر تایم‌تو';
    return `کد معرف از طرف «${owner.referrerName}» (${referrerRoleText}) تایید شد و ${pct.toLocaleString('fa-IR')}٪ تخفیف روی اولین پکیج اعمال گردید ✓`;
  };

  const applyBusinessReferralCode = (
    businessId: string,
    rawCode: string,
    planId?: string
  ): { ok: boolean; error?: string; owner?: ResolvedReferralOwner } => {
    const targetBiz =
      businesses.find((b) => b.id === businessId) || currentBusiness;
    if (!targetBiz) {
      return { ok: false, error: 'کسب‌وکار فعال یافت نشد.' };
    }
    const resolution = resolveReferralCodeOwner({
      code: rawCode,
      businesses,
      customers,
      adminUsers,
      promoCodes: adminPromoCodes,
      referralSettings,
      redemptions: referralRedemptions,
      planId,
      currentBusiness: targetBiz,
      currentUserPhone: authUser?.phone,
      currentUserName: authUser?.fullName,
    });
    if (!resolution.valid || !resolution.owner) {
      return {
        ok: false,
        error: resolution.error || 'کد معرف یا تخفیف معتبر نیست.',
      };
    }
    if (
      resolution.owner.sourceType !== 'ADMIN_PROMO' &&
      !isBusinessEligibleForReferralDiscount(targetBiz)
    ) {
      const pct = sanitizeReferralSettings(referralSettings).firstPlanDiscountPercent;
      return {
        ok: false,
        error: `تخفیف ${pct.toLocaleString('fa-IR')}٪ کد معرف صرفاً برای خرید اولین پکیج اشتراک ماهانه قابل استفاده است.`,
      };
    }
    void updateBusinessProfile(
      targetBiz.id,
      {
        referralCode: resolution.owner.code,
        referredByCode: resolution.owner.code,
        referredByName: resolution.owner.referrerName,
        referredByType: resolution.owner.referrerType,
        referredByEntityId: resolution.owner.referrerEntityId,
        referredByPhone: resolution.owner.referrerPhone,
      },
      { silentToast: true }
    );
    clearPendingReferralCodeFromStorage();
    showToast(buildReferralAppliedToast(resolution.owner));
    return { ok: true, owner: resolution.owner };
  };

  const verifyAndApplyBusinessReferralCode = async (
    businessId: string,
    rawCode: string,
    planId?: string
  ): Promise<{ ok: boolean; error?: string; owner?: ResolvedReferralOwner }> => {
    const targetBiz =
      businesses.find((b) => b.id === businessId) || currentBusiness;
    if (!targetBiz) {
      return { ok: false, error: 'کسب‌وکار فعال یافت نشد.' };
    }
    const normalized = normalizeReferralCodeInput(rawCode);
    if (!normalized) {
      return { ok: false, error: 'لطفاً کد معرف یا تخفیف معتبر وارد کنید.' };
    }

    let resolvedOwner: ResolvedReferralOwner | null = null;
    if (dataMode === 'real') {
      try {
        const res = await realApiClient.resolveReferralCode({
          code: normalized,
          currentBusinessId: targetBiz.id,
          currentUserPhone: authUser?.phone,
          currentUserName: authUser?.fullName,
          planId,
        });
        if (res.result) {
          if (!res.result.valid || !res.result.owner) {
            return {
              ok: false,
              error:
                res.result.error ||
                'کد معرف یا تخفیف واردشده در سیستم یافت نشد.',
            };
          }
          resolvedOwner = res.result.owner;
        }
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error && err.message
              ? err.message
              : 'خطا در بررسی آنلاین کد تخفیف. لطفاً مجدداً تلاش کنید.',
        };
      }
    }

    if (!resolvedOwner) {
      const localResolution = resolveReferralCodeOwner({
        code: normalized,
        businesses,
        customers,
        adminUsers,
        promoCodes: adminPromoCodes,
        referralSettings,
        redemptions: referralRedemptions,
        planId,
        currentBusiness: targetBiz,
        currentUserPhone: authUser?.phone,
        currentUserName: authUser?.fullName,
      });
      if (!localResolution.valid || !localResolution.owner) {
        return {
          ok: false,
          error:
            localResolution.error ||
            'کد معرف یا تخفیف واردشده معتبر نیست.',
        };
      }
      resolvedOwner = localResolution.owner;
    }

    if (
      resolvedOwner.sourceType !== 'ADMIN_PROMO' &&
      !isBusinessEligibleForReferralDiscount(targetBiz)
    ) {
      const pct = sanitizeReferralSettings(referralSettings).firstPlanDiscountPercent;
      return {
        ok: false,
        error: `تخفیف ${pct.toLocaleString('fa-IR')}٪ کد معرف صرفاً برای خرید اولین پکیج اشتراک ماهانه قابل استفاده است.`,
      };
    }

    await updateBusinessProfile(
      targetBiz.id,
      {
        referralCode: resolvedOwner.code,
        referredByCode: resolvedOwner.code,
        referredByName: resolvedOwner.referrerName,
        referredByType: resolvedOwner.referrerType,
        referredByEntityId: resolvedOwner.referrerEntityId,
        referredByPhone: resolvedOwner.referrerPhone,
      },
      { silentToast: true }
    );
    clearPendingReferralCodeFromStorage();
    showToast(buildReferralAppliedToast(resolvedOwner));
    return { ok: true, owner: resolvedOwner };
  };

  const clearBusinessReferralCode = (businessId: string) => {
    const targetBiz =
      businesses.find((b) => b.id === businessId) || currentBusiness;
    if (!targetBiz) return;
    void updateBusinessProfile(
      targetBiz.id,
      {
        referralCode: undefined,
        referredByCode: undefined,
        referredByName: undefined,
        referredByType: undefined,
        referredByEntityId: undefined,
        referredByPhone: undefined,
      },
      { silentToast: true }
    );
    if (dataMode === 'real') {
      void realApiClient
        .updateBusinessProfile(targetBiz.id, {
          referralCode: '',
          referredByCode: '',
          referredByName: '',
          referredByType: '' as unknown as undefined,
          referredByEntityId: '',
          referredByPhone: '',
        })
        .catch(() => {});
    }
    clearPendingReferralCodeFromStorage();
  };

  const applyApprovedOrderEffect = (order: PaymentOrderItem) => {
    const targetBiz = businesses.find((b) => b.id === order.businessId);
    const todayJalali = getUpcomingJalaliDays(1)[0]?.dateJalali || 'امروز';
    let noticeTitle = `سفارش «${order.itemTitle}» فعال شد`;
    let noticeMessage = `تراکنش شما تایید شد و سرویس «${order.itemTitle}» برای کسب‌وکار شما فعال گردید.`;

    if (order.itemType === 'PLAN') {
      setActivePlanId(order.itemId);
      const foundPlan = plans.find((p) => p.id === order.itemId);
      const pkgSpec =
        TIMETO_MONTHLY_PACKAGES.find((p) => p.id === order.itemId) ||
        TIMETO_MONTHLY_PACKAGES.find((p) => order.itemTitle.includes(p.name));
      const bonusSms = pkgSpec?.freeMarketingSmsMonthly ?? 0;

      const candidateCode = normalizeReferralCodeInput(
        order.referralCode || targetBiz?.referredByCode || targetBiz?.referralCode
      );
      const matchedPromo = candidateCode
        ? adminPromoCodes.find(
            (p) => normalizeReferralCodeInput(p.code) === candidateCode
          )
        : undefined;
      const liveSettings = sanitizeReferralSettings(referralSettings);
      const alreadyLoggedOrder = referralRedemptions.some(
        (r) => r.paymentOrderId === order.id
      );
      const canRedeemReferral =
        Boolean(candidateCode) &&
        !alreadyLoggedOrder &&
        (matchedPromo
          ? true
          : liveSettings.enabled &&
            !targetBiz?.referralDiscountRedeemed &&
            !referralRedemptions.some(
              (r) =>
                r.referredBusinessId === order.businessId &&
                r.sourceType !== 'ADMIN_PROMO'
            ));

      const resolvedOwner: ResolvedReferralOwner | null = canRedeemReferral
        ? matchedPromo
          ? resolveReferralCodeOwner({
              code: candidateCode,
              promoCodes: [matchedPromo],
              referralSettings: liveSettings,
              redemptions: referralRedemptions,
              planId: order.itemId,
              currentBusiness: targetBiz || null,
            }).owner || null
          : order.referrerName
            ? {
                code: candidateCode,
                referrerType: order.referrerType || targetBiz?.referredByType || 'CUSTOMER',
                referrerEntityId:
                  order.referrerEntityId || targetBiz?.referredByEntityId || '',
                referrerName: order.referrerName,
                referrerPhone: order.referrerPhone || targetBiz?.referredByPhone,
                sourceType: 'GLOBAL_REFERRAL',
              }
            : targetBiz?.referredByName
              ? {
                  code: candidateCode,
                  referrerType: targetBiz.referredByType || 'CUSTOMER',
                  referrerEntityId: targetBiz.referredByEntityId || '',
                  referrerName: targetBiz.referredByName,
                  referrerPhone: targetBiz.referredByPhone,
                  sourceType: 'GLOBAL_REFERRAL',
                }
              : resolveReferralCodeOwner({
                  code: candidateCode,
                  businesses,
                  customers,
                  adminUsers,
                  promoCodes: adminPromoCodes,
                  referralSettings: liveSettings,
                  redemptions: referralRedemptions,
                  planId: order.itemId,
                  currentBusiness: targetBiz || null,
                }).owner || null
        : null;

      const nowMs = Date.now();
      const prevExpiryMs = Number(targetBiz?.planExpiresAtMs) || 0;
      const planStartBaseMs = Math.max(nowMs, prevExpiryMs);
      const planExpiresAtMs = planStartBaseMs + 30 * 24 * 60 * 60 * 1000;

      const isGlobalRef = resolvedOwner?.sourceType !== 'ADMIN_PROMO';
      const basePrice =
        order.originalAmountToman ||
        pkgSpec?.monthlyPriceToman ||
        foundPlan?.monthlyPriceToman ||
        order.amountToman;
      const promoEval =
        matchedPromo && resolvedOwner?.sourceType === 'ADMIN_PROMO'
          ? evaluateAdminPromoCode({
              promo: matchedPromo,
              planId: order.itemId,
              planPriceToman: basePrice,
              businessId: order.businessId,
              redemptions: referralRedemptions,
            })
          : null;

      const discountAmt = promoEval
        ? order.referralDiscountToman ?? promoEval.discountAmountToman
        : order.referralDiscountToman ??
          Math.min(
            basePrice,
            Math.round(
              (basePrice * liveSettings.firstPlanDiscountPercent) / 100
            )
          );
      const effectivePct =
        basePrice > 0 ? Math.round((discountAmt / basePrice) * 100) : 0;
      const rewardAmount = promoEval
        ? promoEval.commissionAmountToman
        : liveSettings.referrerRewardToman;

      updateBusinessProfile(order.businessId, {
        subscriptionPlan: foundPlan?.name || pkgSpec?.name || order.itemTitle,
        subscriptionStatus: SubscriptionStatus.Active,
        trialDaysRemaining: 30,
        planCycleStartedAtMs: nowMs,
        planExpiresAtMs,
        // بازنشانی سهمیه پیامک هدیه دوره جدید بدون تغییر یا دوباره‌شماری اعتبار شارژ خریداری‌شده
        planSmsUsedInCycle: 0,
        ...(resolvedOwner && isGlobalRef
          ? {
              referralCode: resolvedOwner.code,
              referredByCode: resolvedOwner.code,
              referredByName: resolvedOwner.referrerName,
              referredByType: resolvedOwner.referrerType,
              referredByEntityId: resolvedOwner.referrerEntityId,
              referredByPhone: resolvedOwner.referrerPhone,
              referralDiscountRedeemed: true,
            }
          : {}),
      });

      if (resolvedOwner) {
        const redemption: ReferralRedemptionItem = {
          id: makeUniqueId('ref'),
          referralCode: resolvedOwner.code,
          sourceType:
            resolvedOwner.sourceType === 'ADMIN_PROMO'
              ? 'ADMIN_PROMO'
              : 'GLOBAL_REFERRAL',
          promoCodeId: matchedPromo?.id,
          promoTitle: matchedPromo?.title,
          discountType: matchedPromo?.discountType || 'PERCENT',
          discountPercent: effectivePct,
          commissionType: matchedPromo?.commissionType || 'FIXED',
          commissionValue:
            matchedPromo?.commissionValue ?? liveSettings.referrerRewardToman,
          referrerType: resolvedOwner.referrerType,
          referrerEntityId: resolvedOwner.referrerEntityId,
          referrerName: resolvedOwner.referrerName,
          referrerPhone: resolvedOwner.referrerPhone,
          referredBusinessId: order.businessId,
          referredBusinessName: order.businessName,
          paymentOrderId: order.id,
          planId: order.itemId,
          planTitle: pkgSpec?.name || foundPlan?.name || order.itemTitle,
          originalAmountToman: basePrice,
          discountAmountToman: discountAmt,
          finalAmountToman: order.amountToman,
          rewardAmountToman: rewardAmount,
          payoutStatus: rewardAmount > 0 ? 'PENDING' : 'PAID',
          redeemedAtJalali: todayJalali,
          redeemedAtMs: nowMs,
        };

        setReferralRedemptions((prev) => {
          if (prev.some((r) => r.paymentOrderId === order.id)) {
            return prev;
          }
          const next = [redemption, ...prev];
          persistReferralRedemptions(next);
          return next;
        });

        if (matchedPromo) {
          setAdminPromoCodes((prev) => {
            const next = prev.map((p) =>
              p.id === matchedPromo.id
                ? {
                    ...p,
                    usedCount: (p.usedCount || 0) + 1,
                    totalDiscountGivenToman:
                      (p.totalDiscountGivenToman || 0) + discountAmt,
                    totalCommissionAccruedToman:
                      (p.totalCommissionAccruedToman || 0) + rewardAmount,
                    updatedAtMs: nowMs,
                  }
                : p
            );
            persistAdminPromoCodes(next);
            return next;
          });
        }

        const rewardTrackingCode = `REF-${order.id}`;
        const rewardPhone = normalizeCustomerPhoneKey(resolvedOwner.referrerPhone);
        if (rewardAmount > 0 && isGlobalRef && rewardPhone && /^09\d{9}$/.test(rewardPhone)) {
          const rewardTx: CustomerWalletTransactionItem = {
            id: makeUniqueId('cwtx-ref'),
            customerPhone: rewardPhone,
            customerName: resolvedOwner.referrerName,
            type: 'TOPUP',
            amountToman: rewardAmount,
            title: 'پاداش معرفی کسب‌وکار جدید به تایم‌تو',
            description: `اعتبار هدیه ${rewardAmount.toLocaleString('fa-IR')} تومانی بابت خرید اولین پلن توسط «${order.businessName}» (کد معرف: ${resolvedOwner.code})`,
            trackingCode: rewardTrackingCode,
            createdAtJalali: todayJalali,
            createdAtMs: nowMs,
          };
          setAllCustomerWalletTxs((prev) => {
            if (prev.some((t) => t.trackingCode === rewardTrackingCode)) {
              return prev;
            }
            const next = [rewardTx, ...prev];
            persistCustomerWalletTxs(next);
            return next;
          });
        }

        if (
          rewardAmount > 0 &&
          isGlobalRef &&
          resolvedOwner.referrerType === 'BUSINESS' &&
          resolvedOwner.referrerEntityId
        ) {
          const referrerBiz = businesses.find(
            (b) => b.id === resolvedOwner.referrerEntityId
          );
          if (referrerBiz) {
            setBusinesses((prev) =>
              prev.map((b) =>
                b.id === referrerBiz.id
                  ? {
                      ...b,
                      walletBalanceToman:
                        (b.walletBalanceToman ?? 0) + rewardAmount,
                    }
                  : b
              )
            );
            const rewardNotice: PlatformBusinessNoticeItem = {
              id: `ntc-ref-${order.id}`,
              targetBusinessId: referrerBiz.id,
              targetBusinessName: referrerBiz.name,
              title: `پاداش ${rewardAmount.toLocaleString('fa-IR')} تومانی معرفی همکار واریز شد`,
              message: `کسب‌وکار «${order.businessName}» با کد معرف شما (${resolvedOwner.code}) اولین پکیج اشتراک خود را خریداری کرد و مبلغ ${rewardAmount.toLocaleString('fa-IR')} تومان اعتبار به حساب شما افزوده شد.`,
              createdAtJalali: todayJalali,
              readByBusinessIds: [],
            };
            setPlatformBusinessNotices((prev) => {
              if (prev.some((n) => n.id === rewardNotice.id)) return prev;
              const next = [rewardNotice, ...prev];
              try {
                window.localStorage.setItem(
                  'timeto_platform_business_notices_v1',
                  JSON.stringify(next)
                );
              } catch {
                // ignore
              }
              return next;
            });
          }
        }
      }

      noticeTitle = `اشتراک «${pkgSpec?.name || foundPlan?.name || order.itemTitle}» فعال شد`;
      noticeMessage = `پکیج اشتراک شما با موفقیت فعال شد${bonusSms > 0 ? ` و ${bonusSms.toLocaleString('fa-IR')} پیامک هدیه ماهانه به حساب شما اضافه گردید` : ''}${resolvedOwner ? ` (با ${effectivePct.toLocaleString('fa-IR')}٪ تخفیف کد ${resolvedOwner.code})` : ''}.`;
    } else if (order.itemType === 'AD_PACKAGE') {
      const duration = order.requestedDurationDays || 14;
      const placement = order.requestedPlacement || 'SEARCH_TOP';
      updateBusinessProfile(order.businessId, {
        isSponsored: true,
        featured: true,
        sponsoredPlacement: placement,
        sponsoredDaysRemaining: duration,
        sponsoredExpiresJalali: `تا ${duration} روز آینده`,
        sponsoredOrder: placement === 'HERO_SPOTLIGHT' ? 1 : 2,
        sponsoredCategorySlug:
          order.requestedCategorySlug || targetBiz?.categorySlug,
        sponsoredNeighborhood:
          order.requestedNeighborhood || targetBiz?.neighborhood,
        sponsoredImpressions: (targetBiz?.sponsoredImpressions ?? 120) + 45,
        sponsoredClicks: targetBiz?.sponsoredClicks ?? 18,
        sponsoredLabel:
          order.requestedLabel ||
          (placement === 'HOME_BANNER'
            ? 'بنر ویژه صفحه اول'
            : 'پیشنهاد ویژه رزرو آنلاین'),
      });
      noticeTitle = `بسته تبلیغاتی «${order.itemTitle}» فعال شد`;
      noticeMessage = `نمایش ویژه کسب‌وکار شما به مدت ${duration.toLocaleString('fa-IR')} روز فعال شد.`;
    } else if (order.itemType === 'SMS_PACK') {
      const canonicalSmsPkg = resolveCanonicalSmsPackage({
        itemId: order.itemId,
        smsCount: order.requestedSmsCount,
      });
      const addedSms =
        typeof order.requestedSmsCount === 'number' && order.requestedSmsCount > 0
          ? Math.round(order.requestedSmsCount)
          : canonicalSmsPkg.smsCount;
      const nextBalance = Math.max(0, targetBiz?.extraSmsBalance ?? 0) + addedSms;
      updateBusinessProfile(order.businessId, {
        extraSmsBalance: nextBalance,
      });
      noticeTitle = `بسته ${addedSms.toLocaleString('fa-IR')} پیامکی فعال شد`;
      noticeMessage = `مقدار ${addedSms.toLocaleString('fa-IR')} پیامک بدون انقضا به پنل بازاریابی شما اضافه شد. اعتبار شارژ جدید: ${nextBalance.toLocaleString('fa-IR')} پیامک.`;
    } else if (order.itemType === 'WORKSHOPS_ADDON') {
      const duration = order.requestedDurationDays || 30;
      const expiresAtMs = Date.now() + duration * 24 * 60 * 60 * 1000;
      void updateBusinessProfile(
        order.businessId,
        {
          workshopsAddonUnlocked: true,
          workshopsAddonExpiresAtMs: expiresAtMs,
        },
        { silentToast: true }
      );
      noticeTitle = 'افزونه دوره‌ها و ورکشاپ‌های آموزشی فعال شد';
      noticeMessage = `افزونه دوره‌ها و ورکشاپ‌های آموزشی به مدت ${duration.toLocaleString('fa-IR')} روز روی پنل و ویترین شما فعال گردید و گزارش پرداخت برای مدیر کل ثبت شد.`;
    }

    const activationNotice: PlatformBusinessNoticeItem = {
      id: `ntc-act-${order.id}`,
      targetBusinessId: order.businessId,
      targetBusinessName: order.businessName,
      title: noticeTitle,
      message: noticeMessage,
      createdAtJalali: todayJalali,
      readByBusinessIds: [],
    };
    setPlatformBusinessNotices((prev) => {
      if (prev.some((n) => n.id === activationNotice.id)) return prev;
      const next = [activationNotice, ...prev];
      try {
        window.localStorage.setItem(
          'timeto_platform_business_notices_v1',
          JSON.stringify(next)
        );
      } catch {
        // ignore
      }
      if (
        dataMode === 'real' &&
        authUser?.roles?.includes('PLATFORM_ADMIN')
      ) {
        void realApiClient
          .savePlatformSharedState({ platformBusinessNotices: next })
          .catch(() => {});
      }
      return next;
    });
  };

  const submitPaymentOrder = (
    input: Omit<PaymentOrderItem, 'id' | 'createdAtJalali' | 'status'>,
    autoApprove = false
  ): PaymentOrderItem => {
    const newOrder: PaymentOrderItem = {
      ...input,
      id: `ORD-1403-${Math.floor(100 + Math.random() * 899)}`,
      createdAtJalali: getUpcomingJalaliDays(1)[0]?.dateJalali || '۱۴۰۳/۰۸/۲۱',
      status: autoApprove ? 'APPROVED' : 'PENDING',
    };
    setPaymentOrders((prev) => {
      const next = [newOrder, ...prev];
      try {
        window.localStorage.setItem(
          'timeto_payment_orders_v2',
          JSON.stringify(next)
        );
      } catch {
        // ignore
      }
      if (dataMode === 'real') {
        void realApiClient
          .savePlatformSharedState({ paymentOrders: next })
          .catch(() => {});
      }
      return next;
    });
    const targetOrderBiz =
      businesses.find((b) => b.id === newOrder.businessId) || currentBusiness;
    const isWorkshopsOrder = newOrder.itemType === 'WORKSHOPS_ADDON';
    const orderNotif: AdminNotificationItem = {
      id: `notif-ord-${newOrder.id}`,
      type: 'NEW_PAYMENT_ORDER',
      title: isWorkshopsOrder
        ? autoApprove
          ? `خرید و فعال‌سازی افزونه دوره‌ها: ${newOrder.businessName}`
          : `پرداخت افزونه دوره‌ها و ورکشاپ‌ها: ${newOrder.businessName}`
        : `سفارش مالی جدید: ${newOrder.itemTitle}`,
      message: isWorkshopsOrder
        ? autoApprove
          ? `کسب‌وکار «${newOrder.businessName}» افزونه دوره‌ها و ورکشاپ‌ها را به مبلغ ${newOrder.amountToman.toLocaleString('fa-IR')} تومان خریداری کرد (کد رهگیری: ${newOrder.trackingCode}) و افزونه به‌صورت آنی فعال شد.`
          : `کسب‌وکار «${newOrder.businessName}» مبلغ ${newOrder.amountToman.toLocaleString('fa-IR')} تومان برای فعال‌سازی بخش دوره‌ها و ورکشاپ‌ها پرداخت کرد (رهگیری: ${newOrder.trackingCode}).`
        : `کسب‌وکار «${newOrder.businessName}» سفارش «${newOrder.itemTitle}» به مبلغ ${newOrder.amountToman.toLocaleString('fa-IR')} تومان ثبت کرد.`,
      businessId: newOrder.businessId,
      businessName: newOrder.businessName,
      ownerName: targetOrderBiz?.ownerName || newOrder.businessName,
      ownerPhone:
        targetOrderBiz?.ownerPhone ||
        targetOrderBiz?.phoneDisplay ||
        authUser?.phone ||
        '',
      city: targetOrderBiz?.city || 'اصفهان',
      amountToman: newOrder.amountToman,
      orderId: newOrder.id,
      createdAtJalali: 'امروز',
      isRead: false,
    };
    setAdminNotifications((prev) => {
      const next = [orderNotif, ...prev];
      try {
        window.localStorage.setItem(
          'timeto_admin_notifications_v1',
          JSON.stringify(next)
        );
      } catch {
        // ignore
      }
      return next;
    });

    if (autoApprove) {
      applyApprovedOrderEffect(newOrder);
      showToast(
        isWorkshopsOrder
          ? 'پرداخت تایید شد؛ افزونه دوره‌ها فوراً فعال گردید و گزارش آن برای مدیر کل ثبت شد ✓'
          : `پرداخت «${newOrder.itemTitle}» تایید و روی کسب‌وکار شما فعال شد.`
      );
    } else {
      showToast(
        `رسید پرداخت «${newOrder.itemTitle}» ثبت شد و در صف تایید مدیریت قرار گرفت.`
      );
    }
    return newOrder;
  };

  const reviewPaymentOrder = (
    orderId: string,
    decision: 'APPROVED' | 'REJECTED'
  ) => {
    const target = paymentOrders.find((o) => o.id === orderId);
    setPaymentOrders((prev) => {
      const next = prev.map((o) =>
        o.id === orderId ? { ...o, status: decision } : o
      );
      try {
        window.localStorage.setItem(
          'timeto_payment_orders_v2',
          JSON.stringify(next)
        );
      } catch {
        // ignore
      }
      if (dataMode === 'real') {
        void realApiClient
          .savePlatformSharedState({ paymentOrders: next })
          .catch(() => {});
      }
      return next;
    });

    // علامت‌گذاری خودکار اعلان مربوط به این سفارش مالی به عنوان خوانده‌شده
    setAdminNotifications((prev) => {
      const matchingIds = prev
        .filter((n) => n.orderId === orderId && !n.isRead)
        .map((n) => n.id);
      const next = prev.map((n) =>
        n.orderId === orderId ? { ...n, isRead: true } : n
      );
      try {
        window.localStorage.setItem(
          'timeto_admin_notifications_v1',
          JSON.stringify(next)
        );
      } catch {
        // ignore
      }
      if (dataMode === 'real' && matchingIds.length > 0) {
        for (const nid of matchingIds) {
          void fetch('/api/v1/admin/notifications/read', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ id: nid }),
          }).catch(() => {});
        }
      }
      return next;
    });

    if (target && decision === 'APPROVED') {
      applyApprovedOrderEffect(target);
      showToast(
        `سفارش «${target.itemTitle}» برای «${target.businessName}» تایید و به صورت خودکار فعال شد.`
      );
    } else if (target && decision === 'REJECTED') {
      showToast(
        `سفارش «${target.itemTitle}» برای «${target.businessName}» رد شد.`,
        'warning'
      );
    }
  };

  const updateBusinessWorkingHours = async (
    businessId: string,
    hours: WorkingHourItem[]
  ): Promise<boolean> => {
    const applyHoursToBusinessesState = (savedHours: WorkingHourItem[]) => {
      setBusinesses((prev) => {
        const matchesTarget = (b: BusinessItem) =>
          b.id === businessId ||
          b.slug === businessId ||
          (currentBusiness && b.id === currentBusiness.id);
        const exists = prev.some(matchesTarget);
        const baseList =
          !exists && currentBusiness && currentBusiness.id === businessId
            ? [currentBusiness, ...prev]
            : prev;
        return baseList.map((b) =>
          matchesTarget(b)
            ? {
                ...b,
                workingHours: savedHours,
                workingHoursConfigured: true,
              }
            : b
        );
      });
    };

    const matchedBiz =
      businesses.find((b) => b.id === businessId || b.slug === businessId) ||
      (currentBusiness &&
      (currentBusiness.id === businessId || currentBusiness.slug === businessId)
        ? currentBusiness
        : null);
    const bizKeys = Array.from(
      new Set(
        [businessId, matchedBiz?.id, matchedBiz?.slug].filter(
          (k): k is string => Boolean(k && String(k).trim())
        )
      )
    );

    const persistHoursOverride = (savedHours: WorkingHourItem[]) => {
      try {
        const overridesRaw =
          window.localStorage.getItem('timeto_biz_overrides_v2') || '{}';
        const overrides = JSON.parse(overridesRaw);
        for (const k of bizKeys) {
          overrides[k] = {
            ...(overrides[k] || {}),
            workingHours: savedHours,
            workingHoursConfigured: true,
          };
        }
        window.localStorage.setItem(
          'timeto_biz_overrides_v2',
          JSON.stringify(overrides)
        );

        const stickyWhRaw =
          window.localStorage.getItem('timeto_biz_wh_saved_v1') || '{}';
        const stickyWhMap = JSON.parse(stickyWhRaw);
        for (const k of bizKeys) {
          stickyWhMap[k] = {
            workingHours: savedHours,
            savedAt: Date.now(),
          };
        }
        window.localStorage.setItem(
          'timeto_biz_wh_saved_v1',
          JSON.stringify(stickyWhMap)
        );

        const localOnbRaw =
          window.localStorage.getItem('timeto_local_onboarded_businesses_v1') ||
          '[]';
        const localOnbList: BusinessItem[] = JSON.parse(localOnbRaw);
        if (
          localOnbList.some(
            (lb) => bizKeys.includes(lb.id) || bizKeys.includes(lb.slug)
          )
        ) {
          window.localStorage.setItem(
            'timeto_local_onboarded_businesses_v1',
            JSON.stringify(
              localOnbList.map((lb) =>
                bizKeys.includes(lb.id) || bizKeys.includes(lb.slug)
                  ? {
                      ...lb,
                      workingHours: savedHours,
                      workingHoursConfigured: true,
                    }
                  : lb
              )
            )
          );
        }
      } catch {
        // ignore
      }
    };

    // بروزرسانی همزمان و فوری در state تا مراحل ویزارد هرگز دوباره به ساعات کاری برنگردند
    beginServerMutation();
    applyHoursToBusinessesState(hours);
    persistHoursOverride(hours);

    if (dataMode === 'real') {
      try {
        const res = await realApiClient.updateBusinessWorkingHours(
          businessId,
          hours
        );
        persistHoursOverride(res.workingHours);
        applyHoursToBusinessesState(res.workingHours);
        showToast('ساعات کاری هفتگی با موفقیت ذخیره شد ✓');
        return true;
      } catch (firstErr) {
        // تلاش پشتیبان از طریق پروفایل تا workingHoursConfigured در سرور هم قطعی ثبت شود
        try {
          await realApiClient.updateBusinessProfile(businessId, {
            workingHours: hours,
            workingHoursConfigured: true,
          });
          showToast('ساعات کاری هفتگی با موفقیت ذخیره شد ✓');
          return true;
        } catch (fallbackErr) {
          const errMsg =
            fallbackErr instanceof ApiClientError && fallbackErr.message
              ? fallbackErr.message
              : firstErr instanceof ApiClientError && firstErr.message
                ? firstErr.message
                : 'ذخیره ساعات کاری در سرور با خطا مواجه شد. لطفاً دوباره تلاش کنید.';
          showToast(errMsg, 'danger');
          return false;
        }
      } finally {
        endServerMutation();
      }
    }

    endServerMutation();
    showToast('ساعات کاری هفتگی با موفقیت ذخیره شد ✓');
    return true;
  };

  const updateBusinessApproval = (
    businessId: string,
    status: ApprovalStatus
  ) => {
    const targetBiz = businesses.find(
      (b) => b.id === businessId || b.slug === businessId
    );
    const prevApprovalStatus: ApprovalStatus =
      targetBiz?.approvalStatus ?? 'PENDING_REVIEW';
    const prevVerifiedBadge = Boolean(targetBiz?.verifiedBadge);
    const updatedTargetBiz: BusinessItem | undefined = targetBiz
      ? {
          ...targetBiz,
          approvalStatus: status,
          verifiedBadge: status === 'APPROVED',
          isSampleShowcase: false,
        }
      : undefined;

    const approvalKeys = Array.from(
      new Set(
        [businessId, targetBiz?.id, targetBiz?.slug].filter(
          (k): k is string => Boolean(k && k.trim())
        )
      )
    );
    const nowMs = Date.now();
    for (const key of approvalKeys) {
      pendingApprovalOverridesRef.current.set(key, {
        status,
        updatedAtMs: nowMs,
      });
    }

    const persistApprovalOverridesLocally = (
      nextStatus: ApprovalStatus,
      nextVerified: boolean,
      bizSnapshot?: BusinessItem
    ) => {
      try {
        const overridesRaw =
          window.localStorage.getItem('timeto_biz_overrides_v2') || '{}';
        const overrides = JSON.parse(overridesRaw);
        for (const key of approvalKeys) {
          overrides[key] = {
            ...(overrides[key] || {}),
            approvalStatus: nextStatus,
            verifiedBadge: nextVerified,
          };
        }
        window.localStorage.setItem(
          'timeto_biz_overrides_v2',
          JSON.stringify(overrides)
        );

        if (nextStatus === 'APPROVED') {
          const permRaw =
            window.localStorage.getItem(
              'timeto_permanently_deleted_biz_ids_v1'
            ) || '[]';
          const permList: string[] = JSON.parse(permRaw);
          if (permList.some((id) => approvalKeys.includes(id))) {
            window.localStorage.setItem(
              'timeto_permanently_deleted_biz_ids_v1',
              JSON.stringify(permList.filter((id) => !approvalKeys.includes(id)))
            );
          }
        }

        // بروزرسانی رکورد محلی (برای هر دو وضعیت تایید و رد صلاحیت تا در زباله‌دان نیز پس از رفرش باقی بماند)
        const localOnbRaw =
          window.localStorage.getItem('timeto_local_onboarded_businesses_v1') ||
          '[]';
        const localOnbList: BusinessItem[] = JSON.parse(localOnbRaw);
        const existingLocalIdx = localOnbList.findIndex(
          (item) =>
            item &&
            (approvalKeys.includes(item.id) || approvalKeys.includes(item.slug))
        );
        if (existingLocalIdx >= 0) {
          localOnbList[existingLocalIdx] = {
            ...localOnbList[existingLocalIdx],
            ...(bizSnapshot || {}),
            approvalStatus: nextStatus,
            verifiedBadge: nextVerified,
          };
          window.localStorage.setItem(
            'timeto_local_onboarded_businesses_v1',
            JSON.stringify(localOnbList)
          );
        } else if (bizSnapshot && !/^biz-[1-8]$/.test(bizSnapshot.id)) {
          const nextLocal = [
            {
              ...bizSnapshot,
              approvalStatus: nextStatus,
              verifiedBadge: nextVerified,
            },
            ...localOnbList,
          ];
          window.localStorage.setItem(
            'timeto_local_onboarded_businesses_v1',
            JSON.stringify(nextLocal)
          );
        }

        // همگام‌سازی وضعیت تایید در حساب‌های ذخیره‌شده محلی تا sync بعدی وضعیت قدیمی PENDING_REVIEW ارسال نکند
        const targetOwnerPhoneClean = toEnglishDigitsClient(
          String(targetBiz?.ownerPhone || targetBiz?.phoneDisplay || '')
        ).replace(/\D/g, '');
        const memAccounts = getSavedMemoryAccounts();
        for (const acc of Object.values(memAccounts)) {
          if (!acc) continue;
          const accPhoneClean = toEnglishDigitsClient(
            String(acc.phone || '')
          ).replace(/\D/g, '');
          if (
            (acc.businessId && approvalKeys.includes(acc.businessId)) ||
            (acc.slug && approvalKeys.includes(acc.slug)) ||
            (targetOwnerPhoneClean && accPhoneClean === targetOwnerPhoneClean)
          ) {
            saveMemoryAccount({
              ...acc,
              approvalStatus: nextStatus,
            });
          }
        }
      } catch {
        // ignore storage errors
      }
    };

    // بروزرسانی فوری در وضعیت محلی، لیست سالن‌های ثبت‌شده و Overrides
    setBusinesses((prev) => {
      const next = prev.map((b) =>
        approvalKeys.includes(b.id) || approvalKeys.includes(b.slug)
          ? {
              ...b,
              approvalStatus: status,
              verifiedBadge: status === 'APPROVED',
              isSampleShowcase: false,
            }
          : b
      );
      persistApprovalOverridesLocally(
        status,
        status === 'APPROVED',
        updatedTargetBiz
      );
      if (status === 'REJECTED') {
        setAppointments((prevApts) => {
          const cleanedApts = prevApts.filter(
            (a) =>
              !approvalKeys.includes(a.businessId) &&
              !approvalKeys.includes(a.businessSlug)
          );
          persistSavedAppointments(cleanedApts);
          return cleanedApts;
        });
      }
      return next;
    });

    // ثبت فوری شناسه کسب‌وکار در لیست بررسی‌شده‌های مدیر کل تا بلافاصله از صف بررسی خارج شود
    setAdminReviewedBizIds((prev) => {
      const nextSet = new Set(prev);
      for (const key of approvalKeys) nextSet.add(key);
      const nextArr = Array.from(nextSet);
      try {
        window.localStorage.setItem(
          'timeto_admin_reviewed_biz_ids_v1',
          JSON.stringify(nextArr)
        );
      } catch {
        // ignore
      }
      return nextArr;
    });

    // علامت‌گذاری اعلان مربوط به این کسب‌وکار به عنوان خوانده‌شده
    setAdminNotifications((prev) => {
      const next = prev.map((n) =>
        n.businessId && approvalKeys.includes(n.businessId)
          ? { ...n, isRead: true }
          : n
      );
      try {
        window.localStorage.setItem(
          'timeto_admin_notifications_v1',
          JSON.stringify(next)
        );
      } catch {
        // ignore
      }
      return next;
    });

    if (dataMode === 'real') {
      void realApiClient
        .updateBusinessApproval(businessId, status, updatedTargetBiz ?? targetBiz)
        .then(async () => {
          // دریافت لیست کامل و قطعی ادمین (شامل تاییدشده، در انتظار و ردشده) از سرور
          try {
            const adminRes = await realApiClient.fetchAdminOverview();
            if (Array.isArray(adminRes?.data?.businesses)) {
              setBusinesses((prev) => {
                const serverMerged = mergeBusinessOverrides(
                  adminRes.data.businesses,
                  adminRes.data.users,
                  true
                );
                return serverMerged.length > 0 ? serverMerged : prev;
              });
            }
            if (Array.isArray(adminRes?.data?.users)) {
              setAdminUsers(adminRes.data.users);
            }
          } catch {
            // اگر fetchAdminOverview خطا داد، وضعیت تایید/رد در سرور ثبت شده و در استیت فعلی حفظ می‌شود
          }
          showToast(
            status === 'APPROVED'
              ? 'کسب‌وکار با موفقیت تایید شد، از صف بررسی خارج گردید و پروفایل آن در پلتفرم منتشر شد.'
              : 'کسب‌وکار رد صلاحیت شد و به زباله‌دان منتقل گردید.',
            status === 'APPROVED' ? 'success' : 'warning'
          );
        })
        .catch((err) => {
          // در صورت خطای واقعی سرور، وضعیت خوش‌بینانه را برگردان و پیام دقیق نمایش بده
          for (const key of approvalKeys) {
            pendingApprovalOverridesRef.current.delete(key);
          }
          const rollbackBiz: BusinessItem | undefined = targetBiz
            ? {
                ...targetBiz,
                approvalStatus: prevApprovalStatus,
                verifiedBadge: prevVerifiedBadge,
              }
            : undefined;
          persistApprovalOverridesLocally(
            prevApprovalStatus,
            prevVerifiedBadge,
            rollbackBiz
          );
          setBusinesses((prev) =>
            prev.map((b) =>
              approvalKeys.includes(b.id) || approvalKeys.includes(b.slug)
                ? {
                    ...b,
                    approvalStatus: prevApprovalStatus,
                    verifiedBadge: prevVerifiedBadge,
                  }
                : b
            )
          );
          if (isUnauthorizedSessionError(err)) {
            showToast(
              'نشست مدیر کل منقضی شده است؛ لطفاً مجدداً با حساب مدیر کل وارد شوید تا تغییر وضعیت ثبت شود.',
              'danger'
            );
          } else {
            showToast(
              err instanceof Error && err.message
                ? `خطا در ذخیره وضعیت کسب‌وکار روی سرور: ${err.message}`
                : 'خطا در ثبت تغییر وضعیت کسب‌وکار روی سرور؛ لطفاً دوباره تلاش کنید.',
              'danger'
            );
          }
        });
      return;
    }

    showToast(
      status === 'APPROVED'
        ? 'وضعیت کسب‌وکار به «تاییدشده» تغییر یافت و در پلتفرم منتشر شد.'
        : 'کسب‌وکار رد صلاحیت شد و از صف بررسی به زباله‌دان منتقل گردید.',
      status === 'APPROVED' ? 'success' : 'warning'
    );
  };

  const grantBusinessPlanOrAdByAdmin = (input: {
    businessId: string;
    grantType: 'PLAN' | 'SPONSORED_AD' | 'BOTH' | 'VIP_AMBASSADOR';
    planId?: string;
    durationDays: number;
    isTrialGift?: boolean;
    sendNotice?: boolean;
    sponsoredPlacement?: SponsoredPlacementSlot;
    sponsoredLabel?: string;
    bonusSmsCount?: number;
    isVipPartner?: boolean;
    vipCommissionPercent?: number;
  }) => {
    const targetBiz = businesses.find((b) => b.id === input.businessId);
    const decision = resolveAdminBusinessGrantDecision({
      grantType: input.grantType,
      planId: input.planId,
      isVipPartner: input.isVipPartner,
      sendNotice: input.sendNotice,
      durationDays: input.durationDays,
    });
    const days = decision.sanitizedDurationDays;
    const expiresAtMs = Date.now() + days * 24 * 60 * 60 * 1000;
    const expiresJalali = (() => {
      try {
        const fmt = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
          timeZone: 'Asia/Tehran',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        });
        return fmt.format(new Date(expiresAtMs));
      } catch {
        return `تا ${toPersianDigits(days)} روز آینده`;
      }
    })();

    const patch: Partial<BusinessItem> = {};
    const grantedSummaryParts: string[] = [];

    if (decision.isVipGrant) {
      const vipRate =
        typeof input.vipCommissionPercent === 'number' &&
        input.vipCommissionPercent >= 0
          ? input.vipCommissionPercent
          : 0;
      patch.isVipPartner = true;
      patch.verifiedBadge = true;
      patch.vipCommissionPercent = vipRate;
      patch.subscriptionPlan =
        TIMETO_MONTHLY_PACKAGES[2]?.name || 'پکیج سالن و کلینیک VIP';
      patch.subscriptionStatus = input.isTrialGift
        ? SubscriptionStatus.Trial
        : SubscriptionStatus.Active;
      patch.trialDaysRemaining = days;
      patch.planExpiresAtMs = expiresAtMs;
      if (decision.applySponsoredAd) {
        patch.isSponsored = true;
        patch.featured = true;
        patch.sponsoredPlacement = input.sponsoredPlacement || 'HERO_SPOTLIGHT';
        patch.sponsoredOrder = 1;
        patch.sponsoredDaysRemaining = days;
        patch.sponsoredExpiresAtMs = expiresAtMs;
        patch.sponsoredExpiresJalali = expiresJalali;
        patch.sponsoredLabel =
          input.sponsoredLabel?.trim() || 'سالن منتخب تایم‌تو (سفیر برند)';
      }
      grantedSummaryParts.push(
        `بسته سفیر برند VIP (${input.isTrialGift ? 'هدیه مدیریتی' : 'فعال'})`
      );
      if (decision.applySponsoredAd) {
        grantedSummaryParts.push('جایگاه ویژه ویترین');
      }
    } else {
      if (decision.applyPlan) {
        const matchedMonthlyPkg = TIMETO_MONTHLY_PACKAGES.find(
          (p) => p.id === decision.resolvedPlanId
        );
        const foundPlan =
          plans.find((p) => p.id === decision.resolvedPlanId) ?? undefined;
        patch.subscriptionPlan =
          matchedMonthlyPkg?.name || foundPlan?.name || 'پکیج حرفه‌ای (پرفروش)';
        patch.subscriptionStatus = input.isTrialGift
          ? SubscriptionStatus.Trial
          : SubscriptionStatus.Active;
        patch.trialDaysRemaining = days;
        patch.planExpiresAtMs = expiresAtMs;
        grantedSummaryParts.push(
          `پلن «${patch.subscriptionPlan}» (${input.isTrialGift ? 'هدیه / تست' : 'فعال'})`
        );
      }

      if (decision.applySponsoredAd) {
        const placement = input.sponsoredPlacement || 'SEARCH_TOP';
        patch.isSponsored = true;
        patch.featured = true;
        patch.sponsoredPlacement = placement;
        patch.sponsoredOrder = placement === 'HERO_SPOTLIGHT' ? 1 : 2;
        patch.sponsoredDaysRemaining = days;
        patch.sponsoredExpiresAtMs = expiresAtMs;
        patch.sponsoredExpiresJalali = expiresJalali;
        patch.sponsoredLabel =
          input.sponsoredLabel?.trim() ||
          (input.isTrialGift
            ? 'پیشنهاد ویژه (هدیه مدیریت)'
            : 'پیشنهاد ویژه رزرو آنلاین');
        grantedSummaryParts.push(
          `جایگاه تبلیغاتی (${
            placement === 'HERO_SPOTLIGHT'
              ? 'ویترین اول هیرو'
              : placement === 'HOME_BANNER'
                ? 'بنر صفحه اول'
                : 'صدر نتایج جست‌وجو'
          })`
        );
      }
    }

    if (input.bonusSmsCount && input.bonusSmsCount > 0) {
      patch.extraSmsBalance =
        (targetBiz?.extraSmsBalance ?? 0) + Number(input.bonusSmsCount);
      grantedSummaryParts.push(
        `${toPersianDigits(input.bonusSmsCount)} پیامک هدیه`
      );
    }

    updateBusinessProfile(input.businessId, patch, { silentToast: true });

    if (decision.shouldSendNotice) {
      sendPlatformBusinessNotice({
        targetBusinessId: input.businessId,
        targetBusinessName: targetBiz?.name || 'کسب‌وکار شما',
        title: decision.isVipGrant
          ? 'فعال‌سازی جایگاه سفیر برند VIP تایم‌تو'
          : input.isTrialGift
            ? `فعال‌سازی اشتراک هدیه ${toPersianDigits(days)} روزه توسط مدیریت تایم‌تو`
            : `فعال‌سازی اشتراک و خدمات ویژه (${toPersianDigits(days)} روزه)`,
        message: `${grantedSummaryParts.join(' + ')} به مدت ${toPersianDigits(
          days
        )} روز (تا تاریخ ${expiresJalali}) برای کسب‌وکار شما فعال گردید.`,
      });
    }

    showToast(
      `${grantedSummaryParts.join(' و ')} به مدت ${toPersianDigits(
        days
      )} روز برای «${targetBiz?.name || 'کسب‌وکار'}» فعال شد.`
    );
  };

  const permanentlyDeleteBusiness = (businessId: string) => {
    const targetBiz = businesses.find((b) => b.id === businessId);
    setBusinesses((prev) =>
      prev.filter(
        (b) =>
          b.id !== businessId &&
          (!targetBiz?.name || b.name.trim() !== targetBiz.name.trim())
      )
    );
    setServices((prev) => prev.filter((s) => s.businessId !== businessId));
    setSpecialists((prev) => prev.filter((sp) => sp.businessId !== businessId));

    if (dataMode === 'real') {
      const token = getSavedSessionToken();
      void fetch(`/api/v1/admin/businesses/${encodeURIComponent(businessId)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      })
        .then(async (res) => {
          const payload = (await res.json().catch(() => null)) as {
            message?: string;
            data?: { businesses?: BusinessItem[] };
          } | null;
          if (!res.ok) {
            if (targetBiz) {
              setBusinesses((prev) =>
                prev.some((b) => b.id === targetBiz.id)
                  ? prev
                  : [targetBiz, ...prev]
              );
            }
            showToast(
              payload?.message ||
                'خطا در حذف دائمی کسب‌وکار از سرور؛ لطفاً مجدداً بررسی کنید.',
              'danger'
            );
            return;
          }
          try {
            window.localStorage.removeItem(
              'timeto_permanently_deleted_biz_ids_v1'
            );
          } catch {
            // ignore
          }
          showToast(
            `کسب‌وکار «${targetBiz?.name || businessId}» به طور دائمی از سامانه حذف شد.`,
            'danger'
          );
        })
        .catch(() => {
          if (targetBiz) {
            setBusinesses((prev) =>
              prev.some((b) => b.id === targetBiz.id)
                ? prev
                : [targetBiz, ...prev]
            );
          }
          showToast(
            'خطا در برقراری ارتباط با سرور برای حذف دائمی کسب‌وکار.',
            'danger'
          );
        });
      return;
    }

    try {
      const permRaw =
        window.localStorage.getItem('timeto_permanently_deleted_biz_ids_v1') ||
        '[]';
      const permList: string[] = JSON.parse(permRaw);
      const tokensToSave = [
        businessId,
        targetBiz?.slug,
        targetBiz?.name?.trim(),
      ].filter(Boolean) as string[];
      for (const tok of tokensToSave) {
        if (!permList.includes(tok)) {
          permList.push(tok);
        }
      }
      window.localStorage.setItem(
        'timeto_permanently_deleted_biz_ids_v1',
        JSON.stringify(permList)
      );

      const ovRaw =
        window.localStorage.getItem('timeto_biz_overrides_v2') || '{}';
      const ov = JSON.parse(ovRaw);
      if (ov[businessId]) {
        delete ov[businessId];
        window.localStorage.setItem(
          'timeto_biz_overrides_v2',
          JSON.stringify(ov)
        );
      }

      const localOnbRaw =
        window.localStorage.getItem('timeto_local_onboarded_businesses_v1') ||
        '[]';
      const localOnbList: BusinessItem[] = JSON.parse(localOnbRaw);
      const filteredOnb = localOnbList.filter(
        (lb) =>
          lb.id !== businessId &&
          (!targetBiz?.name || lb.name.trim() !== targetBiz.name.trim())
      );
      window.localStorage.setItem(
        'timeto_local_onboarded_businesses_v1',
        JSON.stringify(filteredOnb)
      );
    } catch {
      // ignore
    }

    showToast(
      `کسب‌وکار «${targetBiz?.name || businessId}» برای همیشه از زباله‌دان حذف شد.`,
      'danger'
    );
  };

  const sendPlatformBusinessNotice = (input: {
    targetBusinessId: 'ALL' | string;
    targetBusinessName?: string;
    title: string;
    message: string;
  }): PlatformBusinessNoticeItem => {
    const item: PlatformBusinessNoticeItem = {
      id: `pbn-${Date.now()}`,
      targetBusinessId: input.targetBusinessId,
      targetBusinessName:
        input.targetBusinessId === 'ALL'
          ? 'همه کسب‌وکارها'
          : input.targetBusinessName,
      title: input.title.trim() || 'اطلاعیه مدیریت پلتفرم تایم‌تو',
      message: input.message.trim(),
      createdAtJalali: 'امروز',
      readByBusinessIds: [],
    };

    setPlatformBusinessNotices((prev) => {
      const next = [item, ...prev];
      try {
        window.localStorage.setItem(
          'timeto_platform_business_notices_v1',
          JSON.stringify(next)
        );
      } catch {
        // ignore
      }
      if (dataMode === 'real') {
        void realApiClient
          .savePlatformSharedState({ platformBusinessNotices: next })
          .catch(() => {});
      }
      return next;
    });

    // باز کردن خودکار آکاردئون استوری‌ها و اطلاعیه‌ها برای صاحب کسب‌وکار هنگام دریافت پیام جدید
    try {
      window.localStorage.setItem('timeto_stories_accordion_collapsed_v1', '0');
    } catch {
      // ignore
    }

    showToast(
      input.targetBusinessId === 'ALL'
        ? 'اطلاعیه سراسری برای تمام صاحبان کسب‌وکار ارسال شد و در پنل آن‌ها نمایش داده می‌شود.'
        : `پیام و اعلان مستقیم برای «${input.targetBusinessName || 'کسب‌وکار'}» ارسال شد.`
    );
    return item;
  };

  const markPlatformBusinessNoticeRead = (
    noticeId: string,
    businessId?: string
  ) => {
    const resolvedBizId = businessId || currentBusiness?.id || 'biz-owner-zero';
    recordLocalReadNotice(noticeId, resolvedBizId);
    setPlatformBusinessNotices((prev) => {
      const next = prev.map((n) => {
        if (n.id !== noticeId) return n;
        const existing = Array.isArray(n.readByBusinessIds)
          ? n.readByBusinessIds
          : [];
        if (existing.includes(resolvedBizId)) return n;
        return {
          ...n,
          readByBusinessIds: [...existing, resolvedBizId],
        };
      });
      try {
        window.localStorage.setItem(
          'timeto_platform_business_notices_v1',
          JSON.stringify(next)
        );
      } catch {
        // ignore
      }
      if (dataMode === 'real') {
        const token = getSavedSessionToken();
        void fetch('/api/v1/business/notices/read', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            noticeId,
            businessId: resolvedBizId,
          }),
        }).catch(() => {});
      }
      return next;
    });
  };

  const deletePlatformBusinessNotice = (noticeId: string) => {
    setPlatformBusinessNotices((prev) => {
      const next = prev.filter((n) => n.id !== noticeId);
      try {
        window.localStorage.setItem(
          'timeto_platform_business_notices_v1',
          JSON.stringify(next)
        );
      } catch {
        // ignore
      }
      if (dataMode === 'real') {
        void realApiClient
          .savePlatformSharedState({ platformBusinessNotices: next })
          .catch(() => {});
      }
      return next;
    });
    showToast('پیام و اطلاعیه انتخاب‌شده از فهرست حذف شد.');
  };

  const persistLocalServices = (list: ServiceItem[]) => {
    try {
      window.localStorage.setItem(
        'timeto_local_services_v1',
        JSON.stringify(list)
      );
    } catch {
      // ignore
    }
  };

  const addService = (item: Omit<ServiceItem, 'id'>): boolean => {
    const normalizedItem: Omit<ServiceItem, 'id'> = {
      ...item,
      title: String(item.title || '').trim(),
      category: String(item.category || '').trim() || 'عمومی',
      categorySlug: buildSafeServiceCategorySlug(
        item.category,
        item.categorySlug
      ),
      pricingType:
        item.pricingType === 'RANGE' || item.pricingType === 'STARTING_FROM'
          ? item.pricingType
          : 'FIXED',
      requiresConsultation: false,
    };

    const targetBiz =
      businesses.find(
        (b) => b.id === normalizedItem.businessId || b.slug === normalizedItem.businessId
      ) ?? currentBusiness;
    const antiFraudCheck = validateServiceAntiFraud({
      title: normalizedItem.title,
      description: normalizedItem.description,
      priceToman: normalizedItem.priceToman,
      requiresConsultation: false,
      isActive: normalizedItem.isActive,
      business: targetBiz,
    });
    if (!antiFraudCheck.valid) {
      showToast(
        antiFraudCheck.error || 'اطلاعات یا تعرفه خدمت معتبر نیست.',
        'warning'
      );
      return false;
    }

    const saveServiceOverrideLocally = (
      srvId: string,
      patchData: Partial<ServiceItem>,
      fullCreatedItem?: ServiceItem,
      replaceId?: string
    ) => {
      try {
        const rawMeta = window.localStorage.getItem('timeto_service_ext_meta_v1');
        const extMetaMap: Record<string, Partial<ServiceItem>> = rawMeta
          ? JSON.parse(rawMeta)
          : {};
        if (replaceId && replaceId !== srvId) {
          delete extMetaMap[replaceId];
        }
        extMetaMap[srvId] = {
          ...(extMetaMap[srvId] || {}),
          ...patchData,
        };
        window.localStorage.setItem(
          'timeto_service_ext_meta_v1',
          JSON.stringify(extMetaMap)
        );
        if (fullCreatedItem) {
          const rawCreated =
            window.localStorage.getItem('timeto_created_services_v1') || '[]';
          const createdList: ServiceItem[] = JSON.parse(rawCreated);
          const nextCreated = [
            fullCreatedItem,
            ...createdList.filter(
              (x) =>
                x.id !== fullCreatedItem.id &&
                (!replaceId || x.id !== replaceId)
            ),
          ];
          window.localStorage.setItem(
            'timeto_created_services_v1',
            JSON.stringify(nextCreated)
          );
        }
      } catch {
        // ignore storage errors
      }
    };

    const applyAddLocal = (resolvedItem: ServiceItem) => {
      saveServiceOverrideLocally(resolvedItem.id, resolvedItem, resolvedItem);
      setServices((prev) => {
        const seenIds = new Set<string>();
        const deduplicated = [resolvedItem, ...prev].map((s) => {
          if (!seenIds.has(s.id)) {
            seenIds.add(s.id);
            return s;
          }
          const fixedId = makeUniqueId('srv');
          seenIds.add(fixedId);
          return { ...s, id: fixedId };
        });
        persistLocalServices(deduplicated);
        setBusinesses((bizPrev) =>
          syncStartingPricesWithServices(bizPrev, deduplicated)
        );
        return deduplicated;
      });
    };

    const applyPersistedServiceReplacement = (
      optimisticId: string,
      persistedItem: ServiceItem
    ) => {
      saveServiceOverrideLocally(
        persistedItem.id,
        persistedItem,
        persistedItem,
        optimisticId
      );
      setServices((prev) => {
        const next = reconcilePersistedServiceInList(
          prev,
          optimisticId,
          persistedItem
        );
        persistLocalServices(next);
        setBusinesses((bizPrev) =>
          syncStartingPricesWithServices(bizPrev, next)
        );
        return next;
      });
    };

    if (dataMode === 'real') {
      const optimisticId = makeUniqueId('srv');
      const optimisticItem: ServiceItem = {
        ...normalizedItem,
        id: optimisticId,
      };
      // ثبت فوری در استیت محلی و مسدودسازی بازنویسی همگام‌سازی پس‌زمینه تا زمان تایید سرور
      beginServerMutation();
      applyAddLocal(optimisticItem);
      void sharedServiceCreateQueue.enqueue(async () => {
        const attemptCreate = async () =>
          realApiClient.createService(normalizedItem);
        try {
          let res;
          try {
            res = await attemptCreate();
          } catch {
            await new Promise((r) => setTimeout(r, 250));
            res = await attemptCreate();
          }
          const mergedItem: ServiceItem = {
            ...res.item,
            pricingType:
              normalizedItem.pricingType ?? res.item.pricingType ?? 'FIXED',
            maxPriceToman:
              normalizedItem.maxPriceToman ?? res.item.maxPriceToman,
            requiresConsultation:
              normalizedItem.requiresConsultation ??
              res.item.requiresConsultation,
            prepBufferMinutes:
              normalizedItem.prepBufferMinutes ?? res.item.prepBufferMinutes,
            onlineBookingEnabled:
              normalizedItem.onlineBookingEnabled ??
              res.item.onlineBookingEnabled,
            assignedSpecialistIds:
              normalizedItem.assignedSpecialistIds ??
              res.item.assignedSpecialistIds,
            packageIncludes:
              normalizedItem.packageIncludes ?? res.item.packageIncludes,
            addons: normalizedItem.addons ?? res.item.addons,
          };
          applyPersistedServiceReplacement(optimisticId, mergedItem);
          showToast(`خدمت «${mergedItem.title}» ثبت شد.`);
          return;
        } catch {
          // مسیر پشتیبان برای همگام‌سازی خدمت در سرور
          try {
            const syncToken = getSavedSessionToken();
            const syncRes = await fetch('/api/v1/services/sync-item', {
              method: 'POST',
              credentials: 'include',
              headers: {
                'Content-Type': 'application/json',
                ...(syncToken ? { Authorization: `Bearer ${syncToken}` } : {}),
              },
              body: JSON.stringify({
                action: 'create',
                ...optimisticItem,
              }),
            });
            const syncJson = await syncRes.json().catch(() => null);
            if (syncRes.ok && syncJson?.ok) {
              const syncedItem: ServiceItem = {
                ...optimisticItem,
                id:
                  typeof syncJson.id === 'string' && syncJson.id.trim()
                    ? syncJson.id.trim()
                    : optimisticId,
              };
              applyPersistedServiceReplacement(optimisticId, syncedItem);
              showToast(`خدمت «${syncedItem.title}» ثبت شد.`);
              return;
            }
          } catch {
            // handled below with explicit warning toast
          }
          showToast(
            `ذخیره خدمت «${normalizedItem.title}» در سرور با خطا مواجه شد؛ لطفاً اتصال را بررسی کنید و دوباره تلاش کنید.`,
            'danger'
          );
        } finally {
          endServerMutation();
        }
      });
      return true;
    }

    const newItem: ServiceItem = {
      ...normalizedItem,
      id: makeUniqueId('srv'),
    };
    applyAddLocal(newItem);
    showToast(`خدمت «${normalizedItem.title}» به فهرست اضافه شد.`);
    return true;
  };

  const updateService = (id: string, patch: Partial<ServiceItem>) => {
    const applyUpdateLocal = (mergedPatch: Partial<ServiceItem>) => {
      try {
        const rawMeta = window.localStorage.getItem('timeto_service_ext_meta_v1');
        const extMetaMap: Record<string, Partial<ServiceItem>> = rawMeta
          ? JSON.parse(rawMeta)
          : {};
        const prevMeta = extMetaMap[id] || {};
        const cleanPatch = Object.fromEntries(
          Object.entries(mergedPatch).filter(([, v]) => v !== undefined)
        );
        extMetaMap[id] = {
          ...prevMeta,
          ...cleanPatch,
        };
        window.localStorage.setItem(
          'timeto_service_ext_meta_v1',
          JSON.stringify(extMetaMap)
        );
      } catch {
        // ignore
      }

      setServices((prev) => {
        const next = prev.map((s) => {
          if (s.id !== id) return s;
          const nextPricingType =
            mergedPatch.pricingType !== undefined
              ? mergedPatch.pricingType
              : s.pricingType ?? 'FIXED';
          const nextMaxPriceToman =
            nextPricingType === 'RANGE'
              ? mergedPatch.maxPriceToman !== undefined
                ? mergedPatch.maxPriceToman
                : s.maxPriceToman
              : undefined;
          const nextPackageIncludes =
            mergedPatch.packageIncludes !== undefined
              ? mergedPatch.packageIncludes
              : s.packageIncludes;
          const nextAddons =
            mergedPatch.addons !== undefined ? mergedPatch.addons : s.addons;
          return {
            ...s,
            ...mergedPatch,
            pricingType: nextPricingType,
            maxPriceToman: nextMaxPriceToman,
            packageIncludes: nextPackageIncludes,
            addons: nextAddons,
          };
        });
        persistLocalServices(next);
        setBusinesses((bizPrev) =>
          syncStartingPricesWithServices(bizPrev, next)
        );
        return next;
      });
    };

    // اعمال فوری (Optimistic) تغییرات قیمت و حالت قیمت‌گذاری در رابط کاربری و حافظه محلی
    const nextSeq = (serviceMutationSeqRef.current.get(id) ?? 0) + 1;
    serviceMutationSeqRef.current.set(id, nextSeq);
    applyUpdateLocal(patch);

    if (dataMode === 'real') {
      beginServerMutation();
      const prevQueue =
        serviceUpdateQueueMapRef.current.get(id) ?? Promise.resolve();
      const runServiceUpdate = async () => {
        try {
          try {
            const res = await realApiClient.updateService(id, patch);
            // فقط اگر ویرایش جدیدتری برای همین خدمت ثبت نشده باشد پاسخ سرور را اعمال کن
            if (serviceMutationSeqRef.current.get(id) === nextSeq) {
              applyUpdateLocal({
                ...res.item,
                ...(patch.pricingType !== undefined
                  ? { pricingType: patch.pricingType }
                  : {}),
                ...(patch.maxPriceToman !== undefined
                  ? { maxPriceToman: patch.maxPriceToman }
                  : {}),
                ...(patch.requiresConsultation !== undefined
                  ? { requiresConsultation: patch.requiresConsultation }
                  : {}),
                ...(patch.prepBufferMinutes !== undefined
                  ? { prepBufferMinutes: patch.prepBufferMinutes }
                  : {}),
                ...(patch.onlineBookingEnabled !== undefined
                  ? { onlineBookingEnabled: patch.onlineBookingEnabled }
                  : {}),
                ...(patch.assignedSpecialistIds !== undefined
                  ? { assignedSpecialistIds: patch.assignedSpecialistIds }
                  : {}),
                ...('packageIncludes' in patch
                  ? { packageIncludes: patch.packageIncludes }
                  : {}),
                ...('addons' in patch ? { addons: patch.addons } : {}),
              });
            }
            if (serviceMutationSeqRef.current.get(id) === nextSeq) {
              showToast('ویرایش خدمت ذخیره شد.');
            }
            return;
          } catch (primaryErr) {
            const syncToken = getSavedSessionToken();
            const syncRes = await fetch('/api/v1/services/sync-item', {
              method: 'POST',
              credentials: 'include',
              headers: {
                'Content-Type': 'application/json',
                ...(syncToken ? { Authorization: `Bearer ${syncToken}` } : {}),
              },
              body: JSON.stringify({
                action: 'update',
                id,
                ...patch,
              }),
            });
            const syncJson = await syncRes.json().catch(() => null);
            if (syncRes.ok && syncJson?.ok) {
              if (serviceMutationSeqRef.current.get(id) === nextSeq) {
                showToast('ویرایش خدمت ذخیره شد.');
              }
              return;
            }
            const errMsg =
              (syncJson && typeof syncJson.message === 'string' && syncJson.message) ||
              (primaryErr instanceof ApiClientError && primaryErr.message) ||
              'ذخیره تغییرات خدمت در سرور با خطا مواجه شد. لطفاً دوباره تلاش کنید.';
            showToast(errMsg, 'danger');
          }
        } finally {
          endServerMutation();
        }
      };

      const nextQueue = prevQueue.then(runServiceUpdate, runServiceUpdate);
      serviceUpdateQueueMapRef.current.set(
        id,
        nextQueue.catch(() => undefined)
      );
      return;
    }

    showToast('ویرایش خدمت ذخیره شد.');
  };

  const deleteService = (id: string) => {
    const deletedSnapshot = services.find((s) => s.id === id);
    const applyDeleteLocal = () => {
      try {
        const rawDeleted =
          window.localStorage.getItem('timeto_deleted_service_ids_v1') || '[]';
        const deletedList: string[] = JSON.parse(rawDeleted);
        if (!deletedList.includes(id)) {
          deletedList.push(id);
          window.localStorage.setItem(
            'timeto_deleted_service_ids_v1',
            JSON.stringify(deletedList)
          );
        }
      } catch {
        // ignore
      }
      setServices((prev) => {
        const next = prev.filter((s) => s.id !== id);
        persistLocalServices(next);
        setBusinesses((bizPrev) =>
          syncStartingPricesWithServices(bizPrev, next)
        );
        return next;
      });
    };

    applyDeleteLocal();

    if (dataMode === 'real') {
      beginServerMutation();
      const prevQueue =
        serviceUpdateQueueMapRef.current.get(id) ?? Promise.resolve();
      const runServiceDelete = async () => {
        try {
          try {
            await realApiClient.deleteService(id);
            showToast('خدمت انتخاب‌شده حذف شد.', 'warning');
            return;
          } catch (primaryErr) {
            const syncToken = getSavedSessionToken();
            const syncRes = await fetch('/api/v1/services/sync-item', {
              method: 'POST',
              credentials: 'include',
              headers: {
                'Content-Type': 'application/json',
                ...(syncToken ? { Authorization: `Bearer ${syncToken}` } : {}),
              },
              body: JSON.stringify({
                action: 'delete',
                id,
              }),
            });
            const syncJson = await syncRes.json().catch(() => null);
            if (syncRes.ok && syncJson?.ok) {
              showToast('خدمت انتخاب‌شده حذف شد.', 'warning');
              return;
            }
            if (deletedSnapshot) {
              setServices((prev) =>
                prev.some((s) => s.id === deletedSnapshot.id)
                  ? prev
                  : [deletedSnapshot, ...prev]
              );
            }
            const errMsg =
              (syncJson && typeof syncJson.message === 'string' && syncJson.message) ||
              (primaryErr instanceof ApiClientError && primaryErr.message) ||
              'حذف خدمت در سرور انجام نشد. لطفاً دوباره تلاش کنید.';
            showToast(errMsg, 'danger');
          }
        } finally {
          endServerMutation();
        }
      };

      const nextQueue = prevQueue.then(runServiceDelete, runServiceDelete);
      serviceUpdateQueueMapRef.current.set(
        id,
        nextQueue.catch(() => undefined)
      );
      return;
    }

    showToast('خدمت انتخاب‌شده از فهرست حذف شد.', 'warning');
  };

  const reorderBusinessServices = (
    businessId: string,
    orderedServiceIds: string[]
  ) => {
    if (!businessId || orderedServiceIds.length === 0) return;
    setServices((prev) => {
      const orderLookup = new Map<string, number>();
      orderedServiceIds.forEach((id, index) => {
        orderLookup.set(id, index + 1);
      });

      try {
        const rawOrder = window.localStorage.getItem('timeto_service_sort_order_v1');
        const savedOrderMap: Record<string, number> = rawOrder
          ? JSON.parse(rawOrder)
          : {};
        orderedServiceIds.forEach((id, index) => {
          savedOrderMap[id] = index + 1;
        });
        window.localStorage.setItem(
          'timeto_service_sort_order_v1',
          JSON.stringify(savedOrderMap)
        );
      } catch {
        // ignore storage errors
      }

      const bizItems: ServiceItem[] = [];
      const otherItems: ServiceItem[] = [];
      prev.forEach((srv, idx) => {
        if (srv.businessId === businessId) {
          bizItems.push({
            ...srv,
            sortOrder: orderLookup.get(srv.id) ?? 5000 + idx,
          });
        } else {
          otherItems.push(srv);
        }
      });

      bizItems.sort((a, b) => (a.sortOrder ?? 9999) - (b.sortOrder ?? 9999));
      const next = [...bizItems, ...otherItems];
      persistLocalServices(next);
      return next;
    });
  };

  const persistLocalSpecialists = (list: SpecialistItem[]) => {
    try {
      window.localStorage.setItem(
        'timeto_local_specialists_v1',
        JSON.stringify(list)
      );
    } catch {
      // ignore
    }
  };

  const addSpecialist = (item: Omit<SpecialistItem, 'id'>) => {
    const fallbackItem: SpecialistItem = {
      ...item,
      id: makeUniqueId('spc'),
    };
    if (dataMode === 'real') {
      // ثبت فوری در استیت محلی و حفاظت در برابر بازنویسی همگام‌سازی پس‌زمینه
      beginServerMutation();
      setSpecialists((prev) => {
        const next = [fallbackItem, ...prev];
        persistLocalSpecialists(next);
        return next;
      });
      void (async () => {
        try {
          let res;
          try {
            res = await realApiClient.createSpecialist(item);
          } catch (firstErr) {
            if (
              firstErr instanceof ApiClientError &&
              firstErr.status >= 400 &&
              firstErr.status < 500
            ) {
              throw firstErr;
            }
            await new Promise((r) => setTimeout(r, 300));
            res = await realApiClient.createSpecialist(item);
          }
          const mergedSpc: SpecialistItem = {
            ...res.item,
            avatarUrl: item.avatarUrl || res.item.avatarUrl,
            customWorkingHours:
              item.customWorkingHours !== undefined
                ? item.customWorkingHours
                : res.item.customWorkingHours,
          };
          setSpecialists((prev) => {
            const withoutOptimistic = prev.filter(
              (sp) => sp.id !== fallbackItem.id && sp.id !== mergedSpc.id
            );
            const next = [mergedSpc, ...withoutOptimistic];
            persistLocalSpecialists(next);
            return next;
          });
          showToast(`متخصص «${res.item.fullName}» در پایگاه داده ثبت شد.`);
        } catch (err) {
          // برگرداندن متخصص آزمایشی در صورت رد شدن درخواست در سرور (مثلاً تکمیل ظرفیت پلن)
          setSpecialists((prev) => {
            const rolledBack = prev.filter((sp) => sp.id !== fallbackItem.id);
            persistLocalSpecialists(rolledBack);
            return rolledBack;
          });
          try {
            if (item.businessId) {
              window.localStorage.removeItem(
                `timeto_biz_ready_v1_${item.businessId}`
              );
            }
          } catch {
            // ignore
          }
          showToast(
            err instanceof ApiClientError && err.message
              ? err.message
              : `ذخیره متخصص «${item.fullName}» در سرور با خطا مواجه شد. لطفاً دوباره تلاش کنید.`,
            'danger'
          );
        } finally {
          endServerMutation();
        }
      })();
      return;
    }

    setSpecialists((prev) => {
      const next = [fallbackItem, ...prev];
      persistLocalSpecialists(next);
      return next;
    });
    showToast(`متخصص «${item.fullName}» به تیم اضافه شد.`);
  };

  const updateSpecialist = (id: string, patch: Partial<SpecialistItem>) => {
    setSpecialists((prev) => {
      const next = prev.map((sp) => (sp.id === id ? { ...sp, ...patch } : sp));
      persistLocalSpecialists(next);
      return next;
    });

    if (dataMode === 'real') {
      beginServerMutation();
      void (async () => {
        try {
          let res;
          try {
            res = await realApiClient.updateSpecialist(id, patch);
          } catch {
            await new Promise((r) => setTimeout(r, 300));
            res = await realApiClient.updateSpecialist(id, patch);
          }
          setSpecialists((prev) => {
            const next = prev.map((sp) =>
              sp.id === id
                ? {
                    ...res.item,
                    specialties:
                      patch.specialties !== undefined
                        ? patch.specialties
                        : res.item.specialties ?? sp.specialties,
                    avatarUrl:
                      patch.avatarUrl !== undefined
                        ? patch.avatarUrl
                        : res.item.avatarUrl ?? sp.avatarUrl,
                    customWorkingHours:
                      patch.customWorkingHours !== undefined
                        ? patch.customWorkingHours
                        : res.item.customWorkingHours ?? sp.customWorkingHours,
                  }
                : sp
            );
            persistLocalSpecialists(next);
            return next;
          });
        } catch (err) {
          showToast(
            err instanceof ApiClientError && err.message
              ? err.message
              : 'ذخیره تغییرات متخصص در سرور با خطا مواجه شد. لطفاً دوباره تلاش کنید.',
            'danger'
          );
        } finally {
          endServerMutation();
        }
      })();
      return;
    }

    showToast('اطلاعات متخصص بروزرسانی شد.');
  };

  const deleteSpecialist = async (id: string): Promise<boolean> => {
    const prevSnapshot = specialists;
    if (dataMode === 'real') {
      beginServerMutation();
      try {
        const res = await realApiClient.deleteSpecialist(id);
        setSpecialists((prev) => {
          const next = prev.filter((sp) => sp.id !== id);
          persistLocalSpecialists(next);
          return next;
        });
        showToast(
          res.archived
            ? 'متخصص از تیم فعال حذف شد (سوابق نوبت‌های قبلی حفظ شدند).'
            : 'متخصص با موفقیت حذف شد.',
          'info'
        );
        return true;
      } catch (err) {
        setSpecialists(prevSnapshot);
        showToast(
          err instanceof ApiClientError && err.message
            ? err.message
            : 'امکان حذف این متخصص وجود ندارد.',
          'danger'
        );
        return false;
      } finally {
        endServerMutation();
      }
    }

    setSpecialists((prev) => {
      const next = prev.filter((sp) => sp.id !== id);
      persistLocalSpecialists(next);
      return next;
    });
    showToast('متخصص با موفقیت حذف شد.', 'info');
    return true;
  };

  // کیف پول مشتریان (شارژ، پرداخت رزرو، بازگشت خودکار بیعانه لغو نوبت و برداشت به کارت/شبا)
  const [allCustomerWalletTxs, setAllCustomerWalletTxs] = useState<
    CustomerWalletTransactionItem[]
  >(() => {
    try {
      const raw = window.localStorage.getItem('timeto_customer_wallet_txs_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  const persistCustomerWalletTxs = (next: CustomerWalletTransactionItem[]) => {
    try {
      window.localStorage.setItem(
        'timeto_customer_wallet_txs_v1',
        JSON.stringify(next)
      );
    } catch {
      // ignore
    }
  };

  const normalizeCustomerPhoneKey = (raw?: string | null): string => {
    const digits = String(raw || '')
      .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
      .replace(/\D/g, '');
    if (digits.length === 10 && digits.startsWith('9')) return `0${digits}`;
    if (digits.length === 12 && digits.startsWith('989'))
      return `0${digits.slice(2)}`;
    return digits;
  };

  const activeCustomerPhone =
    normalizeCustomerPhoneKey(authUser?.phone || bookingDraft.customerPhone) ||
    'guest';

  const customerWalletTransactions = React.useMemo(() => {
    if (!activeCustomerPhone || activeCustomerPhone === 'guest') return [];
    return allCustomerWalletTxs.filter(
      (tx) => normalizeCustomerPhoneKey(tx.customerPhone) === activeCustomerPhone
    );
  }, [allCustomerWalletTxs, activeCustomerPhone]);

  const customerWalletBalanceToman = React.useMemo(() => {
    let bal = 0;
    for (const tx of customerWalletTransactions) {
      if (tx.type === 'TOPUP' || tx.type === 'REFUND_CANCEL') {
        bal += tx.amountToman;
      } else if (
        tx.type === 'BOOKING_PAYMENT' ||
        tx.type === 'WITHDRAWAL_REQUEST'
      ) {
        bal -= tx.amountToman;
      }
    }
    return Math.max(0, bal);
  }, [customerWalletTransactions]);

  const topUpCustomerWallet = (
    amountToman: number,
    trackingCode?: string,
    targetPhone?: string,
    targetName?: string
  ): CustomerWalletTransactionItem => {
    const resolvedPhone =
      normalizeCustomerPhoneKey(targetPhone) || activeCustomerPhone;
    const resolvedName =
      targetName?.trim() ||
      authUser?.fullName ||
      bookingDraft.customerName ||
      'کاربر تایم تو';
    const cleanTracking =
      trackingCode?.trim() ||
      `ZP-${Math.floor(10000000 + Math.random() * 90000000)}`;

    // جلوگیری از ثبت مضاعف یک کد رهگیری یکسان
    const existingTx = allCustomerWalletTxs.find(
      (item) =>
        item.type === 'TOPUP' &&
        item.trackingCode === cleanTracking &&
        normalizeCustomerPhoneKey(item.customerPhone) === resolvedPhone
    );
    if (existingTx) {
      return existingTx;
    }

    const todayJalali = getUpcomingJalaliDays(1)[0]?.dateJalali || 'امروز';
    const tx: CustomerWalletTransactionItem = {
      id: makeUniqueId('cwtx'),
      customerPhone: resolvedPhone,
      customerName: resolvedName,
      type: 'TOPUP',
      amountToman: Math.max(0, Math.round(amountToman)),
      title: 'شارژ کیف پول از درگاه شاپرک',
      description: `افزایش موجودی کیف پول از طریق درگاه بانکی (${resolvedPhone})`,
      trackingCode: cleanTracking,
      createdAtJalali: todayJalali,
      createdAtMs: Date.now(),
    };
    setAllCustomerWalletTxs((prev) => {
      if (
        prev.some(
          (item) =>
            item.type === 'TOPUP' &&
            item.trackingCode === cleanTracking &&
            normalizeCustomerPhoneKey(item.customerPhone) === resolvedPhone
        )
      ) {
        return prev;
      }
      const next = [tx, ...prev];
      persistCustomerWalletTxs(next);
      return next;
    });
    if (dataMode === 'real' && getSavedSessionToken()) {
      void realApiClient
        .recordCustomerWalletTransaction({
          type: 'TOPUP',
          amountToman: tx.amountToman,
          title: tx.title,
          description: tx.description,
          trackingCode: tx.trackingCode,
          customerName: tx.customerName,
          createdAtJalali: tx.createdAtJalali,
        })
        .then((res) => {
          const serverPhone = normalizeCustomerPhoneKey(resolvedPhone);
          if (Array.isArray(res.data?.transactions)) {
            setAllCustomerWalletTxs((prev) => {
              const otherPhoneTxs = prev.filter(
                (item) => normalizeCustomerPhoneKey(item.customerPhone) !== serverPhone
              );
              const next = [...res.data.transactions, ...otherPhoneTxs];
              persistCustomerWalletTxs(next);
              return next;
            });
          }
        })
        .catch(() => {
          // در حالت خطای شبکه نسخه محلی حفظ می‌شود
        });
    }
    showToast(
      `کیف پول شما به مبلغ ${formatPriceToman(amountToman)} با موفقیت شارژ شد ✓`
    );
    return tx;
  };

  const payFromCustomerWallet = (
    amountToman: number,
    title: string,
    description: string
  ): { ok: boolean; trackingCode: string } => {
    const cleanAmt = Math.max(0, Math.round(amountToman));
    if (customerWalletBalanceToman < cleanAmt) {
      showToast(
        'موجودی کیف پول شما برای این پرداخت کافی نیست. لطفاً ابتدا کیف پول را شارژ کنید.',
        'warning'
      );
      return { ok: false, trackingCode: '' };
    }
    const todayJalali = getUpcomingJalaliDays(1)[0]?.dateJalali || 'امروز';
    const code = `WL-${Math.floor(10000000 + Math.random() * 90000000)}`;
    const tx: CustomerWalletTransactionItem = {
      id: makeUniqueId('cwtx'),
      customerPhone: activeCustomerPhone,
      customerName:
        authUser?.fullName || bookingDraft.customerName || 'کاربر تایم تو',
      type: 'BOOKING_PAYMENT',
      amountToman: cleanAmt,
      title,
      description,
      trackingCode: code,
      createdAtJalali: todayJalali,
      createdAtMs: Date.now(),
    };
    setAllCustomerWalletTxs((prev) => {
      const next = [tx, ...prev];
      persistCustomerWalletTxs(next);
      return next;
    });
    if (dataMode === 'real' && getSavedSessionToken()) {
      void realApiClient
        .recordCustomerWalletTransaction({
          type: 'BOOKING_PAYMENT',
          amountToman: tx.amountToman,
          title: tx.title,
          description: tx.description,
          trackingCode: tx.trackingCode,
          customerName: tx.customerName,
          createdAtJalali: tx.createdAtJalali,
        })
        .then((res) => {
          const serverPhone = normalizeCustomerPhoneKey(activeCustomerPhone);
          if (Array.isArray(res.data?.transactions)) {
            setAllCustomerWalletTxs((prev) => {
              const otherPhoneTxs = prev.filter(
                (item) => normalizeCustomerPhoneKey(item.customerPhone) !== serverPhone
              );
              const next = [...res.data.transactions, ...otherPhoneTxs];
              persistCustomerWalletTxs(next);
              return next;
            });
          }
        })
        .catch(() => {
          // ignore
        });
    }
    return { ok: true, trackingCode: code };
  };

  const refundCustomerWallet = (
    amountToman: number,
    title: string,
    description: string,
    trackingCode?: string
  ): CustomerWalletTransactionItem | null => {
    const cleanAmt = Math.max(0, Math.round(amountToman));
    if (cleanAmt <= 0) return null;
    const todayJalali = getUpcomingJalaliDays(1)[0]?.dateJalali || 'امروز';
    const code =
      trackingCode || `RF-${Math.floor(10000000 + Math.random() * 90000000)}`;
    const tx: CustomerWalletTransactionItem = {
      id: makeUniqueId('cwtx'),
      customerPhone: activeCustomerPhone,
      customerName:
        authUser?.fullName || bookingDraft.customerName || 'کاربر تایم تو',
      type: 'REFUND_CANCEL',
      amountToman: cleanAmt,
      title,
      description,
      trackingCode: code,
      createdAtJalali: todayJalali,
      createdAtMs: Date.now(),
    };
    setAllCustomerWalletTxs((prev) => {
      const next = [tx, ...prev];
      persistCustomerWalletTxs(next);
      return next;
    });
    if (dataMode === 'real' && getSavedSessionToken()) {
      void realApiClient
        .recordCustomerWalletTransaction({
          type: 'REFUND_CANCEL',
          amountToman: tx.amountToman,
          title: tx.title,
          description: tx.description,
          trackingCode: tx.trackingCode,
          customerName: tx.customerName,
          createdAtJalali: tx.createdAtJalali,
        })
        .catch(() => undefined);
    }
    return tx;
  };

  const requestCustomerWalletWithdrawal = (
    _amountToman: number,
    _bankCardOrSheba: string
  ): CustomerWalletTransactionItem | null => {
    showToast(
      'اعتبار کیف پول برای رزروهای بعدی در تمام سالن‌های تایم‌تو قابل استفاده است. در موارد خاص برای پیگیری استرداد بانکی با پشتیبانی در ارتباط باشید.',
      'info'
    );
    return null;
  };

  const updateAppointmentStatus = (
    id: string,
    status: AppointmentStatus,
    cancelledByRole?: 'CUSTOMER' | 'BUSINESS_OWNER',
    customRefundAmountToman?: number
  ) => {
    const targetApt = appointments.find((a) => a.id === id);
    const targetBiz = targetApt
      ? businesses.find(
          (b) =>
            b.id === targetApt.businessId ||
            (targetApt.businessSlug && b.slug === targetApt.businessSlug)
        )
      : undefined;

    // محاسبه امن و واقعی بازگشت بیعانه به کیف پول مشتری و سهم جریمه سالن در صورت لغو نوبت
    let refundedAmount = 0;
    let penaltyForSalon = 0;
    let cancelledDepositPaid = 0;
    const cancelDateJalali =
      getUpcomingJalaliDays(1)[0]?.dateJalali ||
      formatMsToJalaliPersian(Date.now());
    const effectiveCancelledByRole: 'CUSTOMER' | 'BUSINESS_OWNER' =
      cancelledByRole || 'CUSTOMER';

    if (
      status === AppointmentStatus.Cancelled &&
      targetApt &&
      targetApt.status !== AppointmentStatus.Cancelled &&
      !targetApt.refundedToWalletToman
    ) {
      const depositPct = normalizeDepositPercent(targetBiz?.depositPercent);
      const aptAtMs = jalaliDateTimeToTimestampMs(
        targetApt.dateJalali,
        targetApt.timeSlot
      );
      const refundPlan = resolveAppointmentCancellationRefund({
        bookingSource: targetApt.bookingSource,
        depositPaidToman: targetApt.depositPaidToman,
        priceToman: targetApt.priceToman,
        depositPercent: depositPct,
        cancelledByRole: effectiveCancelledByRole,
        appointmentAtMs: aptAtMs,
        cancellationDeadlineHours: targetBiz?.cancellationDeadlineHours,
        lateCancellationPenaltyPercent:
          targetBiz?.lateCancellationPenaltyPercent,
        customRefundAmountToman,
      });
      cancelledDepositPaid = refundPlan.actualPaidDepositToman;
      refundedAmount = refundPlan.refundToCustomerWalletToman;
      penaltyForSalon = refundPlan.salonPenaltyCreditToman;
    }

    const applyLocalStatusAndRefund = (persistWalletToServer: boolean) => {
      if (
        status === AppointmentStatus.Cancelled &&
        targetApt &&
        refundedAmount > 0
      ) {
        const rawAptPhone = (
          targetApt.customerPhone ||
          targetApt.customerPhoneMasked ||
          authUser?.phone ||
          'guest'
        )
          .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
          .replace(/\D/g, '');
        const resolvedPhone =
          rawAptPhone.length === 11 ? rawAptPhone : activeCustomerPhone;
        const todayJalali = getUpcomingJalaliDays(1)[0]?.dateJalali || 'امروز';
        const refundTx: CustomerWalletTransactionItem = {
          id: makeUniqueId('cwtx'),
          customerPhone: resolvedPhone,
          customerName:
            targetApt.customerName || authUser?.fullName || 'کاربر تایم تو',
          type: 'REFUND_CANCEL',
          amountToman: refundedAmount,
          title: `بازگشت بیعانه لغو نوبت (${targetApt.businessName})`,
          description: `استرداد بیعانه خدمت «${targetApt.serviceTitle}» کد پیگیری ${targetApt.referenceCode} به اعتبار کیف پول`,
          trackingCode: `RF-${targetApt.referenceCode || Math.floor(10000000 + Math.random() * 90000000)}`,
          createdAtJalali: todayJalali,
          createdAtMs: Date.now(),
        };
        setAllCustomerWalletTxs((prev) => {
          const next = [refundTx, ...prev];
          persistCustomerWalletTxs(next);
          return next;
        });

        if (persistWalletToServer && getSavedSessionToken()) {
          void realApiClient
            .recordCustomerWalletTransaction({
              type: 'REFUND_CANCEL',
              amountToman: refundTx.amountToman,
              title: refundTx.title,
              description: refundTx.description,
              trackingCode: refundTx.trackingCode,
              appointmentReferenceCode: targetApt.referenceCode,
              targetCustomerPhone: resolvedPhone,
              customerName: refundTx.customerName,
              createdAtJalali: refundTx.createdAtJalali,
            })
            .then((res) => {
              const serverPhone = normalizeCustomerPhoneKey(resolvedPhone);
              if (
                serverPhone === activeCustomerPhone &&
                Array.isArray(res.data?.transactions)
              ) {
                setAllCustomerWalletTxs((prev) => {
                  const otherPhoneTxs = prev.filter(
                    (item) =>
                      normalizeCustomerPhoneKey(item.customerPhone) !==
                      serverPhone
                  );
                  const next = [...res.data.transactions, ...otherPhoneTxs];
                  persistCustomerWalletTxs(next);
                  return next;
                });
              }
            })
            .catch(() => {
              // ignore
            });
        }

        if (targetBiz && (targetBiz.walletBalanceToman ?? 0) > 0) {
          updateBusinessProfile(targetBiz.id, {
            walletBalanceToman: Math.max(
              0,
              (targetBiz.walletBalanceToman ?? 0) - refundedAmount
            ),
          });
        }
      }

      setAppointments((prev) => {
        const next = prev.map((a) =>
          a.id === id
            ? {
                ...a,
                status,
                refundedToWalletToman:
                  status === AppointmentStatus.Cancelled
                    ? refundedAmount > 0
                      ? refundedAmount
                      : a.refundedToWalletToman
                    : a.refundedToWalletToman,
                cancellationPenaltyToman:
                  status === AppointmentStatus.Cancelled
                    ? penaltyForSalon
                    : a.cancellationPenaltyToman,
                cancelledByRole:
                  status === AppointmentStatus.Cancelled
                    ? effectiveCancelledByRole
                    : a.cancelledByRole,
                cancelledAtJalali:
                  status === AppointmentStatus.Cancelled
                    ? cancelDateJalali
                    : a.cancelledAtJalali,
              }
            : a
        );
        persistSavedAppointments(next);
        return next;
      });

      if (
        targetApt &&
        (status === AppointmentStatus.Confirmed ||
          status === AppointmentStatus.Cancelled)
      ) {
        const smsText =
          status === AppointmentStatus.Confirmed
            ? `${targetApt.customerName} عزیز، نوبت شما برای «${targetApt.serviceTitle}» در ${targetApt.businessName} در تاریخ ${targetApt.dateJalali} ساعت ${targetApt.timeSlot} توسط مدیریت سالن تایید نهایی شد.`
            : `${targetApt.customerName} عزیز، نوبت شما در ${targetApt.businessName} (${targetApt.dateJalali} ساعت ${targetApt.timeSlot}) لغو شد${refundedAmount > 0 ? ' و بیعانه پرداختی به کیف پول شما بازگشت داده شد.' : '.'}`;
        const newLog: SmsMessageLogItem = {
          id: `sms-status-${Date.now()}`,
          businessId: targetApt.businessId || 'biz-real-ayra',
          businessName: targetApt.businessName || 'سالن زیبایی',
          recipientsCount: 1,
          recipientPhones: [
            targetApt.customerPhone || targetApt.customerPhoneMasked,
          ],
          messageText: smsText,
          templateTitle:
            status === AppointmentStatus.Confirmed
              ? 'تایید نهایی نوبت توسط سالن'
              : 'لغو نوبت و بازگشت بیعانه',
          createdAtJalali: `${targetApt.dateJalali} - اکنون`,
          status: 'SENT',
        };
        setSmsLogs((prev) => {
          const next = [newLog, ...prev];
          try {
            window.localStorage.setItem(
              'timeto_sms_logs_v1',
              JSON.stringify(next)
            );
          } catch {
            // ignore
          }
          return next;
        });
      }
    };

    const notifyToken = getSavedSessionToken();
    const resolvedOwnerPhoneForMeta =
      targetBiz?.ownerPhone || targetBiz?.phoneDisplay || undefined;

    if (dataMode === 'real') {
      void realApiClient
        .updateAppointmentStatus(id, status, undefined, {
          ...(status === AppointmentStatus.Cancelled
            ? {
                depositPaidToman:
                  cancelledDepositPaid > 0
                    ? cancelledDepositPaid
                    : targetApt?.depositPaidToman,
                refundedToWalletToman: refundedAmount,
                cancellationPenaltyToman: penaltyForSalon,
                cancelledByRole: effectiveCancelledByRole,
                cancelledAtJalali: cancelDateJalali,
              }
            : {}),
          ...(targetApt
            ? {
                ownerPhone: resolvedOwnerPhoneForMeta,
                customerName: targetApt.customerName,
                customerPhone:
                  targetApt.customerPhone || targetApt.customerPhoneMasked,
                businessName: targetApt.businessName,
                serviceTitle: targetApt.serviceTitle,
                dateJalali: targetApt.dateJalali,
                timeSlot: targetApt.timeSlot,
              }
            : {}),
        })
        .then(() => {
          applyLocalStatusAndRefund(true);
          showToast(
            status === AppointmentStatus.Cancelled && refundedAmount > 0
              ? `نوبت لغو شد، پیامک اطلاع‌رسانی ارسال گردید و مبلغ ${formatPriceToman(refundedAmount)} بابت بازگشت بیعانه فوراً به کیف پول مشتری واریز شد ✓`
              : status === AppointmentStatus.Cancelled
                ? 'نوبت با موفقیت لغو شد و پیامک اطلاع‌رسانی ارسال گردید ✓'
                : status === AppointmentStatus.Confirmed
                  ? 'نوبت با موفقیت تایید شد و پیامک تایید نوبت برای مشتری ارسال گردید ✓'
                  : 'وضعیت نوبت بروزرسانی شد.'
          );
        })
        .catch(async (err) => {
          if (
            targetApt &&
            notifyToken &&
            err instanceof ApiClientError &&
            err.errorCode === 'APPOINTMENT_NOT_FOUND'
          ) {
            try {
              const notifyRes = await fetch('/api/v1/appointments/notify-status', {
                method: 'POST',
                credentials: 'include',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${notifyToken}`,
                },
                body: JSON.stringify({
                  appointmentId: id,
                  status,
                  customerName: targetApt.customerName,
                  customerPhone:
                    targetApt.customerPhone || targetApt.customerPhoneMasked,
                  businessName: targetApt.businessName,
                  serviceTitle: targetApt.serviceTitle,
                  dateJalali: targetApt.dateJalali,
                  timeSlot: targetApt.timeSlot,
                }),
              });
              if (notifyRes.ok) {
                applyLocalStatusAndRefund(false);
                showToast(
                  status === AppointmentStatus.Confirmed
                    ? 'نوبت با موفقیت تایید شد و پیامک تایید برای مشتری ارسال گردید ✓'
                    : 'وضعیت نوبت بروزرسانی شد.'
                );
                return;
              }
            } catch {
              // fall through
            }
          }
          showToast(
            err instanceof Error
              ? err.message
              : 'بروزرسانی وضعیت نوبت در سرور با خطا مواجه شد.',
            'warning'
          );
        });
      return;
    }

    applyLocalStatusAndRefund(false);
    if (
      targetApt &&
      status === AppointmentStatus.Cancelled &&
      effectiveCancelledByRole !== 'BUSINESS_OWNER'
    ) {
      dispatchBusinessPushNotification({
        businessId: targetApt.businessId,
        event: 'CANCELLED',
        title: `لغو نوبت توسط ${targetApt.customerName}`,
        body: `${targetApt.serviceTitle} · ${targetApt.dateJalali} ساعت ${targetApt.timeSlot}`,
        tag: `timeto-cancel-${targetApt.id}`,
      });
    }

    showToast(
      status === AppointmentStatus.Cancelled && refundedAmount > 0
        ? `نوبت لغو شد، پیامک اطلاع‌رسانی برای مشتری ارسال گردید و مبلغ ${formatPriceToman(refundedAmount)} بابت بازگشت بیعانه فوراً به کیف پول مشتری واریز شد ✓`
        : status === AppointmentStatus.Cancelled
          ? 'نوبت لغو شد.'
          : status === AppointmentStatus.Confirmed
            ? 'نوبت با موفقیت تایید شد و پیامک تایید نوبت برای مشتری ارسال گردید ✓'
            : 'وضعیت نوبت بروزرسانی شد.'
    );
  };

  const addDailyIncomeLog = (
    input: Omit<DailyIncomeLogItem, 'id' | 'createdAtJalali'>
  ): DailyIncomeLogItem => {
    const todayJalali = getUpcomingJalaliDays(1)[0]?.dateJalali || 'امروز';
    const newItem: DailyIncomeLogItem = {
      ...input,
      id: makeUniqueId('inc'),
      dateJalali: input.dateJalali || todayJalali,
      createdAtJalali: todayJalali,
    };
    setDailyIncomeLogs((prev) => {
      const next = [newItem, ...prev];
      try {
        window.localStorage.setItem(
          'timeto_daily_income_logs_v1',
          JSON.stringify(next)
        );
      } catch {
        // ignore
      }
      return next;
    });
    showToast('دریافتی حضوری با موفقیت در حسابداری و دخل روزانه ثبت شد.');
    return newItem;
  };

  const deleteDailyIncomeLog = (id: string) => {
    setDailyIncomeLogs((prev) => {
      const next = prev.filter((item) => item.id !== id);
      try {
        window.localStorage.setItem(
          'timeto_daily_income_logs_v1',
          JSON.stringify(next)
        );
      } catch {
        // ignore
      }
      return next;
    });
    showToast('ردیف دریافتی حضوری از لیست دخل روزانه حذف شد.', 'info');
  };

  const mergeSampleStoriesList = (
    currentList: BusinessStoryItem[],
    defaults: BusinessStoryItem[]
  ): BusinessStoryItem[] => {
    let deletedIds = new Set<string>();
    try {
      const delRaw = window.localStorage.getItem(
        'timeto_deleted_sample_story_ids_v1'
      );
      if (delRaw) {
        const parsed = JSON.parse(delRaw);
        if (Array.isArray(parsed)) {
          deletedIds = new Set<string>(parsed);
        }
      }
    } catch {
      // ignore
    }
    const byId = new Map<string, BusinessStoryItem>();
    for (const def of defaults) {
      if (def?.id && !deletedIds.has(def.id)) {
        byId.set(def.id, def);
      }
    }
    for (const s of currentList) {
      if (s?.id && !deletedIds.has(s.id)) {
        byId.set(s.id, s);
      }
    }
    return Array.from(byId.values());
  };

  const [businessStories, setBusinessStories] = useState<BusinessStoryItem[]>(
    () => {
      try {
        const raw = window.localStorage.getItem('timeto_business_stories_v1');
        if (raw) {
          const parsed = JSON.parse(raw) as BusinessStoryItem[];
          if (Array.isArray(parsed)) {
            return mergeSampleStoriesList(parsed, SAMPLE_STORIES);
          }
        }
      } catch {
        // ignore
      }
      return mergeSampleStoriesList([], SAMPLE_STORIES);
    }
  );

  const addBusinessStory = (
    input: Omit<BusinessStoryItem, 'id' | 'createdAtJalali' | 'createdAtMs'>
  ): BusinessStoryItem => {
    const firstDay = getUpcomingJalaliDays(1)[0];
    const todayJalali = firstDay?.dateJalali || firstDay?.date || 'امروز';
    const newStory: BusinessStoryItem = {
      ...input,
      id: makeUniqueId('story'),
      createdAtJalali: todayJalali,
      createdAtMs: Date.now(),
    };
    setBusinessStories((prev) => {
      const next = [newStory, ...prev];
      try {
        window.localStorage.setItem(
          'timeto_business_stories_v1',
          JSON.stringify(next)
        );
      } catch {
        // ignore
      }
      return next;
    });
    showToast('استوری / هایلایت ویژه شما در بالای پروفایل سالن منتشر شد ✓');
    return newStory;
  };

  const deleteBusinessStory = (id: string) => {
    if (SAMPLE_STORIES.some((s) => s.id === id)) {
      try {
        const delRaw = window.localStorage.getItem(
          'timeto_deleted_sample_story_ids_v1'
        );
        const prevDeleted: string[] = delRaw ? JSON.parse(delRaw) : [];
        if (!prevDeleted.includes(id)) {
          window.localStorage.setItem(
            'timeto_deleted_sample_story_ids_v1',
            JSON.stringify([...prevDeleted, id])
          );
        }
      } catch {
        // ignore
      }
    }
    setBusinessStories((prev) => {
      const next = prev.filter((s) => s.id !== id);
      try {
        window.localStorage.setItem(
          'timeto_business_stories_v1',
          JSON.stringify(next)
        );
      } catch {
        // ignore
      }
      return next;
    });
    showToast('استوری از پروفایل سالن حذف شد.', 'info');
  };

  const mergeSampleWorkshopsList = (
    currentList: BusinessWorkshopItem[],
    defaults: BusinessWorkshopItem[]
  ): BusinessWorkshopItem[] => {
    let deletedIds = new Set<string>();
    try {
      const delRaw = window.localStorage.getItem(
        'timeto_deleted_sample_workshop_ids_v1'
      );
      if (delRaw) {
        const parsed = JSON.parse(delRaw);
        if (Array.isArray(parsed)) {
          deletedIds = new Set<string>(parsed);
        }
      }
    } catch {
      // ignore
    }
    const byId = new Map<string, BusinessWorkshopItem>();
    for (const def of defaults) {
      if (def?.id && !deletedIds.has(def.id)) {
        byId.set(def.id, def);
      }
    }
    for (const w of currentList) {
      if (w?.id) {
        byId.set(w.id, w);
      }
    }
    return Array.from(byId.values());
  };

  const [workshops, setWorkshops] = useState<BusinessWorkshopItem[]>(() => {
    try {
      const raw = window.localStorage.getItem('timeto_business_workshops_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as BusinessWorkshopItem[];
        if (Array.isArray(parsed)) {
          return mergeSampleWorkshopsList(parsed, SAMPLE_WORKSHOPS);
        }
      }
    } catch {
      // ignore
    }
    return mergeSampleWorkshopsList([], SAMPLE_WORKSHOPS);
  });

  const [workshopRegistrations, setWorkshopRegistrations] = useState<
    WorkshopRegistrationItem[]
  >(() => {
    try {
      const raw = window.localStorage.getItem(
        'timeto_workshop_registrations_v1'
      );
      if (raw) {
        const parsed = JSON.parse(raw) as WorkshopRegistrationItem[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  const unlockWorkshopsAddon = (businessId: string, durationDays = 30) => {
    const expiresAtMs = Date.now() + Math.max(1, durationDays) * 86400000;
    void updateBusinessProfile(
      businessId,
      {
        workshopsAddonUnlocked: true,
        workshopsAddonExpiresAtMs: expiresAtMs,
      },
      { silentToast: true }
    );
    showToast(
      'افزونه «دوره‌ها و ورکشاپ‌های آموزشی» با موفقیت فعال شد ✓ اکنون می‌توانید اولین دوره خود را بسازید.'
    );
  };

  const persistWorkshopsLocal = (next: BusinessWorkshopItem[]) => {
    try {
      window.localStorage.setItem(
        'timeto_business_workshops_v1',
        JSON.stringify(next)
      );
    } catch {
      // ignore
    }
  };

  const persistWorkshopRegistrationsLocal = (
    next: WorkshopRegistrationItem[]
  ) => {
    try {
      window.localStorage.setItem(
        'timeto_workshop_registrations_v1',
        JSON.stringify(next)
      );
    } catch {
      // ignore
    }
  };

  const addBusinessWorkshop = (
    input: Omit<BusinessWorkshopItem, 'id' | 'createdAtJalali' | 'createdAtMs'>
  ): BusinessWorkshopItem => {
    const firstDay = getUpcomingJalaliDays(1)[0];
    const todayJalali = firstDay?.dateJalali || firstDay?.date || 'امروز';
    const created: BusinessWorkshopItem = {
      ...input,
      id: makeUniqueId('ws'),
      createdAtJalali: todayJalali,
      createdAtMs: Date.now(),
    };
    setWorkshops((prev) => {
      const next = [created, ...prev];
      persistWorkshopsLocal(next);
      return next;
    });
    if (dataMode === 'real') {
      void realApiClient
        .upsertWorkshop(created)
        .then((res) => {
          if (res?.item) {
            setWorkshops((prev) => {
              const next = prev.map((w) => (w.id === created.id ? res.item : w));
              persistWorkshopsLocal(next);
              return next;
            });
          }
        })
        .catch(() => undefined);
    }
    showToast(`دوره «${created.title}» با موفقیت ثبت شد ✓`);
    return created;
  };

  const updateBusinessWorkshop = (
    id: string,
    patch: Partial<BusinessWorkshopItem>
  ) => {
    let updatedSnapshot: BusinessWorkshopItem | null = null;
    setWorkshops((prev) => {
      const next = prev.map((w) => {
        if (w.id !== id) return w;
        updatedSnapshot = { ...w, ...patch };
        return updatedSnapshot;
      });
      persistWorkshopsLocal(next);
      return next;
    });
    if (dataMode === 'real' && updatedSnapshot) {
      void realApiClient
        .upsertWorkshop(updatedSnapshot)
        .then((res) => {
          if (res?.item) {
            setWorkshops((prev) => {
              const next = prev.map((w) => (w.id === id ? res.item : w));
              persistWorkshopsLocal(next);
              return next;
            });
          }
        })
        .catch(() => undefined);
    }
  };

  const deleteBusinessWorkshop = (id: string) => {
    if (SAMPLE_WORKSHOPS.some((w) => w.id === id)) {
      try {
        const delRaw = window.localStorage.getItem(
          'timeto_deleted_sample_workshop_ids_v1'
        );
        const existing: string[] = delRaw ? JSON.parse(delRaw) : [];
        if (!existing.includes(id)) {
          window.localStorage.setItem(
            'timeto_deleted_sample_workshop_ids_v1',
            JSON.stringify([...existing, id])
          );
        }
      } catch {
        // ignore
      }
    }
    setWorkshops((prev) => {
      const next = prev.filter((w) => w.id !== id);
      persistWorkshopsLocal(next);
      return next;
    });
    if (dataMode === 'real') {
      void realApiClient.deleteWorkshop(id).catch(() => undefined);
    }
    showToast('دوره آموزشی حذف شد.', 'info');
  };

  const registerForWorkshop = (input: {
    workshopId: string;
    attendeeName: string;
    attendeePhone: string;
    paymentStatus: 'FREE' | 'PAID' | 'DEPOSIT_PAID';
    amountPaidToman: number;
    trackingCode?: string;
    notes?: string;
  }): WorkshopRegistrationItem | null => {
    const targetWorkshop = workshops.find((w) => w.id === input.workshopId);
    if (!targetWorkshop) return null;
    const currentRegs = workshopRegistrations.filter(
      (r) => r.workshopId === targetWorkshop.id
    );
    if (currentRegs.length >= Math.max(1, targetWorkshop.capacity)) {
      showToast('متاسفانه ظرفیت این دوره تکمیل شده است.', 'warning');
      return null;
    }
    const firstDay = getUpcomingJalaliDays(1)[0];
    const todayJalali = firstDay?.dateJalali || firstDay?.date || getTodayJalaliString();
    const installments = buildWorkshopInstallmentSchedule({
      workshop: targetWorkshop,
      initialPaymentStatus: input.paymentStatus,
      amountPaidToman: Math.max(0, Math.round(input.amountPaidToman || 0)),
      registeredAtJalali: todayJalali,
      trackingCode: input.trackingCode,
      nowMs: Date.now(),
    });
    const createdReg: WorkshopRegistrationItem = {
      id: makeUniqueId('wreg'),
      workshopId: targetWorkshop.id,
      businessId: targetWorkshop.businessId,
      attendeeName: input.attendeeName.trim(),
      attendeePhone:
        normalizeIranMobile(input.attendeePhone) || input.attendeePhone.trim(),
      paymentStatus: input.paymentStatus,
      amountPaidToman: Math.max(0, Math.round(input.amountPaidToman || 0)),
      trackingCode: input.trackingCode,
      attended: false,
      notes: input.notes?.trim() || undefined,
      registeredAtJalali: todayJalali,
      registeredAtMs: Date.now(),
      installments,
      completedLessonIds: [],
      checkedToolIds: [],
      homeworkSubmissions: [],
      welcomeSmsSent: targetWorkshop.academyConfig?.autoWelcomeSmsEnabled !== false,
    };
    setWorkshopRegistrations((prev) => {
      const next = [createdReg, ...prev];
      persistWorkshopRegistrationsLocal(next);
      return next;
    });
    if (dataMode === 'real' && input.paymentStatus === 'FREE') {
      void realApiClient
        .registerFreeWorkshop(targetWorkshop.id, {
          attendeeName: createdReg.attendeeName,
          attendeePhone: createdReg.attendeePhone,
          note: createdReg.notes,
        })
        .then((res) => {
          if (res?.registration) {
            setWorkshopRegistrations((prev) => {
              const next = prev.map((r) =>
                r.id === createdReg.id ? res.registration : r
              );
              persistWorkshopRegistrationsLocal(next);
              return next;
            });
          }
        })
        .catch(() => undefined);
    }
    showToast(`ثبت‌نام شما در «${targetWorkshop.title}» با موفقیت انجام شد ✓`);
    return createdReg;
  };

  const toggleWorkshopRegistrationAttended = (registrationId: string) => {
    let nextAttended = false;
    setWorkshopRegistrations((prev) => {
      const next = prev.map((r) => {
        if (r.id !== registrationId) return r;
        nextAttended = !r.attended;
        return { ...r, attended: nextAttended };
      });
      persistWorkshopRegistrationsLocal(next);
      return next;
    });
    if (dataMode === 'real') {
      void realApiClient
        .updateWorkshopRegistrationAdmin(registrationId, {
          attended: nextAttended,
        })
        .catch(() => undefined);
    }
  };

  const issueWorkshopCertificate = (registrationId: string) => {
    setWorkshopRegistrations((prev) => {
      const next = prev.map((r) => {
        if (r.id !== registrationId) return r;
        const alreadyIssued = Boolean(r.certificateIssued);
        const code =
          r.certificateCode ||
          `TT-CERT-${String(r.id).replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase() || '2026'}`;
        return {
          ...r,
          attended: alreadyIssued ? r.attended : true,
          certificateIssued: !alreadyIssued,
          certificateCode: !alreadyIssued ? code : r.certificateCode,
        };
      });
      persistWorkshopRegistrationsLocal(next);
      return next;
    });
    const target = workshopRegistrations.find((r) => r.id === registrationId);
    if (target?.certificateIssued) {
      showToast('وضعیت گواهی پایان دوره هنرجو لغو شد.', 'info');
    } else {
      showToast('گواهی پایان دوره با کد اختصاصی برای هنرجو صادر شد ✓');
    }
  };

  const updateWorkshopAcademyConfig = async (
    workshopId: string,
    academyConfig: WorkshopAcademyConfig
  ): Promise<boolean> => {
    let targetWs: BusinessWorkshopItem | null = null;
    setWorkshops((prev) => {
      const next = prev.map((w) => {
        if (w.id !== workshopId) return w;
        targetWs = { ...w, academyConfig };
        return targetWs;
      });
      persistWorkshopsLocal(next);
      return next;
    });
    if (dataMode === 'real' && targetWs) {
      try {
        const res = await realApiClient.upsertWorkshop(targetWs);
        if (res?.item) {
          setWorkshops((prev) => {
            const next = prev.map((w) => (w.id === workshopId ? res.item : w));
            persistWorkshopsLocal(next);
            return next;
          });
        }
      } catch {
        showToast('خطا در ذخیره تنظیمات دوره در سرور', 'warning');
        return false;
      }
    }
    showToast('محتوا و تنظیمات کلاس دوره با موفقیت ذخیره شد ✓');
    return true;
  };

  const toggleWorkshopStudentLessonDone = async (
    registrationId: string,
    lessonId: string
  ): Promise<void> => {
    setWorkshopRegistrations((prev) => {
      const next = prev.map((r) => {
        if (r.id !== registrationId) return r;
        const list = r.completedLessonIds || [];
        const nextIds = list.includes(lessonId)
          ? list.filter((x) => x !== lessonId)
          : [...list, lessonId];
        return { ...r, completedLessonIds: nextIds };
      });
      persistWorkshopRegistrationsLocal(next);
      return next;
    });
    if (dataMode === 'real') {
      try {
        const res = await realApiClient.toggleWorkshopStudentProgress(
          registrationId,
          'LESSON',
          lessonId
        );
        if (res?.registration) {
          setWorkshopRegistrations((prev) => {
            const next = prev.map((r) =>
              r.id === registrationId ? res.registration : r
            );
            persistWorkshopRegistrationsLocal(next);
            return next;
          });
        }
      } catch {
        // ignore optimistic fallback
      }
    }
  };

  const toggleWorkshopStudentToolChecked = async (
    registrationId: string,
    toolId: string
  ): Promise<void> => {
    setWorkshopRegistrations((prev) => {
      const next = prev.map((r) => {
        if (r.id !== registrationId) return r;
        const list = r.checkedToolIds || [];
        const nextIds = list.includes(toolId)
          ? list.filter((x) => x !== toolId)
          : [...list, toolId];
        return { ...r, checkedToolIds: nextIds };
      });
      persistWorkshopRegistrationsLocal(next);
      return next;
    });
    if (dataMode === 'real') {
      try {
        const res = await realApiClient.toggleWorkshopStudentProgress(
          registrationId,
          'TOOL',
          toolId
        );
        if (res?.registration) {
          setWorkshopRegistrations((prev) => {
            const next = prev.map((r) =>
              r.id === registrationId ? res.registration : r
            );
            persistWorkshopRegistrationsLocal(next);
            return next;
          });
        }
      } catch {
        // ignore
      }
    }
  };

  const submitWorkshopHomework = async (
    registrationId: string,
    input: {
      lessonId?: string;
      lessonTitle?: string;
      note: string;
      imageUrl?: string;
    }
  ): Promise<WorkshopRegistrationItem | null> => {
    const cleanImg = sanitizeCourseMediaUrl(input.imageUrl) || undefined;
    const submission: WorkshopHomeworkSubmission = {
      id: makeUniqueId('hw'),
      lessonId: input.lessonId,
      lessonTitle: input.lessonTitle,
      note: input.note.trim(),
      imageUrl: cleanImg,
      submittedAtJalali: getTodayJalaliString(),
      submittedAtMs: Date.now(),
      status: 'PENDING_REVIEW',
    };
    let updatedReg: WorkshopRegistrationItem | null = null;
    if (dataMode === 'real') {
      try {
        const res = await realApiClient.submitWorkshopHomework(registrationId, {
          ...input,
          imageUrl: cleanImg,
        });
        if (res?.registration) {
          updatedReg = res.registration;
          setWorkshopRegistrations((prev) => {
            const next = prev.map((r) =>
              r.id === registrationId ? res.registration : r
            );
            persistWorkshopRegistrationsLocal(next);
            return next;
          });
          showToast('تمرین شما با موفقیت برای مدرس ارسال شد ✓');
          return updatedReg;
        }
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'خطا در ارسال تمرین',
          'warning'
        );
        return null;
      }
    }
    setWorkshopRegistrations((prev) => {
      const next = prev.map((r) => {
        if (r.id !== registrationId) return r;
        updatedReg = {
          ...r,
          homeworkSubmissions: [submission, ...(r.homeworkSubmissions || [])],
        };
        return updatedReg;
      });
      persistWorkshopRegistrationsLocal(next);
      return next;
    });
    showToast('تمرین شما با موفقیت برای مدرس ارسال شد ✓');
    return updatedReg;
  };

  const reviewWorkshopHomework = async (
    registrationId: string,
    homeworkId: string,
    input: { status: 'APPROVED' | 'NEEDS_REVISION'; feedback?: string }
  ): Promise<void> => {
    setWorkshopRegistrations((prev) => {
      const next = prev.map((r) => {
        if (r.id !== registrationId) return r;
        return {
          ...r,
          homeworkSubmissions: (r.homeworkSubmissions || []).map((hw) =>
            hw.id === homeworkId
              ? {
                  ...hw,
                  status: input.status,
                  instructorFeedback: input.feedback?.trim() || undefined,
                  reviewedAtMs: Date.now(),
                }
              : hw
          ),
        };
      });
      persistWorkshopRegistrationsLocal(next);
      return next;
    });
    if (dataMode === 'real') {
      try {
        const res = await realApiClient.reviewWorkshopHomework(
          registrationId,
          homeworkId,
          input
        );
        if (res?.registration) {
          setWorkshopRegistrations((prev) => {
            const next = prev.map((r) =>
              r.id === registrationId ? res.registration : r
            );
            persistWorkshopRegistrationsLocal(next);
            return next;
          });
        }
      } catch {
        showToast('خطا در ثبت بازخورد تمرین در سرور', 'warning');
      }
    }
    showToast(
      input.status === 'APPROVED'
        ? 'تمرین هنرجو تایید شد ✓'
        : 'درخواست اصلاح تمرین برای هنرجو ثبت شد.'
    );
  };

  const askWorkshopLessonQuestion = async (
    registrationId: string,
    input: {
      lessonId: string;
      lessonTitle?: string;
      questionText: string;
    }
  ): Promise<BusinessWorkshopItem | null> => {
    const cleanText = input.questionText.trim();
    if (cleanText.length < 3) {
      showToast('لطفاً سوال خود را کامل بنویسید.', 'warning');
      return null;
    }
    const targetReg = workshopRegistrations.find((r) => r.id === registrationId);
    if (!targetReg) return null;

    if (dataMode === 'real') {
      try {
        const res = await realApiClient.askWorkshopLessonQuestion(
          registrationId,
          {
            lessonId: input.lessonId,
            lessonTitle: input.lessonTitle,
            questionText: cleanText,
          }
        );
        if (res?.workshop) {
          setWorkshops((prev) => {
            const next = prev.map((w) =>
              w.id === res.workshop.id ? res.workshop : w
            );
            persistWorkshopsLocal(next);
            return next;
          });
          showToast('سوال شما در بخش پرسش و پاسخ این جلسه ثبت شد ✓');
          return res.workshop;
        }
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'خطا در ثبت سوال جلسه',
          'warning'
        );
        return null;
      }
    }

    const cleanPhone = String(targetReg.attendeePhone || '');
    const maskedPhone =
      cleanPhone.length >= 8
        ? `${cleanPhone.slice(0, 4)}***${cleanPhone.slice(-4)}`
        : undefined;
    const newQ: WorkshopLessonQuestion = {
      id: makeUniqueId('lq'),
      lessonId: input.lessonId,
      lessonTitle: input.lessonTitle,
      registrationId,
      studentName: targetReg.attendeeName || authUser?.fullName || 'هنرجو',
      studentPhoneMasked: maskedPhone,
      questionText: cleanText,
      createdAtJalali: getTodayJalaliString(),
      createdAtMs: Date.now(),
    };
    let updatedWs: BusinessWorkshopItem | null = null;
    setWorkshops((prev) => {
      const next = prev.map((w) => {
        if (w.id !== targetReg.workshopId) return w;
        const baseCfg: WorkshopAcademyConfig = w.academyConfig || {
          modules: [],
          announcements: [],
        };
        updatedWs = {
          ...w,
          academyConfig: {
            ...baseCfg,
            lessonQuestions: [newQ, ...(baseCfg.lessonQuestions || [])],
          },
        };
        return updatedWs;
      });
      persistWorkshopsLocal(next);
      return next;
    });
    showToast('سوال شما در بخش پرسش و پاسخ این جلسه ثبت شد ✓');
    return updatedWs;
  };

  const answerWorkshopLessonQuestion = async (
    workshopId: string,
    questionId: string,
    answerText: string
  ): Promise<BusinessWorkshopItem | null> => {
    const cleanAnswer = answerText.trim();
    if (cleanAnswer.length < 2) {
      showToast('پاسخ مدرس نمی‌تواند خالی باشد.', 'warning');
      return null;
    }

    if (dataMode === 'real') {
      try {
        const res = await realApiClient.answerWorkshopLessonQuestion(
          workshopId,
          questionId,
          { answerText: cleanAnswer }
        );
        if (res?.workshop) {
          setWorkshops((prev) => {
            const next = prev.map((w) =>
              w.id === res.workshop.id ? res.workshop : w
            );
            persistWorkshopsLocal(next);
            return next;
          });
          showToast('پاسخ شما برای هنرجو ثبت شد ✓');
          return res.workshop;
        }
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'خطا در ثبت پاسخ سوال',
          'warning'
        );
        return null;
      }
    }

    let updatedWs: BusinessWorkshopItem | null = null;
    setWorkshops((prev) => {
      const next = prev.map((w) => {
        if (w.id !== workshopId) return w;
        const baseCfg: WorkshopAcademyConfig = w.academyConfig || {
          modules: [],
          announcements: [],
        };
        updatedWs = {
          ...w,
          academyConfig: {
            ...baseCfg,
            lessonQuestions: (baseCfg.lessonQuestions || []).map((q) =>
              q.id === questionId
                ? {
                    ...q,
                    answerText: cleanAnswer,
                    answeredAtJalali: getTodayJalaliString(),
                    answeredAtMs: Date.now(),
                    answeredByName: w.instructorName || authUser?.fullName || 'مدرس دوره',
                  }
                : q
            ),
          },
        };
        return updatedWs;
      });
      persistWorkshopsLocal(next);
      return next;
    });
    showToast('پاسخ شما برای هنرجو ثبت شد ✓');
    return updatedWs;
  };

  const payWorkshopInstallment = async (
    registrationId: string,
    installmentNumber?: number,
    trackingCode?: string
  ): Promise<WorkshopRegistrationItem | null> => {
    let updated: WorkshopRegistrationItem | null = null;
    setWorkshopRegistrations((prev) => {
      const next = prev.map((r) => {
        if (r.id !== registrationId) return r;
        const ws = workshops.find((w) => w.id === r.workshopId);
        const schedule =
          r.installments && r.installments.length > 0
            ? r.installments
            : ws
              ? buildWorkshopInstallmentSchedule({
                  workshop: ws,
                  initialPaymentStatus: r.paymentStatus,
                  amountPaidToman: r.amountPaidToman,
                  registeredAtJalali: r.registeredAtJalali,
                  trackingCode: r.trackingCode,
                  nowMs: r.registeredAtMs,
                })
              : [];
        const targetInst =
          typeof installmentNumber === 'number'
            ? schedule.find((i) => i.installmentNumber === installmentNumber)
            : schedule.find(
                (i) => i.status === 'OVERDUE' || i.status === 'PENDING'
              );
        if (!targetInst) return r;
        const nextSchedule = schedule.map((i) =>
          i.installmentNumber === targetInst.installmentNumber
            ? {
                ...i,
                status: 'PAID' as const,
                paidAtMs: Date.now(),
                trackingCode: trackingCode || `INST-${Date.now().toString().slice(-6)}`,
              }
            : i
        );
        const paidTotal = nextSchedule
          .filter((i) => i.status === 'PAID' || i.status === 'WAIVED')
          .reduce((s, i) => s + (i.amountToman || 0), 0);
        const allPaid = nextSchedule.every(
          (i) => i.status === 'PAID' || i.status === 'WAIVED'
        );
        updated = {
          ...r,
          installments: nextSchedule,
          amountPaidToman: Math.max(r.amountPaidToman, paidTotal),
          paymentStatus: allPaid ? 'PAID' : 'DEPOSIT_PAID',
        };
        return updated;
      });
      persistWorkshopRegistrationsLocal(next);
      return next;
    });
    showToast('پرداخت قسط با موفقیت ثبت شد و دسترسی کلاس باز است ✓');
    return updated;
  };

  const updateWorkshopRegistrationAdmin = async (
    registrationId: string,
    patch: {
      manualAccessOverride?: boolean;
      resetDeviceLock?: boolean;
      spotPlayerLicenseKey?: string;
      attended?: boolean;
      markInstallmentPaidNumber?: number;
    }
  ): Promise<WorkshopRegistrationItem | null> => {
    let updated: WorkshopRegistrationItem | null = null;
    if (typeof patch.markInstallmentPaidNumber === 'number') {
      updated = await payWorkshopInstallment(
        registrationId,
        patch.markInstallmentPaidNumber,
        `MANUAL-${Date.now().toString().slice(-6)}`
      );
    }
    setWorkshopRegistrations((prev) => {
      const next = prev.map((r) => {
        if (r.id !== registrationId) return r;
        const patched: WorkshopRegistrationItem = {
          ...r,
          ...(typeof patch.manualAccessOverride === 'boolean'
            ? { manualAccessOverride: patch.manualAccessOverride }
            : {}),
          ...(patch.resetDeviceLock
            ? { activeDeviceToken: undefined, deviceSwitchCount: 0 }
            : {}),
          ...(typeof patch.spotPlayerLicenseKey === 'string'
            ? {
                spotPlayerLicenseKey:
                  patch.spotPlayerLicenseKey.trim() || undefined,
              }
            : {}),
          ...(typeof patch.attended === 'boolean'
            ? { attended: patch.attended }
            : {}),
        };
        updated = patched;
        return patched;
      });
      persistWorkshopRegistrationsLocal(next);
      return next;
    });
    if (dataMode === 'real') {
      try {
        const res = await realApiClient.updateWorkshopRegistrationAdmin(
          registrationId,
          patch
        );
        if (res?.registration) {
          updated = res.registration;
          setWorkshopRegistrations((prev) => {
            const next = prev.map((r) =>
              r.id === registrationId ? res.registration : r
            );
            persistWorkshopRegistrationsLocal(next);
            return next;
          });
        }
      } catch {
        showToast('خطا در ذخیره تغییرات هنرجو روی سرور', 'warning');
      }
    }
    return updated;
  };

  const sendWorkshopInstallmentReminderSms = async (
    registrationId: string
  ): Promise<{ sent: boolean; message?: string }> => {
    if (dataMode === 'real') {
      try {
        const res = await realApiClient.sendWorkshopInstallmentReminderSms(
          registrationId
        );
        if (res.registration) {
          setWorkshopRegistrations((prev) => {
            const next = prev.map((r) =>
              r.id === registrationId ? res.registration! : r
            );
            persistWorkshopRegistrationsLocal(next);
            return next;
          });
        }
        if (res.sent) {
          showToast('پیامک یادآور قسط برای هنرجو ارسال شد ✓');
          return { sent: true };
        }
        showToast(res.message || 'ارسال پیامک انجام نشد.', 'warning');
        return { sent: false, message: res.message };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'خطا در ارسال پیامک یادآور';
        showToast(msg, 'warning');
        return { sent: false, message: msg };
      }
    }
    setWorkshopRegistrations((prev) => {
      const next = prev.map((r) =>
        r.id === registrationId
          ? {
              ...r,
              installmentReminderSentStages: Array.from(
                new Set([...(r.installmentReminderSentStages || []), 2])
              ),
            }
          : r
      );
      persistWorkshopRegistrationsLocal(next);
      return next;
    });
    showToast('پیامک یادآور سررسید قسط (حالت آزمایشی) ثبت و ارسال شد ✓');
    return { sent: true };
  };

  const verifyWorkshopClassroomAccess = async (
    registrationId: string,
    deviceToken: string,
    deviceLabel?: string
  ) => {
    if (dataMode === 'real') {
      try {
        const res = await realApiClient.verifyWorkshopClassroomAccess(
          registrationId,
          { deviceToken, deviceLabel }
        );
        setWorkshopRegistrations((prev) => {
          const next = prev.map((r) =>
            r.id === registrationId ? res.registration : r
          );
          persistWorkshopRegistrationsLocal(next);
          return next;
        });
        setWorkshops((prev) => {
          const next = prev.map((w) =>
            w.id === res.workshop.id ? res.workshop : w
          );
          persistWorkshopsLocal(next);
          return next;
        });
        return {
          registration: res.registration,
          workshop: res.workshop,
          deviceLockedOut: res.deviceLockedOut,
          isBusinessActor: res.isBusinessActor,
        };
      } catch {
        return null;
      }
    }

    const reg = workshopRegistrations.find((r) => r.id === registrationId);
    const ws = reg ? workshops.find((w) => w.id === reg.workshopId) : null;
    if (!reg || !ws) return null;

    const singleLockOn = ws.academyConfig?.singleDeviceLockEnabled !== false;
    const maxDevices = Math.max(1, Number(ws.academyConfig?.maxAllowedDevices) || 1);
    let deviceLockedOut = false;
    let nextReg = reg;

    if (singleLockOn && deviceToken) {
      if (!reg.activeDeviceToken) {
        nextReg = {
          ...reg,
          activeDeviceToken: deviceToken,
          lastDeviceLabel: deviceLabel,
          deviceSwitchCount: reg.deviceSwitchCount || 0,
        };
      } else if (reg.activeDeviceToken !== deviceToken) {
        const switches = reg.deviceSwitchCount || 0;
        if (switches < Math.max(0, maxDevices - 1)) {
          nextReg = {
            ...reg,
            activeDeviceToken: deviceToken,
            deviceSwitchCount: switches + 1,
            lastDeviceLabel: deviceLabel,
          };
        } else {
          deviceLockedOut = true;
        }
      }
      if (nextReg !== reg) {
        setWorkshopRegistrations((prev) => {
          const next = prev.map((r) => (r.id === registrationId ? nextReg : r));
          persistWorkshopRegistrationsLocal(next);
          return next;
        });
      }
    }

    return {
      registration: nextReg,
      workshop: ws,
      deviceLockedOut,
      isBusinessActor: false,
    };
  };

  const refreshMyWorkshopsFromServer = async () => {
    if (dataMode !== 'real') return;
    try {
      const mw = await realApiClient.fetchMyWorkshops();
      if (Array.isArray(mw.registrations)) {
        setWorkshopRegistrations((prev) => {
          const map = new Map<string, WorkshopRegistrationItem>();
          for (const r of mw.registrations) if (r?.id) map.set(r.id, r);
          for (const p of prev) if (p?.id && !map.has(p.id)) map.set(p.id, p);
          const next = Array.from(map.values());
          persistWorkshopRegistrationsLocal(next);
          return next;
        });
      }
      if (Array.isArray(mw.workshops)) {
        setWorkshops((prev) => {
          const map = new Map<string, BusinessWorkshopItem>();
          for (const p of prev) if (p?.id) map.set(p.id, p);
          for (const w of mw.workshops) if (w?.id) map.set(w.id, w);
          const next = Array.from(map.values());
          persistWorkshopsLocal(next);
          return next;
        });
      }
    } catch {
      // ignore
    }
  };

  const refreshBusinessWorkshopsFromServer = async (businessId: string) => {
    if (dataMode !== 'real' || !businessId) return;
    try {
      const bizWs = await realApiClient.fetchBusinessWorkshopsManage(businessId);
      if (Array.isArray(bizWs.workshops)) {
        setWorkshops((prev) => {
          const map = new Map<string, BusinessWorkshopItem>();
          for (const p of prev) if (p?.id) map.set(p.id, p);
          for (const w of bizWs.workshops) if (w?.id) map.set(w.id, w);
          const next = Array.from(map.values());
          persistWorkshopsLocal(next);
          return next;
        });
      }
      if (Array.isArray(bizWs.registrations)) {
        setWorkshopRegistrations((prev) => {
          const map = new Map<string, WorkshopRegistrationItem>();
          for (const r of bizWs.registrations) if (r?.id) map.set(r.id, r);
          for (const p of prev) if (p?.id && !map.has(p.id)) map.set(p.id, p);
          const next = Array.from(map.values());
          persistWorkshopRegistrationsLocal(next);
          return next;
        });
      }
    } catch {
      // ignore
    }
  };

  const settleAppointmentInPerson = (
    appointmentId: string,
    customAmountToman?: number,
    customFinalTotalServicePriceToman?: number
  ) => {
    const targetApt = appointments.find((a) => a.id === appointmentId);
    if (!targetApt) return;
    if (targetApt.inPersonSettled) {
      showToast('تسویه حضوری این نوبت قبلاً ثبت شده است.', 'info');
      return;
    }

    const matchedBiz = businesses.find(
      (b) =>
        b.id === targetApt.businessId ||
        b.slug === targetApt.businessSlug ||
        b.name === targetApt.businessName
    );
    const aptBreakdown = resolveAppointmentFinancialBreakdown({
      appointment: targetApt,
      business: matchedBiz,
    });
    const alreadyPaidDeposit = aptBreakdown.baseDepositToman;
    const resolvedFinalServicePrice =
      customFinalTotalServicePriceToman &&
      customFinalTotalServicePriceToman >= alreadyPaidDeposit
        ? customFinalTotalServicePriceToman
        : aptBreakdown.totalServicePriceToman;
    const defaultRemaining = Math.max(
      0,
      resolvedFinalServicePrice - alreadyPaidDeposit
    );
    const resolvedAmount =
      customAmountToman !== undefined && customAmountToman >= 0
        ? customAmountToman
        : defaultRemaining;
    const todayJalali = getUpcomingJalaliDays(1)[0]?.dateJalali || 'امروز';
    const priceDiff = resolvedFinalServicePrice - (targetApt.priceToman || 0);

    setAppointments((prev) => {
      const next = prev.map((a) =>
        a.id === appointmentId
          ? {
              ...a,
              priceToman: resolvedFinalServicePrice,
              status: AppointmentStatus.Completed,
              inPersonSettled: true,
              inPersonSettledAmountToman: resolvedAmount,
              inPersonSettledAtJalali: todayJalali,
            }
          : a
      );
      persistSavedAppointments(next);
      return next;
    });

    if (dataMode === 'real') {
      void realApiClient
        .updateAppointmentStatus(
          appointmentId,
          AppointmentStatus.Completed,
          undefined,
          {
            inPersonSettled: true,
            inPersonSettledAmountToman: resolvedAmount,
            inPersonSettledAtJalali: todayJalali,
            priceToman: resolvedFinalServicePrice,
          }
        )
        .catch(() => {
          showToast(
            'ثبت وضعیت انجام‌شده نوبت در سرور با خطا مواجه شد؛ لطفاً اتصال را بررسی کنید.',
            'warning'
          );
        });
    }

    if (priceDiff !== 0) {
      setCustomers((prev) =>
        prev.map((c) => {
          const sameBiz = !c.businessId || c.businessId === targetApt.businessId;
          const sameCustomer =
            c.fullName === targetApt.customerName ||
            (c.phone && c.phone === targetApt.customerPhone) ||
            (c.phoneMasked && c.phoneMasked === targetApt.customerPhoneMasked);
          if (sameBiz && sameCustomer) {
            return {
              ...c,
              totalSpentToman: Math.max(0, (c.totalSpentToman || 0) + priceDiff),
            };
          }
          return c;
        })
      );
    }

    addDailyIncomeLog({
      businessId: targetApt.businessId,
      dateJalali: targetApt.dateJalali || todayJalali,
      amountToman: resolvedAmount,
      paymentMethod: 'APPOINTMENT_SETTLEMENT',
      entryType: 'SINGLE_APPOINTMENT',
      appointmentId: targetApt.id,
      customerName: targetApt.customerName,
      serviceTitle: targetApt.serviceTitle,
      specialistName: targetApt.specialistName,
      note:
        alreadyPaidDeposit > 0
          ? `تسویه الباقی حضوری نوبت (مبلغ نهایی خدمت: ${formatPriceToman(resolvedFinalServicePrice)} پس از کسر ${formatPriceToman(alreadyPaidDeposit)} بیعانه آنلاین)`
          : `تسویه کامل حضوری نوبت در سالن (مبلغ نهایی: ${formatPriceToman(resolvedFinalServicePrice)})`,
    });
  };

  const recordSponsoredClick = (businessId: string) => {
    const target = businesses.find((b) => b.id === businessId);
    if (!target) return;
    updateBusinessProfile(businessId, {
      sponsoredClicks: (target.sponsoredClicks ?? 14) + 1,
      sponsoredImpressions: (target.sponsoredImpressions ?? 110) + 4,
    });
  };

  const sendAppointmentReminders = async (
    businessId?: string
  ): Promise<number> => {
    const targetBizId = businessId || currentBusiness?.id;
    const nowMs = Date.now();
    const scopedAppointments = appointments.filter(
      (a) =>
        (!targetBizId || a.businessId === targetBizId) &&
        a.autoReminderEnabled !== false &&
        a.status === AppointmentStatus.Confirmed
    );
    const dueReminders = findDueAppointmentReminders(scopedAppointments, nowMs);

    if (dueReminders.length === 0) {
      showToast(
        'در حال حاضر نوبت تاییدشده‌ای در پنجره یادآور (۲۴ یا ۳ ساعت آینده) برای ارسال پیامک وجود ندارد.',
        'info'
      );
      return 0;
    }

    const itemsPayload = dueReminders.map((d) => ({
      appointmentId: d.appointment.id,
      stage: d.stage,
      phone: d.phone,
      customerName: d.appointment.customerName,
      businessName: d.appointment.businessName,
      dateJalali: d.appointment.dateJalali,
      timeSlot: d.appointment.timeSlot,
    }));

    let actualSentCount = dueReminders.length;
    if (dataMode === 'real') {
      try {
        const res = await fetch('/api/v1/appointments/send-reminders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ items: itemsPayload }),
        });
        if (!res.ok) {
          showToast('ارسال پیامک‌های یادآور در سرور با خطا مواجه شد.', 'warning');
          return 0;
        }
        const data = (await res.json()) as { sentCount?: number; disabled?: boolean };
        if (data.disabled) {
          showToast('الگوی پیامک یادآور در تنظیمات سامانه غیرفعال است.', 'info');
          return 0;
        }
        actualSentCount = Number(data.sentCount ?? 0);
      } catch {
        showToast('خطا در ارتباط با سرور برای ارسال پیامک یادآور.', 'warning');
        return 0;
      }
    }

    if (actualSentCount === 0) {
      showToast(
        'یادآور نوبت‌های سررسیدشده قبلاً ارسال شده است و مورد جدیدی برای ارسال وجود نداشت.',
        'info'
      );
      return 0;
    }

    const sentNowMs = Date.now();
    const stageById = new Map(dueReminders.map((d) => [d.appointment.id, d.stage]));
    setAppointments((prev) => {
      const next = prev.map((a) => {
        const stage = stageById.get(a.id);
        if (!stage) return a;
        const next24 = stage === '24H' ? sentNowMs : a.reminder24hSentAtMs;
        const next3 = stage === '3H' ? sentNowMs : a.reminder3hSentAtMs;
        return {
          ...a,
          reminder24hSentAtMs: next24,
          reminder3hSentAtMs: next3,
          reminderStatus: (next3
            ? 'SENT_ALL'
            : 'SENT_24H') as AppointmentItem['reminderStatus'],
        };
      });
      persistSavedAppointments(next);
      return next;
    });

    const newLog: SmsMessageLogItem = {
      id: `sms-rem-${sentNowMs}`,
      businessId: targetBizId || 'biz-1',
      businessName:
        currentBusiness?.name ||
        dueReminders[0]?.appointment.businessName ||
        'سالن زیبایی',
      recipientsCount: actualSentCount,
      recipientPhones: dueReminders.map((d) => d.phone),
      messageText: `یادآوری خودکار نوبت (پترن خدماتی ملی‌پیامک) برای ${actualSentCount} مراجع سررسیدشده`,
      templateTitle: 'یادآور خودکار پیش از نوبت (۲۴ و ۳ ساعت قبل)',
      createdAtJalali: 'امروز',
      status: 'SENT',
    };

    setSmsLogs((prev) => {
      const next = [newLog, ...prev];
      try {
        window.localStorage.setItem('timeto_sms_logs_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });

    showToast(
      `پیامک یادآور پیش از نوبت با موفقیت برای ${actualSentCount} مراجع سررسیدشده ارسال شد.`
    );
    return actualSentCount;
  };

  const sendSingleAppointmentReminder = async (
    appointmentId: string
  ): Promise<boolean> => {
    const target = appointments.find((a) => a.id === appointmentId);
    if (!target) {
      showToast('نوبت موردنظر یافت نشد.', 'warning');
      return false;
    }
    if (target.status !== AppointmentStatus.Confirmed) {
      showToast(
        'یادآور نوبت فقط برای نوبت‌های تاییدشده قابل ارسال است.',
        'warning'
      );
      return false;
    }
    const aptAtMs = jalaliDateTimeToTimestampMs(target.dateJalali, target.timeSlot);
    if (aptAtMs !== null && aptAtMs <= Date.now()) {
      showToast('زمان این نوبت گذشته است و امکان ارسال یادآور وجود ندارد.', 'warning');
      return false;
    }
    const cleanPhone = normalizeIranMobile(
      target.customerPhone || target.customerPhoneMasked || ''
    );
    if (!/^09\d{9}$/.test(cleanPhone)) {
      showToast(
        'شماره موبایل معتبر برای ارسال پیامک یادآور این مشتری ثبت نشده است.',
        'warning'
      );
      return false;
    }

    const hoursUntil = aptAtMs !== null ? (aptAtMs - Date.now()) / 3_600_000 : 12;
    const stage: '24H' | '3H' = hoursUntil <= 3 ? '3H' : '24H';

    if (dataMode === 'real') {
      try {
        const res = await fetch('/api/v1/appointments/send-reminders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            manualSingle: true,
            items: [
              {
                appointmentId: target.id,
                stage,
                phone: cleanPhone,
                customerName: target.customerName,
                businessName: target.businessName,
                dateJalali: target.dateJalali,
                timeSlot: target.timeSlot,
              },
            ],
          }),
        });
        if (!res.ok) {
          showToast('ارسال پیامک یادآور در سرور با خطا مواجه شد.', 'warning');
          return false;
        }
        const data = (await res.json()) as { sentCount?: number; disabled?: boolean };
        if (data.disabled) {
          showToast('الگوی پیامک یادآور در تنظیمات سامانه غیرفعال است.', 'info');
          return false;
        }
        if ((data.sentCount ?? 0) === 0) {
          showToast('یادآور این مرحله قبلاً برای این نوبت ارسال شده است.', 'info');
          return false;
        }
      } catch {
        showToast('خطا در ارتباط با سرور برای ارسال پیامک یادآور.', 'warning');
        return false;
      }
    }

    const sentNowMs = Date.now();
    setAppointments((prev) => {
      const next = prev.map((a) =>
        a.id === appointmentId
          ? {
              ...a,
              reminder24hSentAtMs:
                stage === '24H' ? sentNowMs : a.reminder24hSentAtMs,
              reminder3hSentAtMs:
                stage === '3H' ? sentNowMs : a.reminder3hSentAtMs,
              reminderStatus: (stage === '3H' || a.reminder3hSentAtMs
                ? 'SENT_ALL'
                : 'SENT_24H') as AppointmentItem['reminderStatus'],
            }
          : a
      );
      persistSavedAppointments(next);
      return next;
    });

    const newLog: SmsMessageLogItem = {
      id: `sms-rem-one-${sentNowMs}`,
      businessId: target.businessId,
      businessName: target.businessName,
      recipientsCount: 1,
      recipientPhones: [cleanPhone],
      messageText: `${target.customerName} عزیز، یادآوری نوبت «${target.serviceTitle}» در ${target.businessName} برای تاریخ ${toPersianDigits(target.dateJalali)} ساعت ${toPersianDigits(target.timeSlot)}.`,
      templateTitle: 'یادآور مستقیم نوبت از تقویم سالن',
      createdAtJalali: 'امروز - اکنون',
      status: 'SENT',
    };
    setSmsLogs((prev) => {
      const next = [newLog, ...prev];
      try {
        window.localStorage.setItem('timeto_sms_logs_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });

    showToast(`پیامک یادآور نوبت برای «${target.customerName}» ارسال شد ✓`);
    return true;
  };

  const createManualAppointment: PrototypeDataContextValue['createManualAppointment'] =
    async (input) => {
      const biz =
        businesses.find((b) => b.id === (input.businessId || currentBusiness?.id)) ??
        currentBusiness;
      if (!biz) {
        const error = 'اطلاعات کسب‌وکار فعال یافت نشد.';
        showToast(error, 'danger');
        return { ok: false, error };
      }

      const quotaStatus = resolveBusinessSubscriptionQuotaStatus({
        business: biz,
        appointments,
        activePlanId,
      });
      if (quotaStatus.isQuotaExhausted) {
        const error = quotaStatus.isFreeTrial
          ? quotaStatus.isTrialTimeExpired
            ? 'مهلت ۷ روزه استفاده از ۱۰ نوبت رایگان به پایان رسیده است. برای ثبت نوبت جدید، یکی از پکیج‌های ماهانه را فعال کنید.'
            : 'سقف ۱۰ نوبت هدیه شروع تکمیل شده است. برای ادامه ثبت نوبت، یکی از پکیج‌های ماهانه را فعال کنید.'
          : 'سقف نوبت یا اعتبار پکیج ماهانه شما تکمیل شده است. لطفاً اشتراک خود را تمدید یا ارتقا دهید.';
        showToast(error, 'warning');
        return { ok: false, error };
      }

      const cleanName = input.customerName.trim();
      if (cleanName.length < 2) {
        const error = 'لطفاً نام و نام خانوادگی مشتری را وارد کنید.';
        showToast(error, 'warning');
        return { ok: false, error };
      }

      const phoneValidation = validateManualBookingPhoneInput({
        rawPhone: input.customerPhone,
        smsEnabled: Boolean(
          input.autoReminderEnabled || input.sendConfirmationSmsNow
        ),
      });
      if (!phoneValidation.valid) {
        const error =
          phoneValidation.error || 'شماره موبایل واردشده معتبر نیست.';
        showToast(error, 'warning');
        return { ok: false, error };
      }
      const cleanPhone = phoneValidation.cleanPhone;
      const hasValidPhone = /^09\d{9}$/.test(cleanPhone);

      const dateJalali = toPersianDigits(String(input.dateJalali || '').trim());
      const timeSlot = toPersianDigits(String(input.timeSlot || '').trim());
      const durationMinutes = Math.max(15, Math.round(Number(input.durationMinutes) || 45));
      const priceToman = Math.max(0, Math.round(Number(input.priceToman) || 0));

      if (!dateJalali || !timeSlot) {
        const error = 'لطفاً تاریخ و ساعت دقیق نوبت را انتخاب کنید.';
        showToast(error, 'warning');
        return { ok: false, error };
      }

      const bizSpecs = mergedSpecialists.filter((sp) => sp.businessId === biz.id);
      const selectedSpec =
        bizSpecs.find((sp) => sp.id === input.specialistId) ??
        bizSpecs.find(
          (sp) =>
            input.specialistName &&
            sp.fullName.trim() === input.specialistName.trim()
        ) ??
        bizSpecs[0];

      const resolvedSpecialistId =
        selectedSpec?.id || input.specialistId || `spec-ind-${biz.id}`;
      const resolvedSpecialistName =
        selectedSpec?.fullName ||
        input.specialistName ||
        biz.ownerName ||
        biz.name;

      if (!input.allowOutsideHours && biz.blockedTimeSlots?.length) {
        const calDayForManual = getUpcomingJalaliDays(60).find(
          (d) =>
            normalizeJalaliDateKey(d.dateJalali) ===
            normalizeJalaliDateKey(dateJalali)
        );
        const blockedViolation = findBlockedSlotViolation({
          blockedTimeSlots: biz.blockedTimeSlots,
          dateJalali,
          dayName: calDayForManual?.dayName,
          timeSlot,
          durationMinutes,
          serviceId: input.serviceId,
        });
        if (blockedViolation) {
          const error = `این بازه زمانی (${blockedViolation}) توسط سالن بسته شده است. برای ثبت استثنایی، گزینه ثبت خارج از ساعت را فعال کنید.`;
          showToast(error, 'danger');
          return { ok: false, error };
        }
      }

      // قفل ضدتداخل دقیق: هیچ نوبت دستی یا آنلاینی نباید با نوبت فعال دیگری هم‌پوشانی داشته باشد
      const conflict = findSlotConflict({
        appointments,
        businessId: biz.id,
        businessSlug: biz.slug,
        businessName: biz.name,
        dateJalali,
        timeSlot,
        durationMinutes,
        specialistId: resolvedSpecialistId,
        specialistName: resolvedSpecialistName,
        totalSpecialistsCount: Math.max(1, bizSpecs.length),
      });

      if (conflict.hasConflict) {
        const conflictCustomer =
          conflict.conflictingAppointment?.customerName || 'مشتری دیگر';
        const error = `تداخل زمانی! این بازه با نوبت «${conflictCustomer}» (${conflict.conflictRangeLabel || timeSlot}) هم‌پوشانی دارد. لطفاً ساعت آزاد دیگری انتخاب کنید.`;
        showToast(error, 'danger');
        return { ok: false, error };
      }

      const reminderOffsets =
        input.reminderOffsetsHours && input.reminderOffsetsHours.length > 0
          ? input.reminderOffsetsHours
          : [24, 3];
      const reminderSchedule = computeAppointmentReminderSchedule({
        dateJalali,
        timeSlot,
        autoReminderEnabled: input.autoReminderEnabled && hasValidPhone,
        reminderOffsetsHours: reminderOffsets,
      });

      const refCode = `MN-${Math.floor(500000 + Math.random() * 499000)}`;
      const manualDeposit = Math.max(
        0,
        Math.round(Number(input.inPersonDepositToman) || 0)
      );
      const nowMs = Date.now();

      const newApt: AppointmentItem = {
        id: `apt-manual-${nowMs}`,
        referenceCode: refCode,
        businessId: biz.id,
        businessSlug: biz.slug,
        businessName: biz.name,
        customerName: cleanName,
        customerPhone: hasValidPhone ? cleanPhone : undefined,
        customerPhoneMasked: hasValidPhone ? cleanPhone : 'ثبت حضوری',
        serviceId: input.serviceId || `srv-manual-${nowMs}`,
        serviceTitle: input.serviceTitle.trim() || 'خدمات زیبایی',
        specialistId: resolvedSpecialistId,
        specialistName: resolvedSpecialistName,
        dateJalali,
        timeSlot,
        durationMinutes,
        priceToman,
        depositPaidToman: manualDeposit,
        platformCommissionToman: 0,
        customerGatewayAndTaxFeeToman: 0,
        salonNetDepositCreditedToman: 0,
        createdAtMs: nowMs,
        status: AppointmentStatus.Confirmed,
        notes: input.notes?.trim() || undefined,
        bookingSource: 'MANUAL',
        autoReminderEnabled: input.autoReminderEnabled && hasValidPhone,
        reminderOffsetsHours: reminderOffsets,
        scheduledReminderAtMs: reminderSchedule.nextReminderAtMs ?? undefined,
        reminderStatus: reminderSchedule.status,
      };

      // ثبت قطعی در پایگاه داده در حالت واقعی (شامل مراجعین حضوری با یا بدون شماره موبایل)
      let persistedApt = newApt;
      let syncedToServer = false;
      if (dataMode === 'real' && !biz.isSampleShowcase) {
        beginServerMutation();
        try {
          const clientRequestId = `manual-${nowMs}-${Math.random().toString(36).slice(2, 8)}`;
          const res = await realApiClient.createAppointment({
            businessSlug: biz.slug,
            businessId: biz.id,
            businessName: biz.name,
            ownerPhone: biz.ownerPhone || biz.phoneDisplay,
            serviceId: newApt.serviceId,
            serviceTitle: newApt.serviceTitle,
            priceToman: newApt.priceToman,
            durationMinutes: newApt.durationMinutes,
            allowAutoCreateService: true,
            specialistId: resolvedSpecialistId,
            dateJalali,
            timeSlot,
            customerName: cleanName,
            customerPhone: hasValidPhone ? cleanPhone : '',
            customerNotes: newApt.notes,
            depositPaidToman: manualDeposit,
            isManualBooking: true,
            allowOutsideWorkingHours: Boolean(input.allowOutsideHours),
            sendConfirmationSmsNow:
              Boolean(input.sendConfirmationSmsNow) && hasValidPhone,
            clientRequestId,
            overwriteExistingCustomerName: Boolean(
              input.overwriteExistingCustomerName
            ),
          });
          if (res?.item?.id) {
            syncedToServer = true;
            persistedApt = {
              ...newApt,
              id: res.item.id,
              referenceCode: res.item.referenceCode || newApt.referenceCode,
              status: AppointmentStatus.Confirmed,
              bookingSource: 'MANUAL',
            };
          } else {
            const msg = 'پاسخ معتبری از سرور برای ثبت نوبت دستی دریافت نشد. لطفاً دوباره تلاش کنید.';
            showToast(msg, 'danger');
            return { ok: false, error: msg };
          }
        } catch (err) {
          const msg =
            err instanceof Error && err.message
              ? err.message
              : 'خطا در ثبت نوبت دستی روی سرور. لطفاً دوباره تلاش کنید.';
          showToast(msg, 'danger');
          return { ok: false, error: msg };
        } finally {
          endServerMutation();
        }
      }

      setAppointments((prev) => {
        const persistedSig = buildAppointmentDedupeSignature(persistedApt);
        const next = [
          persistedApt,
          ...prev.filter(
            (a) =>
              a.id !== persistedApt.id &&
              a.id !== newApt.id &&
              buildAppointmentDedupeSignature(a) !== persistedSig
          ),
        ];
        persistSavedAppointments(next);
        return next;
      });

      // ثبت یا بروزرسانی خودکار پرونده مشتری در باشگاه مشتریان همین سالن (ادغام فقط بر اساس شماره موبایل یکسان)
      setCustomers((prev) => {
        const next = upsertCustomerOnManualBooking({
          prevCustomers: prev,
          businessId: biz.id,
          businessSlug: biz.slug,
          city: biz.city,
          customerName: cleanName,
          cleanPhone,
          serviceTitle: persistedApt.serviceTitle,
          priceToman: persistedApt.priceToman || 0,
          dateJalali,
          notes: input.notes,
          nowMs,
          overwriteExistingName: Boolean(input.overwriteExistingCustomerName),
        });
        persistManualCustomerList(next);
        return next;
      });

      // ارسال پیامک تایید فوری در صورت انتخاب سالن‌دار (در صورت همگام‌سازی سرور، پیامک سمت سرور ارسال شده و اینجا لاگ آن ثبت می‌شود)
      if (input.sendConfirmationSmsNow && hasValidPhone) {
        const confirmText = `${cleanName} عزیز، نوبت «${persistedApt.serviceTitle}» شما در ${biz.name} برای تاریخ ${dateJalali} ساعت ${timeSlot} ثبت و قطعی شد. پیش از نوبت نیز پیامک یادآور خودکار برایتان ارسال می‌شود.`;
        const confirmLog: SmsMessageLogItem = {
          id: `sms-manual-confirm-${nowMs}`,
          businessId: biz.id,
          businessName: biz.name,
          recipientsCount: 1,
          recipientPhones: [cleanPhone],
          messageText: confirmText,
          templateTitle: 'تایید ثبت نوبت دستی (حضوری / جلسه بعدی)',
          createdAtJalali: 'امروز - اکنون',
          status: 'SENT',
        };
        setSmsLogs((prev) => {
          const next = [confirmLog, ...prev];
          try {
            window.localStorage.setItem('timeto_sms_logs_v1', JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
        if (dataMode === 'real' && !syncedToServer) {
          void fetch('/api/v1/appointments/notify-status', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
              appointmentId: persistedApt.id,
              status: AppointmentStatus.Confirmed,
              customerPhone: cleanPhone,
              customerName: cleanName,
              businessName: biz.name,
              serviceTitle: persistedApt.serviceTitle,
              dateJalali,
              timeSlot,
            }),
          }).catch(() => undefined);
        }
      }

      showToast(
        persistedApt.autoReminderEnabled
          ? `نوبت دستی «${cleanName}» برای ${dateJalali} ساعت ${timeSlot} ثبت شد، این بازه در تقویم قفل گردید و یادآور خودکار زمان‌بندی شد ✓`
          : `نوبت دستی «${cleanName}» برای ${dateJalali} ساعت ${timeSlot} ثبت و در تقویم قفل شد ✓`
      );
      return { ok: true, appointment: persistedApt };
    };

  // موتور خودکار بررسی و ارسال پیامک یادآور نوبت‌های سررسیدشده (۲۴ ساعت و ۳ ساعت مانده به موعد، حتی نوبت‌های ثبت‌شده برای هفته‌ها بعد)
  const appointmentsRefForReminders = React.useRef<AppointmentItem[]>(appointments);
  appointmentsRefForReminders.current = appointments;

  useEffect(() => {
    const runDueRemindersCheck = () => {
      const currentList = appointmentsRefForReminders.current;
      const nowMs = Date.now();
      const dueItems = findDueAppointmentReminders(currentList, nowMs);
      if (dueItems.length === 0) return;

      const stageById = new Map(dueItems.map((d) => [d.appointment.id, d.stage]));

      setAppointments((prev) => {
        let changed = false;
        const next = prev.map((apt) => {
          const stage = stageById.get(apt.id);
          if (!stage) return apt;
          changed = true;
          const updated: AppointmentItem = {
            ...apt,
            reminder24hSentAtMs:
              stage === '24H' ? nowMs : apt.reminder24hSentAtMs,
            reminder3hSentAtMs:
              stage === '3H' ? nowMs : apt.reminder3hSentAtMs,
          };
          const sched = computeAppointmentReminderSchedule({
            dateJalali: updated.dateJalali,
            timeSlot: updated.timeSlot,
            autoReminderEnabled: updated.autoReminderEnabled,
            reminderOffsetsHours: updated.reminderOffsetsHours,
            reminder24hSentAtMs: updated.reminder24hSentAtMs,
            reminder3hSentAtMs: updated.reminder3hSentAtMs,
            nowMs,
          });
          return {
            ...updated,
            scheduledReminderAtMs: sched.nextReminderAtMs ?? undefined,
            reminderStatus: sched.status,
          };
        });
        if (changed) {
          persistSavedAppointments(next);
        }
        return changed ? next : prev;
      });

      const newLogs: SmsMessageLogItem[] = dueItems.map((d, idx) => ({
        id: `sms-auto-rem-${nowMs}-${idx}`,
        businessId: d.appointment.businessId,
        businessName: d.appointment.businessName,
        recipientsCount: 1,
        recipientPhones: [d.phone],
        messageText: d.messageText,
        templateTitle:
          d.stage === '3H'
            ? 'یادآور خودکار ۳ ساعت قبل از نوبت'
            : 'یادآور خودکار ۲۴ ساعت قبل از نوبت',
        createdAtJalali: 'ارسال خودکار سامانه',
        status: 'SENT',
      }));

      setSmsLogs((prev) => {
        const next = [...newLogs, ...prev];
        try {
          window.localStorage.setItem('timeto_sms_logs_v1', JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });

      // در حالت real، زمان‌بند خودکار سمت سرور (۲۴ ساعته حتی در صورت بسته بودن پنل) ارسال پیامک یادآور را با پترن 579348 انجام می‌دهد
      if (dataMode === 'real') {
        return;
      }
    };

    if (dataMode === 'real') {
      return undefined;
    }

    const initialTimer = window.setTimeout(runDueRemindersCheck, 2500);
    const intervalId = window.setInterval(runDueRemindersCheck, 60_000);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);
    };
  }, [dataMode]);

  const requestWalletSettlement = (
    businessId?: string
  ): SettlementRequestItem | null => {
    const targetBiz =
      businesses.find((b) => b.id === (businessId || currentBusiness?.id)) ??
      currentBusiness;
    if (!targetBiz) {
      showToast('کسب‌وکاری برای تسویه یافت نشد.', 'warning');
      return null;
    }
    if (!targetBiz.contractAccepted) {
      showToast(
        'لطفاً ابتدا در بخش «اطلاعات سالن ← شبا و حساب بانکی»، مفاد قرارداد همکاری و قوانین تسویه را مطالعه و تایید نمایید.',
        'warning'
      );
      return null;
    }
    const rawSheba = (targetBiz.bankShebaNumber || '').trim();
    if (rawSheba.replace(/\D/g, '').length < 24) {
      showToast(
        'لطفاً ابتدا شماره شبا ۲۴ رقمی (IR...) خود را در بخش پروفایل یا کادر تسویه وارد و ذخیره کنید.',
        'warning'
      );
      return null;
    }

    // قفل امنیتی ضدتقلب: بررسی نوبت‌های آینده که هنوز زمان انجامشان نرسیده است
    const bizApts = appointments.filter(
      (a) =>
        (a.businessId === targetBiz.id || a.businessSlug === targetBiz.slug) &&
        a.status !== AppointmentStatus.Cancelled
    );
    const lockedFutureEscrowToman = bizApts
      .filter((a) => !isAppointmentEligibleForSettlement(a))
      .reduce(
        (sum, a) =>
          sum + (a.salonNetDepositCreditedToman ?? a.depositPaidToman ?? 0),
        0
      );

    const dossierNumbers = computeBusinessBookingDossierNumbers(targetBiz);
    const totalWalletBalance = dossierNumbers.pendingPayoutToman;
    const releasableBalance = Math.max(
      0,
      totalWalletBalance - lockedFutureEscrowToman
    );

    if (releasableBalance <= 0) {
      if (lockedFutureEscrowToman > 0) {
        showToast(
          `مبلغ ${lockedFutureEscrowToman.toLocaleString('fa-IR')} تومان مربوط به نوبت‌های آینده است که هنوز زمان انجامشان نرسیده و پس از انجام خدمت قابل برداشت خواهد بود.`,
          'warning'
        );
      } else {
        showToast(
          'موجودی آزادشده و قابل برداشت کیف پول سالن شما در حال حاضر ۰ تومان است.',
          'info'
        );
      }
      return null;
    }

    const todayJalali = getUpcomingJalaliDays(1)[0]?.dateJalali || 'امروز';
    const cycleLabel =
      paymentConfig.settlementCycle === 'BIWEEKLY'
        ? 'سیکل دو هفته یک‌بار پایا (۱ و ۱۵ ماه)'
        : 'سیکل هفتگی پایا (شنبه‌ها)';

    const newItem: SettlementRequestItem = {
      id: `STL-${Math.floor(1000 + Math.random() * 9000)}`,
      businessId: targetBiz.id,
      businessName: targetBiz.name,
      ownerName:
        targetBiz.bankAccountHolder || targetBiz.ownerName || 'مدیر سالن',
      ownerPhone: targetBiz.ownerPhone || targetBiz.phoneDisplay || '',
      shebaNumber: rawSheba.startsWith('IR') ? rawSheba : `IR${rawSheba}`,
      cardNumber: targetBiz.bankCardNumber,
      amountToman: releasableBalance,
      commissionToman: dossierNumbers.totalCommissionToman,
      netPayoutToman: releasableBalance,
      createdAtJalali: todayJalali,
      status: 'PENDING',
    };

    setSettlementRequests((prev) => {
      const next = [newItem, ...prev];
      try {
        window.localStorage.setItem(
          'timeto_settlement_requests_v1',
          JSON.stringify(next)
        );
      } catch {
        // ignore
      }
      if (dataMode === 'real') {
        void realApiClient
          .savePlatformSharedState({ settlementRequests: next })
          .catch(() => {});
      }
      return next;
    });

    showToast(
      `درخواست تسویه شبا به مبلغ ${releasableBalance.toLocaleString('fa-IR')} تومان ثبت شد و در ${cycleLabel} به حساب شبای شما واریز می‌گردد ✓`
    );
    return newItem;
  };

  function computeBusinessBookingDossierNumbers(targetBiz: BusinessItem) {
    const dossier = computeBusinessFinancialDossier({
      business: targetBiz,
      appointments,
      services,
      settlementRequests,
      paymentOrders,
      commissionConfig: paymentConfig,
    });
    return {
      bookingsCount: dossier.bookingsCount,
      depositPercent: dossier.depositPercent,
      commissionPercent: 0,
      totalServicePriceToman: dossier.totalServiceToman,
      totalRemainingInSalonToman: dossier.totalRemainingInSalonToman,
      totalDepositToman: dossier.totalDepositCollectedToman,
      totalCommissionToman: 0,
      totalSalonNetToman: dossier.totalSalonGrossNetToman,
      paidSettlementsTotal: dossier.totalAlreadySettledToman,
      pendingPayoutToman: dossier.netPayableToman,
    };
  }

  const settleBusinessDossierByAdmin = (
    businessId: string,
    trackingCode?: string
  ): SettlementRequestItem | null => {
    const targetBiz = businesses.find((b) => b.id === businessId);
    if (!targetBiz) {
      showToast('کسب‌وکار مورد نظر یافت نشد.', 'warning');
      return null;
    }

    const dossier = computeBusinessBookingDossierNumbers(targetBiz);
    const payoutAmount = dossier.pendingPayoutToman;
    if (payoutAmount <= 0) {
      showToast(
        dossier.bookingsCount === 0
          ? `برای سالن «${targetBiz.name}» هنوز رزروی ثبت نشده و مانده تسویه‌نشده‌ای وجود ندارد.`
          : `تمام بیعانه‌های آنلاین «${targetBiz.name}» قبلاً تسویه شده و مانده پرداختنی ۰ تومان است.`,
        'info'
      );
      return null;
    }

    const code =
      trackingCode?.trim() ||
      `PAYA-${Math.floor(100000 + Math.random() * 899999)}`;
    const todayJalali = getUpcomingJalaliDays(1)[0]?.dateJalali || 'امروز';
    const rawSheba = (targetBiz.bankShebaNumber || '').trim();
    const formattedSheba = rawSheba
      ? rawSheba.startsWith('IR')
        ? rawSheba
        : `IR${rawSheba}`
      : 'ثبت‌نشده (واریز به کارت/حساب سالن)';

    const settledRecord: SettlementRequestItem = {
      id: `STL-${Date.now().toString().slice(-5)}`,
      businessId: targetBiz.id,
      businessName: targetBiz.name,
      ownerName:
        targetBiz.bankAccountHolder || targetBiz.ownerName || 'مدیر سالن',
      ownerPhone: targetBiz.ownerPhone || targetBiz.phoneDisplay || '',
      shebaNumber: formattedSheba,
      cardNumber: targetBiz.bankCardNumber,
      amountToman: payoutAmount,
      commissionToman: 0,
      netPayoutToman: payoutAmount,
      bookingsCount: dossier.bookingsCount,
      totalServiceAmountToman: dossier.totalServicePriceToman,
      totalDepositCollectedToman: dossier.totalDepositToman,
      createdAtJalali: todayJalali,
      status: 'PAID',
      paidTrackingCode: code,
      paidAtJalali: todayJalali,
    };

    setSettlementRequests((prev) => {
      const updatedPrev = prev.map((s) =>
        s.businessId === targetBiz.id && s.status === 'PENDING'
          ? {
              ...s,
              status: 'PAID' as const,
              paidTrackingCode: code,
              paidAtJalali: todayJalali,
            }
          : s
      );
      const next = [settledRecord, ...updatedPrev];
      try {
        window.localStorage.setItem(
          'timeto_settlement_requests_v1',
          JSON.stringify(next)
        );
      } catch {
        // ignore
      }
      if (dataMode === 'real') {
        void realApiClient
          .savePlatformSharedState({ settlementRequests: next })
          .catch(() => {});
      }
      return next;
    });

    sendPlatformBusinessNotice({
      targetBusinessId: targetBiz.id,
      targetBusinessName: targetBiz.name,
      title: `📊 صورتحساب و تاییدیه واریز شبا (کد پایا: ${code})`,
      message: `مدیریت محترم «${targetBiz.name}»؛ جزئیات کامل تسویه شما به شرح زیر است: ۱) تعداد کل نوبت‌های فعال: ${toPersianDigits(
        dossier.bookingsCount
      )} رزرو با ارزش کل خدمات ${toPersianDigits(
        dossier.totalServicePriceToman.toLocaleString('fa-IR')
      )} تومان | ۲) سهم دریافتی حضوری توسط سالن: ${toPersianDigits(
        dossier.totalRemainingInSalonToman.toLocaleString('fa-IR')
      )} تومان | ۳) جمع کل بیعانه آنلاین دریافتی: ${toPersianDigits(
        dossier.totalDepositToman.toLocaleString('fa-IR')
      )} تومان (کارمزد پلتفرم ۰٪) | ۴) خالص واریزشده به شبای شما در این تسویه: ${toPersianDigits(
        settledRecord.netPayoutToman.toLocaleString('fa-IR')
      )} تومان (کد رهگیری پایا: ${code}).`,
    });

    showToast(
      `واریز خالص ${toPersianDigits(settledRecord.netPayoutToman.toLocaleString('fa-IR'))} تومان برای «${targetBiz.name}» ثبت شد و صورتحساب کامل برای صاحب سالن ارسال گردید ✓`
    );
    return settledRecord;
  };

  const markSettlementPaid = (settlementId: string, trackingCode?: string) => {
    const code =
      trackingCode?.trim() || `PAYA-${Math.floor(100000 + Math.random() * 899999)}`;
    const matchedReq = settlementRequests.find((s) => s.id === settlementId);
    const targetBiz = matchedReq
      ? businesses.find((b) => b.id === matchedReq.businessId)
      : undefined;
    const dossier = targetBiz
      ? computeBusinessBookingDossierNumbers(targetBiz)
      : null;

    setSettlementRequests((prev) => {
      const next = prev.map((item) =>
        item.id === settlementId
          ? {
              ...item,
              status: 'PAID' as const,
              paidTrackingCode: code,
              paidAtJalali: 'امروز',
              bookingsCount: item.bookingsCount ?? dossier?.bookingsCount,
              totalServiceAmountToman:
                item.totalServiceAmountToman ?? dossier?.totalServicePriceToman,
              totalDepositCollectedToman:
                item.totalDepositCollectedToman ?? dossier?.totalDepositToman,
              commissionToman:
                item.commissionToman || dossier?.totalCommissionToman || 0,
            }
          : item
      );
      try {
        window.localStorage.setItem(
          'timeto_settlement_requests_v1',
          JSON.stringify(next)
        );
      } catch {
        // ignore
      }
      if (dataMode === 'real') {
        void realApiClient
          .savePlatformSharedState({ settlementRequests: next })
          .catch(() => {});
      }
      return next;
    });

    if (matchedReq) {
      const totalSrv = dossier?.totalServicePriceToman || matchedReq.amountToman;
      const totalDep = dossier?.totalDepositToman || matchedReq.amountToman;
      const totalInPerson = Math.max(0, totalSrv - totalDep);
      const totalComm =
        dossier?.totalCommissionToman || matchedReq.commissionToman || 0;
      sendPlatformBusinessNotice({
        targetBusinessId: matchedReq.businessId,
        targetBusinessName: matchedReq.businessName,
        title: `📊 صورتحساب واریز هفتگی شبا (کد رهگیری پایا: ${code})`,
        message: `مدیریت محترم «${matchedReq.businessName}»؛ بابت ${toPersianDigits(
          dossier?.bookingsCount || 1
        )} رزرو ثبت‌شده: ۱) ارزش کل خدمات ارائه‌شده: ${toPersianDigits(
          totalSrv.toLocaleString('fa-IR')
        )} تومان | ۲) دریافتی حضوری شما در سالن: ${toPersianDigits(
          totalInPerson.toLocaleString('fa-IR')
        )} تومان | ۳) بیعانه دریافتی آنلاین: ${toPersianDigits(
          totalDep.toLocaleString('fa-IR')
        )} تومان | ۴) کسر کارمزد پلتفرم (${toPersianDigits(
          dossier?.commissionPercent ?? 3
        )}٪ از کل خدمات): ${toPersianDigits(
          totalComm.toLocaleString('fa-IR')
        )} تومان | ۵) خالص واریزی به شبا (بیعانه منهای کارمزد): ${toPersianDigits(
          matchedReq.netPayoutToman.toLocaleString('fa-IR')
        )} تومان (کد پایا: ${code}).`,
      });
    }

    showToast(
      `واریز شبا با کد رهگیری پایا ${code} ثبت شد و صورتحساب کامل به پنل صاحب کسب‌وکار ارسال گردید.`
    );
  };

  const runNightlyBatchSettlement = (): number => {
    const eligibleBusinesses = businesses.filter((b) => {
      if (b.isSampleShowcase || /^biz-[1-8]$/.test(b.id)) return false;
      const dossier = computeBusinessBookingDossierNumbers(b);
      return dossier.pendingPayoutToman > 0;
    });
    const pendingItems = settlementRequests.filter(
      (s) => s.status === 'PENDING'
    );

    if (eligibleBusinesses.length === 0 && pendingItems.length === 0) {
      showToast(
        'در حال حاضر درخواست تسویه باز یا پرونده سالنی با مانده تسویه‌نشده وجود ندارد.',
        'info'
      );
      return 0;
    }

    const batchTimeCode = `PAYA-BATCH-${Math.floor(10000 + Math.random() * 89999)}`;
    const newlyCreated: SettlementRequestItem[] = eligibleBusinesses.map(
      (b, idx) => {
        const dossier = computeBusinessBookingDossierNumbers(b);
        const rawSheba = (b.bankShebaNumber || '').trim();
        const code = `${batchTimeCode}-${idx + 1}`;

        sendPlatformBusinessNotice({
          targetBusinessId: b.id,
          targetBusinessName: b.name,
          title: `📊 صورتحساب تسویه هفتگی شبا (کد پایا: ${code})`,
          message: `مدیریت محترم «${b.name}»؛ بابت ${toPersianDigits(
            dossier.bookingsCount
          )} رزرو ثبت‌شده: ۱) جمع کل خدمات ارائه‌شده: ${toPersianDigits(
            dossier.totalServicePriceToman.toLocaleString('fa-IR')
          )} تومان | ۲) دریافتی حضوری شما در سالن: ${toPersianDigits(
            dossier.totalRemainingInSalonToman.toLocaleString('fa-IR')
          )} تومان | ۳) بیعانه دریافتی آنلاین (${toPersianDigits(
            dossier.depositPercent
          )}٪): ${toPersianDigits(
            dossier.totalDepositToman.toLocaleString('fa-IR')
          )} تومان | ۴) کسر کارمزد پلتفرم (${toPersianDigits(
            dossier.commissionPercent
          )}٪ از کل خدمات): ${toPersianDigits(
            dossier.totalCommissionToman.toLocaleString('fa-IR')
          )} تومان | ۵) خالص واریزشده به شبای شما (بیعانه منهای کارمزد): ${toPersianDigits(
            dossier.pendingPayoutToman.toLocaleString('fa-IR')
          )} تومان.`,
        });

        return {
          id: `STL-${Date.now()}-${idx}`,
          businessId: b.id,
          businessName: b.name,
          ownerName: b.bankAccountHolder || b.ownerName || 'مدیر سالن',
          ownerPhone: b.ownerPhone || b.phoneDisplay || '',
          shebaNumber: rawSheba
            ? rawSheba.startsWith('IR')
              ? rawSheba
              : `IR${rawSheba}`
            : 'واریز به حساب ثبت‌شده سالن',
          cardNumber: b.bankCardNumber,
          amountToman: dossier.totalDepositToman,
          commissionToman: dossier.totalCommissionToman,
          netPayoutToman: dossier.pendingPayoutToman,
          bookingsCount: dossier.bookingsCount,
          totalServiceAmountToman: dossier.totalServicePriceToman,
          totalDepositCollectedToman: dossier.totalDepositToman,
          createdAtJalali: 'امروز (تسویه هفتگی پایا)',
          status: 'PAID',
          paidTrackingCode: code,
          paidAtJalali: 'امروز',
        };
      }
    );

    setSettlementRequests((prev) => {
      const updatedPrev = prev.map((s) =>
        s.status === 'PENDING'
          ? {
              ...s,
              status: 'PAID' as const,
              paidTrackingCode: s.paidTrackingCode || batchTimeCode,
              paidAtJalali: 'امروز',
            }
          : s
      );
      const next = [...newlyCreated, ...updatedPrev];
      try {
        window.localStorage.setItem(
          'timeto_settlement_requests_v1',
          JSON.stringify(next)
        );
      } catch {
        // ignore
      }
      if (dataMode === 'real') {
        void realApiClient
          .savePlatformSharedState({ settlementRequests: next })
          .catch(() => {});
      }
      return next;
    });

    const totalCount = eligibleBusinesses.length + pendingItems.length;
    showToast(
      `تسویه هفتگی پایا (شبا) برای ${toPersianDigits(totalCount)} سالن انجام شد و صورتحساب تفکیکی برای صاحبان کسب‌وکار ارسال گردید.`
    );
    return totalCount;
  };

  const persistCategories = (next: CategoryItem[]) => {
    try {
      window.localStorage.setItem(
        'timeto_custom_categories_v2',
        JSON.stringify(next)
      );
    } catch {
      // ignore
    }
  };

  const addCategory = (item: Omit<CategoryItem, 'id'>) => {
    const localNew: CategoryItem = { ...item, id: makeUniqueId('cat') };
    setCategories((prev) => {
      const next = [localNew, ...prev];
      persistCategories(next);
      return next;
    });

    if (dataMode === 'real') {
      void realApiClient
        .createCategory(item)
        .then((res) => {
          setCategories((prev) => {
            const next = prev.map((c) => (c.id === localNew.id ? res.item : c));
            persistCategories(next);
            return next;
          });
          showToast(`دسته‌بندی «${res.item.title}» ذخیره شد.`);
        })
        .catch(() => {
          showToast(`دسته‌بندی «${item.title}» به فهرست اضافه شد.`);
        });
      return;
    }

    showToast(`دسته‌بندی «${item.title}» به فهرست اضافه شد.`);
  };

  const updateCategory = (id: string, patch: Partial<CategoryItem>) => {
    setCategories((prev) => {
      const next = prev.map((c) => (c.id === id ? { ...c, ...patch } : c));
      persistCategories(next);
      return next;
    });

    if (dataMode === 'real') {
      void realApiClient
        .updateCategory(id, patch)
        .then((res) => {
          setCategories((prev) => {
            const next = prev.map((c) => (c.id === id ? res.item : c));
            persistCategories(next);
            return next;
          });
          showToast('دسته‌بندی با موفقیت ویرایش شد.');
        })
        .catch(() => {
          showToast('دسته‌بندی با موفقیت ویرایش شد.');
        });
      return;
    }

    showToast('دسته‌بندی ویرایش شد.');
  };

  const deleteCategory = (id: string) => {
    setCategories((prev) => {
      const next = prev.filter((c) => c.id !== id);
      persistCategories(next);
      return next;
    });
    showToast('دسته‌بندی انتخاب‌شده حذف شد.', 'warning');
  };

  const reorderCategory = (id: string, direction: 'UP' | 'DOWN') => {
    setCategories((prev) => {
      const idx = prev.findIndex((c) => c.id === id);
      if (idx < 0) return prev;
      const targetIdx = direction === 'UP' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const next = [...prev];
      const temp = next[idx];
      next[idx] = next[targetIdx];
      next[targetIdx] = temp;
      persistCategories(next);
      return next;
    });
    showToast('اولویت نمایش دسته‌بندی بروزرسانی شد.', 'info');
  };

  const addGalleryItem = (item: Omit<GalleryItem, 'id'>) => {
    const persistGalleryItemLocally = (newItem: GalleryItem) => {
      try {
        const savedRaw = window.localStorage.getItem('timeto_saved_gallery_v1');
        const savedList: GalleryItem[] = savedRaw ? JSON.parse(savedRaw) : [];
        const nextList = [
          newItem,
          ...(Array.isArray(savedList)
            ? savedList.filter((x) => x.id !== newItem.id)
            : []),
        ];
        window.localStorage.setItem(
          'timeto_saved_gallery_v1',
          JSON.stringify(nextList)
        );
      } catch {
        // ignore storage quota
      }
    };

    const localItem: GalleryItem = {
      ...item,
      id: makeUniqueId('gal'),
    };
    persistGalleryItemLocally(localItem);
    setGallery((prev) => [localItem, ...prev]);

    if (dataMode === 'real') {
      beginServerMutation();
      void realApiClient
        .createGalleryItem(item)
        .then((res) => {
          const mergedItem: GalleryItem = {
            ...res.item,
            imageUrl: item.imageUrl || res.item.imageUrl,
            compressedSizeKb: item.compressedSizeKb,
          };
          persistGalleryItemLocally(mergedItem);
          setGallery((prev) =>
            prev.map((g) => (g.id === localItem.id ? mergedItem : g))
          );
          showToast('تصویر نمونه‌کار با موفقیت در گالری سالن ذخیره شد ✓');
        })
        .catch((err) => {
          showToast(
            err instanceof ApiClientError && err.message
              ? err.message
              : 'ذخیره تصویر نمونه‌کار در سرور با خطا مواجه شد. لطفاً دوباره تلاش کنید.',
            'danger'
          );
        })
        .finally(() => {
          endServerMutation();
        });
      return;
    }

    showToast('تصویر نمونه‌کار جدید به گالری سالن اضافه شد ✓');
  };

  const removeGalleryItem = (id: string) => {
    const deletedGalSnapshot = gallery.find((g) => g.id === id);
    try {
      const savedRaw = window.localStorage.getItem('timeto_saved_gallery_v1');
      if (savedRaw) {
        const savedList: GalleryItem[] = JSON.parse(savedRaw);
        if (Array.isArray(savedList)) {
          window.localStorage.setItem(
            'timeto_saved_gallery_v1',
            JSON.stringify(savedList.filter((g) => g.id !== id))
          );
        }
      }
      const deletedRaw = window.localStorage.getItem(
        'timeto_deleted_gallery_ids_v1'
      );
      const deletedList: string[] = deletedRaw ? JSON.parse(deletedRaw) : [];
      if (!deletedList.includes(id)) {
        window.localStorage.setItem(
          'timeto_deleted_gallery_ids_v1',
          JSON.stringify([...deletedList, id])
        );
      }
    } catch {
      // ignore
    }

    setGallery((prev) => prev.filter((g) => g.id !== id));

    if (dataMode === 'real') {
      beginServerMutation();
      void realApiClient
        .deleteGalleryItem(id)
        .then(() => {
          showToast('تصویر نمونه‌کار از گالری حذف شد.', 'info');
        })
        .catch((err) => {
          if (deletedGalSnapshot) {
            setGallery((prev) =>
              prev.some((g) => g.id === deletedGalSnapshot.id)
                ? prev
                : [deletedGalSnapshot, ...prev]
            );
          }
          showToast(
            err instanceof ApiClientError && err.message
              ? err.message
              : 'حذف تصویر از سرور انجام نشد. لطفاً دوباره تلاش کنید.',
            'danger'
          );
        })
        .finally(() => {
          endServerMutation();
        });
      return;
    }

    showToast('تصویر نمونه‌کار از گالری حذف شد.', 'info');
  };

  const addCampaign = (item: Omit<MarketingCampaignItem, 'id'>) => {
    const resolvedBusinessId =
      item.businessId || currentBusiness?.id || currentBusiness?.slug || '';
    const payload: Omit<MarketingCampaignItem, 'id'> = {
      ...item,
      ...(resolvedBusinessId ? { businessId: resolvedBusinessId } : {}),
    };
    if (dataMode === 'real') {
      void realApiClient
        .createCampaign(payload)
        .then((res) => {
          setCampaigns((prev) => [res.item, ...prev]);
          showToast('کمپین تبلیغاتی در پایگاه داده ثبت شد.');
        })
        .catch((err: unknown) => {
          showToast(
            err instanceof Error
              ? err.message
              : 'خطا در ثبت کمپین در دیتابیس',
            'danger'
          );
        });
      return;
    }

    setCampaigns((prev) => [{ ...payload, id: makeUniqueId('cmp') }, ...prev]);
    showToast('کمپین تبلیغاتی ایجاد شد.');
  };

  const normalizeIranMobile = (raw: string): string => {
    const digits = (raw || '')
      .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
      .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
      .replace(/\D/g, '');
    if (digits.length === 10 && digits.startsWith('9')) {
      return `0${digits}`;
    }
    if (digits.length === 12 && digits.startsWith('989')) {
      return `0${digits.slice(2)}`;
    }
    return digits;
  };

  const formatMaskedPhoneDisplay = (cleanPhone: string): string => {
    if (!/^09\d{9}$/.test(cleanPhone)) return cleanPhone;
    const toFa = (s: string) =>
      s.replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)] || d);
    return `${toFa(cleanPhone.slice(0, 4))}***${toFa(cleanPhone.slice(7))}`;
  };

  const persistManualCustomerList = (list: CustomerRecord[]) => {
    try {
      window.localStorage.setItem(
        'timeto_manual_customers_v1',
        JSON.stringify(list)
      );
    } catch {
      // ignore
    }
  };

  const addCustomer = (input: {
    fullName: string;
    phone: string;
    city?: string;
    favoriteService?: string;
    totalVisits?: number;
    totalSpentToman?: number;
    lastVisitJalali?: string;
    notes?: string;
    businessId?: string;
  }): CustomerRecord | null => {
    const cleanName = input.fullName.trim();
    const cleanPhone = normalizeIranMobile(input.phone);

    if (!cleanName) {
      showToast('لطفاً نام و نام خانوادگی مشتری را وارد کنید.', 'warning');
      return null;
    }
    if (!/^09\d{9}$/.test(cleanPhone)) {
      showToast(
        'شماره موبایل مشتری باید ۱۱ رقم و با پیش‌شماره ۰۹ باشد (مثال: ۰۹۱۳۱۲۳۴۵۶۷).',
        'warning'
      );
      return null;
    }

    const targetBizId =
      input.businessId || currentBusiness?.id || ownedBusinessId || 'biz-1';
    const targetCity = input.city?.trim() || currentBusiness?.city || 'اصفهان';

    const existing = customers.find(
      (c) =>
        extractCustomerMobile11(c.phone, c.phoneMasked) === cleanPhone &&
        (!c.businessId ||
          c.businessId === targetBizId ||
          (currentBusiness?.slug ? c.businessId === currentBusiness.slug : false))
    );

    if (existing) {
      const updatedRecord: CustomerRecord = {
        ...existing,
        businessId: existing.businessId || targetBizId,
        fullName: cleanName,
        phone: cleanPhone,
        phoneMasked: formatMaskedPhoneDisplay(cleanPhone),
        city: targetCity,
        favoriteService:
          input.favoriteService?.trim() || existing.favoriteService,
        totalVisits:
          typeof input.totalVisits === 'number'
            ? input.totalVisits
            : existing.totalVisits,
        totalSpentToman:
          typeof input.totalSpentToman === 'number'
            ? input.totalSpentToman
            : existing.totalSpentToman,
        lastVisitJalali: input.lastVisitJalali?.trim() || existing.lastVisitJalali,
        notes: input.notes?.trim() || existing.notes,
      };
      setCustomers((prev) => {
        const next = prev.map((c) =>
          c.id === existing.id ? updatedRecord : c
        );
        persistManualCustomerList(next);
        return next;
      });
      showToast(
        `پرونده «${cleanName}» با این شماره موبایل قبلاً ثبت شده بود و اطلاعاتش بروزرسانی شد.`,
        'info'
      );
      return updatedRecord;
    }

    const newCustomer: CustomerRecord = {
      id: `cus-man-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`,
      businessId: targetBizId,
      fullName: cleanName,
      phone: cleanPhone,
      phoneMasked: formatMaskedPhoneDisplay(cleanPhone),
      city: targetCity,
      totalVisits:
        typeof input.totalVisits === 'number' && input.totalVisits >= 0
          ? input.totalVisits
          : 1,
      lastVisitJalali: input.lastVisitJalali?.trim() || 'امروز',
      totalSpentToman:
        typeof input.totalSpentToman === 'number' && input.totalSpentToman >= 0
          ? input.totalSpentToman
          : 0,
      favoriteService: input.favoriteService?.trim() || 'خدمات عمومی سالن',
      notes:
        input.notes?.trim() ||
        'ثبت‌شده به صورت دستی توسط مدیریت سالن در لیست مشتریان',
      sourceLabel: 'MANUAL',
    };

    setCustomers((prev) => {
      const next = [newCustomer, ...prev];
      persistManualCustomerList(next);
      return next;
    });

    showToast(`مشتری «${cleanName}» با موفقیت به باشگاه مشتریان سالن اضافه شد.`);
    return newCustomer;
  };

  const addCustomersBulk = (
    items: Array<{
      fullName: string;
      phone: string;
      favoriteService?: string;
      notes?: string;
      totalVisits?: number;
      totalSpentToman?: number;
    }>,
    businessId?: string
  ): { addedCount: number; updatedCount: number } => {
    const targetBizId =
      businessId || currentBusiness?.id || ownedBusinessId || 'biz-1';
    const targetCity = currentBusiness?.city || 'اصفهان';

    let addedCount = 0;
    let updatedCount = 0;

    setCustomers((prev) => {
      const nextList = [...prev];
      for (const rawItem of items) {
        const cleanName = (rawItem.fullName || '').trim();
        const cleanPhone = normalizeIranMobile(rawItem.phone || '');
        if (!cleanName || !/^09\d{9}$/.test(cleanPhone)) {
          continue;
        }
        const existingIdx = nextList.findIndex(
          (c) =>
            extractCustomerMobile11(c.phone, c.phoneMasked) === cleanPhone &&
            (!c.businessId ||
              c.businessId === targetBizId ||
              (currentBusiness?.slug ? c.businessId === currentBusiness.slug : false))
        );
        if (existingIdx >= 0) {
          const ex = nextList[existingIdx];
          nextList[existingIdx] = {
            ...ex,
            businessId: ex.businessId || targetBizId,
            fullName: cleanName || ex.fullName,
            phone: cleanPhone,
            phoneMasked: formatMaskedPhoneDisplay(cleanPhone),
            favoriteService:
              rawItem.favoriteService?.trim() || ex.favoriteService,
            notes: rawItem.notes?.trim() || ex.notes,
            totalVisits:
              typeof rawItem.totalVisits === 'number'
                ? rawItem.totalVisits
                : ex.totalVisits,
          };
          updatedCount += 1;
        } else {
          nextList.unshift({
            id: `cus-bulk-${Date.now()}-${Math.floor(1000 + Math.random() * 8999)}-${addedCount}`,
            businessId: targetBizId,
            fullName: cleanName,
            phone: cleanPhone,
            phoneMasked: formatMaskedPhoneDisplay(cleanPhone),
            city: targetCity,
            totalVisits:
              typeof rawItem.totalVisits === 'number' && rawItem.totalVisits >= 0
                ? rawItem.totalVisits
                : 1,
            lastVisitJalali: 'ثبت گروهی',
            totalSpentToman:
              typeof rawItem.totalSpentToman === 'number' &&
              rawItem.totalSpentToman >= 0
                ? rawItem.totalSpentToman
                : 0,
            favoriteService:
              rawItem.favoriteService?.trim() || 'مشتری حضوری سالن',
            notes:
              rawItem.notes?.trim() ||
              'افزوده‌شده در ورود گروهی مشتریان قبلی سالن',
            sourceLabel: 'BULK_IMPORT',
          });
          addedCount += 1;
        }
      }
      persistManualCustomerList(nextList);
      return nextList;
    });

    if (addedCount > 0 || updatedCount > 0) {
      showToast(
        `${addedCount} مشتری جدید اضافه شد${updatedCount > 0 ? ` و ${updatedCount} پرونده قبلی بروزرسانی شد` : ''}.`
      );
    } else {
      showToast(
        'هیچ ردیف معتبری (شامل نام و شماره موبایل ۱۱ رقمی با شروع ۰۹) یافت نشد.',
        'warning'
      );
    }
    return { addedCount, updatedCount };
  };

  const updateCustomer = (id: string, patch: Partial<CustomerRecord>) => {
    setCustomers((prev) => {
      const next = prev.map((c) => {
        if (c.id !== id) return c;
        const nextPhone = patch.phone
          ? normalizeIranMobile(patch.phone)
          : c.phone;
        return {
          ...c,
          ...patch,
          phone: nextPhone,
          phoneMasked: nextPhone
            ? formatMaskedPhoneDisplay(nextPhone)
            : patch.phoneMasked || c.phoneMasked,
        };
      });
      persistManualCustomerList(next);
      return next;
    });
    showToast('اطلاعات پرونده مشتری بروزرسانی شد.');
  };

  const deleteCustomer = (id: string, phone?: string) => {
    const matchedRecord = customers.find((c) => c.id === id);
    const phone11 = extractCustomerMobile11(
      phone || matchedRecord?.phone,
      matchedRecord?.phoneMasked
    );
    const keysToAdd = [id];
    if (phone11 && /^09\d{9}$/.test(phone11)) {
      keysToAdd.push(`phone:${phone11}`);
    }

    setDeletedCustomerKeys((prev) => {
      const nextSet = new Set(prev);
      keysToAdd.forEach((k) => nextSet.add(k));
      const nextArr = Array.from(nextSet);
      try {
        window.localStorage.setItem(
          'timeto_deleted_customer_ids_v1',
          JSON.stringify(nextArr)
        );
      } catch {
        // ignore
      }
      return nextArr;
    });

    setCustomers((prev) => {
      const next = prev.filter((c) => {
        if (c.id === id) return false;
        if (
          phone11 &&
          /^09\d{9}$/.test(phone11) &&
          extractCustomerMobile11(c.phone, c.phoneMasked) === phone11
        ) {
          return false;
        }
        return true;
      });
      persistManualCustomerList(next);
      return next;
    });

    if (dataMode === 'real') {
      void realApiClient
        .deleteCustomer(id, {
          businessId: currentBusiness?.id,
          phone: phone11 || undefined,
        })
        .catch(() => {
          // keep local suppression even if row was appointment-derived only
        });
    }

    showToast('پرونده مشتری از لیست حذف شد.', 'info');
  };

  const recalculateBusinessAndSpecialistRating = (
    targetBusinessId: string,
    nextReviews: ReviewItem[],
    targetSpecialistSlug?: string
  ) => {
    const bizReviews = nextReviews.filter((r) => r.businessId === targetBusinessId);
    const count = bizReviews.length;
    const avg =
      count > 0
        ? Math.round(
            (bizReviews.reduce((sum, r) => sum + Number(r.rating || 5), 0) /
              count) *
              10
          ) / 10
        : 5.0;

    setBusinesses((prev) =>
      prev.map((b) =>
        b.id === targetBusinessId
          ? { ...b, rating: avg, reviewCount: count }
          : b
      )
    );

    if (targetSpecialistSlug) {
      const spcReviews = nextReviews.filter(
        (r) => r.specialistSlug === targetSpecialistSlug
      );
      if (spcReviews.length > 0) {
        const spcAvg =
          Math.round(
            (spcReviews.reduce((sum, r) => sum + Number(r.rating || 5), 0) /
              spcReviews.length) *
              10
          ) / 10;
        setSpecialists((prev) =>
          prev.map((sp) =>
            sp.slug === targetSpecialistSlug ? { ...sp, rating: spcAvg } : sp
          )
        );
      }
    }
  };

  const addReview = async (input: {
    businessId: string;
    specialistSlug?: string;
    serviceTitle: string;
    rating: number;
    comment: string;
  }): Promise<boolean> => {
    const moderation = validateReviewContent(input.comment);
    if (!moderation.valid) {
      showToast(
        moderation.reason || 'متن دیدگاه نامعتبر است.',
        'warning'
      );
      return false;
    }

    const authorName = authUser?.fullName || 'کاربر تایم‌تو';
    const authorPhone = authUser?.phone || undefined;

    if (dataMode === 'real') {
      try {
        const res = await realApiClient.createReview({
          ...input,
          authorName,
          authorPhone,
        });
        setReviews((prev) => {
          const next = [res.item, ...prev.filter((r) => r.id !== res.item.id)];
          try {
            const savedRaw =
              window.localStorage.getItem('timeto_local_reviews_v1') || '[]';
            const savedList: ReviewItem[] = JSON.parse(savedRaw);
            window.localStorage.setItem(
              'timeto_local_reviews_v1',
              JSON.stringify([
                res.item,
                ...savedList.filter((r) => r.id !== res.item.id),
              ])
            );
          } catch {
            // ignore
          }
          recalculateBusinessAndSpecialistRating(
            input.businessId,
            next,
            input.specialistSlug
          );
          return next;
        });
        showToast('دیدگاه و امتیاز شما با موفقیت ثبت و منتشر شد.');
        return true;
      } catch (err) {
        if (
          err instanceof ApiClientError &&
          (err.errorCode === 'PROHIBITED_PROFANITY' ||
            err.errorCode === 'GIBBERISH' ||
            err.errorCode === 'TOO_SHORT')
        ) {
          showToast(err.message, 'warning');
          return false;
        }
        // اگر سالن محلی بود و هنوز در دیتابیس ثبت نشده بود، در وضعیت کلاینت ذخیره شود
      }
    }

    const todayJalali = getUpcomingJalaliDays(1)[0]?.dateJalali || '۱۴۰۳/۰۸/۲۱';
    const newReview: ReviewItem = {
      id: `rev-${Date.now()}`,
      businessId: input.businessId,
      specialistSlug: input.specialistSlug,
      authorName,
      authorPhone,
      serviceTitle: input.serviceTitle,
      rating: input.rating,
      dateJalali: todayJalali,
      comment: input.comment.trim(),
    };
    setReviews((prev) => {
      const next = [newReview, ...prev];
      try {
        const savedRaw =
          window.localStorage.getItem('timeto_local_reviews_v1') || '[]';
        const savedList: ReviewItem[] = JSON.parse(savedRaw);
        window.localStorage.setItem(
          'timeto_local_reviews_v1',
          JSON.stringify([newReview, ...savedList])
        );
      } catch {
        // ignore
      }
      recalculateBusinessAndSpecialistRating(
        input.businessId,
        next,
        input.specialistSlug
      );
      return next;
    });
    showToast('دیدگاه و امتیاز شما با موفقیت ثبت و منتشر شد.');
    return true;
  };

  const replyToReview = async (
    reviewId: string,
    replyText: string
  ): Promise<boolean> => {
    const cleanReply = replyText.trim();
    if (!cleanReply) {
      showToast('لطفاً متن پاسخ مدیریت سالن را وارد کنید.', 'warning');
      return false;
    }

    const moderation = validateReviewContent(cleanReply);
    if (!moderation.valid && moderation.code === 'PROHIBITED_PROFANITY') {
      showToast(
        'پاسخ مدیریت سالن نباید حاوی الفاظ توهین‌آمیز باشد.',
        'warning'
      );
      return false;
    }

    const replyDate = getUpcomingJalaliDays(1)[0]?.dateJalali || '۱۴۰۳/۰۸/۲۱';
    if (dataMode === 'real') {
      try {
        await realApiClient.replyReview(reviewId, cleanReply, replyDate);
      } catch {
        // ادامه با ذخیره در وضعیت محلی
      }
    }

    try {
      const metaRaw =
        window.localStorage.getItem('timeto_review_moderation_meta_v1') || '{}';
      const meta = JSON.parse(metaRaw);
      meta[reviewId] = {
        ...(meta[reviewId] || {}),
        salonReply: cleanReply,
        salonReplyDateJalali: replyDate,
      };
      window.localStorage.setItem(
        'timeto_review_moderation_meta_v1',
        JSON.stringify(meta)
      );
    } catch {
      // ignore
    }

    setReviews((prev) =>
      prev.map((r) =>
        r.id === reviewId
          ? {
              ...r,
              salonReply: cleanReply,
              salonReplyDateJalali: replyDate,
            }
          : r
      )
    );
    showToast('پاسخ مدیریت سالن زیر دیدگاه مشتری ثبت شد.');
    return true;
  };

  const reportReviewAbuse = async (
    reviewId: string,
    reason: string
  ): Promise<boolean> => {
    const cleanReason =
      reason.trim() || 'گزارش فحاشی، توهین یا متن جفنگ جهت بررسی مدیر کل';
    const targetRev = reviews.find((r) => r.id === reviewId);

    if (dataMode === 'real') {
      try {
        await realApiClient.reportReview(reviewId, cleanReason);
      } catch {
        // ادامه با ذخیره محلی
      }
    }

    try {
      const metaRaw =
        window.localStorage.getItem('timeto_review_moderation_meta_v1') || '{}';
      const meta = JSON.parse(metaRaw);
      meta[reviewId] = {
        ...(meta[reviewId] || {}),
        isReportedBySalon: true,
        reportReason: cleanReason,
      };
      window.localStorage.setItem(
        'timeto_review_moderation_meta_v1',
        JSON.stringify(meta)
      );
    } catch {
      // ignore
    }

    setReviews((prev) =>
      prev.map((r) =>
        r.id === reviewId
          ? {
              ...r,
              isReportedBySalon: true,
              reportReason: cleanReason,
            }
          : r
      )
    );

    if (targetRev) {
      const targetBiz = businesses.find((b) => b.id === targetRev.businessId);
      const reportNotif: AdminNotificationItem = {
        id: `notif-rev-${Date.now()}`,
        type: 'NEW_SUPPORT_TICKET',
        title: `گزارش دیدگاه نامناسب در «${targetBiz?.name || 'سالن'}»`,
        message: `صاحب سالن دیدگاه «${targetRev.authorName}» را به علت «${cleanReason}» برای بررسی فحاشی/جفنگ گزارش کرد.`,
        businessId: targetRev.businessId,
        businessName: targetBiz?.name,
        ownerName: targetRev.authorName,
        createdAtJalali: 'امروز',
        isRead: false,
      };
      setAdminNotifications((prev) => {
        const next = [reportNotif, ...prev];
        try {
          window.localStorage.setItem(
            'timeto_admin_notifications_v1',
            JSON.stringify(next)
          );
        } catch {
          // ignore
        }
        return next;
      });
    }

    showToast(
      'گزارش شما برای مدیر کل ارسال شد. توجه: دیدگاه‌های منفی محترمانه حذف نمی‌شوند و فقط فحاشی یا جفنگ توسط مدیر کل پاک می‌شود.',
      'info'
    );
    return true;
  };

  const deleteReviewByAdmin = async (reviewId: string): Promise<boolean> => {
    const targetRev = reviews.find((r) => r.id === reviewId);
    if (dataMode === 'real') {
      try {
        await realApiClient.deleteReviewAdmin(reviewId);
      } catch {
        // ادامه با حذف در کلاینت
      }
    }

    try {
      const delRaw =
        window.localStorage.getItem('timeto_deleted_review_ids_v1') || '[]';
      const delList: string[] = JSON.parse(delRaw);
      if (!delList.includes(reviewId)) {
        delList.push(reviewId);
        window.localStorage.setItem(
          'timeto_deleted_review_ids_v1',
          JSON.stringify(delList)
        );
      }
      const savedRaw =
        window.localStorage.getItem('timeto_local_reviews_v1') || '[]';
      const savedList: ReviewItem[] = JSON.parse(savedRaw);
      window.localStorage.setItem(
        'timeto_local_reviews_v1',
        JSON.stringify(savedList.filter((r) => r.id !== reviewId))
      );
    } catch {
      // ignore
    }

    setReviews((prev) => {
      const next = prev.filter((r) => r.id !== reviewId);
      if (targetRev) {
        recalculateBusinessAndSpecialistRating(
          targetRev.businessId,
          next,
          targetRev.specialistSlug
        );
      }
      return next;
    });
    showToast('دیدگاه حاوی توهین/جفنگ توسط مدیر کل حذف شد و امتیاز سالن بروزرسانی گردید.', 'info');
    return true;
  };

  const updateOnboardingDraft = (patch: Partial<OnboardingDraft>) => {
    setOnboardingDraft((prev) => ({ ...prev, ...patch }));
  };

  const markAdminNotificationRead = (id: string) => {
    setAdminNotifications((prev) => {
      const next = prev.map((n) => (n.id === id ? { ...n, isRead: true } : n));
      try {
        window.localStorage.setItem(
          'timeto_admin_notifications_v1',
          JSON.stringify(next)
        );
      } catch {
        // ignore
      }
      if (dataMode === 'real') {
        void fetch('/api/v1/admin/notifications/read', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ id }),
        }).catch(() => {});
      }
      return next;
    });
  };

  const clearAllAdminNotifications = () => {
    setAdminNotifications((prev) => {
      const next = prev.map((n) => ({ ...n, isRead: true }));
      try {
        window.localStorage.setItem(
          'timeto_admin_notifications_v1',
          JSON.stringify(next)
        );
      } catch {
        // ignore
      }
      if (dataMode === 'real') {
        void fetch('/api/v1/admin/notifications/read', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ clearAll: true }),
        }).catch(() => {});
      }
      return next;
    });
    showToast('تمامی اعلان‌های مدیریت خوانده شد.', 'info');
  };

  const updateAdminNotificationSettings = (
    patch: Partial<AdminNotificationSettings>
  ) => {
    setAdminNotificationSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem(
          'timeto_admin_notify_settings_v1',
          JSON.stringify(next)
        );
      } catch {
        // ignore
      }
      return next;
    });
    showToast('تنظیمات مدیر کل و اطلاع‌رسانی ذخیره شد.');
  };

  const submitSupportTicket = (input: {
    senderName?: string;
    senderPhone?: string;
    categoryLabel: string;
    subject: string;
    message: string;
    senderRole?: 'CUSTOMER' | 'BUSINESS_OWNER';
    businessId?: string;
    businessName?: string;
  }): SupportTicketItem => {
    const isBizRole =
      input.senderRole === 'BUSINESS_OWNER' ||
      Boolean(input.businessId) ||
      Boolean(ownedBusinessId) ||
      Boolean(authUser?.roles?.includes('BUSINESS_OWNER'));

    const matchedBiz =
      businesses.find((b) => b.id === (input.businessId || ownedBusinessId)) ||
      (isBizRole ? currentBusiness : null);

    const newTicket: SupportTicketItem = {
      id: `TCK-${Math.floor(1000 + Math.random() * 9000)}`,
      senderRole: isBizRole ? 'BUSINESS_OWNER' : 'CUSTOMER',
      senderName:
        input.senderName?.trim() ||
        matchedBiz?.ownerName ||
        authUser?.fullName ||
        'کاربر تایم تو',
      senderPhone:
        input.senderPhone?.trim() ||
        matchedBiz?.ownerPhone ||
        authUser?.phone ||
        'ثبت‌نشده',
      businessId: matchedBiz?.id || input.businessId,
      businessName: input.businessName || matchedBiz?.name,
      categoryLabel: input.categoryLabel,
      subject: input.subject.trim(),
      message: input.message.trim(),
      createdAtJalali: 'امروز',
      status: 'OPEN',
    };

    setSupportTickets((prev) => {
      const next = [newTicket, ...prev];
      try {
        window.localStorage.setItem(
          'timeto_support_tickets_v1',
          JSON.stringify(next)
        );
      } catch {
        // ignore
      }
      return next;
    });

    const ticketNotif: AdminNotificationItem = {
      id: `notif-tck-${Date.now()}`,
      type: 'NEW_SUPPORT_TICKET',
      title: `تیکت پشتیبانی جدید: ${newTicket.subject}`,
      message: `${
        newTicket.senderRole === 'BUSINESS_OWNER'
          ? `صاحب کسب‌وکار «${newTicket.businessName || newTicket.senderName}»`
          : `مشتری (${newTicket.senderName})`
      } — تماس: ${newTicket.senderPhone}`,
      businessId: newTicket.businessId,
      businessName: newTicket.businessName,
      ownerName: newTicket.senderName,
      ownerPhone: newTicket.senderPhone,
      city: matchedBiz?.city || 'اصفهان',
      ticketId: newTicket.id,
      createdAtJalali: 'امروز',
      isRead: false,
    };

    setAdminNotifications((prev) => {
      const next = [ticketNotif, ...prev];
      try {
        window.localStorage.setItem(
          'timeto_admin_notifications_v1',
          JSON.stringify(next)
        );
      } catch {
        // ignore
      }
      return next;
    });

    showToast(
      `تیکت شما با کد ${newTicket.id} برای مدیریت کلان ارسال شد و پاسخ آن در همین بخش درج خواهد شد.`
    );
    return newTicket;
  };

  const replySupportTicket = (
    ticketId: string,
    replyText: string,
    status: 'ANSWERED' | 'CLOSED' = 'ANSWERED'
  ) => {
    setSupportTickets((prev) => {
      const next = prev.map((t) =>
        t.id === ticketId
          ? {
              ...t,
              adminReply: replyText.trim(),
              repliedAtJalali: 'امروز',
              status,
            }
          : t
      );
      try {
        window.localStorage.setItem(
          'timeto_support_tickets_v1',
          JSON.stringify(next)
        );
      } catch {
        // ignore
      }
      return next;
    });

    setAdminNotifications((prev) => {
      const next = prev.map((n) =>
        n.ticketId === ticketId ? { ...n, isRead: true } : n
      );
      try {
        window.localStorage.setItem(
          'timeto_admin_notifications_v1',
          JSON.stringify(next)
        );
      } catch {
        // ignore
      }
      return next;
    });

    showToast('پاسخ شما برای تیکت پشتیبانی ثبت شد.');
  };

  const sendBusinessCustomerSms = async (input: {
    businessId?: string;
    recipientPhones: string[];
    messageText: string;
    templateTitle?: string;
  }): Promise<boolean> => {
    const targetBiz =
      businesses.find((b) => b.id === input.businessId) ??
      currentBusiness ??
      businesses[0];
    if (!targetBiz) {
      showToast('کسب‌وکار فعالی یافت نشد.', 'danger');
      return false;
    }

    const cleanPhones = Array.from(
      new Set(
        input.recipientPhones
          .map((p) =>
            p
              .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
              .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
              .replace(/\D/g, '')
          )
          .filter((p) => /^09\d{9}$/.test(p))
      )
    );

    if (cleanPhones.length === 0) {
      showToast(
        'لطفاً حداقل یک شماره موبایل معتبر ۱۱ رقمی (با شروع ۰۹) انتخاب یا وارد کنید.',
        'warning'
      );
      return false;
    }

    if (!input.messageText.trim()) {
      showToast('لطفاً متن پیامک را وارد کنید.', 'warning');
      return false;
    }

    // کسر دقیق دوکیف‌پولی: ابتدا سهمیه هدیه دوره فعلی و سپس اعتبار بسته‌های پیامکی بدون انقضا
    const deduction = computeSmsDeduction({
      business: targetBiz,
      appointments,
      activePlanId,
      recipientCount: cleanPhones.length,
    });

    if (!deduction.ok) {
      showToast(
        `موجودی پیامک قابل ارسال شما (${toPersianDigits(deduction.remainingBefore)} پیامک) کمتر از تعداد گیرندگان انتخابی (${toPersianDigits(cleanPhones.length)} نفر) است. لطفاً ابتدا از بخش شارژ پیامک بسته تهیه کنید.`,
        'warning'
      );
      return false;
    }

    let finalSentCount = deduction.nextSmsSentCount;
    let finalPlanUsed = deduction.nextPlanSmsUsedInCycle;
    let finalExtraBalance = deduction.nextExtraSmsBalance;

    if (dataMode === 'real') {
      try {
        const apiRes = await realApiClient.sendBusinessSms({
          businessId: targetBiz.id,
          recipientPhones: cleanPhones,
          messageText: input.messageText.trim(),
          templateTitle: input.templateTitle,
        });
        if (typeof apiRes.smsSentCount === 'number') {
          finalSentCount = apiRes.smsSentCount;
        }
        if (typeof apiRes.planSmsUsedInCycle === 'number') {
          finalPlanUsed = apiRes.planSmsUsedInCycle;
        }
        if (typeof apiRes.extraSmsBalance === 'number') {
          finalExtraBalance = apiRes.extraSmsBalance;
        }
      } catch (err) {
        if (
          err instanceof ApiClientError &&
          (err.errorCode === 'INSUFFICIENT_SMS_BALANCE' ||
            err.status === 400 ||
            err.status === 403)
        ) {
          showToast(
            err.message ||
              'موجودی پیامک شما کافی نیست. لطفاً ابتدا بسته پیامک شارژ کنید.',
            'warning'
          );
          return false;
        }
        showToast(
          'خطا در ارتباط با سرور پیامک؛ لطفاً لحظه‌ای دیگر دوباره تلاش کنید.',
          'danger'
        );
        return false;
      }
    }

    if (dataMode === 'real') {
      // سرور قبلاً مقادیر دقیق را در دیتابیس ثبت کرده؛ استیت محلی بلافاصله با سرور همگام می‌شود
      setBusinesses((prev) =>
        prev.map((b) =>
          b.id === targetBiz.id
            ? {
                ...b,
                smsSentCount: finalSentCount,
                planSmsUsedInCycle: finalPlanUsed,
                extraSmsBalance: finalExtraBalance,
              }
            : b
        )
      );
    } else {
      updateBusinessProfile(
        targetBiz.id,
        {
          smsSentCount: finalSentCount,
          planSmsUsedInCycle: finalPlanUsed,
          extraSmsBalance: finalExtraBalance,
        },
        { silentToast: true }
      );
    }

    const newLog: SmsMessageLogItem = {
      id: `sms-${Date.now()}`,
      businessId: targetBiz.id,
      businessName: targetBiz.name,
      recipientsCount: cleanPhones.length,
      recipientPhones: cleanPhones,
      messageText: input.messageText.trim(),
      templateTitle: input.templateTitle || 'پیامک مستقیم به مشتریان',
      createdAtJalali: 'امروز',
      status: 'SENT',
    };

    setSmsLogs((prev) => {
      const next = [newLog, ...prev];
      try {
        window.localStorage.setItem('timeto_sms_logs_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });

    showToast(
      `پیامک برای ${toPersianDigits(cleanPhones.length)} مشتری ارسال شد و دقیقاً ${toPersianDigits(cleanPhones.length)} پیامک از موجودی شما کسر گردید ✓`
    );
    return true;
  };

  const submitBusinessOnboarding = async (
    overridePatch?: Partial<OnboardingDraft>
  ): Promise<boolean> => {
    const mergedDraft: OnboardingDraft = overridePatch
      ? { ...onboardingDraft, ...overridePatch }
      : onboardingDraft;
    if (overridePatch) {
      setOnboardingDraft(mergedDraft);
    }
    if (mergedDraft.selectedPlanId) {
      setActivePlanId(mergedDraft.selectedPlanId);
    }

    const chosenPlan =
      plans.find((p) => p.id === mergedDraft.selectedPlanId) ?? plans[0];
    const isFreePlan =
      !mergedDraft.selectedPlanId ||
      mergedDraft.selectedPlanId === 'plan-free' ||
      mergedDraft.selectedPlanId === 'plan-free-start';

    const fallbackBiz =
      currentBusiness && !currentBusiness.isSampleShowcase
        ? currentBusiness
        : null;
    const isHoursConfigured = mergedDraft.workingHoursConfigured !== false;
    const safeDraftAvatarUrl = sanitizeBusinessAvatarUrl(
      mergedDraft.avatarUrl || fallbackBiz?.avatarUrl
    );
    const effectiveOnboardingDraft: OnboardingDraft = {
      ...mergedDraft,
      avatarUrl: safeDraftAvatarUrl || '',
      businessName:
        mergedDraft.businessName?.trim() ||
        fallbackBiz?.name?.trim() ||
        'سالن زیبایی جدید',
      ownerName:
        mergedDraft.ownerName?.trim() ||
        fallbackBiz?.ownerName?.trim() ||
        authUser?.fullName?.trim() ||
        'مدیر سالن',
      phone:
        mergedDraft.phone?.trim() ||
        fallbackBiz?.ownerPhone?.trim() ||
        authUser?.phone?.trim() ||
        '09131234567',
      city:
        mergedDraft.city?.trim() ||
        fallbackBiz?.city?.trim() ||
        authUser?.defaultCity?.trim() ||
        'اصفهان',
      address:
        mergedDraft.address?.trim() || fallbackBiz?.address?.trim() || '',
      slug: mergedDraft.slug?.trim() || fallbackBiz?.slug || '',
      workingHoursConfigured: isHoursConfigured,
      workingHours:
        Array.isArray(mergedDraft.workingHours) &&
        mergedDraft.workingHours.length > 0
          ? mergedDraft.workingHours
          : fallbackBiz?.workingHours && fallbackBiz.workingHours.length > 0
            ? fallbackBiz.workingHours
            : INITIAL_ONBOARDING_DRAFT.workingHours,
    };

    const persistStickyWorkingHours = (
      bizIdKey: string,
      bizSlugKey?: string,
      extraAddress?: string,
      extraName?: string
    ) => {
      markBusinessOnboardingPassed({
        businessId: bizIdKey,
        slug: bizSlugKey,
        phone: effectiveOnboardingDraft.phone,
      });
      try {
        const overridesRaw =
          window.localStorage.getItem('timeto_biz_overrides_v2') || '{}';
        const overrides = JSON.parse(overridesRaw);
        const ovPatch: Partial<BusinessItem> = {
          onboardingPassed: true,
          workingHoursConfigured: isHoursConfigured,
          ...(isHoursConfigured &&
          Array.isArray(effectiveOnboardingDraft.workingHours) &&
          effectiveOnboardingDraft.workingHours.length > 0
            ? { workingHours: effectiveOnboardingDraft.workingHours }
            : {}),
          ...(extraAddress && extraAddress.trim()
            ? { address: extraAddress.trim() }
            : {}),
          ...(extraName && extraName.trim() ? { name: extraName.trim() } : {}),
          ...(safeDraftAvatarUrl ? { avatarUrl: safeDraftAvatarUrl } : {}),
        };
        if (bizIdKey) {
          overrides[bizIdKey] = { ...(overrides[bizIdKey] || {}), ...ovPatch };
        }
        if (bizSlugKey) {
          overrides[bizSlugKey] = {
            ...(overrides[bizSlugKey] || {}),
            ...ovPatch,
          };
        }
        window.localStorage.setItem(
          'timeto_biz_overrides_v2',
          JSON.stringify(overrides)
        );
      } catch {
        // ignore
      }

      if (
        !isHoursConfigured ||
        !Array.isArray(effectiveOnboardingDraft.workingHours) ||
        effectiveOnboardingDraft.workingHours.length === 0
      ) {
        return;
      }
      try {
        const raw = window.localStorage.getItem('timeto_biz_wh_saved_v1');
        const map = raw ? JSON.parse(raw) : {};
        const entry = {
          workingHours: effectiveOnboardingDraft.workingHours,
          savedAt: Date.now(),
        };
        if (bizIdKey) map[bizIdKey] = entry;
        if (bizSlugKey) map[bizSlugKey] = entry;
        window.localStorage.setItem(
          'timeto_biz_wh_saved_v1',
          JSON.stringify(map)
        );
      } catch {
        // ignore
      }
    };

    beginServerMutation();
    try {
    if (dataMode === 'real') {
      try {
        const res = await realApiClient.onboardBusiness(
          effectiveOnboardingDraft
        );
        persistStickyWorkingHours(
          res.businessId,
          res.slug,
          effectiveOnboardingDraft.address,
          effectiveOnboardingDraft.businessName
        );
        if (fallbackBiz?.id && fallbackBiz.id !== res.businessId) {
          persistStickyWorkingHours(
            fallbackBiz.id,
            fallbackBiz.slug,
            effectiveOnboardingDraft.address,
            effectiveOnboardingDraft.businessName
          );
        }
        setOwnedBusinessId(res.businessId);
        if (res.slug) {
          setOnboardingDraft((prev) => ({ ...prev, slug: res.slug }));
        }
        try {
          window.localStorage.setItem(
            'timeto_owned_business_id_v1',
            res.businessId
          );
        } catch {
          // ignore
        }
        setCategories(res.data.categories);
        const baseHydratedBusinesses = mergeBusinessOverrides(
          res.data.businesses,
          undefined,
          true
        ).map((b) =>
          b.id === res.businessId || (res.slug && b.slug === res.slug)
            ? {
                ...b,
                onboardingPassed: true,
                workingHoursConfigured: isHoursConfigured,
                avatarUrl: sanitizeBusinessAvatarUrl(
                  b.avatarUrl || safeDraftAvatarUrl
                ),
                address: b.address?.trim()
                  ? b.address
                  : effectiveOnboardingDraft.address,
                name: b.name?.trim()
                  ? b.name
                  : effectiveOnboardingDraft.businessName,
                approvalStatus:
                  String(b.approvalStatus || '') === 'PENDING_INCOMPLETE'
                    ? ('APPROVED' as const)
                    : b.approvalStatus,
              }
            : b
        );
        const hasNewBizInPayload = baseHydratedBusinesses.some(
          (b) => b.id === res.businessId || (res.slug && b.slug === res.slug)
        );
        const hydratedBusinesses: BusinessItem[] = hasNewBizInPayload
          ? baseHydratedBusinesses
          : [
              {
                ...(fallbackBiz || {}),
                id: res.businessId,
                slug:
                  res.slug ||
                  effectiveOnboardingDraft.slug ||
                  `salon-${res.businessId.slice(-4)}`,
                name: effectiveOnboardingDraft.businessName,
                type:
                  effectiveOnboardingDraft.businessType ||
                  fallbackBiz?.type ||
                  BusinessType.WomenSalon,
                typeLabel:
                  fallbackBiz?.typeLabel || 'سالن زیبایی زنانه',
                categorySlug:
                  effectiveOnboardingDraft.categorySlug ||
                  fallbackBiz?.categorySlug ||
                  'hair-color',
                city: effectiveOnboardingDraft.city,
                neighborhood:
                  effectiveOnboardingDraft.neighborhood ||
                  fallbackBiz?.neighborhood ||
                  'مرکز شهر',
                address: effectiveOnboardingDraft.address,
                phoneDisplay:
                  effectiveOnboardingDraft.phone ||
                  fallbackBiz?.phoneDisplay ||
                  '',
                ownerName:
                  effectiveOnboardingDraft.ownerName ||
                  fallbackBiz?.ownerName ||
                  '',
                ownerPhone:
                  effectiveOnboardingDraft.phone ||
                  fallbackBiz?.ownerPhone ||
                  '',
                rating: fallbackBiz?.rating ?? 5.0,
                reviewCount: fallbackBiz?.reviewCount ?? 0,
                startingPriceToman: fallbackBiz?.startingPriceToman ?? 0,
                shortDescription:
                  effectiveOnboardingDraft.shortDescription ||
                  fallbackBiz?.shortDescription ||
                  '',
                aboutText:
                  effectiveOnboardingDraft.shortDescription ||
                  fallbackBiz?.aboutText ||
                  '',
                verifiedBadge: fallbackBiz?.verifiedBadge ?? false,
                approvalStatus:
                  fallbackBiz?.approvalStatus === 'REJECTED'
                    ? 'REJECTED'
                    : 'APPROVED',
                subscriptionPlan:
                  chosenPlan?.name ??
                  fallbackBiz?.subscriptionPlan ??
                  'شروع رایگان (پایه)',
                subscriptionStatus: isFreePlan
                  ? SubscriptionStatus.Trial
                  : SubscriptionStatus.Active,
                workingHours: effectiveOnboardingDraft.workingHours,
                workingHoursConfigured: isHoursConfigured,
                onboardingPassed: true,
                avatarUrl: safeDraftAvatarUrl,
                visualTheme: fallbackBiz?.visualTheme ?? 'violet',
                featured: fallbackBiz?.featured ?? false,
                isSampleShowcase: false,
              },
              ...baseHydratedBusinesses,
            ];
        setBusinesses(hydratedBusinesses);
        writeRealBootstrapSnapshot({
          businesses: hydratedBusinesses,
          services:
            Array.isArray(res.data.services) && res.data.services.length > 0
              ? applySavedServiceSortOrder(res.data.services)
              : services,
          specialists:
            Array.isArray(res.data.specialists) &&
            res.data.specialists.length > 0
              ? res.data.specialists
              : specialists,
          categories: res.data.categories,
          reviews,
          gallery,
          plans,
        });
        if (Array.isArray(res.data.services) && res.data.services.length > 0) {
          setServices(applySavedServiceSortOrder(res.data.services));
        }
        if (
          Array.isArray(res.data.specialists) &&
          res.data.specialists.length > 0
        ) {
          setSpecialists(res.data.specialists);
        }
        if (res.user) {
          setAuthUser(res.user);
        } else if (authUserRef.current) {
          const prevUser = authUserRef.current;
          const hasMembership = (prevUser.businessMemberships || []).some(
            (m) => m.businessId === res.businessId || m.businessUuid === res.businessId
          );
          const nextRoles = prevUser.roles.includes('BUSINESS_OWNER')
            ? prevUser.roles
            : ([...prevUser.roles, 'BUSINESS_OWNER'] as AuthenticatedSessionUser['roles']);
          setAuthUser({
            ...prevUser,
            roles: nextRoles,
            businessMemberships: hasMembership
              ? prevUser.businessMemberships
              : [
                  ...(prevUser.businessMemberships || []),
                  {
                    businessUuid: res.businessId,
                    businessId: res.businessId,
                    businessSlug: res.slug || '',
                    memberRole: 'OWNER',
                  },
                ],
          });
        }

        // بارگذاری فضای کاری پنل و ارسال دعوت‌نامه متخصصان در پس‌زمینه تا صفحه جشن بدون تاخیر باز شود
        const invitedStaffDrafts = (effectiveOnboardingDraft.staff || []).filter(
          (stf) => stf.staffKind === 'AFFILIATED_INVITE'
        );
        void (async () => {
          try {
            const targetUser =
              res.user || (await realApiClient.getCurrentUser()).user;
            if (targetUser) {
              if (!res.user) {
                setAuthUser(targetUser);
              }
              await loadAuthenticatedRoleData(
                targetUser,
                res.data.services,
                res.businessId
              );
            }
          } catch {
            // ادامه بدون متوقف کردن تجربه کاربری
          }
          if (invitedStaffDrafts.length > 0) {
            await Promise.allSettled(
              invitedStaffDrafts.map((inv) =>
                inviteSpecialistByHost({
                  hostBusinessId: res.businessId,
                  specialistName: inv.fullName,
                  specialistPhone: inv.phone || '',
                  specialistRoleTitle: inv.roleTitle,
                  settlementMode: inv.settlementMode || 'INDEPENDENT_PAYOUT',
                  commissionPercent: inv.commissionPercent ?? 20,
                  allowedCategorySlugs: inv.specialtySlugs || [],
                })
              )
            );
          }
        })();

        clearOnboardingProgressStorage();
        showToast(
          `کسب‌وکار «${effectiveOnboardingDraft.businessName}» با موفقیت ثبت شد و آماده پذیرش نوبت است.`
        );
        return true;
      } catch (onboardErr) {
        // تلاش پشتیبان برای ثبت مستقیم در پروفایل کسب‌وکار موجود سرور تا همگام‌سازی بعدی آن را پاک نکند
        const serverOwnedTarget =
          (fallbackBiz && !/^biz-(owner|onb)-/.test(fallbackBiz.id)
            ? fallbackBiz
            : null) ||
          (authUserRef.current
            ? businessesRef.current.find(
                (b) =>
                  doesBusinessBelongToUser(b, authUserRef.current!) &&
                  !/^biz-(owner|onb)-/.test(b.id)
              )
            : null);
        let fallbackSavedOnServer = false;
        if (serverOwnedTarget) {
          try {
            await realApiClient.updateBusinessProfile(serverOwnedTarget.id, {
              name: effectiveOnboardingDraft.businessName,
              city: effectiveOnboardingDraft.city,
              neighborhood: effectiveOnboardingDraft.neighborhood,
              address: effectiveOnboardingDraft.address,
              shortDescription: effectiveOnboardingDraft.shortDescription,
              workingHours: effectiveOnboardingDraft.workingHours,
              workingHoursConfigured: isHoursConfigured,
              depositPercent: effectiveOnboardingDraft.depositPercent,
              cancellationDeadlineHours:
                effectiveOnboardingDraft.cancellationDeadlineHours,
              lateCancellationPenaltyPercent:
                effectiveOnboardingDraft.lateCancellationPenaltyPercent,
              minAdvanceNoticeMinutes:
                effectiveOnboardingDraft.minAdvanceNoticeMinutes,
              maxFutureBookingDays:
                effectiveOnboardingDraft.maxFutureBookingDays,
            });
            fallbackSavedOnServer = true;
            persistStickyWorkingHours(
              serverOwnedTarget.id,
              serverOwnedTarget.slug,
              effectiveOnboardingDraft.address,
              effectiveOnboardingDraft.businessName
            );
          } catch {
            fallbackSavedOnServer = false;
          }
        }
        if (!fallbackSavedOnServer) {
          const errMsg =
            onboardErr instanceof ApiClientError && onboardErr.message
              ? onboardErr.message
              : 'ذخیره نهایی اطلاعات کسب‌وکار در سرور انجام نشد. لطفاً دوباره تلاش کنید.';
          showToast(errMsg, 'danger');
          return false;
        }
      }
    }

    const targetExistingBiz =
      (ownedBusinessId
        ? businesses.find((b) => b.id === ownedBusinessId && !b.isSampleShowcase)
        : null) ||
      (currentBusiness && !currentBusiness.isSampleShowcase
        ? currentBusiness
        : null);

    const newBizId = targetExistingBiz?.id || `biz-onb-${Date.now()}`;
    const minServicePrice =
      mergedDraft.services.length > 0
        ? Math.min(...mergedDraft.services.map((s) => s.priceToman))
        : 450000;

    const cleanSlug =
      mergedDraft.slug?.trim().toLowerCase().replace(/[^a-z0-9-]/g, '') ||
      targetExistingBiz?.slug ||
      `salon-${Math.floor(100 + Math.random() * 899)}`;

    const effectiveDepositPercent =
      typeof mergedDraft.depositPercent === 'number'
        ? mergedDraft.depositPercent
        : targetExistingBiz?.depositPercent ?? 20;

    const cleanDraftShebaDigits = toEnglishDigitsClient(
      mergedDraft.bankShebaNumber || ''
    ).replace(/\D/g, '');
    const cleanDraftCardDigits = toEnglishDigitsClient(
      mergedDraft.bankCardNumber || ''
    ).replace(/\D/g, '');
    const normalizedDraftSheba =
      cleanDraftShebaDigits.length === 24
        ? `IR${cleanDraftShebaDigits}`
        : targetExistingBiz?.bankShebaNumber;
    const normalizedDraftCard =
      cleanDraftCardDigits.length === 16
        ? cleanDraftCardDigits
        : targetExistingBiz?.bankCardNumber;
    const normalizedDraftHolder =
      (mergedDraft.bankAccountHolder || '').trim() ||
      targetExistingBiz?.bankAccountHolder;

    const newBiz: BusinessItem = {
      ...(targetExistingBiz || {}),
      id: newBizId,
      slug: cleanSlug,
      name:
        mergedDraft.businessName?.trim() ||
        targetExistingBiz?.name ||
        'سالن زیبایی جدید',
      type: mergedDraft.businessType || targetExistingBiz?.type || BusinessType.WomenSalon,
      typeLabel:
        mergedDraft.businessType === BusinessType.MenBarbershop
          ? 'آرایشگاه مردانه'
          : mergedDraft.businessType === BusinessType.IndependentSpecialist
            ? 'متخصص مستقل زیبایی'
            : mergedDraft.businessType === BusinessType.BeautyClinic
              ? 'کلینیک زیبایی و لیزر'
              : 'سالن زیبایی زنانه',
      categorySlug:
        mergedDraft.categorySlug ||
        targetExistingBiz?.categorySlug ||
        'hair-color',
      categorySlugs: Array.from(
        new Set([
          mergedDraft.categorySlug ||
            targetExistingBiz?.categorySlug ||
            'hair-color',
          ...(mergedDraft.categorySlugs || []),
          ...(targetExistingBiz?.categorySlugs || []),
          ...mergedDraft.services
            .map((s) => s.categorySlug)
            .filter((slug): slug is string => Boolean(slug && slug.trim())),
        ])
      ),
      city: mergedDraft.city || targetExistingBiz?.city || 'اصفهان',
      neighborhood:
        mergedDraft.neighborhood || targetExistingBiz?.neighborhood || '',
      address: mergedDraft.address || targetExistingBiz?.address || '',
      phoneDisplay:
        mergedDraft.phone || targetExistingBiz?.phoneDisplay || '09131234567',
      ownerName:
        mergedDraft.ownerName || targetExistingBiz?.ownerName || 'مدیر سالن',
      ownerPhone:
        mergedDraft.phone || targetExistingBiz?.ownerPhone || '09131234567',
      createdAtJalali:
        targetExistingBiz?.createdAtJalali ||
        getUpcomingJalaliDays(1)[0]?.dateJalali ||
        'امروز',
      rating: targetExistingBiz?.rating ?? 5.0,
      reviewCount: targetExistingBiz?.reviewCount ?? 0,
      startingPriceToman: minServicePrice,
      shortDescription:
        mergedDraft.shortDescription ||
        targetExistingBiz?.shortDescription ||
        'مرکز تخصصی زیبایی و مراقبت با نوبت‌دهی آنلاین در تایم تو.',
      aboutText:
        mergedDraft.shortDescription ||
        targetExistingBiz?.aboutText ||
        'پذیرش منظم آنلاین با کادر مجرب و رعایت کامل استانداردهای بهداشتی.',
      verifiedBadge: targetExistingBiz?.verifiedBadge ?? false,
      approvalStatus:
        targetExistingBiz?.approvalStatus === 'REJECTED'
          ? 'REJECTED'
          : 'APPROVED',
      subscriptionPlan: chosenPlan?.name ?? 'شروع رایگان (پایه)',
      subscriptionStatus: isFreePlan
        ? SubscriptionStatus.Trial
        : SubscriptionStatus.Active,
      trialDaysRemaining: isFreePlan ? FREE_TRIAL_DAYS_QUOTA : 30,
      freeTrialDurationDays: FREE_TRIAL_DAYS_QUOTA,
      freeTrialStartedAtMs: isFreePlan
        ? targetExistingBiz?.freeTrialStartedAtMs || Date.now()
        : targetExistingBiz?.freeTrialStartedAtMs,
      businessReferralCode:
        targetExistingBiz?.businessReferralCode ||
        generateBusinessReferralCode(
          mergedDraft.phone || targetExistingBiz?.ownerPhone || newBizId
        ),
      referralCode:
        mergedDraft.referralCode || targetExistingBiz?.referralCode,
      referredByCode: targetExistingBiz?.referredByCode,
      referredByName: targetExistingBiz?.referredByName,
      referredByType: targetExistingBiz?.referredByType,
      referredByEntityId: targetExistingBiz?.referredByEntityId,
      referredByPhone: targetExistingBiz?.referredByPhone,
      referralDiscountRedeemed:
        targetExistingBiz?.referralDiscountRedeemed ?? false,
      extraSmsBalance: targetExistingBiz?.extraSmsBalance ?? 0,
      smsSentCount: targetExistingBiz?.smsSentCount ?? 0,
      workingHours: effectiveOnboardingDraft.workingHours,
      workingHoursConfigured: isHoursConfigured,
      onboardingPassed: true,
      depositEnabled: effectiveDepositPercent > 0,
      depositPercent: effectiveDepositPercent,
      cancellationDeadlineHours:
        mergedDraft.cancellationDeadlineHours ??
        targetExistingBiz?.cancellationDeadlineHours ??
        24,
      lateCancellationPenaltyPercent:
        mergedDraft.lateCancellationPenaltyPercent ??
        targetExistingBiz?.lateCancellationPenaltyPercent ??
        30,
      minAdvanceNoticeMinutes:
        mergedDraft.minAdvanceNoticeMinutes ??
        targetExistingBiz?.minAdvanceNoticeMinutes ??
        60,
      maxFutureBookingDays:
        mergedDraft.maxFutureBookingDays ??
        targetExistingBiz?.maxFutureBookingDays ??
        30,
      workshopsAddonUnlocked:
        Boolean(mergedDraft.enableWorkshopBooking) ||
        Boolean(targetExistingBiz?.workshopsAddonUnlocked),
      visualTheme: targetExistingBiz?.visualTheme ?? 'violet',
      featured: targetExistingBiz?.featured ?? false,
      isSampleShowcase: false,
      instagramHandle:
        mergedDraft.instagramHandle || targetExistingBiz?.instagramHandle,
      mapLat: mergedDraft.mapLat ?? targetExistingBiz?.mapLat,
      mapLng: mergedDraft.mapLng ?? targetExistingBiz?.mapLng,
      avatarUrl: safeDraftAvatarUrl,
      coverUrl: mergedDraft.coverUrl || targetExistingBiz?.coverUrl,
      bankShebaNumber: normalizedDraftSheba,
      bankCardNumber: normalizedDraftCard,
      bankAccountHolder: normalizedDraftHolder,
    };

    try {
      const localOnbRaw =
        window.localStorage.getItem('timeto_local_onboarded_businesses_v1') ||
        '[]';
      const localOnbList: BusinessItem[] = JSON.parse(localOnbRaw);
      const nextLocalList = [
        newBiz,
        ...localOnbList.filter((x) => x.id !== newBiz.id),
      ];
      window.localStorage.setItem(
        'timeto_local_onboarded_businesses_v1',
        JSON.stringify(nextLocalList)
      );
      window.localStorage.setItem('timeto_owned_business_id_v1', newBizId);
    } catch {
      // ignore
    }
    persistStickyWorkingHours(
      newBizId,
      cleanSlug,
      newBiz.address,
      newBiz.name
    );

    if (mergedDraft.services.length > 0) {
      for (const draftSrv of mergedDraft.services) {
        addService({
          businessId: newBizId,
          categorySlug:
            draftSrv.categorySlug ||
            buildSafeServiceCategorySlug(
              draftSrv.category,
              newBiz.categorySlug
            ),
          title: draftSrv.title,
          category: draftSrv.category,
          durationMinutes: draftSrv.durationMinutes || 45,
          priceToman: draftSrv.priceToman || 350000,
          pricingType: draftSrv.pricingType || 'FIXED',
          maxPriceToman: draftSrv.maxPriceToman,
          packageIncludes: draftSrv.packageIncludes,
          addons: draftSrv.addons,
          description:
            draftSrv.description?.trim() || `${draftSrv.title} در ${newBiz.name}`,
          isPopular: true,
          isActive: true,
        });
      }
    }

    const rawInternalDrafts = (mergedDraft.staff || []).filter(
      (stf) =>
        stf &&
        stf.staffKind !== 'AFFILIATED_INVITE' &&
        stf.fullName.trim().length > 0
    );
    const shouldIncludeOwnerInTeam =
      mergedDraft.teamEnvironment !== 'TEAM' ||
      mergedDraft.includeOwnerAsSpecialist !== false ||
      rawInternalDrafts.length === 0;
    const ownerStaffName =
      mergedDraft.businessType === BusinessType.IndependentSpecialist
        ? newBiz.name
        : newBiz.ownerName || newBiz.name;
    const ownerRoleTitle = newBiz.typeLabel || 'متخصص و مدیر مرکز';

    const shouldSkipDefaultOwnerStaff =
      mergedDraft.staffStepSkipped === true && rawInternalDrafts.length === 0;
    const internalStaffToPersist: Array<{
      fullName: string;
      roleTitle: string;
      specialtySlugs?: string[];
      isOwner?: boolean;
    }> = shouldSkipDefaultOwnerStaff
      ? []
      : mergedDraft.teamEnvironment === 'TEAM'
        ? [
            ...(shouldIncludeOwnerInTeam
              ? [
                  {
                    fullName: ownerStaffName,
                    roleTitle: ownerRoleTitle,
                    specialtySlugs: newBiz.categorySlugs,
                    isOwner: true,
                  },
                ]
              : []),
            ...rawInternalDrafts.map((s) => ({
              fullName: s.fullName.trim(),
              roleTitle: s.roleTitle.trim() || 'متخصص سالن',
              specialtySlugs: s.specialtySlugs,
            })),
          ]
        : rawInternalDrafts.length > 0
          ? rawInternalDrafts.map((s) => ({
              fullName: s.fullName.trim(),
              roleTitle: s.roleTitle.trim() || ownerRoleTitle,
              specialtySlugs: s.specialtySlugs,
            }))
          : [
              {
                fullName: ownerStaffName,
                roleTitle: ownerRoleTitle,
                specialtySlugs: newBiz.categorySlugs,
                isOwner: true,
              },
            ];

    if (internalStaffToPersist.length > 0) {
      setSpecialists((prev) => {
        const createdSpecialists: SpecialistItem[] = [];
        for (let idx = 0; idx < internalStaffToPersist.length; idx++) {
          const item = internalStaffToPersist[idx];
          const alreadyExists = prev.some(
            (sp) =>
              sp.businessId === newBizId &&
              sp.fullName.trim() === item.fullName.trim()
          );
          if (alreadyExists) continue;
          createdSpecialists.push({
            id: makeUniqueId(`spc-onb-${idx}`),
            businessId: newBizId,
            slug: `${cleanSlug}-spc-${idx + 1}-${Math.random().toString(36).slice(2, 5)}`,
            fullName: item.fullName,
            roleTitle: item.roleTitle,
            experienceYears: 4,
            rating: 5.0,
            reviewCount: 0,
            specialties:
              item.specialtySlugs && item.specialtySlugs.length > 0
                ? item.specialtySlugs
                : [item.roleTitle],
            bio: `${item.roleTitle} در ${newBiz.name}`,
            isIndependent:
              newBiz.type === BusinessType.IndependentSpecialist &&
              Boolean(item.isOwner),
            isActive: true,
            city: newBiz.city,
            startingPriceToman: minServicePrice,
            avatarUrl: item.isOwner ? newBiz.avatarUrl : undefined,
          });
        }
        if (createdSpecialists.length === 0) return prev;
        const next = [...createdSpecialists, ...prev];
        persistLocalSpecialists(next);
        return next;
      });
    }

    const invitedStaffDrafts = (onboardingDraft.staff || []).filter(
      (stf) => stf && stf.staffKind === 'AFFILIATED_INVITE'
    );
    for (const inv of invitedStaffDrafts) {
      try {
        await inviteSpecialistByHost({
          hostBusinessId: newBizId,
          specialistName: inv.fullName,
          specialistPhone: inv.phone || '',
          specialistRoleTitle: inv.roleTitle,
          settlementMode: inv.settlementMode || 'INDEPENDENT_PAYOUT',
          commissionPercent: inv.commissionPercent ?? 20,
          allowedCategorySlugs: inv.specialtySlugs || [],
        });
      } catch {
        // ادامه بدون توقف ثبت نهایی
      }
    }

    if (!targetExistingBiz) {
      const newNotif: AdminNotificationItem = {
        id: `notif-${Date.now()}`,
        type: 'NEW_BUSINESS',
        title: `ثبت‌نام کسب‌وکار جدید: ${newBiz.name}`,
        message: `${newBiz.ownerName} (${newBiz.ownerPhone}) کسب‌وکار «${newBiz.name}» را در ${newBiz.city} ثبت کرد.`,
        businessId: newBiz.id,
        businessName: newBiz.name,
        ownerName: newBiz.ownerName,
        ownerPhone: newBiz.ownerPhone,
        city: newBiz.city,
        createdAtJalali: 'امروز',
        isRead: false,
      };
      setAdminNotifications((prev) => {
        const next = [newNotif, ...prev];
        try {
          window.localStorage.setItem(
            'timeto_admin_notifications_v1',
            JSON.stringify(next)
          );
        } catch {
          // ignore
        }
        return next;
      });
    }

    setBusinesses((prev) => [
      newBiz,
      ...prev.filter((b) => b.id !== newBiz.id),
    ]);
    setOwnedBusinessId(newBizId);
    clearOnboardingProgressStorage();

    showToast(
      `کسب‌وکار «${newBiz.name}» با موفقیت راه‌اندازی و آنلاین شد!`
    );
    return true;
    } finally {
      endServerMutation();
    }
  };

  const updateBookingDraft = (patch: Partial<BookingDraft>) => {
    setBookingDraft((prev) => ({ ...prev, ...patch }));
  };

  const mergedSpecialists: SpecialistItem[] = React.useMemo(() => {
    const map = new Map<string, SpecialistItem>();
    for (const sp of specialists) {
      if (
        sp &&
        sp.id &&
        !/^spc-[1-8]$/.test(sp.id) &&
        sp.fullName?.trim() !== 'مریم فرهادی'
      ) {
        map.set(sp.id, sp);
      }
    }
    for (const biz of businesses) {
      if (biz.approvalStatus === 'REJECTED' || biz.isSampleShowcase) {
        continue;
      }
      const alreadyHasSpecialist = Array.from(map.values()).some(
        (sp) => sp.businessId === biz.id || sp.slug === biz.slug
      );
      if (!alreadyHasSpecialist) {
        const synthSpecId = `spec-ind-${biz.id}`;
        const roleLbl =
          biz.type === BusinessType.IndependentSpecialist
            ? biz.typeLabel || 'متخصص مستقل زیبایی'
            : biz.typeLabel || 'متخصص و مدیر مرکز';
        const cleanOwner =
          biz.ownerName &&
          biz.ownerName.trim() &&
          biz.ownerName.trim() !== 'مریم فرهادی'
            ? biz.ownerName.trim()
            : biz.name || 'متخصص زیبایی';
        map.set(synthSpecId, {
          id: synthSpecId,
          businessId: biz.id,
          slug: biz.slug,
          fullName:
            biz.type === BusinessType.IndependentSpecialist
              ? biz.name || cleanOwner
              : cleanOwner,
          roleTitle: roleLbl,
          experienceYears: 5,
          rating: biz.rating || 5.0,
          reviewCount: biz.reviewCount || 0,
          city: biz.city || 'اصفهان',
          specialties: [
            roleLbl,
            biz.neighborhood ? `محدوده ${biz.neighborhood}` : 'اصفهان',
          ],
          bio:
            biz.shortDescription ||
            biz.aboutText ||
            `ارائه خدمات تخصصی ${roleLbl} با تعیین وقت آنلاین در ${biz.city || 'اصفهان'}`,
          isActive: true,
          isIndependent: biz.type === BusinessType.IndependentSpecialist,
          avatarUrl: biz.avatarUrl,
        });
      }
    }
    return Array.from(map.values());
  }, [specialists, businesses]);

  const completeSimulatedBooking = (
    paymentMeta?: {
      depositPaidToman: number;
      paymentMethod: 'GATEWAY' | 'WALLET';
      paymentTrackingCode: string;
    },
    overrideDraft?: Partial<BookingDraft> & {
      businessId?: string;
      businessName?: string;
    }
  ): AppointmentItem => {
    const effectiveDraft: BookingDraft = {
      ...bookingDraft,
      ...(overrideDraft || {}),
    };
    const targetSlug = String(effectiveDraft.businessSlug || '').trim();
    const targetBizId = String(overrideDraft?.businessId || '').trim();

    // هرگز روی businesses[0] (مثل سالن آنجل) fallback نشود! فقط کسب‌وکار دقیقِ انتخاب‌شده توسط کاربر ملاک است
    const biz = businesses.find(
      (b) =>
        (targetSlug && (b.slug === targetSlug || b.id === targetSlug)) ||
        (targetBizId && b.id === targetBizId)
    );

    if (!biz && !targetSlug && !targetBizId) {
      const msg =
        'اطلاعات سالن یا متخصص انتخاب‌شده یافت نشد. لطفاً مجدداً از صفحه پروفایل سالن اقدام به رزرو نمایید.';
      showToast(msg, 'danger');
      throw new Error(msg);
    }

    if (biz?.isSampleShowcase || /^biz-[1-8]$/.test(biz?.id || '')) {
      const msg =
        'این سالن یک نمونه نمایشی جهت مشاهده امکانات پلتفرم تایم تو است و امکان ثبت رزرو واقعی روی آن وجود ندارد.';
      showToast(msg, 'warning');
      throw new Error(msg);
    }

    const resolvedBizId = biz?.id || targetBizId || targetSlug;
    const resolvedBizSlug = biz?.slug || targetSlug || targetBizId;
    const resolvedBizName =
      biz?.name || overrideDraft?.businessName || 'سالن زیبایی';

    // بررسی اینکه آیا متخصص انتخاب‌شده یک متخصص مستقلِ متصل به این سالن/کلینیک است
    const linkedSpecBizIdCandidate =
      effectiveDraft.linkedSpecialistBusinessId ||
      (effectiveDraft.specialistId?.startsWith('aff-spec-')
        ? effectiveDraft.specialistId.replace(/^aff-spec-/, '')
        : undefined);
    const activeAffiliation = linkedSpecBizIdCandidate
      ? affiliations.find(
          (a) =>
            a.status === 'ACTIVE' &&
            a.specialistBusinessId === linkedSpecBizIdCandidate &&
            (a.hostBusinessId === resolvedBizId ||
              a.hostBusinessId === effectiveDraft.hostBusinessId)
        )
      : undefined;
    const linkedSpecialistBiz = linkedSpecBizIdCandidate
      ? businesses.find((b) => b.id === linkedSpecBizIdCandidate)
      : undefined;

    const routing = resolveAppointmentSettlementRouting({
      bookingBusinessId: resolvedBizId,
      selectedLinkedSpecialistBusinessId: linkedSpecBizIdCandidate || undefined,
      affiliations,
      hostBusinessName: biz?.name,
    });
    const effectiveOwnerBiz = linkedSpecialistBiz || biz;
    const finalAppointmentBizId = routing.ownerBusinessId || resolvedBizId;
    const finalAppointmentBizSlug =
      effectiveOwnerBiz?.slug || resolvedBizSlug;
    const finalAppointmentBizName =
      linkedSpecialistBiz?.name || resolvedBizName;

    const ownerQuotaStatus = resolveBusinessSubscriptionQuotaStatus({
      business: effectiveOwnerBiz || biz,
      appointments,
      activePlanId:
        effectiveOwnerBiz?.id === currentBusiness?.id ? activePlanId : undefined,
    });
    if (ownerQuotaStatus.isQuotaExhausted) {
      const msg =
        'پذیرش نوبت جدید برای این کسب‌وکار به دلیل اتمام مهلت ۷ روزه یا تکمیل ۱۰ نوبت رایگان متوقف شده است و نیاز به تمدید اشتراک از سوی سالن دارد.';
      showToast(msg, 'warning');
      throw new Error(msg);
    }

    const bizServices = services.filter(
      (s) =>
        s.businessId === finalAppointmentBizId ||
        s.businessId === finalAppointmentBizSlug ||
        s.businessId === resolvedBizId ||
        s.businessId === resolvedBizSlug ||
        (biz?.id && s.businessId === biz.id)
    );
    const summary = computeSelectedServicesSummary(
      bizServices.length > 0 ? bizServices : services,
      effectiveDraft.serviceIds ?? [],
      effectiveDraft.serviceId
    );
    const primarySrv = summary.selectedServices[0];

    // قفل قطعی ساعات کاری و روزهای تعطیل برای رزرو آنلاین مشتری
    if (effectiveOwnerBiz?.workingHours && effectiveOwnerBiz.workingHours.length > 0) {
      const calDay = getUpcomingJalaliDays(30).find(
        (d) =>
          normalizeJalaliDateKey(d.dateJalali) ===
          normalizeJalaliDateKey(effectiveDraft.dateJalali)
      );
      const dayWh = calDay
        ? findWorkingHourForDay(effectiveOwnerBiz.workingHours, calDay.dayName)
        : undefined;
      const reqDuration = Math.max(
        15,
        summary.totalDurationMinutes || primarySrv?.durationMinutes || 30
      );
      if (
        !effectiveDraft.timeSlot ||
        (dayWh &&
          (!dayWh.isOpen ||
            !isTimeSlotWithinWorkingHours(
              effectiveDraft.timeSlot,
              dayWh,
              reqDuration
            )))
      ) {
        const msg =
          'امکان ثبت نوبت در ساعات استراحت یا روز تعطیل کسب‌وکار وجود ندارد. لطفاً زمان دیگری انتخاب کنید.';
        showToast(msg, 'danger');
        throw new Error(msg);
      }
    }

    const simBlockedDay = getUpcomingJalaliDays(30).find(
      (d) =>
        normalizeJalaliDateKey(d.dateJalali) ===
        normalizeJalaliDateKey(effectiveDraft.dateJalali)
    );
    const simBlockedDuration = Math.max(
      15,
      summary.totalDurationMinutes || primarySrv?.durationMinutes || 30
    );
    const simBlockedServiceIds = Array.from(
      new Set(
        [
          primarySrv?.id,
          effectiveDraft.serviceId,
          ...(effectiveDraft.serviceIds ?? []),
          ...summary.selectedServices.map((s) => s.id),
        ]
          .map((id) => String(id || '').trim())
          .filter(Boolean)
      )
    );
    const simBlockedReason = findBlockedSlotViolation({
      blockedTimeSlots: effectiveOwnerBiz?.blockedTimeSlots,
      dateJalali: effectiveDraft.dateJalali,
      dayName: simBlockedDay?.dayName,
      timeSlot: effectiveDraft.timeSlot,
      durationMinutes: simBlockedDuration,
      serviceId: primarySrv?.id || effectiveDraft.serviceId,
      serviceIds: simBlockedServiceIds,
    });
    if (simBlockedReason) {
      const msg = `این بازه زمانی ${simBlockedReason} و امکان ثبت رزرو در آن وجود ندارد. لطفاً ساعت دیگری انتخاب کنید.`;
      showToast(msg, 'danger');
      throw new Error(msg);
    }
    const resolvedRawTotalServicePrice =
      summary.totalPriceToman ||
      bizServices[0]?.priceToman ||
      effectiveOwnerBiz?.startingPriceToman ||
      400000;

    let appliedDiscountCode: string | undefined;
    let appliedDiscountCodeId: string | undefined;
    let appliedDiscountAmountToman = 0;
    const requestedDiscountCode = normalizeDiscountCode(
      String(effectiveDraft.discountCode || '')
    );
    if (requestedDiscountCode) {
      const cleanCustPhoneCheck = normalizeIranMobile(
        effectiveDraft.customerPhone || authUser?.phone || ''
      );
      const hasPriorNonCancelledVisit = cleanCustPhoneCheck
        ? appointments.some(
            (a) =>
              (a.businessId === finalAppointmentBizId ||
                a.businessId === resolvedBizId) &&
              a.status !== AppointmentStatus.Cancelled &&
              normalizeIranMobile(a.customerPhone || a.customerPhoneMasked || '') ===
                cleanCustPhoneCheck
          )
        : false;
      const serviceItemsForDiscount =
        summary.services.length > 0
          ? summary.services.map((s) => ({
              id: s.id,
              title: s.title,
              priceToman: s.priceToman,
            }))
          : [
              {
                id: primarySrv?.id || effectiveDraft.serviceId || 'srv',
                title: primarySrv?.title || 'خدمت',
                priceToman: resolvedRawTotalServicePrice,
              },
            ];
      const discountCheck = validateAndCalculateDiscount({
        codeInput: requestedDiscountCode,
        businessId: finalAppointmentBizId,
        discountCodes,
        selectedServices: serviceItemsForDiscount,
        customerPhone: cleanCustPhoneCheck || undefined,
        existingAppointments: appointments,
        appointmentDateJalali: effectiveDraft.dateJalali,
        appointmentTimeSlot: effectiveDraft.timeSlot,
        nowMs: Date.now(),
      });
      if (
        discountCheck.valid &&
        discountCheck.discountCode &&
        discountCheck.discountAmountToman > 0
      ) {
        appliedDiscountCode = discountCheck.discountCode.code;
        appliedDiscountCodeId = discountCheck.discountCode.id;
        appliedDiscountAmountToman = discountCheck.discountAmountToman;
      } else if (
        typeof effectiveDraft.discountAmountToman === 'number' &&
        effectiveDraft.discountAmountToman > 0 &&
        !discountCodes.some(
          (c) =>
            c.businessId === finalAppointmentBizId &&
            normalizeDiscountCode(c.code) === requestedDiscountCode
        )
      ) {
        // در حالت سرور واقعی که کد در سرور اعتبارسنجی شده اما در کش محلی نیست
        appliedDiscountCode = requestedDiscountCode;
        appliedDiscountCodeId = effectiveDraft.discountCodeId;
        appliedDiscountAmountToman = Math.min(
          resolvedRawTotalServicePrice,
          Math.round(effectiveDraft.discountAmountToman)
        );
      }
    }

    const resolvedTotalServicePrice = Math.max(
      0,
      resolvedRawTotalServicePrice - appliedDiscountAmountToman
    );
    const bizSpecs = mergedSpecialists.filter(
      (sp) =>
        sp.businessId === finalAppointmentBizId ||
        sp.businessId === resolvedBizId ||
        sp.businessId === resolvedBizSlug ||
        (biz?.id && sp.businessId === biz.id)
    );
    const spc =
      bizSpecs.find((sp) => sp.id === effectiveDraft.specialistId) ??
      mergedSpecialists.find((sp) => sp.id === effectiveDraft.specialistId) ??
      bizSpecs[0];
    const resolvedSpecialistName =
      linkedSpecialistBiz?.ownerName ||
      linkedSpecialistBiz?.name ||
      (spc?.fullName && spc.fullName.trim() !== 'مریم فرهادی'
        ? spc.fullName.trim()
        : biz?.ownerName && biz.ownerName.trim() !== 'مریم فرهادی'
          ? biz.ownerName.trim()
          : finalAppointmentBizName);
    const refCode = `TM-${Math.floor(404000 + Math.random() * 9000)}`;

    const settlementRecipientBiz =
      businesses.find((b) => b.id === routing.settlementRecipientBusinessId) ??
      effectiveOwnerBiz ??
      biz;

    const financialBreakdown = calculateBookingFinancialBreakdown({
      totalServicePriceToman: resolvedTotalServicePrice,
      depositPercent:
        settlementRecipientBiz?.depositPercent ??
        effectiveOwnerBiz?.depositPercent ??
        biz?.depositPercent,
      business: settlementRecipientBiz || effectiveOwnerBiz || biz,
      commissionConfig: {
        maleCommissionPercent: paymentConfig.maleCommissionPercent,
        laserCommissionPercent: paymentConfig.laserCommissionPercent,
        femaleCommissionPercent:
          paymentConfig.femaleCommissionPercent ||
          paymentConfig.platformCommissionPercent,
      },
    });

    const resolvedBaseDepositToman =
      paymentMeta?.depositPaidToman !== undefined &&
      paymentMeta.depositPaidToman >= 0
        ? paymentMeta.depositPaidToman
        : financialBreakdown.baseDepositToman;

    const cleanBookedPhone = normalizeIranMobile(
      effectiveDraft.customerPhone || authUser?.phone || ''
    );
    const isAutoConfirmEnabled = Boolean(effectiveOwnerBiz?.autoConfirmAppointments);
    const initialBookingStatus = isAutoConfirmEnabled
      ? AppointmentStatus.Confirmed
      : AppointmentStatus.Pending;
    const onlineConflict = findSlotConflict({
      appointments,
      businessId: finalAppointmentBizId,
      businessSlug: finalAppointmentBizSlug,
      businessName: finalAppointmentBizName,
      dateJalali: effectiveDraft.dateJalali,
      timeSlot: effectiveDraft.timeSlot,
      durationMinutes: summary.totalDurationMinutes || 60,
      specialistId:
        spc?.id || effectiveDraft.specialistId || `spec-ind-${finalAppointmentBizId}`,
      specialistName: resolvedSpecialistName,
      totalSpecialistsCount: Math.max(1, bizSpecs.length),
    });
    if (onlineConflict.hasConflict) {
      const msg =
        'این ساعت هم‌اکنون توسط نوبت دیگری (حضوری یا آنلاین) رزرو شده است. لطفاً ساعت آزاد دیگری انتخاب کنید.';
      showToast(msg, 'danger');
      throw new Error(msg);
    }

    const onlineReminderSchedule = computeAppointmentReminderSchedule({
      dateJalali: effectiveDraft.dateJalali,
      timeSlot: effectiveDraft.timeSlot,
      autoReminderEnabled: Boolean(cleanBookedPhone),
      reminderOffsetsHours: [24, 3],
    });

    const optimisticApt: AppointmentItem = {
      id: `apt-${Date.now()}`,
      referenceCode: refCode,
      businessId: finalAppointmentBizId,
      businessSlug: finalAppointmentBizSlug,
      businessName: finalAppointmentBizName,
      hostBusinessId: routing.hostBusinessId,
      hostBusinessName: routing.hostBusinessName,
      affiliationId: routing.affiliationId,
      settlementMode: routing.settlementMode,
      settlementRecipientBusinessId: routing.settlementRecipientBusinessId,
      commissionPercentSnapshot: routing.commissionPercentSnapshot,
      customerName:
        effectiveDraft.customerName || authUser?.fullName || 'مراجع تایم‌تو',
      customerPhone: cleanBookedPhone || undefined,
      customerPhoneMasked:
        effectiveDraft.customerPhone || authUser?.phone || '۰۹۱۳***۰۰۰۰',
      serviceId: primarySrv?.id || effectiveDraft.serviceId,
      serviceTitle: summary.combinedTitle || 'خدمات زیبایی',
      specialistId:
        spc?.id ||
        effectiveDraft.specialistId ||
        `spec-ind-${finalAppointmentBizId}`,
      specialistName: resolvedSpecialistName,
      dateJalali: effectiveDraft.dateJalali,
      timeSlot: effectiveDraft.timeSlot,
      durationMinutes: summary.totalDurationMinutes || 60,
      priceToman: resolvedTotalServicePrice,
      ...(appliedDiscountAmountToman > 0
        ? {
            originalPriceToman: resolvedRawTotalServicePrice,
            discountCode: appliedDiscountCode,
            discountAmountToman: appliedDiscountAmountToman,
          }
        : {}),
      depositPaidToman: resolvedBaseDepositToman,
      platformCommissionToman: financialBreakdown.platformCommissionToman,
      customerGatewayAndTaxFeeToman:
        financialBreakdown.customerGatewayAndTaxFeeToman,
      salonNetDepositCreditedToman:
        financialBreakdown.salonNetDepositCreditedToman,
      paymentMethod: paymentMeta?.paymentMethod,
      paymentTrackingCode: paymentMeta?.paymentTrackingCode,
      createdAtMs: Date.now(),
      status: initialBookingStatus,
      notes: effectiveDraft.customerNotes || undefined,
      bookingSource: 'ONLINE',
      autoReminderEnabled: Boolean(cleanBookedPhone),
      reminderOffsetsHours: [24, 3],
      scheduledReminderAtMs: onlineReminderSchedule.nextReminderAtMs ?? undefined,
      reminderStatus: onlineReminderSchedule.status,
    };

    const recordMyBookedAptTokens = (...tokens: Array<string | undefined>) => {
      try {
        const raw =
          window.localStorage.getItem('timeto_my_booked_apt_ids_v1') || '[]';
        const list: string[] = JSON.parse(raw);
        const set = new Set<string>(Array.isArray(list) ? list : []);
        for (const t of tokens) {
          if (t && t.trim()) set.add(t.trim());
        }
        window.localStorage.setItem(
          'timeto_my_booked_apt_ids_v1',
          JSON.stringify(Array.from(set))
        );
      } catch {
        // ignore
      }
    };
    recordMyBookedAptTokens(optimisticApt.id, optimisticApt.referenceCode);

    const resolvedOwnerPhone =
      effectiveOwnerBiz?.ownerPhone ||
      effectiveOwnerBiz?.phoneDisplay ||
      biz?.ownerPhone ||
      biz?.phoneDisplay ||
      undefined;

    const triggerBookingNotification = (resolvedRefCode?: string) => {
      const bookingCode = resolvedRefCode || refCode;
      const custDisplayName =
        effectiveDraft.customerName || authUser?.fullName || 'کاربر تایم‌تو';
      const custDisplayPhone =
        effectiveDraft.customerPhone || authUser?.phone || '';
      const srvDisplayTitle = summary.combinedTitle || 'خدمات زیبایی';
      const adminBookingNotif: AdminNotificationItem = {
        id: `notif-book-${bookingCode}`,
        type: 'NEW_BOOKING',
        title: `رزرو جدید برای «${finalAppointmentBizName}»`,
        message: `${custDisplayName}${custDisplayPhone ? ` (${custDisplayPhone})` : ''} نوبت «${srvDisplayTitle}» را برای ${effectiveDraft.dateJalali} ساعت ${effectiveDraft.timeSlot} در «${finalAppointmentBizName}» ثبت کرد.`,
        businessId: finalAppointmentBizId,
        businessName: finalAppointmentBizName,
        ownerName: custDisplayName,
        ownerPhone: custDisplayPhone || undefined,
        city: effectiveOwnerBiz?.city || biz?.city,
        amountToman: resolvedTotalServicePrice,
        createdAtJalali: `${effectiveDraft.dateJalali} · ${effectiveDraft.timeSlot}`,
        isRead: false,
      };
      setAdminNotifications((prev) => {
        if (prev.some((n) => n.id === adminBookingNotif.id)) return prev;
        const next = [adminBookingNotif, ...prev].slice(0, 200);
        try {
          window.localStorage.setItem(
            'timeto_admin_notifications_v1',
            JSON.stringify(next)
          );
        } catch {
          // ignore
        }
        return next;
      });

      dispatchBusinessPushNotification({
        businessId: finalAppointmentBizId,
        event: 'NEW_BOOKING',
        title: `رزرو جدید برای ${finalAppointmentBizName}`,
        body: `${effectiveDraft.customerName || authUser?.fullName || 'مشتری جدید'} · ${summary.combinedTitle || 'خدمات زیبایی'} (${effectiveDraft.dateJalali} ساعت ${effectiveDraft.timeSlot})`,
        tag: `timeto-book-${resolvedRefCode || refCode}`,
      });
      const bookingToken = getSavedSessionToken();
      void fetch('/api/v1/appointments/notify-booking', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(bookingToken ? { Authorization: `Bearer ${bookingToken}` } : {}),
        },
        body: JSON.stringify({
          businessSlug: finalAppointmentBizSlug,
          businessId: finalAppointmentBizId,
          businessName: finalAppointmentBizName,
          ownerPhone: resolvedOwnerPhone,
          customerName:
            effectiveDraft.customerName || authUser?.fullName || 'مراجع تایم‌تو',
          customerPhone: effectiveDraft.customerPhone || authUser?.phone || '',
          serviceTitle: summary.combinedTitle || 'خدمات زیبایی',
          priceToman: resolvedTotalServicePrice,
          durationMinutes: summary.totalDurationMinutes || 60,
          dateJalali: effectiveDraft.dateJalali,
          timeSlot: effectiveDraft.timeSlot,
          depositPaidToman: resolvedBaseDepositToman,
          referenceCode: resolvedRefCode || refCode,
        }),
      }).catch(() => {});
    };

    if (dataMode === 'real') {
      void realApiClient
        .createAppointment({
          businessSlug: finalAppointmentBizSlug,
          businessId: finalAppointmentBizId,
          businessName: finalAppointmentBizName,
          ownerPhone: resolvedOwnerPhone,
          serviceId: effectiveDraft.serviceId,
          serviceTitle: summary.combinedTitle || 'خدمات زیبایی',
          priceToman: resolvedTotalServicePrice,
          durationMinutes: summary.totalDurationMinutes || 60,
          allowAutoCreateService: true,
          specialistId:
            spc?.id ||
            effectiveDraft.specialistId ||
            `spec-ind-${finalAppointmentBizId}`,
          dateJalali: effectiveDraft.dateJalali,
          timeSlot: effectiveDraft.timeSlot,
          customerName: effectiveDraft.customerName,
          customerPhone: effectiveDraft.customerPhone,
          customerNotes: effectiveDraft.customerNotes,
          depositPaidToman: resolvedBaseDepositToman,
          paymentMethod: paymentMeta?.paymentMethod,
          paymentTrackingCode: paymentMeta?.paymentTrackingCode,
        })
        .then((res) => {
          const pendingItem: AppointmentItem = {
            ...res.item,
            customerPhone: cleanBookedPhone || res.item.customerPhone,
            specialistName:
              res.item.specialistName &&
              res.item.specialistName.trim() !== 'مریم فرهادی'
                ? res.item.specialistName
                : resolvedSpecialistName,
            depositPaidToman: resolvedBaseDepositToman,
            platformCommissionToman: financialBreakdown.platformCommissionToman,
            customerGatewayAndTaxFeeToman:
              financialBreakdown.customerGatewayAndTaxFeeToman,
            salonNetDepositCreditedToman:
              financialBreakdown.salonNetDepositCreditedToman,
            paymentMethod: paymentMeta?.paymentMethod,
            paymentTrackingCode: paymentMeta?.paymentTrackingCode,
            createdAtMs: Date.now(),
            status: AppointmentStatus.Pending,
          };
          recordMyBookedAptTokens(pendingItem.id, pendingItem.referenceCode);
          setAppointments((prev) => {
            const next = [
              pendingItem,
              ...prev.filter(
                (a) => a.id !== pendingItem.id && a.id !== optimisticApt.id
              ),
            ];
            persistSavedAppointments(next);
            return next;
          });
          setBookingDraft((prev) => ({
            ...prev,
            lastReferenceCode: res.item.referenceCode,
          }));
          triggerBookingNotification(res.item.referenceCode);
          showToast(
            'پرداخت بیعانه تایید شد، نوبت شما ثبت گردید و پیامک اطلاع‌رسانی برای مدیر سالن ارسال شد ✓'
          );
        })
        .catch(() => {
          setAppointments((prev) => {
            const next = [optimisticApt, ...prev];
            persistSavedAppointments(next);
            return next;
          });
          triggerBookingNotification();
          showToast(
            'پرداخت بیعانه تایید شد و نوبت شما در پنل سالن ثبت گردید ✓'
          );
        });
      return optimisticApt;
    }

    setAppointments((prev) => {
      const next = [optimisticApt, ...prev];
      persistSavedAppointments(next);
      return next;
    });
    // ثبت/بروزرسانی خودکار پرونده مشتری صرفاً برای همین کسب‌وکار (ایزولاسیون کامل مشتریان هر سالن)
    setCustomers((prev) => {
      const cleanPhone = (
        optimisticApt.customerPhone ||
        optimisticApt.customerPhoneMasked ||
        ''
      ).trim();
      const existingIdx = prev.findIndex(
        (c) =>
          c.businessId === resolvedBizId &&
          (c.phone === cleanPhone ||
            c.phoneMasked === cleanPhone ||
            c.fullName === optimisticApt.customerName)
      );
      if (existingIdx >= 0) {
        const existing = prev[existingIdx];
        const updated: CustomerRecord = {
          ...existing,
          businessId: resolvedBizId,
          totalVisits: (existing.totalVisits || 0) + 1,
          lastVisitJalali: optimisticApt.dateJalali,
          favoriteService: optimisticApt.serviceTitle,
          totalSpentToman:
            (existing.totalSpentToman || 0) + (optimisticApt.priceToman || 0),
        };
        const copy = [...prev];
        copy[existingIdx] = updated;
        return copy;
      }
      const newCustomer: CustomerRecord = {
        id: `cust-${Date.now()}`,
        businessId: resolvedBizId,
        fullName: optimisticApt.customerName,
        phone: cleanPhone || undefined,
        phoneMasked: cleanPhone,
        city: biz?.city || 'اصفهان',
        notes: 'رزرو آنلاین تایم تو',
        totalVisits: 1,
        lastVisitJalali: optimisticApt.dateJalali,
        favoriteService: optimisticApt.serviceTitle,
        totalSpentToman: optimisticApt.priceToman || 0,
      };
      return [newCustomer, ...prev];
    });
    // ثبت گزارش پیامک اطلاع‌رسانی برای مدیر سالن (پیامک تایید مشتری صرفاً پس از تایید سالن ارسال می‌شود)
    const ownerAlertPhone =
      resolvedOwnerPhone || biz?.phoneDisplay || optimisticApt.customerPhoneMasked;
    const newBookingSmsLog: SmsMessageLogItem = {
      id: `sms-book-${Date.now()}`,
      businessId: resolvedBizId,
      businessName: optimisticApt.businessName,
      recipientsCount: 1,
      recipientPhones: [ownerAlertPhone],
      messageText: isAutoConfirmEnabled
        ? `${optimisticApt.customerName} عزیز، نوبت «${optimisticApt.serviceTitle}» در ${optimisticApt.businessName} برای ${optimisticApt.dateJalali} ساعت ${optimisticApt.timeSlot} به صورت خودکار تایید نهایی شد. کد پیگیری: ${refCode}`
        : `نوبت جدید ${optimisticApt.customerName} («${optimisticApt.serviceTitle}») برای ${optimisticApt.dateJalali} ساعت ${optimisticApt.timeSlot} ثبت شد (کد: ${refCode}) و منتظر تایید مدیریت سالن است.`,
      templateTitle: isAutoConfirmEnabled
        ? 'تایید خودکار نوبت پس از پرداخت بیعانه'
        : 'اطلاع‌رسانی ثبت نوبت به مدیر سالن',
      createdAtJalali: `${optimisticApt.dateJalali} - اکنون`,
      status: 'SENT',
    };
    setSmsLogs((prev) => {
      const next = [newBookingSmsLog, ...prev];
      try {
        window.localStorage.setItem('timeto_sms_logs_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    if (!isAutoConfirmEnabled) {
      const ownerPanelNotice: PlatformBusinessNoticeItem = {
        id: `booking-notice-${refCode}`,
        targetBusinessId: finalAppointmentBizId,
        targetBusinessName: optimisticApt.businessName,
        title: 'رزرو آنلاین جدید (در انتظار تایید شما)',
        message: `${optimisticApt.customerName} برای خدمت «${optimisticApt.serviceTitle}» در تاریخ ${optimisticApt.dateJalali} ساعت ${optimisticApt.timeSlot} نوبت ثبت کرد (کد پیگیری: ${refCode}). لطفاً برای نهایی‌شدن نوبت مشتری، آن را از بخش نوبت‌ها تایید کنید.`,
        createdAtJalali: `${optimisticApt.dateJalali} · ${optimisticApt.timeSlot}`,
        readByBusinessIds: [],
      };
      setPlatformBusinessNotices((prev) => {
        if (prev.some((n) => n.id === ownerPanelNotice.id)) return prev;
        const next = [ownerPanelNotice, ...prev].slice(0, 250);
        try {
          window.localStorage.setItem(
            'timeto_platform_business_notices_v1',
            JSON.stringify(next)
          );
        } catch {
          // ignore
        }
        return next;
      });
    }
    setBookingDraft((prev) => ({ ...prev, lastReferenceCode: refCode }));
    triggerBookingNotification();
    if (appliedDiscountCode && appliedDiscountAmountToman > 0) {
      recordDiscountCodeUsage(
        appliedDiscountCodeId || appliedDiscountCode,
        finalAppointmentBizId
      );
    }
    setBookingDraft((prev) => ({
      ...prev,
      discountCode: undefined,
      discountCodeId: undefined,
      discountAmountToman: undefined,
    }));
    showToast(
      isAutoConfirmEnabled
        ? 'پرداخت بیعانه تایید شد و نوبت شما به صورت خودکار توسط سالن تایید نهایی گردید ✓'
        : 'پرداخت بیعانه تایید شد و نوبت شما برای تایید به پنل صاحب سالن ارسال گردید ✓'
    );
    return optimisticApt;
  };

  const submitBooking = async (
    paymentMeta?: {
      depositPaidToman: number;
      paymentMethod: 'GATEWAY' | 'WALLET';
      paymentTrackingCode: string;
      prePersistedAppointment?: AppointmentItem;
    },
    overrideDraft?: Partial<BookingDraft> & {
      businessId?: string;
      businessName?: string;
    }
  ): Promise<AppointmentItem> => {
    const effectiveDraft: BookingDraft = {
      ...bookingDraft,
      ...(overrideDraft || {}),
    };
    const targetSlug = String(effectiveDraft.businessSlug || '').trim();
    const targetBizId = String(overrideDraft?.businessId || '').trim();

    const biz = businesses.find(
      (b) =>
        (targetSlug && (b.slug === targetSlug || b.id === targetSlug)) ||
        (targetBizId && b.id === targetBizId)
    );
    if (!biz && !targetSlug && !targetBizId) {
      const msg =
        'اطلاعات سالن یا متخصص انتخاب‌شده یافت نشد. لطفاً مجدداً از صفحه پروفایل سالن اقدام به رزرو نمایید.';
      showToast(msg, 'danger');
      throw new Error(msg);
    }
    if (biz?.isSampleShowcase || /^biz-[1-8]$/.test(biz?.id || '')) {
      const msg =
        'این سالن یک نمونه نمایشی جهت آشنایی با پلتفرم تایم تو است و امکان ثبت رزرو واقعی روی آن وجود ندارد.';
      showToast(msg, 'warning');
      throw new Error(msg);
    }
    const submitQuotaStatus = resolveBusinessSubscriptionQuotaStatus({
      business: biz,
      appointments,
    });
    if (submitQuotaStatus.isQuotaExhausted) {
      const msg =
        'پذیرش نوبت جدید برای این کسب‌وکار به دلیل پایان دوره آزمایشی ۷ روزه یا تکمیل سهمیه ۱۰ نوبت متوقف شده است.';
      showToast(msg, 'warning');
      throw new Error(msg);
    }

    const resolvedBizId = biz?.id || targetBizId || targetSlug;
    const resolvedBizSlug = biz?.slug || targetSlug || targetBizId;
    const resolvedBizName =
      biz?.name || overrideDraft?.businessName || 'سالن زیبایی';
    const resolvedOwnerPhone =
      biz?.ownerPhone || biz?.phoneDisplay || undefined;

    const bizServices = services.filter(
      (s) =>
        s.businessId === resolvedBizId ||
        s.businessId === resolvedBizSlug ||
        (biz?.id && s.businessId === biz.id)
    );
    const summary = computeSelectedServicesSummary(
      bizServices.length > 0 ? bizServices : services,
      effectiveDraft.serviceIds ?? [],
      effectiveDraft.serviceId
    );
    const linkedSpecForBlockCheck =
      effectiveDraft.linkedSpecialistBusinessId
        ? businesses.find(
            (b) => b.id === effectiveDraft.linkedSpecialistBusinessId
          )
        : undefined;
    const scheduleOwnerForBlockCheck = linkedSpecForBlockCheck || biz;
    if (
      !paymentMeta?.prePersistedAppointment?.id &&
      scheduleOwnerForBlockCheck?.blockedTimeSlots?.length
    ) {
      const submitCalDay = getUpcomingJalaliDays(30).find(
        (d) =>
          normalizeJalaliDateKey(d.dateJalali) ===
          normalizeJalaliDateKey(effectiveDraft.dateJalali)
      );
      const submitBlockedServiceIds = Array.from(
        new Set(
          [
            effectiveDraft.serviceId,
            ...(effectiveDraft.serviceIds ?? []),
            ...summary.selectedServices.map((s) => s.id),
          ]
            .map((id) => String(id || '').trim())
            .filter(Boolean)
        )
      );
      const submitBlockedReason = findBlockedSlotViolation({
        blockedTimeSlots: scheduleOwnerForBlockCheck.blockedTimeSlots,
        dateJalali: effectiveDraft.dateJalali,
        dayName: submitCalDay?.dayName,
        timeSlot: effectiveDraft.timeSlot,
        durationMinutes:
          summary.totalDurationMinutes ||
          summary.selectedServices[0]?.durationMinutes ||
          60,
        serviceId: effectiveDraft.serviceId,
        serviceIds: submitBlockedServiceIds,
      });
      if (submitBlockedReason) {
        const msg = `این بازه زمانی ${submitBlockedReason} و امکان ثبت رزرو در آن وجود ندارد. لطفاً ساعت دیگری انتخاب کنید.`;
        showToast(msg, 'danger');
        throw new Error(msg);
      }
    }
    const resolvedSubmitRawPrice =
      summary.totalPriceToman ||
      bizServices[0]?.priceToman ||
      biz?.startingPriceToman ||
      400000;
    const submitDiscountCode = normalizeDiscountCode(
      String(effectiveDraft.discountCode || '')
    );
    const submitDiscountAmountToman =
      submitDiscountCode &&
      typeof effectiveDraft.discountAmountToman === 'number' &&
      effectiveDraft.discountAmountToman > 0
        ? Math.min(
            resolvedSubmitRawPrice,
            Math.round(effectiveDraft.discountAmountToman)
          )
        : 0;
    const resolvedSubmitServicePrice = Math.max(
      0,
      resolvedSubmitRawPrice - submitDiscountAmountToman
    );

    const bizSpecs = mergedSpecialists.filter(
      (sp) =>
        sp.businessId === resolvedBizId ||
        sp.businessId === resolvedBizSlug ||
        (biz?.id && sp.businessId === biz.id)
    );
    const spc =
      bizSpecs.find((sp) => sp.id === effectiveDraft.specialistId) ??
      mergedSpecialists.find((sp) => sp.id === effectiveDraft.specialistId) ??
      bizSpecs[0];
    const resolvedSpecialistName =
      spc?.fullName && spc.fullName.trim() !== 'مریم فرهادی'
        ? spc.fullName.trim()
        : biz?.ownerName && biz.ownerName.trim() !== 'مریم فرهادی'
          ? biz.ownerName.trim()
          : resolvedBizName;

    const submitBreakdown = calculateBookingFinancialBreakdown({
      totalServicePriceToman: resolvedSubmitServicePrice,
      depositPercent: biz?.depositPercent,
      business: biz,
      commissionConfig: {
        maleCommissionPercent: paymentConfig.maleCommissionPercent,
        laserCommissionPercent: paymentConfig.laserCommissionPercent,
        femaleCommissionPercent:
          paymentConfig.femaleCommissionPercent ||
          paymentConfig.platformCommissionPercent,
      },
    });
    const resolvedSubmitDeposit =
      paymentMeta?.depositPaidToman !== undefined &&
      paymentMeta.depositPaidToman >= 0
        ? paymentMeta.depositPaidToman
        : submitBreakdown.baseDepositToman;

    const finalizePersistedAppointmentLocally = (
      rawItem: AppointmentItem,
      toastText: string
    ): AppointmentItem => {
      const cleanSubmitPhone = normalizeIranMobile(
        effectiveDraft.customerPhone || authUser?.phone || ''
      );
      const finalAptPriceToman =
        typeof rawItem.priceToman === 'number' && rawItem.priceToman >= 0
          ? rawItem.priceToman
          : resolvedSubmitServicePrice;
      const finalizedItem: AppointmentItem = {
        ...rawItem,
        priceToman: finalAptPriceToman,
        originalPriceToman:
          rawItem.originalPriceToman ??
          (submitDiscountAmountToman > 0 ? resolvedSubmitRawPrice : undefined),
        discountCode: rawItem.discountCode ?? (submitDiscountCode || undefined),
        discountAmountToman:
          rawItem.discountAmountToman ??
          (submitDiscountAmountToman > 0 ? submitDiscountAmountToman : undefined),
        customerPhone: cleanSubmitPhone || rawItem.customerPhone,
        specialistName:
          rawItem.specialistName &&
          rawItem.specialistName.trim() !== 'مریم فرهادی'
            ? rawItem.specialistName
            : resolvedSpecialistName,
        depositPaidToman:
          typeof rawItem.depositPaidToman === 'number' &&
          rawItem.depositPaidToman > 0
            ? rawItem.depositPaidToman
            : resolvedSubmitDeposit,
        platformCommissionToman: submitBreakdown.platformCommissionToman,
        customerGatewayAndTaxFeeToman:
          submitBreakdown.customerGatewayAndTaxFeeToman,
        salonNetDepositCreditedToman:
          submitBreakdown.salonNetDepositCreditedToman,
        paymentMethod: rawItem.paymentMethod || paymentMeta?.paymentMethod,
        paymentTrackingCode:
          rawItem.paymentTrackingCode || paymentMeta?.paymentTrackingCode,
        createdAtMs: Date.now(),
        status: rawItem.status || AppointmentStatus.Pending,
      };
      if (
        finalizedItem.discountCode &&
        (finalizedItem.discountAmountToman ?? 0) > 0
      ) {
        recordDiscountCodeUsage(
          effectiveDraft.discountCodeId || finalizedItem.discountCode,
          resolvedBizId
        );
      }
      try {
        const raw =
          window.localStorage.getItem('timeto_my_booked_apt_ids_v1') || '[]';
        const list: string[] = JSON.parse(raw);
        const set = new Set<string>(Array.isArray(list) ? list : []);
        if (finalizedItem.id) set.add(finalizedItem.id);
        if (finalizedItem.referenceCode) set.add(finalizedItem.referenceCode);
        window.localStorage.setItem(
          'timeto_my_booked_apt_ids_v1',
          JSON.stringify(Array.from(set))
        );
      } catch {
        // ignore
      }
      setAppointments((prev) => {
        const next = [
          finalizedItem,
          ...prev.filter(
            (a) =>
              a.id !== finalizedItem.id &&
              (!finalizedItem.referenceCode ||
                a.referenceCode !== finalizedItem.referenceCode)
          ),
        ];
        persistSavedAppointments(next);
        return next;
      });
      setBookingDraft((prev) => ({
        ...prev,
        lastReferenceCode: finalizedItem.referenceCode,
        discountCode: undefined,
        discountCodeId: undefined,
        discountAmountToman: undefined,
        flashOfferToken: undefined,
        holdToken: undefined,
        holdExpiresAtMs: undefined,
      }));
      showToast(toastText);
      return finalizedItem;
    };

    // اگر درگاه زیبال قبلاً نوبت را در سمت سرور (/payments/zibal/verify) ثبت قطعی کرده است،
    // دیگر POST تکراری به /appointments نفرست تا خطر 401 بعد از بازگشت از بانک یا تداخل 23P01 ایجاد نشود
    if (paymentMeta?.prePersistedAppointment?.id) {
      return finalizePersistedAppointmentLocally(
        paymentMeta.prePersistedAppointment,
        paymentMeta.prePersistedAppointment.status === AppointmentStatus.Confirmed
          ? 'پرداخت بیعانه تایید شد و نوبت شما ثبت و تایید نهایی گردید ✓'
          : 'پرداخت بیعانه تایید شد، نوبت شما ثبت گردید و برای تایید به مدیر سالن ارسال شد ✓'
      );
    }

    if (dataMode === 'real') {
      beginServerMutation();
      try {
        const res = await realApiClient.createAppointment({
          businessSlug: resolvedBizSlug,
          businessId: resolvedBizId,
          businessName: resolvedBizName,
          ownerPhone: resolvedOwnerPhone,
          serviceId: effectiveDraft.serviceId,
          serviceTitle: summary.combinedTitle || 'خدمات زیبایی',
          priceToman: resolvedSubmitServicePrice,
          originalPriceToman:
            submitDiscountAmountToman > 0 ? resolvedSubmitRawPrice : undefined,
          discountCode: submitDiscountCode || undefined,
          discountCodeId: effectiveDraft.discountCodeId,
          discountAmountToman:
            submitDiscountAmountToman > 0 ? submitDiscountAmountToman : undefined,
          selectedServiceIds:
            summary.selectedServices.length > 0
              ? summary.selectedServices.map((s) => s.id)
              : effectiveDraft.serviceIds,
          durationMinutes: summary.totalDurationMinutes || 60,
          allowAutoCreateService: true,
          specialistId:
            spc?.id ||
            effectiveDraft.specialistId ||
            `spec-ind-${resolvedBizId}`,
          dateJalali: effectiveDraft.dateJalali,
          timeSlot: effectiveDraft.timeSlot,
          customerName: effectiveDraft.customerName,
          customerPhone: effectiveDraft.customerPhone,
          customerNotes: effectiveDraft.customerNotes,
          depositPaidToman: resolvedSubmitDeposit,
          paymentMethod: paymentMeta?.paymentMethod,
          paymentTrackingCode: paymentMeta?.paymentTrackingCode,
          flashOfferToken: effectiveDraft.flashOfferToken,
          holdToken: effectiveDraft.holdToken,
        });
        return finalizePersistedAppointmentLocally(
          res.item,
          res.item.status === AppointmentStatus.Confirmed
            ? 'پرداخت بیعانه تایید شد و نوبت شما ثبت و تایید نهایی گردید ✓'
            : 'پرداخت بیعانه تایید شد، نوبت شما ثبت گردید و برای تایید به مدیر سالن ارسال شد ✓'
        );
      } catch (err) {
        if (paymentMeta?.prePersistedAppointment?.id) {
          return finalizePersistedAppointmentLocally(
            paymentMeta.prePersistedAppointment,
            'پرداخت بیعانه تایید شد و نوبت شما روی سرور ثبت گردید (در انتظار تایید سالن) ✓'
          );
        }
        if (resolvedBizId === 'biz-owner-zero') {
          return completeSimulatedBooking(paymentMeta, overrideDraft);
        }
        const errMsg =
          err instanceof Error && err.message
            ? err.message
            : 'خطا در ثبت نهایی نوبت روی سرور. لطفاً دوباره تلاش کنید.';
        showToast(errMsg, 'danger');
        throw err instanceof Error ? err : new Error(errMsg);
      } finally {
        endServerMutation();
      }
    }

    return completeSimulatedBooking(paymentMeta, overrideDraft);
  };

  const adminUsers: AdminUserRecord[] = React.useMemo(() => {
    void accountsRevision;
    const byPhone = new Map<string, AdminUserRecord>();
    let deletedPhones = new Set<string>();
    let overrides: Record<
      string,
      {
        fullName?: string;
        city?: string;
        roleLabel?: string;
        phone?: string;
      }
    > = {};
    let savedJoinDates: Record<string, string> = {};

    try {
      const delRaw =
        window.localStorage.getItem('timeto_deleted_admin_phones_v1') || '[]';
      deletedPhones = new Set<string>(JSON.parse(delRaw));
      const ovRaw =
        window.localStorage.getItem('timeto_admin_user_overrides_v1') || '{}';
      overrides = JSON.parse(ovRaw);
      const jdRaw =
        window.localStorage.getItem('timeto_user_joined_dates_v1') || '{}';
      savedJoinDates = JSON.parse(jdRaw);
    } catch {
      // ignore
    }

    let joinDatesChanged = false;
    const resolveUserJoinedJalali = (
      cleanPhone: string,
      rawCandidate?: string,
      timestampMs?: number,
      indexSeed = 0
    ): string => {
      void indexSeed;
      const { resolvedJalali, shouldUpdateCache } = resolveAccurateJoinedJalali({
        serverOrPrimaryCandidate: rawCandidate,
        cachedCandidate: savedJoinDates[cleanPhone],
        fallbackTimestampMs: timestampMs,
      });
      if (shouldUpdateCache && savedJoinDates[cleanPhone] !== resolvedJalali) {
        savedJoinDates[cleanPhone] = resolvedJalali;
        joinDatesChanged = true;
      }
      return resolvedJalali;
    };

    // ۰. نقشه نام‌های واقعی مشتریان از نوبت‌ها و باشگاه مشتریان برای جلوگیری از نمایش «کاربر BeautyHub / beutyhub» یا «کاربر تایم تو»
    const isLegacyOrGenericName = (raw?: unknown): boolean => {
      const s = String(raw || '').trim();
      if (!s) return true;
      const lower = s.toLowerCase().replace(/\s+/g, '');
      return (
        lower.includes('beautyhub') ||
        lower.includes('beutyhub') ||
        lower.includes('beuty') ||
        s.includes('بیوتی') ||
        s.includes('کاربر تایم') ||
        s === 'کاربر Timeto' ||
        s.toLowerCase() === 'کاربر timeto'
      );
    };

    const knownCustomerNameByPhone = new Map<string, string>();
    for (const apt of appointments) {
      const p = normalizeIranMobile(apt.customerPhoneMasked || '');
      const n = (apt.customerName || '').trim();
      if (/^09\d{9}$/.test(p) && n.length >= 2 && !isLegacyOrGenericName(n)) {
        knownCustomerNameByPhone.set(p, n);
      }
    }
    for (const cus of customers) {
      const p = normalizeIranMobile(cus.phone || cus.phoneMasked || '');
      const n = (cus.fullName || '').trim();
      if (/^09\d{9}$/.test(p) && n.length >= 2 && !isLegacyOrGenericName(n)) {
        knownCustomerNameByPhone.set(p, n);
      }
    }

    const sanitizeUserName = (
      rawName: string | undefined,
      cleanPhone: string
    ): string => {
      const trimmed = (rawName || '').trim();
      if (trimmed && !isLegacyOrGenericName(trimmed)) {
        return trimmed;
      }
      return knownCustomerNameByPhone.get(cleanPhone) || 'کاربر تایم تو';
    };

    const sanitizeUserCity = (
      rawCity: string | undefined,
      explicitOverrideCity?: string
    ): string => {
      if (explicitOverrideCity && explicitOverrideCity.trim()) {
        return explicitOverrideCity.trim();
      }
      const c = (rawCity || '').trim();
      if (!c || c === 'تهران') return 'اصفهان';
      return c;
    };

    // ۱. کاربران دریافت‌شده از سرور
    let userIdx = 0;
    for (const u of rawAdminUsers) {
      userIdx += 1;
      const cleanPhone = normalizeIranMobile(u.phone || u.phoneMasked);
      if (!/^09\d{9}$/.test(cleanPhone) || deletedPhones.has(cleanPhone)) {
        continue;
      }
      const ov = overrides[cleanPhone];
      byPhone.set(cleanPhone, {
        ...u,
        id: u.id || `usr-${cleanPhone}`,
        fullName: sanitizeUserName(ov?.fullName || u.fullName, cleanPhone),
        phone: cleanPhone,
        phoneMasked: formatMaskedPhoneDisplay(cleanPhone),
        city: sanitizeUserCity(u.city, ov?.city),
        roleLabel: ov?.roleLabel || u.roleLabel || 'مشتری عادی',
        joinedJalali: resolveUserJoinedJalali(
          cleanPhone,
          u.joinedJalali,
          undefined,
          userIdx
        ),
        isActive: u.isActive !== false,
      });
    }

    // ۲. کسب‌وکارهای واقعی ثبت‌شده (صاحبان سالن‌ها)
    for (const b of businesses) {
      if (b.isSampleShowcase || /^biz-[1-8]$/.test(b.id)) continue;
      userIdx += 1;
      const cleanPhone = normalizeIranMobile(b.ownerPhone || b.phoneDisplay);
      if (!/^09\d{9}$/.test(cleanPhone) || deletedPhones.has(cleanPhone)) {
        continue;
      }
      const existing = byPhone.get(cleanPhone);
      const ov = overrides[cleanPhone];
      byPhone.set(cleanPhone, {
        id: existing?.id || `usr-biz-${b.id}`,
        fullName:
          ov?.fullName || b.ownerName || existing?.fullName || `مدیریت ${b.name}`,
        roleLabel:
          ov?.roleLabel || `صاحب سالن (${b.name})`,
        phone: cleanPhone,
        phoneMasked: formatMaskedPhoneDisplay(cleanPhone),
        city: ov?.city || b.city || existing?.city || 'اصفهان',
        joinedJalali: resolveUserJoinedJalali(
          cleanPhone,
          b.createdAtJalali || existing?.joinedJalali,
          undefined,
          userIdx
        ),
        isActive: true,
      });
    }

    // ۳. تمام حساب‌های ثبت‌نام‌شده در حافظه مرورگر (مشتریان عادی و صاحبان سالن)
    const memoryAccounts = getSavedMemoryAccounts();
    for (const acc of Object.values(memoryAccounts)) {
      userIdx += 1;
      const cleanPhone = normalizeIranMobile(acc.phone);
      if (!/^09\d{9}$/.test(cleanPhone) || deletedPhones.has(cleanPhone)) {
        continue;
      }
      const existing = byPhone.get(cleanPhone);
      const ov = overrides[cleanPhone];
      const matchedBiz = businesses.find(
        (b) =>
          !b.isSampleShowcase &&
          (b.id === acc.businessId ||
            normalizeIranMobile(b.ownerPhone || b.phoneDisplay) === cleanPhone)
      );
      const isBizOwner = acc.role === 'BUSINESS_OWNER' || Boolean(matchedBiz);
      const salonTitle = matchedBiz?.name || acc.businessName;

      byPhone.set(cleanPhone, {
        id: existing?.id || `usr-mem-${cleanPhone}`,
        fullName: sanitizeUserName(
          ov?.fullName || acc.fullName || existing?.fullName,
          cleanPhone
        ),
        roleLabel:
          ov?.roleLabel ||
          (isBizOwner
            ? salonTitle
              ? `صاحب سالن (${salonTitle})`
              : 'صاحب کسب‌وکار (سالن‌دار)'
            : existing?.roleLabel?.includes('سالن')
              ? existing.roleLabel
              : 'مشتری عادی'),
        phone: cleanPhone,
        phoneMasked: formatMaskedPhoneDisplay(cleanPhone),
        city: sanitizeUserCity(
          acc.city || matchedBiz?.city || existing?.city,
          ov?.city
        ),
        joinedJalali: resolveUserJoinedJalali(
          cleanPhone,
          existing?.joinedJalali,
          acc.updatedAt,
          userIdx
        ),
        isActive: true,
      });
    }

    // ۴. کاربر لاگین‌شده فعلی (در صورتی که هنوز در لیست نباشد)
    if (authUser?.phone) {
      const cleanPhone = normalizeIranMobile(authUser.phone);
      if (/^09\d{9}$/.test(cleanPhone) && !deletedPhones.has(cleanPhone)) {
        const existing = byPhone.get(cleanPhone);
        const ov = overrides[cleanPhone];
        const isSuper =
          authUser.isPlatformAdmin ||
          authUser.roles.includes('PLATFORM_ADMIN');
        const isBiz = authUser.roles.includes('BUSINESS_OWNER');
        byPhone.set(cleanPhone, {
          id: existing?.id || authUser.userId || `usr-${cleanPhone}`,
          fullName: sanitizeUserName(
            ov?.fullName || authUser.fullName || existing?.fullName,
            cleanPhone
          ),
          roleLabel:
            ov?.roleLabel ||
            existing?.roleLabel ||
            (isSuper
              ? 'مدیر کل پلتفرم'
              : isBiz
                ? 'صاحب کسب‌وکار (سالن‌دار)'
                : 'مشتری عادی'),
          phone: cleanPhone,
          phoneMasked: formatMaskedPhoneDisplay(cleanPhone),
          city: sanitizeUserCity(
            authUser.defaultCity || existing?.city,
            ov?.city
          ),
          joinedJalali: resolveUserJoinedJalali(
            cleanPhone,
            existing?.joinedJalali,
            Date.now(),
            0
          ),
          isActive: true,
        });
      }
    }

    if (joinDatesChanged) {
      try {
        window.localStorage.setItem(
          'timeto_user_joined_dates_v1',
          JSON.stringify(savedJoinDates)
        );
      } catch {
        // ignore
      }
    }

    return Array.from(byPhone.values());
  }, [rawAdminUsers, businesses, authUser, accountsRevision, appointments, customers]);

  const updateAdminUserRecord = (
    phone: string,
    patch: {
      fullName?: string;
      newPhone?: string;
      city?: string;
      role?: 'CUSTOMER' | 'BUSINESS_OWNER';
    }
  ): boolean => {
    const cleanOldPhone = normalizeIranMobile(phone);
    const cleanNewPhone = patch.newPhone
      ? normalizeIranMobile(patch.newPhone)
      : cleanOldPhone;

    if (!/^09\d{9}$/.test(cleanNewPhone)) {
      showToast(
        'شماره موبایل باید ۱۱ رقم و با پیش‌شماره ۰۹ باشد.',
        'warning'
      );
      return false;
    }

    if (
      cleanNewPhone !== cleanOldPhone &&
      adminUsers.some((u) => normalizeIranMobile(u.phone || '') === cleanNewPhone)
    ) {
      showToast(
        'این شماره موبایل قبلاً برای کاربر دیگری در سامانه ثبت شده است.',
        'warning'
      );
      return false;
    }

    const memRes = updateMemoryAccountPhoneOrProfile(cleanOldPhone, {
      newPhone: cleanNewPhone,
      fullName: patch.fullName,
      city: patch.city,
      role: patch.role,
    });
    if (!memRes.ok) {
      showToast(memRes.error || 'خطا در ویرایش مشخصات کاربر.', 'warning');
      return false;
    }

    try {
      const ovRaw =
        window.localStorage.getItem('timeto_admin_user_overrides_v1') || '{}';
      const ov = JSON.parse(ovRaw);
      const prevOv = ov[cleanOldPhone] || {};
      if (cleanNewPhone !== cleanOldPhone) {
        delete ov[cleanOldPhone];
      }
      ov[cleanNewPhone] = {
        ...prevOv,
        ...(patch.fullName ? { fullName: patch.fullName.trim() } : {}),
        ...(patch.city ? { city: patch.city.trim() } : {}),
        ...(patch.role
          ? {
              roleLabel:
                patch.role === 'BUSINESS_OWNER'
                  ? 'صاحب کسب‌وکار (سالن‌دار)'
                  : 'مشتری عادی',
            }
          : {}),
        phone: cleanNewPhone,
      };
      window.localStorage.setItem(
        'timeto_admin_user_overrides_v1',
        JSON.stringify(ov)
      );
    } catch {
      // ignore
    }

    setAdminUsers((prev) =>
      prev.map((u) => {
        if (normalizeIranMobile(u.phone || u.phoneMasked) !== cleanOldPhone) {
          return u;
        }
        return {
          ...u,
          fullName: patch.fullName?.trim() || u.fullName,
          phone: cleanNewPhone,
          phoneMasked: formatMaskedPhoneDisplay(cleanNewPhone),
          city: patch.city?.trim() || u.city,
          roleLabel: patch.role
            ? patch.role === 'BUSINESS_OWNER'
              ? 'صاحب کسب‌وکار (سالن‌دار)'
              : 'مشتری عادی'
            : u.roleLabel,
        };
      })
    );

    if (authUser && normalizeIranMobile(authUser.phone) === cleanOldPhone) {
      setAuthUser({
        ...authUser,
        fullName: patch.fullName?.trim() || authUser.fullName,
        phone: cleanNewPhone,
        defaultCity: patch.city?.trim() || authUser.defaultCity,
      });
    }

      if (dataMode === 'real') {
        void realApiClient
          .updateAdminUser(cleanOldPhone, {
            fullName: patch.fullName?.trim(),
            city: patch.city?.trim(),
            roleLabel: patch.role
              ? patch.role === 'BUSINESS_OWNER'
                ? 'صاحب کسب‌وکار (سالن‌دار)'
                : 'مشتری عادی'
              : undefined,
          })
          .then((res) => {
            if (Array.isArray(res.users)) setAdminUsers(res.users);
          })
          .catch(() => {});
      }

      setAccountsRevision((r) => r + 1);
      showToast('اطلاعات کاربر با موفقیت ویرایش و ذخیره شد.');
      return true;
    };

    const deleteAdminUserRecord = (phone: string) => {
      const cleanPhone = normalizeIranMobile(phone);
      if (!cleanPhone) return;

      removeMemoryAccount(cleanPhone);

      try {
        const delRaw =
          window.localStorage.getItem('timeto_deleted_admin_phones_v1') || '[]';
        const delList: string[] = JSON.parse(delRaw);
        if (!delList.includes(cleanPhone)) {
          delList.push(cleanPhone);
          window.localStorage.setItem(
            'timeto_deleted_admin_phones_v1',
            JSON.stringify(delList)
          );
        }
        const ovRaw =
          window.localStorage.getItem('timeto_admin_user_overrides_v1') || '{}';
        const ov = JSON.parse(ovRaw);
        if (ov[cleanPhone]) {
          delete ov[cleanPhone];
          window.localStorage.setItem(
            'timeto_admin_user_overrides_v1',
            JSON.stringify(ov)
          );
        }
      } catch {
        // ignore
      }

      if (dataMode === 'real') {
        void realApiClient
          .deleteAdminUser(cleanPhone)
          .then((res) => {
            if (Array.isArray(res.users)) setAdminUsers(res.users);
          })
          .catch(() => {});
      }

      setAdminUsers((prev) =>
        prev.filter(
          (u) => normalizeIranMobile(u.phone || u.phoneMasked) !== cleanPhone
        )
      );
      setAccountsRevision((r) => r + 1);
      showToast('حساب کاربری انتخاب‌شده از فهرست کاربران حذف شد.', 'info');
    };

    const inviteSpecialistByHost: PrototypeDataContextValue['inviteSpecialistByHost'] =
      async (input) => {
        const cleanPhone = toEnglishDigitsClient(
          String(input.specialistPhone || '')
        ).replace(/\D/g, '');
        const hasValidPhone = /^09\d{9}$/.test(cleanPhone);
        const explicitSpecBizId = String(input.specialistBusinessId || '').trim();
        if (!hasValidPhone && !explicitSpecBizId) {
          showToast(
            'شماره موبایل معتبر (با ۰۹) وارد کنید یا متخصص را از لیست پیشنهادها انتخاب کنید.',
            'danger'
          );
          return null;
        }
        const matchedSpecBiz =
          (explicitSpecBizId
            ? businesses.find((b) => b.id === explicitSpecBizId)
            : undefined) ||
          (hasValidPhone
            ? businesses.find((b) => {
                if (b.isSampleShowcase || b.id === input.hostBusinessId) return false;
                const bPhone = toEnglishDigitsClient(
                  String(b.ownerPhone || b.phoneDisplay || '')
                ).replace(/\D/g, '');
                return bPhone === cleanPhone;
              })
            : undefined);
        const resolvedSpecBizId = explicitSpecBizId || matchedSpecBiz?.id;
        const effectivePhone = hasValidPhone
          ? cleanPhone
          : toEnglishDigitsClient(
              String(
                matchedSpecBiz?.ownerPhone || matchedSpecBiz?.phoneDisplay || ''
              )
            ).replace(/\D/g, '');
        const duplicate = affiliations.find(
          (a) =>
            a.hostBusinessId === input.hostBusinessId &&
            ((effectivePhone &&
              toEnglishDigitsClient(a.specialistPhone).replace(/\D/g, '') ===
                effectivePhone) ||
              (resolvedSpecBizId &&
                a.specialistBusinessId === resolvedSpecBizId)) &&
            (a.status === 'ACTIVE' ||
              a.status === 'INVITED_BY_HOST' ||
              a.status === 'REQUESTED_BY_SPECIALIST')
        );
        if (duplicate) {
          showToast(
            'برای این متخصص قبلاً دعوت‌نامه یا همکاری فعالی ثبت شده است.',
            'warning'
          );
          return null;
        }
        const hostBiz = businesses.find((b) => b.id === input.hostBusinessId);
        const nowJalali =
          getUpcomingJalaliDays(1)[0]?.dateJalali ||
          formatMsToJalaliPersian(Date.now());
        const optimistic: BusinessSpecialistAffiliation = {
          id: `aff-local-${Date.now()}`,
          hostBusinessId: input.hostBusinessId,
          hostBusinessName: hostBiz?.name,
          hostBusinessSlug: hostBiz?.slug,
          specialistBusinessId: resolvedSpecBizId,
          specialistSlug: matchedSpecBiz?.slug,
          specialistPhone:
            /^09\d{9}$/.test(effectivePhone)
              ? effectivePhone
              : input.specialistPhone || 'ثبت‌شده در تایم‌تو',
          specialistName:
            input.specialistName.trim() ||
            matchedSpecBiz?.ownerName ||
            matchedSpecBiz?.name ||
            'متخصص زیبایی',
          roleTitle:
            input.specialistRoleTitle?.trim() || matchedSpecBiz?.typeLabel,
          status: 'INVITED_BY_HOST',
          initiatedBy: 'HOST',
          settlementMode: input.settlementMode,
          commissionPercent:
            input.settlementMode === 'HOST_SALON_PAYOUT'
              ? Math.max(0, Math.min(100, Math.round(input.commissionPercent || 0)))
              : 0,
          pendingSettlementProposal: null,
          inviteSmsDispatched: dataMode !== 'real',
          allowedCategorySlugs: input.allowedCategorySlugs || [],
          showAffiliationPublicly: true,
          createdAtJalali: nowJalali,
          updatedAtIso: new Date().toISOString(),
        };
        setAffiliations((prev) => {
          const next = [optimistic, ...prev];
          persistAffiliationsLocal(next);
          return next;
        });

        const { messageText: inviteSmsText } =
          buildAffiliationInviteShareMessage({
            hostBusinessName: hostBiz?.name || 'مجموعه زیبایی',
            hostBusinessSlug: hostBiz?.slug || '',
            specialistName: optimistic.specialistName,
            settlementMode: optimistic.settlementMode,
            commissionPercent: optimistic.commissionPercent,
            origin:
              typeof window !== 'undefined' ? window.location.origin : undefined,
          });

        let deliveredViaGateway = false;
        let finalItem: BusinessSpecialistAffiliation = optimistic;

        if (dataMode === 'real') {
          try {
            const res = await realApiClient.createAffiliation({
              hostBusinessId: input.hostBusinessId,
              specialistBusinessId: resolvedSpecBizId,
              specialistPhone: /^09\d{9}$/.test(effectivePhone)
                ? effectivePhone
                : '',
              specialistName: optimistic.specialistName,
              specialistRoleTitle: optimistic.roleTitle,
              direction: 'INVITED_BY_HOST',
              settlementMode: optimistic.settlementMode,
              commissionPercent: optimistic.commissionPercent,
              allowedCategorySlugs: optimistic.allowedCategorySlugs,
              showAffiliationPublicly: true,
              createdAtJalali: nowJalali,
            });
            if (res.item) {
              deliveredViaGateway = Boolean(
                res.smsDispatched ?? res.item.inviteSmsDispatched
              );
              finalItem = {
                ...res.item,
                hostBusinessName: hostBiz?.name || res.item.hostBusinessName,
                hostBusinessSlug: hostBiz?.slug || res.item.hostBusinessSlug,
                inviteSmsDispatched: deliveredViaGateway,
              };
              setAffiliations((prev) => {
                const next = [
                  finalItem,
                  ...prev.filter(
                    (a) => a.id !== optimistic.id && a.id !== finalItem.id
                  ),
                ];
                persistAffiliationsLocal(next);
                return next;
              });
            }
          } catch {
            // Keep optimistic entry in local storage
          }
        }

        const smsLogEntry: SmsMessageLogItem = {
          id: `sms-aff-${Date.now()}`,
          businessId: input.hostBusinessId,
          businessName: hostBiz?.name,
          recipientsCount: 1,
          recipientPhones: [cleanPhone],
          messageText: inviteSmsText,
          templateTitle: 'دعوت‌نامه همکاری متخصص',
          createdAtJalali: nowJalali,
          status:
            dataMode === 'real'
              ? deliveredViaGateway
                ? 'SENT'
                : 'SIMULATED'
              : 'SIMULATED',
        };
        setSmsLogs((prev) => [smsLogEntry, ...prev]);

        showToast(
          deliveredViaGateway
            ? 'دعوت‌نامه ثبت و پیامک دعوت برای متخصص ارسال شد. لینک دعوت نیز آماده کپی است.'
            : 'دعوت‌نامه همکاری ثبت شد. می‌توانید لینک دعوت را از لیست پایین برای متخصص کپی یا در واتساپ ارسال کنید.',
          'success'
        );
        return finalItem;
      };

    const requestJoinHostBusiness: PrototypeDataContextValue['requestJoinHostBusiness'] =
      async (input) => {
        const specBiz = businesses.find((b) => b.id === input.specialistBusinessId);
        const hostBiz = businesses.find((b) => b.id === input.hostBusinessId);
        if (!specBiz || !hostBiz) {
          showToast('اطلاعات مرکز میزبان یا متخصص یافت نشد.', 'danger');
          return null;
        }
        const cleanPhone = toEnglishDigitsClient(
          String(specBiz.ownerPhone || specBiz.phoneDisplay || authUser?.phone || '')
        ).replace(/\D/g, '');
        const existing = affiliations.find(
          (a) =>
            a.hostBusinessId === hostBiz.id &&
            (a.specialistBusinessId === specBiz.id ||
              (cleanPhone &&
                toEnglishDigitsClient(a.specialistPhone).replace(/\D/g, '') ===
                  cleanPhone)) &&
            a.status !== 'DECLINED'
        );
        if (existing) {
          showToast(
            'درخواست یا همکاری قبلی شما با این مجموعه همچنان فعال یا در انتظار بررسی است.',
            'warning'
          );
          return null;
        }
        const nowJalali =
          getUpcomingJalaliDays(1)[0]?.dateJalali ||
          formatMsToJalaliPersian(Date.now());
        const settlementMode: AffiliationSettlementMode =
          input.settlementMode || 'INDEPENDENT_PAYOUT';
        const optimistic: BusinessSpecialistAffiliation = {
          id: `aff-local-${Date.now()}`,
          hostBusinessId: hostBiz.id,
          hostBusinessName: hostBiz.name,
          hostBusinessSlug: hostBiz.slug,
          specialistBusinessId: specBiz.id,
          specialistSlug: specBiz.slug,
          specialistPhone: cleanPhone || '09000000000',
          specialistName: specBiz.ownerName || specBiz.name,
          roleTitle: specBiz.typeLabel,
          status: 'REQUESTED_BY_SPECIALIST',
          initiatedBy: 'SPECIALIST',
          settlementMode,
          commissionPercent:
            settlementMode === 'HOST_SALON_PAYOUT'
              ? Math.max(0, Math.min(100, Math.round(input.commissionPercent || 0)))
              : 0,
          allowedCategorySlugs:
            input.allowedCategorySlugs && input.allowedCategorySlugs.length > 0
              ? input.allowedCategorySlugs
              : normalizeBusinessCategorySlugs(
                  specBiz.categorySlug,
                  specBiz.categorySlugs
                ).categorySlugs,
          showAffiliationPublicly:
            input.showAffiliationPublicly !== undefined
              ? input.showAffiliationPublicly
              : true,
          createdAtJalali: nowJalali,
          updatedAtIso: new Date().toISOString(),
        };
        setAffiliations((prev) => {
          const next = [optimistic, ...prev];
          persistAffiliationsLocal(next);
          return next;
        });
        if (dataMode === 'real') {
          try {
            const res = await realApiClient.createAffiliation({
              hostBusinessId: hostBiz.id,
              specialistBusinessId: specBiz.id,
              specialistPhone: optimistic.specialistPhone,
              specialistName: optimistic.specialistName,
              specialistRoleTitle: optimistic.roleTitle,
              direction: 'REQUESTED_BY_SPECIALIST',
              settlementMode: optimistic.settlementMode,
              commissionPercent: optimistic.commissionPercent,
              allowedCategorySlugs: optimistic.allowedCategorySlugs,
              showAffiliationPublicly: optimistic.showAffiliationPublicly,
              createdAtJalali: nowJalali,
            });
            if (res.item) {
              setAffiliations((prev) => {
                const next = [
                  res.item!,
                  ...prev.filter(
                    (a) => a.id !== optimistic.id && a.id !== res.item!.id
                  ),
                ];
                persistAffiliationsLocal(next);
                return next;
              });
            }
          } catch {
            // fallback kept
          }
        }
        showToast(
          `درخواست همکاری شما برای «${hostBiz.name}» ارسال شد و در انتظار تایید مدیر مجموعه است.`,
          'success'
        );
        return optimistic;
      };

    const respondToAffiliation: PrototypeDataContextValue['respondToAffiliation'] =
      async (input) => {
        const target = affiliations.find((a) => a.id === input.affiliationId);
        if (!target) return false;
        const isHost = target.hostBusinessId === input.actorBusinessId;

        if (
          input.action === 'APPROVE_SETTLEMENT' ||
          input.action === 'REJECT_SETTLEMENT'
        ) {
          if (isHost) {
            showToast(
              'تایید یا رد پیشنهاد تغییر شرایط مالی فقط توسط خود متخصص انجام می‌شود.',
              'warning'
            );
            return false;
          }
          const decided = resolveSettlementProposalDecision({
            current: target,
            decision: input.action,
          });
          setAffiliations((prev) => {
            const next = prev.map((a) =>
              a.id === target.id
                ? {
                    ...a,
                    settlementMode: decided.settlementMode,
                    commissionPercent: decided.commissionPercent,
                    pendingSettlementProposal: null,
                    updatedAtIso: new Date().toISOString(),
                  }
                : a
            );
            persistAffiliationsLocal(next);
            return next;
          });
          if (dataMode === 'real' && !target.id.startsWith('aff-local-')) {
            try {
              await realApiClient.updateAffiliation(target.id, {
                action: input.action,
                actorBusinessId: input.actorBusinessId,
              });
            } catch {
              // optimistic retained
            }
          }
          showToast(
            input.action === 'APPROVE_SETTLEMENT'
              ? 'شرایط مالی جدید با تایید شما فعال شد.'
              : 'پیشنهاد تغییر شرایط مالی رد شد و مدل تسویه قبلی حفظ گردید.',
            'success'
          );
          return true;
        }

        const transition = validateAffiliationTransition({
          actorBusinessId: input.actorBusinessId,
          affiliation: {
            hostBusinessId: target.hostBusinessId,
            specialistBusinessId:
              target.specialistBusinessId ||
              (!isHost ? input.actorBusinessId : undefined),
            status: target.status,
            initiatedBy: target.initiatedBy,
          },
          action: input.action,
        });
        if (!transition.allowed || !transition.nextStatus) {
          showToast(
            transition.reason || 'تغییر وضعیت درخواستی برای این همکاری مجاز نیست.',
            'warning'
          );
          return false;
        }
        const nextStatus = transition.nextStatus;
        const nextSpecBizId =
          !isHost && !target.specialistBusinessId
            ? input.actorBusinessId
            : target.specialistBusinessId;

        setAffiliations((prev) => {
          const next = prev.map((a) =>
            a.id === target.id
              ? {
                  ...a,
                  status: nextStatus,
                  specialistBusinessId: nextSpecBizId,
                  updatedAtIso: new Date().toISOString(),
                }
              : a
          );
          persistAffiliationsLocal(next);
          return next;
        });

        if (dataMode === 'real' && !target.id.startsWith('aff-local-')) {
          try {
            await realApiClient.updateAffiliation(target.id, {
              action: input.action,
              actorBusinessId: input.actorBusinessId,
              specialistBusinessId: nextSpecBizId,
            });
          } catch {
            // optimistic retained
          }
        }

        const msgMap: Record<
          'ACCEPT' | 'DECLINE' | 'PAUSE' | 'RESUME' | 'REMOVE',
          string
        > = {
          ACCEPT: 'همکاری با موفقیت تایید و فعال شد.',
          DECLINE: 'درخواست همکاری رد شد.',
          PAUSE: 'همکاری به صورت موقت متوقف شد.',
          RESUME: 'همکاری مجدداً فعال شد.',
          REMOVE: 'اتصال متخصص به مجموعه قطع شد (حساب مستقل متخصص حفظ می‌شود).',
        };
        showToast(msgMap[input.action], 'success');
        return true;
      };

    const updateAffiliationSettings: PrototypeDataContextValue['updateAffiliationSettings'] =
      async (input) => {
        const target = affiliations.find((a) => a.id === input.affiliationId);
        if (!target) return false;
        const requestedSettlement =
          input.patch.settlementMode ?? target.settlementMode;
        const requestedCommission =
          requestedSettlement === 'INDEPENDENT_PAYOUT'
            ? 0
            : input.patch.commissionPercent !== undefined
              ? Math.max(0, Math.min(100, Math.round(input.patch.commissionPercent)))
              : target.commissionPercent;

        const hasFinancialChange =
          input.patch.settlementMode !== undefined ||
          input.patch.commissionPercent !== undefined;

        const resolvedFin = hasFinancialChange
          ? resolveAffiliationFinancialUpdate({
              current: target,
              nextSettlementMode: requestedSettlement,
              nextCommissionPercent: requestedCommission,
            })
          : {
              requiresSpecialistConsent: false,
              settlementMode: target.settlementMode,
              commissionPercent: target.commissionPercent,
              pendingSettlementProposal: target.pendingSettlementProposal ?? null,
            };

        const nextAllowed =
          input.patch.allowedCategorySlugs ?? target.allowedCategorySlugs;
        const nextShowPublic =
          input.patch.showAffiliationPublicly !== undefined
            ? input.patch.showAffiliationPublicly
            : target.showAffiliationPublicly;

        setAffiliations((prev) => {
          const next = prev.map((a) =>
            a.id === target.id
              ? {
                  ...a,
                  settlementMode: resolvedFin.settlementMode,
                  commissionPercent: resolvedFin.commissionPercent,
                  pendingSettlementProposal:
                    resolvedFin.pendingSettlementProposal,
                  allowedCategorySlugs: nextAllowed,
                  showAffiliationPublicly: nextShowPublic,
                  updatedAtIso: new Date().toISOString(),
                }
              : a
          );
          persistAffiliationsLocal(next);
          return next;
        });

        if (dataMode === 'real' && !target.id.startsWith('aff-local-')) {
          try {
            await realApiClient.updateAffiliation(target.id, {
              actorBusinessId: input.actorBusinessId,
              settlementMode: hasFinancialChange
                ? requestedSettlement
                : undefined,
              commissionPercent: hasFinancialChange
                ? requestedCommission
                : undefined,
              allowedCategorySlugs: input.patch.allowedCategorySlugs,
              showAffiliationPublicly: input.patch.showAffiliationPublicly,
            });
          } catch {
            // keep local state
          }
        }
        showToast(
          resolvedFin.requiresSpecialistConsent
            ? 'پیشنهاد تغییر شرایط مالی ثبت شد و پس از تایید خود متخصص در پنل او اعمال می‌گردد.'
            : 'تنظیمات همکاری ذخیره شد.',
          resolvedFin.requiresSpecialistConsent ? 'info' : 'success'
        );
        return true;
      };

    const computedCategories: CategoryItem[] = React.useMemo(() => {
      return categories.map((cat) => {
        const matchingServicesCount = services.filter(
          (s) =>
            s.isActive !== false &&
            (s.categorySlug === cat.slug || s.category === cat.title)
        ).length;
        const matchingBizCount = businesses.filter(
          (b) =>
            !b.isSampleShowcase &&
            b.approvalStatus !== 'REJECTED' &&
            doesBusinessMatchCategorySlug(b, cat.slug)
        ).length;
        return {
          ...cat,
          serviceCount: matchingServicesCount + matchingBizCount,
        };
      });
    }, [categories, services, businesses]);

    useEffect(() => {
      if (dataMode !== 'real' || isLoadingInitialData || !authUser) return;
      let cancelled = false;
      realApiClient
        .fetchDiscountCodes(currentBusiness?.id)
        .then((res) => {
          if (cancelled || res.mode !== 'real' || !Array.isArray(res.items)) return;
          setDiscountCodes((prev) => {
            const byId = new Map<string, DiscountCodeItem>();
            for (const item of res.items) {
              byId.set(item.id, item);
            }
            for (const localItem of prev) {
              if (
                currentBusiness?.id &&
                localItem.businessId !== currentBusiness.id &&
                !byId.has(localItem.id)
              ) {
                byId.set(localItem.id, localItem);
              }
            }
            const next = Array.from(byId.values()).sort(
              (a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)
            );
            persistDiscountCodesLocal(next);
            return next;
          });
        })
        .catch(() => {
          // non-fatal when unauthenticated or local business
        });
      return () => {
        cancelled = true;
      };
    }, [dataMode, isLoadingInitialData, authUser?.userId, currentBusiness?.id]);

    const recordDiscountCodeUsage = (codeOrId: string, businessId: string) => {
      const normalizedTarget = normalizeDiscountCode(codeOrId);
      setDiscountCodes((prev) => {
        const next = prev.map((c) => {
          if (
            c.id === codeOrId ||
            (c.businessId === businessId &&
              normalizeDiscountCode(c.code) === normalizedTarget)
          ) {
            return { ...c, usedCount: Math.max(0, c.usedCount) + 1 };
          }
          return c;
        });
        persistDiscountCodesLocal(next);
        return next;
      });
    };

    const addDiscountCode: PrototypeDataContextValue['addDiscountCode'] = async (
      input
    ) => {
      const cleanCode = normalizeDiscountCode(input.code);
      if (cleanCode.length < 3 || cleanCode.length > 32) {
        const msg = 'کد تخفیف باید بین ۳ تا ۳۲ کاراکتر انگلیسی یا عدد باشد.';
        showToast(msg, 'warning');
        return { ok: false, error: msg };
      }
      if (
        input.discountValue <= 0 ||
        (input.discountType === 'PERCENT' && input.discountValue > 95)
      ) {
        const msg =
          input.discountType === 'PERCENT'
            ? 'درصد تخفیف باید بین ۱ تا ۹۵ باشد.'
            : 'مبلغ تخفیف باید بیشتر از صفر باشد.';
        showToast(msg, 'warning');
        return { ok: false, error: msg };
      }
      if (
        !input.applyToAllServices &&
        (!input.applicableServiceIds || input.applicableServiceIds.length === 0)
      ) {
        const msg = 'حداقل یک خدمت برای اعمال این کد تخفیف انتخاب کنید.';
        showToast(msg, 'warning');
        return { ok: false, error: msg };
      }
      if (
        input.isTimeLimited &&
        (!input.expiresAtMs || input.expiresAtMs <= Date.now())
      ) {
        const msg = 'زمان پایان کد تخفیف باید در آینده باشد.';
        showToast(msg, 'warning');
        return { ok: false, error: msg };
      }
      const duplicate = discountCodes.some(
        (c) =>
          c.businessId === input.businessId &&
          normalizeDiscountCode(c.code) === cleanCode
      );
      if (duplicate) {
        const msg = 'این کد تخفیف قبلاً برای مجموعه شما تعریف شده است.';
        showToast(msg, 'warning');
        return { ok: false, error: msg };
      }

      const now = Date.now();
      const createdAtJalali = formatMsToJalaliPersian(now);
      const localItem: DiscountCodeItem = {
        ...input,
        id: `dc-${now}-${Math.floor(100 + Math.random() * 899)}`,
        code: cleanCode,
        title: input.title.trim() || `تخفیف ${cleanCode}`,
        applicableServiceIds: input.applyToAllServices
          ? []
          : Array.from(new Set(input.applicableServiceIds)),
        usedCount: 0,
        createdAtJalali,
        createdAtMs: now,
      };

      if (dataMode === 'real' && getSavedSessionToken()) {
        try {
          const res = await realApiClient.createDiscountCode({
            businessId: localItem.businessId,
            code: localItem.code,
            title: localItem.title,
            discountType: localItem.discountType,
            discountValue: localItem.discountValue,
            maxDiscountToman: localItem.maxDiscountToman,
            minOrderToman: localItem.minOrderToman,
            applyToAllServices: localItem.applyToAllServices,
            applicableServiceIds: localItem.applicableServiceIds,
            isTimeLimited: localItem.isTimeLimited,
            startsAtMs: localItem.startsAtMs,
            expiresAtMs: localItem.expiresAtMs,
            maxTotalUses: localItem.maxTotalUses,
            firstVisitOnly: localItem.firstVisitOnly,
            isActive: localItem.isActive,
            createdAtJalali,
          });
          if (res.item) {
            setDiscountCodes((prev) => {
              const next = [res.item!, ...prev.filter((x) => x.id !== res.item!.id)];
              persistDiscountCodesLocal(next);
              return next;
            });
            showToast(`کد تخفیف ${res.item.code} با موفقیت ثبت و فعال شد ✓`);
            return { ok: true, item: res.item };
          }
        } catch (err) {
          if (
            err instanceof ApiClientError &&
            err.errorCode === 'DISCOUNT_CODE_ALREADY_EXISTS'
          ) {
            showToast(err.message, 'warning');
            return { ok: false, error: err.message };
          }
          // fallback به ثبت محلی برای کسب‌وکارهای تازه ثبت‌شده
        }
      }

      setDiscountCodes((prev) => {
        const next = [localItem, ...prev];
        persistDiscountCodesLocal(next);
        return next;
      });
      showToast(`کد تخفیف ${localItem.code} با موفقیت ثبت و فعال شد ✓`);
      return { ok: true, item: localItem };
    };

    const updateDiscountCode: PrototypeDataContextValue['updateDiscountCode'] =
      async (id, patch) => {
        setDiscountCodes((prev) => {
          const next = prev.map((item) =>
            item.id === id
              ? {
                  ...item,
                  ...patch,
                  code:
                    patch.code !== undefined
                      ? normalizeDiscountCode(patch.code)
                      : item.code,
                }
              : item
          );
          persistDiscountCodesLocal(next);
          return next;
        });

        if (dataMode === 'real' && getSavedSessionToken()) {
          try {
            const res = await realApiClient.updateDiscountCode(id, patch);
            if (res.item) {
              setDiscountCodes((prev) => {
                const next = prev.map((x) => (x.id === id ? res.item! : x));
                persistDiscountCodesLocal(next);
                return next;
              });
            }
          } catch {
            // keep optimistic update
          }
        }
        showToast('تغییرات کد تخفیف ذخیره شد ✓');
        return true;
      };

    const deleteDiscountCode: PrototypeDataContextValue['deleteDiscountCode'] =
      async (id) => {
        setDiscountCodes((prev) => {
          const next = prev.filter((item) => item.id !== id);
          persistDiscountCodesLocal(next);
          return next;
        });

        if (dataMode === 'real' && getSavedSessionToken()) {
          try {
            await realApiClient.deleteDiscountCode(id);
          } catch {
            // ignore if only existed locally
          }
        }
        showToast('کد تخفیف با موفقیت حذف شد.', 'info');
        return true;
      };

    // ناظر اعلان‌های واقعی گوشی/مرورگر برای مشتری: تایید، لغو، جابه‌جایی و یادآوری نوبت‌ها و ورکشاپ‌ها
    const customerApptSnapshotRef = React.useRef<{
      initializedForPhone: string | null;
      byId: Record<string, CustomerAppointmentSnapshot>;
      workshopRegIds: Set<string>;
    }>({
      initializedForPhone: null,
      byId: {},
      workshopRegIds: new Set(),
    });

    React.useEffect(() => {
      if (
        shouldWaitBeforeInitializingNotificationSnapshot({
          isLoadingInitialData,
        })
      ) {
        return;
      }
      const normalizedUserPhone = authUser?.phone
        ? toEnglishDigitsClient(String(authUser.phone)).replace(/\D/g, '')
        : '';
      if (!authUser || !normalizedUserPhone) {
        customerApptSnapshotRef.current = {
          initializedForPhone: null,
          byId: {},
          workshopRegIds: new Set(),
        };
        return;
      }

      const myAppts = appointments.filter((a) => {
        const apptPhone = toEnglishDigitsClient(
          String(a.customerPhone || '')
        ).replace(/\D/g, '');
        return apptPhone === normalizedUserPhone;
      });
      const myWorkshopRegs = workshopRegistrations.filter((r) => {
        const regPhone = toEnglishDigitsClient(
          String(r.attendeePhone || '')
        ).replace(/\D/g, '');
        return regPhone === normalizedUserPhone;
      });

      // در اولین بارگذاری، وضعیت فعلی ذخیره می‌شود تا برای نوبت‌های قدیمی اعلان تکراری ارسال نشود
      if (
        customerApptSnapshotRef.current.initializedForPhone !==
        normalizedUserPhone
      ) {
        const initialById: Record<string, CustomerAppointmentSnapshot> = {};
        for (const a of myAppts) {
          initialById[a.id] = {
            status: a.status,
            dateJalali: a.dateJalali,
            timeSlot: a.timeSlot,
          };
        }
        customerApptSnapshotRef.current = {
          initializedForPhone: normalizedUserPhone,
          byId: initialById,
          workshopRegIds: new Set(myWorkshopRegs.map((r) => r.id)),
        };
        return;
      }

      const transitions = detectCustomerAppointmentTransitions({
        previousMap: customerApptSnapshotRef.current.byId,
        currentAppointments: myAppts,
      });
      for (const alert of transitions) {
        dispatchCustomerPushNotification({
          userKey: normalizedUserPhone,
          event: alert.event,
          title: alert.title,
          body: alert.body,
          dedupeKey: alert.dedupeKey,
        });
      }

      for (const reg of myWorkshopRegs) {
        if (!customerApptSnapshotRef.current.workshopRegIds.has(reg.id)) {
          const ws = workshops.find((w) => w.id === reg.workshopId);
          dispatchCustomerPushNotification({
            userKey: normalizedUserPhone,
            event: 'WORKSHOP_CONFIRMED',
            title: `ثبت‌نام ورکشاپ تایید شد`,
            body: ws
              ? `${ws.title} — ${ws.dateJalali} ساعت ${ws.timeLabel}`
              : `ثبت‌نام شما در دوره آموزشی ثبت گردید.`,
            dedupeKey: `ws-confirmed-${reg.id}`,
          });
        }
      }

      const nextById: Record<string, CustomerAppointmentSnapshot> = {};
      for (const a of myAppts) {
        nextById[a.id] = {
          status: a.status,
          dateJalali: a.dateJalali,
          timeSlot: a.timeSlot,
        };
      }
      customerApptSnapshotRef.current = {
        initializedForPhone: normalizedUserPhone,
        byId: nextById,
        workshopRegIds: new Set(myWorkshopRegs.map((r) => r.id)),
      };
    }, [authUser, appointments, workshopRegistrations, workshops, isLoadingInitialData]);

    // ناظر اعلان‌های واقعی گوشی/مرورگر برای صاحب کسب‌وکار هنگام دریافت رزرو جدید یا لغو مشتری در همگام‌سازی زنده
    const businessApptSnapshotRef = React.useRef<{
      initializedForBizId: string | null;
      byId: Record<string, BusinessAppointmentSnapshot>;
    }>({
      initializedForBizId: null,
      byId: {},
    });

    React.useEffect(() => {
      if (
        shouldWaitBeforeInitializingNotificationSnapshot({
          isLoadingInitialData,
          isBusinessWorkspaceLoading,
        })
      ) {
        return;
      }
      const ownedBiz =
        authUser &&
        businesses.find((b) => doesBusinessBelongToUser(b, authUser));
      if (!authUser || !ownedBiz) {
        businessApptSnapshotRef.current = {
          initializedForBizId: null,
          byId: {},
        };
        return;
      }

      const bizApts = appointments.filter(
        (a) => a.businessId === ownedBiz.id || a.businessSlug === ownedBiz.slug
      );

      if (businessApptSnapshotRef.current.initializedForBizId !== ownedBiz.id) {
        const initialById: Record<string, BusinessAppointmentSnapshot> = {};
        for (const a of bizApts) {
          initialById[a.id] = {
            status: a.status,
            dateJalali: a.dateJalali,
            timeSlot: a.timeSlot,
          };
        }
        businessApptSnapshotRef.current = {
          initializedForBizId: ownedBiz.id,
          byId: initialById,
        };
        return;
      }

      const bizAlerts = detectBusinessAppointmentTransitions({
        previousMap: businessApptSnapshotRef.current.byId,
        currentAppointments: bizApts,
      });
      for (const alert of bizAlerts) {
        dispatchBusinessPushNotification({
          businessId: ownedBiz.id,
          event: alert.event,
          title: alert.title,
          body: alert.body,
          tag: alert.tag,
        });
      }

      const nextById: Record<string, BusinessAppointmentSnapshot> = {};
      for (const a of bizApts) {
        nextById[a.id] = {
          status: a.status,
          dateJalali: a.dateJalali,
          timeSlot: a.timeSlot,
        };
      }
      businessApptSnapshotRef.current = {
        initializedForBizId: ownedBiz.id,
        byId: nextById,
      };
    }, [
      authUser,
      businesses,
      appointments,
      isLoadingInitialData,
      isBusinessWorkspaceLoading,
    ]);

    // بررسی دوره‌ای یادآوری نوبت‌ها و ورکشاپ‌های امروز و فردا برای مشتری
    React.useEffect(() => {
      if (
        shouldWaitBeforeInitializingNotificationSnapshot({
          isLoadingInitialData,
        })
      ) {
        return;
      }
      const normalizedUserPhone = authUser?.phone
        ? toEnglishDigitsClient(String(authUser.phone)).replace(/\D/g, '')
        : '';
      if (!authUser || !normalizedUserPhone) return;

      const checkCustomerReminders = () => {
        const upcomingDays = getUpcomingJalaliDays(2);
        const todayDateJalali = upcomingDays[0]?.dateJalali;
        const tomorrowDateJalali = upcomingDays[1]?.dateJalali;
        if (!todayDateJalali) return;

        const myAppts = appointments.filter((a) => {
          const apptPhone = toEnglishDigitsClient(
            String(a.customerPhone || '')
          ).replace(/\D/g, '');
          return apptPhone === normalizedUserPhone;
        });
        const myWorkshopRegs = workshopRegistrations.filter((r) => {
          const regPhone = toEnglishDigitsClient(
            String(r.attendeePhone || '')
          ).replace(/\D/g, '');
          return regPhone === normalizedUserPhone;
        });

        const reminders = findUpcomingCustomerReminders({
          appointments: myAppts,
          workshopRegistrations: myWorkshopRegs,
          workshops,
          todayDateJalali,
          tomorrowDateJalali,
        });
        for (const rem of reminders) {
          dispatchCustomerPushNotification({
            userKey: normalizedUserPhone,
            event: rem.event,
            title: rem.title,
            body: rem.body,
            dedupeKey: rem.dedupeKey,
          });
        }
      };

      checkCustomerReminders();
      const timer = window.setInterval(checkCustomerReminders, 5 * 60 * 1000);
      return () => window.clearInterval(timer);
    }, [authUser, appointments, workshopRegistrations, workshops, isLoadingInitialData]);

    const isUserBusinessOnboardingCompleted = (
      userArg?: AuthenticatedSessionUser | null
    ): boolean => {
      const targetUser = userArg ?? authUserRef.current;
      if (!targetUser) return false;
      return businessesRef.current.some(
        (b) =>
          doesBusinessBelongToUser(b, targetUser) &&
          isBusinessOnboardingComplete(b)
      );
    };

    return (
      <PrototypeDataContext.Provider
        value={{
          dataMode,
          databaseError,
          isLoadingInitialData,
          isBusinessWorkspaceLoading,
          isUserBusinessOnboardingCompleted,
          authUser,
          isLoggingOut,
          ownedBusinessId,
          selectPreviewBusiness,
          isAuthModalOpen,
          isBusinessServicesOverview,
          setIsBusinessServicesOverview,
          authModalOptions,
          openAuthModal,
          closeAuthModal,
          completeUnifiedAuthSession,
          requestOtpLogin,
          verifyOtpLogin,
          loginWithPassword,
          setAccountPassword,
          resetPasswordWithOtp,
          logoutUser,
          updateCustomerProfile,
          updateAdminUserRecord,
          deleteAdminUserRecord,
          refreshRealData,
          ensureFullDataHydrated,
          syncAdminLiveNow,
          lastSyncedAtIso,
          selectedCity,
          setSelectedCity,
          favoriteBusinessIds,
          toggleFavoriteBusiness,
          favoriteSpecialistIds,
          toggleFavoriteSpecialist,
          businesses,
          currentBusiness,
          affiliations,
          inviteSpecialistByHost,
          requestJoinHostBusiness,
          respondToAffiliation,
          updateAffiliationSettings,
          updateBusinessProfile,
          updateBusinessWorkingHours,
          updateBusinessApproval,
          adminReviewedBizIds,
          grantBusinessPlanOrAdByAdmin,
          permanentlyDeleteBusiness,
          platformBusinessNotices,
          sendPlatformBusinessNotice,
          markPlatformBusinessNoticeRead,
          deletePlatformBusinessNotice,
          services,
          addService,
          updateService,
          deleteService,
          reorderBusinessServices,
          specialists: mergedSpecialists,
          addSpecialist,
          updateSpecialist,
          deleteSpecialist,
          appointments,
          updateAppointmentStatus,
          createManualAppointment,
          sendSingleAppointmentReminder,
          customerWalletBalanceToman,
          customerWalletTransactions,
          topUpCustomerWallet,
          payFromCustomerWallet,
          refundCustomerWallet,
          requestCustomerWalletWithdrawal,
          settleAppointmentInPerson,
          dailyIncomeLogs,
          addDailyIncomeLog,
          deleteDailyIncomeLog,
          categories: computedCategories,
          addCategory,
          updateCategory,
          deleteCategory,
          reorderCategory,
          gallery,
          addGalleryItem,
          removeGalleryItem,
          businessStories,
          addBusinessStory,
          deleteBusinessStory,
          workshops,
          workshopRegistrations,
          unlockWorkshopsAddon,
          addBusinessWorkshop,
          updateBusinessWorkshop,
          deleteBusinessWorkshop,
          registerForWorkshop,
          toggleWorkshopRegistrationAttended,
          issueWorkshopCertificate,
          updateWorkshopAcademyConfig,
          toggleWorkshopStudentLessonDone,
          toggleWorkshopStudentToolChecked,
          submitWorkshopHomework,
          reviewWorkshopHomework,
          askWorkshopLessonQuestion,
          answerWorkshopLessonQuestion,
          payWorkshopInstallment,
          updateWorkshopRegistrationAdmin,
          sendWorkshopInstallmentReminderSms,
          verifyWorkshopClassroomAccess,
          refreshMyWorkshopsFromServer,
          refreshBusinessWorkshopsFromServer,
          campaigns,
          addCampaign,
          discountCodes,
          addDiscountCode,
          updateDiscountCode,
          deleteDiscountCode,
          recordDiscountCodeUsage,
          customers,
          addCustomer,
          addCustomersBulk,
          updateCustomer,
          deleteCustomer,
          deletedCustomerKeys,
          adminUsers,
          reviews,
          addReview,
          replyToReview,
          reportReviewAbuse,
          deleteReviewByAdmin,
          plans,
          updatePlan,
          adPackages,
          updateAdPackage,
          paymentConfig,
          updatePaymentConfig,
          paymentOrders,
          referralRedemptions,
          referralSettings,
          adminPromoCodes,
          refreshAdminReferralsOverview,
          saveAdminReferralSettings,
          upsertAdminPromoCode,
          deleteAdminPromoCode,
          updateReferralRedemptionPayout,
          applyBusinessReferralCode,
          verifyAndApplyBusinessReferralCode,
          clearBusinessReferralCode,
          submitPaymentOrder,
          reviewPaymentOrder,
          settlementRequests,
          requestWalletSettlement,
          markSettlementPaid,
          settleBusinessDossierByAdmin,
          runNightlyBatchSettlement,
          recordSponsoredClick,
          sendAppointmentReminders,
          smsLogs,
          sendBusinessCustomerSms,
          adminNotifications,
          markAdminNotificationRead,
          clearAllAdminNotifications,
          adminNotificationSettings,
          updateAdminNotificationSettings,
          supportTickets,
          submitSupportTicket,
          replySupportTicket,
          activePlanId,
          setActivePlanId,
          onboardingDraft,
          updateOnboardingDraft,
          submitBusinessOnboarding,
          bookingDraft,
          updateBookingDraft,
          completeSimulatedBooking,
          submitBooking,
          toast,
          showToast,
          dismissToast,
        }}
      >
        {children}
      </PrototypeDataContext.Provider>
    );
  };

export function usePrototypeData(): PrototypeDataContextValue {
  const ctx = useContext(PrototypeDataContext);
  if (!ctx) {
    throw new Error(
      'usePrototypeData must be used inside a PrototypeDataProvider'
    );
  }
  return ctx;
}
