export enum BusinessType {
  WomenSalon = 'WOMEN_SALON',
  MenBarbershop = 'MEN_BARBERSHOP',
  BeautyClinic = 'BEAUTY_CLINIC',
  IndependentSpecialist = 'INDEPENDENT_SPECIALIST',
}

export enum AppointmentStatus {
  Confirmed = 'CONFIRMED',
  Pending = 'PENDING',
  Completed = 'COMPLETED',
  Cancelled = 'CANCELLED',
  NoShow = 'NO_SHOW',
}

export enum SubscriptionStatus {
  Active = 'ACTIVE',
  Trial = 'TRIAL',
  ExpiringSoon = 'EXPIRING_SOON',
  Expired = 'EXPIRED',
}

export type ApprovalStatus = 'APPROVED' | 'PENDING_REVIEW' | 'REJECTED';

export type UIStateMode =
  | 'normal'
  | 'loading'
  | 'empty'
  | 'error'
  | 'success'
  | 'incomplete_form';

export type RouteEnvironment =
  | 'public'
  | 'business_public'
  | 'business_onboarding'
  | 'business_panel'
  | 'customer'
  | 'admin';

export interface RouteItem {
  path: string;
  samplePath: string;
  title: string;
  environment: RouteEnvironment;
  description: string;
}

export interface ServiceAddonItem {
  id: string;
  title: string;
  priceToman: number;
  durationMinutes?: number;
}

export interface ServiceItem {
  id: string;
  businessId: string;
  categorySlug: string;
  title: string;
  category: string;
  durationMinutes: number;
  priceToman: number;
  pricingType?: 'FIXED' | 'RANGE' | 'STARTING_FROM';
  maxPriceToman?: number;
  requiresConsultation?: boolean;
  prepBufferMinutes?: number;
  onlineBookingEnabled?: boolean;
  assignedSpecialistIds?: string[];
  packageIncludes?: string[];
  addons?: ServiceAddonItem[];
  description: string;
  isPopular?: boolean;
  isActive?: boolean;
  sortOrder?: number;
}

export interface SpecialistItem {
  id: string;
  businessId: string;
  slug: string;
  fullName: string;
  roleTitle: string;
  experienceYears: number;
  rating: number;
  reviewCount: number;
  specialties: string[];
  bio: string;
  isIndependent: boolean;
  isActive?: boolean;
  city?: string;
  startingPriceToman?: number;
  avatarUrl?: string;
  /** شناسه کسب‌وکار مستقل متصل (در صورت همکاری متخصص دارای پنل مستقل با سالن/کلینیک) */
  linkedSpecialistBusinessId?: string;
  /** ساعات حضور اختصاصی برای پرسنل داخلی (در صورت خالی بودن، از ساعات کاری کل سالن تبعیت می‌کند) */
  customWorkingHours?: WorkingHourItem[];
}

export interface WorkingHourItem {
  dayName: string;
  isOpen: boolean;
  openTime: string;
  closeTime: string;
  hasBreak?: boolean;
  secondOpenTime?: string;
  secondCloseTime?: string;
}

export type BlockedTimeMode = 'SINGLE_DAY' | 'WEEKLY';

export interface BlockedTimeSlotItem {
  id: string;
  title: string;
  mode: BlockedTimeMode;
  /** تاریخ شمسی برای انسداد تک‌روزه (مثلاً ۱۴۰۵/۰۹/۱۶) */
  dateJalali?: string;
  /** روزهای هفته برای انسداد تکرارشونده هفتگی (مثلاً ['شنبه', 'دوشنبه']) */
  weekdays?: string[];
  startTime: string;
  endTime: string;
  scope: 'ALL' | 'SPECIFIC_SERVICES';
  serviceIds?: string[];
  isActive: boolean;
  createdAtMs: number;
}

export interface ReviewItem {
  id: string;
  businessId: string;
  specialistSlug?: string;
  authorName: string;
  authorPhone?: string;
  serviceTitle: string;
  rating: number;
  dateJalali: string;
  comment: string;
  salonReply?: string;
  salonReplyDateJalali?: string;
  isReportedBySalon?: boolean;
  reportReason?: string;
}

export interface GalleryItem {
  id: string;
  businessId: string;
  title: string;
  categoryLabel: string;
  theme: 'rose' | 'slate' | 'emerald' | 'violet';
  imageUrl?: string;
  compressedSizeKb?: number;
}

export interface BusinessItem {
  id: string;
  slug: string;
  name: string;
  type: BusinessType;
  typeLabel: string;
  categorySlug: string;
  /** لیست لاین‌های خدماتی فعال (برای سالن‌ها و کلینیک‌های چندلاینه) */
  categorySlugs?: string[];
  city: string;
  neighborhood: string;
  address: string;
  phoneDisplay: string;
  rating: number;
  reviewCount: number;
  startingPriceToman: number;
  shortDescription: string;
  aboutText: string;
  verifiedBadge: boolean;
  approvalStatus: ApprovalStatus;
  subscriptionPlan: string;
  subscriptionStatus: SubscriptionStatus;
  workingHours: WorkingHourItem[];
  visualTheme: 'rose' | 'slate' | 'emerald' | 'violet';
  featured?: boolean;
  isSponsored?: boolean;
  sponsoredLabel?: string;
  sponsoredPlacement?: SponsoredPlacementSlot;
  sponsoredOrder?: number;
  sponsoredDaysRemaining?: number;
  sponsoredExpiresJalali?: string;
  sponsoredExpiresAtMs?: number;
  sponsoredCategorySlug?: string;
  sponsoredNeighborhood?: string;
  sponsoredImpressions?: number;
  sponsoredClicks?: number;
  trialDaysRemaining?: number;
  freeTrialStartedAtMs?: number;
  freeTrialDurationDays?: number;
  freeTrialBonusBookings?: number;
  createdAtMs?: number;
  planCycleStartedAtMs?: number;
  planExpiresAtMs?: number;
  extraSmsBalance?: number;
  planSmsUsedInCycle?: number;
  smsSentCount?: number;
  instagramHandle?: string;
  mapLat?: number;
  mapLng?: number;
  avatarUrl?: string;
  coverUrl?: string;
  isSampleShowcase?: boolean;
  workingHoursConfigured?: boolean;
  /** آیا کاربر مراحل راه‌اندازی اولیه کسب‌وکار را گذرانده است (حتی اگر برخی موارد را برای تکمیل در پیشخوان گذاشته باشد) */
  onboardingPassed?: boolean;
  bankCardNumber?: string;
  bankShebaNumber?: string;
  bankAccountHolder?: string;
  depositEnabled?: boolean;
  depositPercent?: number;
  cancellationDeadlineHours?: number;
  minAdvanceNoticeMinutes?: number;
  maxFutureBookingDays?: number;
  lateCancellationPenaltyPercent?: number;
  walletBalanceToman?: number;
  autoNightlySettlement?: boolean;
  autoConfirmAppointments?: boolean;
  smsReminder24h?: boolean;
  ownerName?: string;
  ownerPhone?: string;
  createdAtJalali?: string;
  targetGender?: 'FEMALE' | 'MALE' | 'BOTH';
  laserDeviceModel?: string;
  contractAccepted?: boolean;
  contractAcceptedAtJalali?: string;
  isVipPartner?: boolean;
  vipCommissionPercent?: number;
  /** شماره پروانه / مجوز کلینیک یا مرکز زیبایی (اختیاری) */
  medicalLicenseNumber?: string;
  /** وضعیت فعال‌سازی افزونه تخصصی دوره‌ها و ورکشاپ‌های آموزشی */
  workshopsAddonUnlocked?: boolean;
  workshopsAddonExpiresAtMs?: number;
  /** بازه‌های ساعتی مسدودشده (بستن ساعت تک‌روزه یا هفتگی) */
  blockedTimeSlots?: BlockedTimeSlotItem[];
  /** جزییات حین کار / آپسل‌های پیش‌فرض سالن برای افزودن سریع در فاکتور باز */
  defaultInServiceAddons?: ServiceAddonItem[];
  /** کد معرف اختصاصی این کسب‌وکار برای دعوت از سایر همکاران و سالن‌ها */
  businessReferralCode?: string;
  /** کد معرف ثبت‌شده هنگام ثبت‌نام یا پیش از خرید اولین پلن */
  referralCode?: string;
  referredByCode?: string;
  referredByName?: string;
  referredByType?: ReferralOwnerType;
  referredByEntityId?: string;
  referredByPhone?: string;
  /** آیا تخفیف ۵۰٪ اولین پلن از طریق کد معرف استفاده شده است */
  referralDiscountRedeemed?: boolean;
}

export type AffiliationStatus =
  | 'INVITED_BY_HOST'
  | 'REQUESTED_BY_SPECIALIST'
  | 'ACTIVE'
  | 'PAUSED'
  | 'DECLINED';

export type AffiliationSettlementMode =
  | 'INDEPENDENT_PAYOUT'
  | 'HOST_SALON_PAYOUT';

export interface AffiliationSettlementProposal {
  settlementMode: AffiliationSettlementMode;
  commissionPercent: number;
  requestedAtIso: string;
}

export interface BusinessSpecialistAffiliation {
  id: string;
  hostBusinessId: string;
  hostBusinessName?: string;
  hostBusinessSlug?: string;
  /** شناسه کسب‌وکار مستقل متخصص (وقتی متخصص در سامانه ثبت‌نام کرده باشد) */
  specialistBusinessId?: string;
  specialistSlug?: string;
  specialistName: string;
  specialistPhone: string;
  roleTitle?: string;
  status: AffiliationStatus;
  initiatedBy: 'HOST' | 'SPECIALIST';
  /** حالت تسویه مالی: مستقل به حساب متخصص یا از طریق حساب سالن/کلینیک */
  settlementMode: AffiliationSettlementMode;
  /** درصد سهم سالن در مدل درصدی (۰ تا ۱۰۰) */
  commissionPercent: number;
  /** پیشنهاد تغییر شرایط تسویه از سوی مدیر که نیازمند تایید خود متخصص است */
  pendingSettlementProposal?: AffiliationSettlementProposal | null;
  /** آیا پیامک دعوت‌نامه برای متخصص ارسال شده است */
  inviteSmsDispatched?: boolean;
  /** لاین‌های خدماتی مجاز متخصص درون سالن/کلینیک میزبان */
  allowedCategorySlugs: string[];
  /** کلید اختیاری نمایش یا مخفی‌کردن نام سالن در پروفایل عمومی متخصص */
  showAffiliationPublicly: boolean;
  createdAtJalali: string;
  updatedAtIso?: string;
}

export interface CustomerWalletTransactionItem {
  id: string;
  customerPhone: string;
  customerName: string;
  type: 'TOPUP' | 'BOOKING_PAYMENT' | 'REFUND_CANCEL' | 'WITHDRAWAL_REQUEST';
  amountToman: number;
  title: string;
  description: string;
  trackingCode: string;
  bankCardOrSheba?: string;
  withdrawalStatus?: 'PENDING' | 'PAID';
  createdAtJalali: string;
  createdAtMs: number;
}

export interface SmsMessageLogItem {
  id: string;
  businessId: string;
  businessName?: string;
  recipientsCount: number;
  recipientPhones: string[];
  messageText: string;
  templateTitle?: string;
  createdAtJalali: string;
  status: 'SENT' | 'DELIVERED' | 'SIMULATED';
}

export interface SupportTicketItem {
  id: string;
  senderRole: 'CUSTOMER' | 'BUSINESS_OWNER';
  senderName: string;
  senderPhone: string;
  businessId?: string;
  businessName?: string;
  categoryLabel: string;
  subject: string;
  message: string;
  createdAtJalali: string;
  status: 'OPEN' | 'ANSWERED' | 'CLOSED';
  adminReply?: string;
  repliedAtJalali?: string;
}

export interface AdminNotificationItem {
  id: string;
  type:
    | 'NEW_BUSINESS'
    | 'NEW_PAYMENT_ORDER'
    | 'SMS_TOPUP_REQUEST'
    | 'NEW_BOOKING'
    | 'NEW_SUPPORT_TICKET';
  title: string;
  message: string;
  businessId?: string;
  businessName?: string;
  ownerName?: string;
  ownerPhone?: string;
  city?: string;
  amountToman?: number;
  orderId?: string;
  ticketId?: string;
  createdAtJalali: string;
  isRead: boolean;
}

export interface AdminNotificationSettings {
  adminPhone: string;
  adminUsername?: string;
  adminDisplayName?: string;
  smsOnNewBusiness: boolean;
  smsOnNewPaymentOrder: boolean;
  smsOnNewBooking: boolean;
  inAppNotificationsEnabled: boolean;
}

export type SponsoredPlacementSlot =
  | 'SEARCH_TOP'
  | 'HOME_BANNER'
  | 'HERO_SPOTLIGHT';

export interface AdPackageItem {
  id: string;
  title: string;
  slot: SponsoredPlacementSlot | 'SMS_ADDON';
  durationDays: number;
  priceToman: number;
  weeklyPriceToman?: number;
  smsCount?: number;
  badge: string;
  description: string;
}

export interface PaymentGatewayConfig {
  activeMethod: 'ZIBAL' | 'BALEPAY_AND_CARD' | 'BALEPAY_ONLY' | 'CARD_ONLY';
  balePayId: string;
  balePayLink: string;
  cardNumber: string;
  cardHolderName: string;
  shebaNumber: string;
  bankName: string;
  supportTelegramOrBale: string;
  instructions: string;
  zibalMerchantId?: string;
  zarinpalMerchantId?: string;
  platformCommissionPercent?: number;
  maleCommissionPercent?: number;
  laserCommissionPercent?: number;
  femaleCommissionPercent?: number;
  settlementCycle?: 'WEEKLY' | 'BIWEEKLY';
}

export interface PaymentOrderItem {
  id: string;
  businessId: string;
  businessName: string;
  itemType: 'PLAN' | 'AD_PACKAGE' | 'SMS_PACK' | 'WORKSHOPS_ADDON';
  itemId: string;
  itemTitle: string;
  amountToman: number;
  originalAmountToman?: number;
  referralCode?: string;
  referralDiscountToman?: number;
  referrerName?: string;
  referrerType?: ReferralOwnerType;
  referrerEntityId?: string;
  referrerPhone?: string;
  paymentMethod: 'ZIBAL' | 'BALEPAY' | 'CARD_TO_CARD';
  trackingCode: string;
  createdAtJalali: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  requestedPlacement?: SponsoredPlacementSlot;
  requestedDurationDays?: number;
  requestedLabel?: string;
  requestedCategorySlug?: string;
  requestedNeighborhood?: string;
  requestedSmsCount?: number;
}

export interface ReferralSettingsConfig {
  enabled: boolean;
  firstPlanDiscountPercent: number;
  referrerRewardToman: number;
  maxDiscountToman?: number | null;
  helperNote?: string;
  updatedAt?: string;
  updatedByName?: string;
}

export type PromoDiscountType = 'PERCENT' | 'FIXED';
export type PromoCommissionType = 'NONE' | 'FIXED' | 'PERCENT';
export type ReferralOwnerType = 'CUSTOMER' | 'BUSINESS' | 'MARKETER' | 'CUSTOM';

export interface AdminPromoCodeItem {
  id: string;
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
  usedCount: number;
  totalDiscountGivenToman: number;
  totalCommissionAccruedToman: number;
  notes?: string;
  createdAtJalali: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ReferralRedemptionItem {
  id: string;
  referralCode: string;
  referrerType: ReferralOwnerType;
  referrerEntityId: string;
  referrerName: string;
  referrerPhone?: string;
  referredBusinessId: string;
  referredBusinessName: string;
  paymentOrderId: string;
  planId: string;
  planTitle: string;
  originalAmountToman: number;
  discountAmountToman: number;
  finalAmountToman: number;
  rewardAmountToman: number;
  redeemedAtJalali: string;
  redeemedAtMs: number;
  sourceType?: 'GLOBAL_REFERRAL' | 'ADMIN_PROMO';
  promoCodeId?: string;
  promoTitle?: string;
  discountType?: PromoDiscountType;
  discountPercent?: number;
  commissionType?: PromoCommissionType;
  commissionValue?: number;
  payoutStatus?: 'PENDING' | 'PAID';
  paidAtJalali?: string;
  payoutNote?: string;
}

export interface SettlementRequestItem {
  id: string;
  businessId: string;
  businessName: string;
  ownerName: string;
  ownerPhone: string;
  shebaNumber: string;
  cardNumber?: string;
  amountToman: number;
  commissionToman: number;
  netPayoutToman: number;
  bookingsCount?: number;
  totalServiceAmountToman?: number;
  totalDepositCollectedToman?: number;
  createdAtJalali: string;
  status: 'PENDING' | 'PAID';
  paidTrackingCode?: string;
  paidAtJalali?: string;
}

export interface AppointmentItem {
  id: string;
  referenceCode: string;
  businessId: string;
  businessSlug: string;
  businessName: string;
  customerName: string;
  customerPhone?: string;
  customerPhoneMasked: string;
  serviceId: string;
  serviceTitle: string;
  specialistId: string;
  specialistName: string;
  dateJalali: string;
  timeSlot: string;
  durationMinutes: number;
  priceToman: number;
  /** مبلغ اولیه خدمات پیش از اعمال کد تخفیف (در صورت استفاده از کد تخفیف) */
  originalPriceToman?: number;
  /** کد تخفیف اعمال‌شده روی این نوبت */
  discountCode?: string;
  /** مبلغ تخفیف کسرشده به تومان */
  discountAmountToman?: number;
  depositPaidToman?: number;
  platformCommissionToman?: number;
  customerGatewayAndTaxFeeToman?: number;
  salonNetDepositCreditedToman?: number;
  paymentMethod?: 'GATEWAY' | 'WALLET';
  paymentTrackingCode?: string;
  refundedToWalletToman?: number;
  cancellationPenaltyToman?: number;
  cancelledByRole?: 'CUSTOMER' | 'BUSINESS_OWNER';
  cancelledAtJalali?: string;
  createdAtMs?: number;
  status: AppointmentStatus;
  notes?: string;
  inPersonSettled?: boolean;
  inPersonSettledAmountToman?: number;
  inPersonSettledAtJalali?: string;
  bookingSource?: 'ONLINE' | 'MANUAL';
  autoReminderEnabled?: boolean;
  reminderOffsetsHours?: number[];
  scheduledReminderAtMs?: number;
  reminder24hSentAtMs?: number;
  reminder3hSentAtMs?: number;
  reminderStatus?: 'SCHEDULED' | 'SENT_24H' | 'SENT_ALL' | 'DISABLED';
  /** اسنپ‌شات همکاری و تسویه برای نوبت‌های ثبت‌شده برای متخصص متصل به سالن/کلینیک */
  hostBusinessId?: string;
  hostBusinessName?: string;
  affiliationId?: string;
  settlementMode?: AffiliationSettlementMode;
  settlementRecipientBusinessId?: string;
  commissionPercentSnapshot?: number;
}

export interface DailyIncomeLogItem {
  id: string;
  businessId: string;
  dateJalali: string;
  amountToman: number;
  paymentMethod: 'POS_CARD' | 'CASH' | 'CARD_TO_CARD' | 'APPOINTMENT_SETTLEMENT';
  entryType: 'DAILY_BULK' | 'SINGLE_APPOINTMENT';
  appointmentId?: string;
  customerName?: string;
  serviceTitle?: string;
  specialistName?: string;
  note?: string;
  createdAtJalali: string;
}

export interface CustomerRecord {
  id: string;
  businessId?: string;
  fullName: string;
  phoneMasked: string;
  phone?: string;
  city: string;
  totalVisits: number;
  lastVisitJalali: string;
  totalSpentToman: number;
  favoriteService: string;
  notes: string;
  sourceLabel?: 'MANUAL' | 'BULK_IMPORT' | 'ONLINE_BOOKING';
  /** مسدودسازی مشتری بدحساب از دریافت نوبت آنلاین */
  isBlocked?: boolean;
  blockedReason?: string;
  blockedAtJalali?: string;
}

export interface CategoryItem {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  serviceCount: number;
  targetAudience: string;
  iconName: string;
}

export interface SubscriptionPlanItem {
  id: string;
  name: string;
  audience: string;
  monthlyPriceToman: number;
  staffLimit: string;
  smsQuotaMonthly: number;
  features: string[];
  comparison: {
    onlineBooking: string;
    smsReminders: string;
    analyticsLevel: string;
    supportType: string;
  };
  isRecommended?: boolean;
}

export interface MarketingCampaignItem {
  id: string;
  businessId?: string;
  title: string;
  targetSegment: string;
  discountPercent: number;
  channel: string;
  statusLabel: string;
  createdAtJalali: string;
}

export type DiscountCodeType = 'PERCENT' | 'FIXED';

export interface DiscountCodeItem {
  id: string;
  businessId: string;
  code: string;
  title: string;
  discountType: DiscountCodeType;
  /** برای درصدی: ۱ تا ۹۵، برای مبلغ ثابت: مبلغ به تومان */
  discountValue: number;
  /** سقف حداکثر تخفیف به تومان (اختیاری، مخصوص تخفیف درصدی) */
  maxDiscountToman?: number;
  /** حداقل مبلغ سفارش به تومان برای اعمال کد (اختیاری) */
  minOrderToman?: number;
  /** اگر true باشد روی تمام خدمات این کسب‌وکار اعمال می‌شود */
  applyToAllServices: boolean;
  /** لیست شناسه خدمات مجاز (وقتی applyToAllServices === false) */
  applicableServiceIds: string[];
  /** فعال بودن محدودیت زمانی با انقضای خودکار */
  isTimeLimited: boolean;
  startsAtMs?: number;
  expiresAtMs?: number;
  /** سقف کل دفعات استفاده مجاز (اختیاری) */
  maxTotalUses?: number;
  usedCount: number;
  /** محدود به اولین مراجعه مشتری در این مجموعه (اختیاری) */
  firstVisitOnly?: boolean;
  /** روزهای مجاز هفته برای ساعات خلوت (۰=شنبه تا ۶=جمعه؛ خالی یعنی همه روزها) */
  validWeekdays?: number[];
  /** ساعت شروع مجاز نوبت برای ساعات خلوت (مثلاً ۹ به معنی ۰۹:۰۰) */
  validStartHour?: number;
  /** ساعت پایان مجاز نوبت برای ساعات خلوت (مثلاً ۱۴ به معنی ۱۴:۰۰) */
  validEndHour?: number;
  /** کانال یا هدف کد برای سنجش بازدهی تبلیغات (مثلاً اینستاگرام، معرفی دوستان، ساعات خلوت) */
  campaignSource?: string;
  isActive: boolean;
  createdAtJalali: string;
  createdAtMs: number;
}

export interface OnboardingDraft {
  businessType: BusinessType;
  businessName: string;
  categorySlug: string;
  categorySlugs?: string[];
  medicalLicenseNumber?: string;
  slug: string;
  ownerName: string;
  phone: string;
  instagramHandle?: string;
  avatarUrl?: string;
  coverUrl?: string;
  referralCode?: string;
  teamEnvironment?: 'SOLO' | 'TEAM';
  includeOwnerAsSpecialist?: boolean;
  enableServiceBooking?: boolean;
  enableWorkshopBooking?: boolean;
  minAdvanceNoticeMinutes?: number;
  maxFutureBookingDays?: number;
  cancellationDeadlineHours?: number;
  lateCancellationPenaltyPercent?: number;
  depositPercent?: number;
  bankCardNumber?: string;
  bankShebaNumber?: string;
  bankAccountHolder?: string;
  city: string;
  neighborhood: string;
  address: string;
  mapLat?: number;
  mapLng?: number;
  shortDescription: string;
  services: Array<{
    id: string;
    title: string;
    category: string;
    categorySlug?: string;
    durationMinutes: number;
    priceToman: number;
    pricingType?: 'FIXED' | 'RANGE' | 'STARTING_FROM';
    maxPriceToman?: number;
    packageIncludes?: string[];
    addons?: ServiceAddonItem[];
    description?: string;
  }>;
  staff: Array<{
    id: string;
    fullName: string;
    roleTitle: string;
    staffKind?: 'INTERNAL' | 'AFFILIATED_INVITE';
    phone?: string;
    specialtySlugs?: string[];
    settlementMode?: AffiliationSettlementMode;
    commissionPercent?: number;
  }>;
  workingHours: WorkingHourItem[];
  workingHoursConfigured?: boolean;
  staffStepSkipped?: boolean;
  licenseCode: string;
  nationalIdNumber: string;
  selectedPlanId?: string;
}

export interface BookingDraft {
  businessSlug: string;
  serviceId: string;
  serviceIds?: string[];
  selectedAddonKeys?: string[];
  specialistId: string;
  linkedSpecialistBusinessId?: string;
  hostBusinessId?: string;
  dateJalali: string;
  timeSlot: string;
  customerName: string;
  customerPhone: string;
  customerNotes: string;
  discountCode?: string;
  discountCodeId?: string;
  discountAmountToman?: number;
  flashOfferToken?: string;
  holdToken?: string;
  holdExpiresAtMs?: number;
  lastReferenceCode?: string;
}

export interface TimeSlotAvailabilityItem {
  time: string;
  available: boolean;
  reason?: string;
  isHeld?: boolean;
  holdExpiresAtMs?: number;
}

export interface AdminUserRecord {
  id: string;
  fullName: string;
  phoneMasked: string;
  phone?: string;
  roleLabel: string;
  city: string;
  joinedJalali: string;
  isActive: boolean;
}

export interface PlatformBusinessNoticeItem {
  id: string;
  targetBusinessId: 'ALL' | string;
  targetBusinessName?: string;
  title: string;
  message: string;
  createdAtJalali: string;
  readByBusinessIds: string[];
}

export interface BusinessStoryItem {
  id: string;
  businessId: string;
  title: string;
  badgeLabel: string;
  caption: string;
  imageUrl?: string;
  ctaLabel?: string;
  linkedServiceId?: string;
  createdAtJalali: string;
  createdAtMs?: number;
}

export type WorkshopDeliveryMode = 'IN_PERSON' | 'ONLINE' | 'HYBRID';
export type WorkshopPricingType = 'FREE' | 'PAID_FULL' | 'PAID_DEPOSIT';
export type WorkshopLevel = 'ALL' | 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';

export type WorkshopLessonType =
  | 'CLOUD_VIDEO'
  | 'SPOTPLAYER'
  | 'IMAGE_GUIDE'
  | 'PDF_HANDOUT'
  | 'TEXT_NOTE';

export type WorkshopVideoProvider =
  | 'ARVAN'
  | 'APARAT'
  | 'DIRECT_HLS_MP4'
  | 'SPOTPLAYER'
  | 'OTHER'
  | 'NONE';

export type WorkshopLessonAttachmentKind = 'VIDEO' | 'PDF' | 'IMAGE' | 'NOTE';

export interface WorkshopLessonAttachment {
  id: string;
  kind: WorkshopLessonAttachmentKind;
  title?: string;
  provider?: WorkshopVideoProvider;
  url?: string;
  fileName?: string;
  noteText?: string;
}

export interface WorkshopCurriculumLesson {
  id: string;
  title: string;
  description?: string;
  noteText?: string;
  lessonType?: WorkshopLessonType;
  type?: WorkshopLessonType;
  videoProvider?: WorkshopVideoProvider;
  mediaUrl?: string;
  downloadUrl?: string;
  attachments?: WorkshopLessonAttachment[];
  durationMinutes?: number;
  durationLabel?: string;
  isFreePreview?: boolean;
  orderIndex?: number;
}

export interface WorkshopCurriculumModule {
  id: string;
  title: string;
  description?: string;
  orderIndex?: number;
  lessons: WorkshopCurriculumLesson[];
}

export interface WorkshopToolChecklistItem {
  id: string;
  title: string;
  note?: string;
  isRequired?: boolean;
  isMandatory?: boolean;
  isEssential?: boolean;
}

export interface WorkshopAnnouncementItem {
  id: string;
  title: string;
  body: string;
  actionLabel?: string;
  actionUrl?: string;
  isPinned?: boolean;
  createdAtJalali: string;
  createdAtMs?: number;
}

export interface WorkshopLessonQuestion {
  id: string;
  lessonId: string;
  lessonTitle?: string;
  registrationId?: string;
  studentName: string;
  studentPhoneMasked?: string;
  questionText: string;
  createdAtJalali: string;
  createdAtMs: number;
  answerText?: string;
  answeredAtJalali?: string;
  answeredAtMs?: number;
  answeredByName?: string;
}

export interface WorkshopAcademyConfig {
  enableClassroomHub?: boolean;
  spotPlayerEnabled?: boolean;
  spotPlayerCourseCode?: string;
  spotPlayerDownloadUrl?: string;
  liveClassUrl?: string;
  supportGroupUrl?: string;
  installmentGraceDays?: number;
  autoLockOnOverdue?: boolean;
  singleDeviceLockEnabled?: boolean;
  maxAllowedDevices?: number;
  welcomeSmsEnabled?: boolean;
  autoWelcomeSmsEnabled?: boolean;
  modules: WorkshopCurriculumModule[];
  requiredTools?: WorkshopToolChecklistItem[];
  toolsChecklist?: WorkshopToolChecklistItem[];
  prerequisites?: string;
  modelNeeded?: boolean;
  cateringIncluded?: boolean;
  supportLabel?: string;
  announcements: WorkshopAnnouncementItem[];
  lessonQuestions?: WorkshopLessonQuestion[];
}

export interface WorkshopInstallmentItem {
  installmentNumber: number;
  title: string;
  amountToman: number;
  dueDateJalali: string;
  status: 'PAID' | 'PENDING' | 'OVERDUE' | 'WAIVED';
  paidAtMs?: number;
  trackingCode?: string;
}

export interface WorkshopHomeworkSubmission {
  id: string;
  lessonId?: string;
  lessonTitle?: string;
  note: string;
  imageUrl?: string;
  status: 'PENDING_REVIEW' | 'APPROVED' | 'NEEDS_REVISION';
  instructorFeedback?: string;
  submittedAtJalali: string;
  submittedAtMs: number;
  reviewedAtMs?: number;
}

export interface BusinessWorkshopItem {
  id: string;
  businessId: string;
  businessSlug?: string;
  businessName?: string;
  title: string;
  categoryLabel: string;
  instructorName: string;
  dateJalali: string;
  timeLabel: string;
  durationLabel: string;
  mode: WorkshopDeliveryMode;
  locationText: string;
  capacity: number;
  pricingType: WorkshopPricingType;
  priceToman: number;
  depositToman: number;
  syllabus: string;
  certificateIncluded: boolean;
  coverUrl?: string;
  isPublished: boolean;
  createdAtJalali: string;
  createdAtMs: number;
  /** سطح آموزشی دوره */
  level?: WorkshopLevel;
  /** تعداد اقساط (یکجا=۱، قسطی=۲ تا ۱۲ قسط) */
  installmentCount?: number;
  /** فاصله روزانه بین سررسید اقساط (پیش‌فرض ۳۰ روز) */
  installmentIntervalDays?: number;
  /** لیست تاریخ سررسید اقساط دوم به بعد */
  installmentDueDatesJalali?: string[];
  secondInstallmentDateJalali?: string;
  thirdInstallmentDateJalali?: string;
  isCompleted?: boolean;
  /** تنظیمات و محتوای کلاس درس اختصاصی تایم‌تو (سرفصل، ویدیوی ابری، اسپات‌پلیر، ابزار، اطلاعیه) */
  academyConfig?: WorkshopAcademyConfig;
}

export interface WorkshopRegistrationItem {
  id: string;
  workshopId: string;
  businessId: string;
  customerUserId?: string;
  attendeeName: string;
  attendeePhone: string;
  paymentStatus: 'FREE' | 'PAID' | 'DEPOSIT_PAID';
  amountPaidToman: number;
  trackingCode?: string;
  attended: boolean;
  notes?: string;
  registeredAtJalali: string;
  registeredAtMs: number;
  certificateIssued?: boolean;
  certificateCode?: string;
  /** جدول اقساط و وضعیت تسویه */
  installments?: WorkshopInstallmentItem[];
  manualAccessOverride?: boolean;
  /** کلید لایسنس اسپات‌پلیر اختصاص‌یافته به هنرجو */
  spotPlayerLicenseKey?: string;
  /** پیشرفت آموزشی و چک‌لیست ابزار هنرجو */
  completedLessonIds?: string[];
  checkedToolIds?: string[];
  homeworkSubmissions?: WorkshopHomeworkSubmission[];
  /** محافظت نشست تک‌کاربره */
  activeDeviceToken?: string;
  deviceSwitchCount?: number;
  lastDeviceLabel?: string;
  welcomeSmsSent?: boolean;
  installmentReminderSentStages?: number[];
}

export type FlashSlotHoldMode = 'COMPETITIVE' | 'EXCLUSIVE';
export type FlashSlotDiscountType = 'NONE' | 'PERCENT' | 'FIXED';
export type FlashSlotOfferStatus = 'ACTIVE' | 'CLAIMED' | 'EXPIRED' | 'CANCELLED';

export interface FlashSlotOfferItem {
  id: string;
  token: string;
  businessId: string;
  businessSlug: string;
  businessName: string;
  serviceId?: string;
  serviceTitle: string;
  servicePriceToman: number;
  durationMinutes: number;
  specialistId?: string;
  specialistName?: string;
  dateJalali: string;
  timeSlot: string;
  holdMode: FlashSlotHoldMode;
  discountType: FlashSlotDiscountType;
  discountValue: number;
  discountCode?: string;
  note?: string;
  expiresAtMs: number;
  createdAtMs: number;
  status: FlashSlotOfferStatus;
  claimedAppointmentId?: string;
  claimedByName?: string;
  claimedAtMs?: number;
  smsSentCount?: number;
  recipientPhones?: string[];
}

export interface ZibalOrderAuditItem {
  orderId: string;
  trackId: string;
  purpose: string;
  businessId?: string;
  businessSlug?: string;
  businessName?: string;
  amountToman: number;
  customerPhone?: string;
  customerName?: string;
  createdAt: string;
  verifiedAt?: string;
  refNumber?: string;
  bookingPersisted?: boolean;
  persistedAppointmentId?: string;
  lastPersistError?: string;
  ownerSmsSent?: boolean;
  customerSmsSent?: boolean;
}
