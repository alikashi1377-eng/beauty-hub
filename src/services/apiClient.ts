import {
  SAMPLE_APPOINTMENTS,
  SAMPLE_BUSINESSES,
  SAMPLE_CATEGORIES,
  SAMPLE_SERVICES,
  SAMPLE_SPECIALISTS,
  SAMPLE_SUBSCRIPTION_PLANS,
} from '../mocks/sampleData';
import {
  AdminPromoCodeItem,
  AdminUserRecord,
  AffiliationSettlementMode,
  AppointmentItem,
  AppointmentStatus,
  ApprovalStatus,
  BusinessItem,
  BusinessSpecialistAffiliation,
  BusinessWorkshopItem,
  CategoryItem,
  CustomerRecord,
  CustomerWalletTransactionItem,
  DiscountCodeItem,
  FlashSlotDiscountType,
  FlashSlotHoldMode,
  FlashSlotOfferItem,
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
  SpecialistItem,
  SubscriptionPlanItem,
  TimeSlotAvailabilityItem,
  WorkingHourItem,
  WorkshopRegistrationItem,
  ZibalOrderAuditItem,
} from '../types';

export interface AuthenticatedSessionUser {
  sessionId: string;
  userId: string;
  phone: string;
  fullName: string;
  gender?: 'FEMALE' | 'MALE';
  birthDay?: string;
  birthMonth?: string;
  birthYear?: string;
  birthDateJalali?: string;
  defaultCity: string | null;
  avatarUrl?: string;
  roles: Array<'CUSTOMER' | 'BUSINESS_OWNER' | 'PLATFORM_ADMIN'>;
  isPlatformAdmin: boolean;
  businessMemberships: Array<{
    businessUuid: string;
    businessId: string;
    businessSlug: string;
    memberRole: 'OWNER' | 'MANAGER' | 'STAFF';
  }>;
}

export interface ApiBootstrapResponse {
  ok: boolean;
  mode: 'mock' | 'real';
  errorCode?: string;
  message?: string;
  data: {
    categories: CategoryItem[];
    businesses: BusinessItem[];
    services: ServiceItem[];
    specialists: SpecialistItem[];
    reviews: ReviewItem[];
    gallery: GalleryItem[];
    plans: SubscriptionPlanItem[];
    appointments?: AppointmentItem[];
    customers?: CustomerRecord[];
    campaigns?: MarketingCampaignItem[];
    favoriteBusinessIds?: string[];
    registeredUsers?: AdminUserRecord[];
    settlementRequests?: SettlementRequestItem[];
    paymentConfig?: Partial<PaymentGatewayConfig>;
    platformBusinessNotices?: PlatformBusinessNoticeItem[];
    affiliations?: BusinessSpecialistAffiliation[];
    workshops?: BusinessWorkshopItem[];
  } | null;
}

export class ApiClientError extends Error {
  status: number;
  errorCode: string;
  mode?: 'mock' | 'real';

  constructor(
    message: string,
    status: number,
    errorCode = 'API_ERROR',
    mode?: 'mock' | 'real'
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.errorCode = errorCode;
    this.mode = mode;
  }
}

const SESSION_STORAGE_KEY = 'timeto_session_token_v1';

export function getSavedSessionToken(): string | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage.getItem(SESSION_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveSessionTokenToStorage(token?: string | null): void {
  try {
    if (typeof window === 'undefined') return;
    if (token && token.trim()) {
      window.localStorage.setItem(SESSION_STORAGE_KEY, token.trim());
    } else {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

async function fetchWithTimeout(
  url: string,
  init?: RequestInit,
  timeoutMs = 15000
): Promise<Response> {
  if (typeof AbortController === 'undefined' || init?.signal) {
    return fetch(url, init);
  }
  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiClientError(
        'پاسخ سرور با تاخیر مواجه شد؛ لطفاً اتصال اینترنت یا فیلترشکن را بررسی کنید.',
        408,
        'REQUEST_TIMEOUT',
        'real'
      );
    }
    throw err;
  } finally {
    clearTimeout(timerId);
  }
}

async function requestJson<T>(
  url: string,
  init?: RequestInit,
  timeoutMs = 15000
): Promise<T> {
  const savedToken = getSavedSessionToken();
  const authHeaders: Record<string, string> = savedToken
    ? { Authorization: `Bearer ${savedToken}` }
    : {};

  const response = await fetchWithTimeout(
    url,
    {
      ...init,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
        ...(init?.headers ?? {}),
      },
    },
    timeoutMs
  );

  const body = await response.json().catch(() => ({}));
  if (!response.ok || body?.ok === false) {
    throw new ApiClientError(
      body?.message || 'خطا در برقراری ارتباط با سرور',
      response.status,
      body?.errorCode || 'HTTP_ERROR',
      body?.mode
    );
  }
  return body as T;
}

/**
 * کلاینت واقعی متصل به بک‌اند Express و دیتابیس PostgreSQL (/api/v1/*)
 * در حالت real هیچ‌گاه به صورت خاموش به داده‌های آزمایشی برنمی‌گردد.
 */
export const realApiClient = {
  async fetchBootstrap(): Promise<ApiBootstrapResponse> {
    const savedToken = getSavedSessionToken();
    const doFetch = () =>
      fetchWithTimeout(
        '/api/v1/bootstrap',
        {
          credentials: 'include',
          headers: {
            Accept: 'application/json',
            ...(savedToken ? { Authorization: `Bearer ${savedToken}` } : {}),
          },
        },
        12000
      );
    const win =
      typeof window !== 'undefined'
        ? (window as Window & {
            __timetoEarlyBootstrap?: Promise<Response> | null;
          })
        : null;
    const earlyPromise = win?.__timetoEarlyBootstrap ?? null;
    if (win && earlyPromise) {
      win.__timetoEarlyBootstrap = null;
    }
    const res = earlyPromise
      ? await Promise.race([
          earlyPromise.catch(() => doFetch()),
          new Promise<Response>((_, reject) =>
            setTimeout(
              () =>
                reject(
                  new ApiClientError(
                    'دریافت اطلاعات اولیه با تاخیر مواجه شد.',
                    408,
                    'REQUEST_TIMEOUT',
                    'real'
                  )
                ),
              12000
            )
          ),
        ])
      : await doFetch();
    const body = (await res.json().catch(() => ({}))) as ApiBootstrapResponse;
    if (!res.ok || body.ok === false) {
      throw new ApiClientError(
        body.message || 'خطا در دریافت اطلاعات از دیتابیس PostgreSQL.',
        res.status,
        body.errorCode || 'BOOTSTRAP_FAILED',
        body.mode || 'real'
      );
    }
    return body;
  },

  async getCurrentUser(): Promise<{ user: AuthenticatedSessionUser }> {
    return requestJson<{ ok: boolean; user: AuthenticatedSessionUser }>(
      '/api/v1/auth/me',
      undefined,
      10000
    );
  },

  async getSessionStatus(): Promise<{
    mode: 'mock' | 'real';
    authenticated: boolean;
    user: AuthenticatedSessionUser | null;
  }> {
    const win =
      typeof window !== 'undefined'
        ? (window as Window & {
            __timetoEarlySession?: Promise<Response> | null;
          })
        : null;
    const earlyPromise = win?.__timetoEarlySession ?? null;
    if (win && earlyPromise) {
      win.__timetoEarlySession = null;
      try {
        const res = await Promise.race([
          earlyPromise,
          new Promise<Response>((_, reject) =>
            setTimeout(() => reject(new Error('timeout')), 8000)
          ),
        ]);
        const body = await res.json().catch(() => ({}));
        if (res.ok && body?.ok !== false) {
          return body as {
            mode: 'mock' | 'real';
            authenticated: boolean;
            user: AuthenticatedSessionUser | null;
          };
        }
      } catch {
        // fallback to normal request
      }
    }
    return requestJson<{
      ok: boolean;
      mode: 'mock' | 'real';
      authenticated: boolean;
      user: AuthenticatedSessionUser | null;
    }>('/api/v1/auth/session', undefined, 10000);
  },

  async checkPhoneStatus(phone: string): Promise<{
    exists: boolean;
    hasCompletedProfile: boolean;
    hasBusiness: boolean;
    hasCompletedOnboarding: boolean;
    hasPassword?: boolean;
  }> {
    return requestJson<{
      ok: boolean;
      exists: boolean;
      hasCompletedProfile: boolean;
      hasBusiness: boolean;
      hasCompletedOnboarding: boolean;
      hasPassword?: boolean;
    }>(
      '/api/v1/auth/phone-status',
      {
        method: 'POST',
        body: JSON.stringify({ phone }),
      },
      8000
    );
  },

  async requestOtp(phone: string): Promise<{
    challengeId?: string;
    message: string;
  }> {
    return requestJson<{
      ok: boolean;
      challengeId?: string;
      message: string;
    }>('/api/v1/auth/otp/request', {
      method: 'POST',
      body: JSON.stringify({ phone }),
    });
  },

  async verifyOtp(
    phone: string,
    code: string
  ): Promise<{
    userId: string;
    sessionToken: string;
    expiresAt: string;
    user: AuthenticatedSessionUser;
    message: string;
  }> {
    const res = await requestJson<{
      ok: boolean;
      userId: string;
      sessionToken: string;
      expiresAt: string;
      user: AuthenticatedSessionUser;
      message: string;
    }>('/api/v1/auth/otp/verify', {
      method: 'POST',
      body: JSON.stringify({ phone, code }),
    });
    if (res.sessionToken) {
      saveSessionTokenToStorage(res.sessionToken);
    }
    return res;
  },

  async loginWithPassword(
    phone: string,
    password: string
  ): Promise<{
    userId: string;
    sessionToken: string;
    expiresAt: string;
    user: AuthenticatedSessionUser;
    message: string;
  }> {
    const res = await requestJson<{
      ok: boolean;
      userId: string;
      sessionToken: string;
      expiresAt: string;
      user: AuthenticatedSessionUser;
      message: string;
    }>('/api/v1/auth/password/login', {
      method: 'POST',
      body: JSON.stringify({ phone, password }),
    });
    if (res.sessionToken) {
      saveSessionTokenToStorage(res.sessionToken);
    }
    return res;
  },

  async setAccountPassword(password: string): Promise<{ message: string }> {
    return requestJson<{ ok: boolean; message: string }>(
      '/api/v1/auth/password/set',
      {
        method: 'POST',
        body: JSON.stringify({ password }),
      }
    );
  },

  async resetPasswordWithOtp(
    phone: string,
    code: string,
    newPassword: string
  ): Promise<{
    userId: string;
    sessionToken: string;
    expiresAt: string;
    user: AuthenticatedSessionUser;
    message: string;
  }> {
    const res = await requestJson<{
      ok: boolean;
      userId: string;
      sessionToken: string;
      expiresAt: string;
      user: AuthenticatedSessionUser;
      message: string;
    }>('/api/v1/auth/password/reset-with-otp', {
      method: 'POST',
      body: JSON.stringify({ phone, code, newPassword }),
    });
    if (res.sessionToken) {
      saveSessionTokenToStorage(res.sessionToken);
    }
    return res;
  },

  async logout(tokenOverride?: string | null): Promise<void> {
    const tokenToRevoke = tokenOverride ?? getSavedSessionToken();
    saveSessionTokenToStorage(null);
    await requestJson(
      '/api/v1/auth/logout',
      {
        method: 'POST',
        headers: tokenToRevoke
          ? { Authorization: `Bearer ${tokenToRevoke}` }
          : undefined,
      },
      8000
    );
  },

  async logoutAll(tokenOverride?: string | null): Promise<void> {
    const tokenToRevoke = tokenOverride ?? getSavedSessionToken();
    saveSessionTokenToStorage(null);
    await requestJson(
      '/api/v1/auth/logout-all',
      {
        method: 'POST',
        headers: tokenToRevoke
          ? { Authorization: `Bearer ${tokenToRevoke}` }
          : undefined,
      },
      8000
    );
  },

  async fetchCustomerBootstrap(): Promise<{
    data: {
      appointments: AppointmentItem[];
      favoriteBusinessIds: string[];
    };
  }> {
    return requestJson<{
      ok: boolean;
      data: {
        appointments: AppointmentItem[];
        favoriteBusinessIds: string[];
      };
    }>('/api/v1/me/bootstrap');
  },

  async updateMyProfile(patch: {
    fullName?: string;
    defaultCity?: string;
    avatarUrl?: string | null;
    gender?: 'FEMALE' | 'MALE';
    birthDay?: string;
    birthMonth?: string;
    birthYear?: string;
    birthDateJalali?: string;
  }): Promise<{
    user: AuthenticatedSessionUser;
    message: string;
  }> {
    return requestJson<{
      ok: boolean;
      user: AuthenticatedSessionUser;
      message: string;
    }>('/api/v1/me/profile', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  async fetchMyWallet(): Promise<{
    data: {
      balanceToman: number;
      transactions: CustomerWalletTransactionItem[];
    };
  }> {
    return requestJson<{
      ok: boolean;
      data: {
        balanceToman: number;
        transactions: CustomerWalletTransactionItem[];
      };
    }>('/api/v1/me/wallet');
  },

  async recordCustomerWalletTransaction(payload: {
    type: 'TOPUP' | 'BOOKING_PAYMENT' | 'REFUND_CANCEL';
    amountToman: number;
    title: string;
    description: string;
    trackingCode?: string;
    appointmentReferenceCode?: string;
    targetCustomerPhone?: string;
    customerName?: string;
    createdAtJalali?: string;
  }): Promise<{
    alreadyRecorded?: boolean;
    data: {
      transaction: CustomerWalletTransactionItem;
      balanceToman: number;
      transactions: CustomerWalletTransactionItem[];
    };
  }> {
    return requestJson<{
      ok: boolean;
      alreadyRecorded?: boolean;
      data: {
        transaction: CustomerWalletTransactionItem;
        balanceToman: number;
        transactions: CustomerWalletTransactionItem[];
      };
    }>('/api/v1/me/wallet/transactions', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async fetchBusinessAvailability(
    slug: string,
    params: {
      dateJalali: string;
      serviceId?: string;
      serviceIds?: string[];
      specialistId?: string;
      excludeHoldToken?: string;
    }
  ): Promise<{
    mode: 'mock' | 'real';
    data: {
      businessId: string;
      businessSlug: string;
      dateJalali: string;
      dayOfWeek: number;
      dayName: string;
      isOpen: boolean;
      openTime: string;
      closeTime: string;
      durationMinutes: number;
      bufferMinutes: number;
      slots: TimeSlotAvailabilityItem[];
    } | null;
  }> {
    const search = new URLSearchParams();
    search.set('dateJalali', params.dateJalali);
    if (params.serviceId) search.set('serviceId', params.serviceId);
    if (params.serviceIds && params.serviceIds.length > 0) {
      search.set('serviceIds', params.serviceIds.join(','));
    }
    if (params.specialistId) search.set('specialistId', params.specialistId);
    if (params.excludeHoldToken) {
      search.set('excludeHoldToken', params.excludeHoldToken);
    }
    return requestJson(`/api/v1/businesses/${encodeURIComponent(slug)}/availability?${search.toString()}`);
  },

  async acquireSlotHold(payload: {
    businessSlug?: string;
    businessId?: string;
    specialistId: string;
    dateJalali: string;
    timeSlot: string;
    serviceId?: string;
    serviceIds?: string[];
    existingHoldToken?: string;
  }): Promise<{
    ok: boolean;
    mode: 'mock' | 'real';
    data: {
      holdToken: string;
      expiresAtMs: number;
      ttlSeconds: number;
    };
  }> {
    return requestJson('/api/v1/appointments/holds', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async releaseSlotHold(holdToken: string): Promise<{ ok: boolean; released?: boolean }> {
    return requestJson(`/api/v1/appointments/holds/${encodeURIComponent(holdToken)}`, {
      method: 'DELETE',
    });
  },

  async fetchBusinessWorkspace(businessId?: string): Promise<{
    data: {
      business: BusinessItem | null;
      memberRole: 'OWNER' | 'MANAGER' | 'STAFF' | null;
      services: ServiceItem[];
      specialists: SpecialistItem[];
      appointments: AppointmentItem[];
      customers: CustomerRecord[];
      campaigns: MarketingCampaignItem[];
      gallery: GalleryItem[];
    };
  }> {
    const query = businessId
      ? `?businessId=${encodeURIComponent(businessId)}`
      : '';
    return requestJson<{
      ok: boolean;
      data: {
        business: BusinessItem | null;
        memberRole: 'OWNER' | 'MANAGER' | 'STAFF' | null;
        services: ServiceItem[];
        specialists: SpecialistItem[];
        appointments: AppointmentItem[];
        customers: CustomerRecord[];
        campaigns: MarketingCampaignItem[];
        gallery: GalleryItem[];
      };
    }>(`/api/v1/app/workspace${query}`);
  },

  async fetchAdminOverview(): Promise<{
    data: {
      businesses: BusinessItem[];
      categories: CategoryItem[];
      plans: SubscriptionPlanItem[];
      users?: AdminUserRecord[];
      appointments?: AppointmentItem[];
    };
    adminNotifications?: unknown[];
  }> {
    return requestJson<{
      ok: boolean;
      data: {
        businesses: BusinessItem[];
        categories: CategoryItem[];
        plans: SubscriptionPlanItem[];
        users?: AdminUserRecord[];
        appointments?: AppointmentItem[];
      };
      adminNotifications?: unknown[];
    }>('/api/v1/admin/overview');
  },

  async createService(
    item: Omit<ServiceItem, 'id'>
  ): Promise<{ item: ServiceItem }> {
    return requestJson<{ ok: boolean; item: ServiceItem }>('/api/v1/services', {
      method: 'POST',
      body: JSON.stringify(item),
    });
  },

  async updateService(
    id: string,
    patch: Partial<ServiceItem>
  ): Promise<{ item: ServiceItem }> {
    return requestJson<{ ok: boolean; item: ServiceItem }>(
      `/api/v1/services/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(patch),
      }
    );
  },

  async deleteService(id: string): Promise<void> {
    await requestJson(`/api/v1/services/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  async createSpecialist(
    item: Omit<SpecialistItem, 'id'>
  ): Promise<{ item: SpecialistItem }> {
    return requestJson<{ ok: boolean; item: SpecialistItem }>(
      '/api/v1/specialists',
      {
        method: 'POST',
        body: JSON.stringify(item),
      }
    );
  },

  async updateSpecialist(
    id: string,
    patch: Partial<SpecialistItem>
  ): Promise<{ item: SpecialistItem }> {
    return requestJson<{ ok: boolean; item: SpecialistItem }>(
      `/api/v1/specialists/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }
    );
  },

  async deleteSpecialist(
    id: string
  ): Promise<{ deleted: boolean; archived?: boolean; id: string }> {
    return requestJson<{
      ok: boolean;
      deleted: boolean;
      archived?: boolean;
      id: string;
    }>(`/api/v1/specialists/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  async deleteCustomer(
    id: string,
    options?: { businessId?: string; phone?: string }
  ): Promise<{ deleted: boolean }> {
    const qs = new URLSearchParams();
    if (options?.businessId) qs.set('businessId', options.businessId);
    if (options?.phone) qs.set('phone', options.phone);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return requestJson<{ ok: boolean; deleted: boolean }>(
      `/api/v1/customers/${encodeURIComponent(id)}${suffix}`,
      {
        method: 'DELETE',
      }
    );
  },

  async updateBusinessProfile(
    businessId: string,
    patch: Partial<BusinessItem>
  ): Promise<void> {
    await requestJson(
      `/api/v1/businesses/${encodeURIComponent(businessId)}/profile`,
      {
        method: 'PUT',
        body: JSON.stringify(patch),
      }
    );
  },

  async updateBusinessWorkingHours(
    businessId: string,
    workingHours: WorkingHourItem[]
  ): Promise<{ workingHours: WorkingHourItem[] }> {
    return requestJson<{ ok: boolean; workingHours: WorkingHourItem[] }>(
      `/api/v1/businesses/${encodeURIComponent(businessId)}/working-hours`,
      {
        method: 'PUT',
        body: JSON.stringify({ workingHours }),
      }
    );
  },

  async updateBusinessApproval(
    businessId: string,
    status: ApprovalStatus,
    businessSnapshot?: BusinessItem
  ): Promise<{
    ok: boolean;
    mode?: 'real' | 'mock';
    status: ApprovalStatus;
    data?: ApiBootstrapResponse['data'];
  }> {
    return requestJson<{
      ok: boolean;
      mode?: 'real' | 'mock';
      status: ApprovalStatus;
      data?: ApiBootstrapResponse['data'];
    }>(
      `/api/v1/admin/businesses/${encodeURIComponent(businessId)}/approval`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status, businessSnapshot }),
      }
    );
  },

  async createAppointment(input: {
    businessSlug: string;
    businessId?: string;
    businessName?: string;
    ownerPhone?: string;
    serviceId: string;
    serviceTitle?: string;
    priceToman?: number;
    durationMinutes?: number;
    allowAutoCreateService?: boolean;
    specialistId: string;
    dateJalali: string;
    timeSlot: string;
    customerName: string;
    customerPhone: string;
    customerNotes?: string;
    depositPaidToman?: number;
    paymentMethod?: 'GATEWAY' | 'WALLET';
    paymentTrackingCode?: string;
    isManualBooking?: boolean;
    allowOutsideWorkingHours?: boolean;
    sendConfirmationSmsNow?: boolean;
    originalPriceToman?: number;
    discountCode?: string;
    discountCodeId?: string;
    discountAmountToman?: number;
    selectedServiceIds?: string[];
    flashOfferToken?: string;
    holdToken?: string;
    clientRequestId?: string;
    overwriteExistingCustomerName?: boolean;
  }): Promise<{ item: AppointmentItem }> {
    return requestJson<{ ok: boolean; item: AppointmentItem }>(
      '/api/v1/appointments',
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    );
  },

  async updateAppointmentStatus(
    id: string,
    status: AppointmentStatus,
    cancelledReason?: string,
    meta?: {
      refundedToWalletToman?: number;
      cancellationPenaltyToman?: number;
      cancelledByRole?: 'CUSTOMER' | 'BUSINESS_OWNER';
      cancelledAtJalali?: string;
      depositPaidToman?: number;
      inPersonSettled?: boolean;
      inPersonSettledAmountToman?: number;
      inPersonSettledAtJalali?: string;
      priceToman?: number;
      ownerPhone?: string;
      customerName?: string;
      customerPhone?: string;
      businessName?: string;
      serviceTitle?: string;
      dateJalali?: string;
      timeSlot?: string;
    }
  ): Promise<void> {
    await requestJson(`/api/v1/appointments/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({
        status,
        cancelledReason,
        ...(meta || {}),
      }),
    });
  },

  async createCategory(
    item: Omit<CategoryItem, 'id'>
  ): Promise<{ item: CategoryItem }> {
    return requestJson<{ ok: boolean; item: CategoryItem }>(
      '/api/v1/admin/categories',
      {
        method: 'POST',
        body: JSON.stringify(item),
      }
    );
  },

  async updateCategory(
    id: string,
    patch: Partial<CategoryItem>
  ): Promise<{ item: CategoryItem }> {
    return requestJson<{ ok: boolean; item: CategoryItem }>(
      `/api/v1/admin/categories/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(patch),
      }
    );
  },

  async createGalleryItem(
    item: Omit<GalleryItem, 'id'>
  ): Promise<{ item: GalleryItem }> {
    return requestJson<{ ok: boolean; item: GalleryItem }>('/api/v1/gallery', {
      method: 'POST',
      body: JSON.stringify(item),
    });
  },

  async deleteGalleryItem(id: string): Promise<void> {
    await requestJson(`/api/v1/gallery/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  async createCampaign(
    item: Omit<MarketingCampaignItem, 'id'>
  ): Promise<{ item: MarketingCampaignItem }> {
    return requestJson<{ ok: boolean; item: MarketingCampaignItem }>(
      '/api/v1/campaigns',
      {
        method: 'POST',
        body: JSON.stringify(item),
      }
    );
  },

  async toggleFavoriteBusiness(
    businessId: string
  ): Promise<{ favorited: boolean; favoriteBusinessIds: string[] }> {
    return requestJson<{
      ok: boolean;
      favorited: boolean;
      favoriteBusinessIds: string[];
    }>('/api/v1/customers/favorites/toggle', {
      method: 'POST',
      body: JSON.stringify({ businessId }),
    });
  },

  async onboardBusiness(
    draft: OnboardingDraft
  ): Promise<{
    businessId: string;
    slug: string;
    sessionToken?: string;
    expiresAt?: string;
    user?: AuthenticatedSessionUser;
    data: NonNullable<ApiBootstrapResponse['data']>;
  }> {
    const res = await requestJson<{
      ok: boolean;
      businessId: string;
      slug: string;
      sessionToken?: string;
      expiresAt?: string;
      user?: AuthenticatedSessionUser;
      data: NonNullable<ApiBootstrapResponse['data']>;
    }>('/api/v1/businesses/onboard', {
      method: 'POST',
      body: JSON.stringify(draft),
    });
    if (res.sessionToken) {
      saveSessionTokenToStorage(res.sessionToken);
    }
    return res;
  },

  async sendBusinessSms(input: {
    businessId: string;
    recipientPhones: string[];
    messageText: string;
    templateTitle?: string;
  }): Promise<{
    recipientsCount: number;
    smsSentCount: number;
    planSmsUsedInCycle?: number;
    extraSmsBalance?: number;
    remainingSms?: number;
    deductedFromPlan?: number;
    deductedFromExtra?: number;
    message: string;
  }> {
    return requestJson<{
      ok: boolean;
      recipientsCount: number;
      smsSentCount: number;
      planSmsUsedInCycle?: number;
      extraSmsBalance?: number;
      remainingSms?: number;
      deductedFromPlan?: number;
      deductedFromExtra?: number;
      message: string;
    }>('/api/v1/app/sms/send', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async createReview(input: {
    businessId: string;
    specialistSlug?: string;
    serviceTitle: string;
    rating: number;
    comment: string;
    dateJalali?: string;
    authorName?: string;
    authorPhone?: string;
  }): Promise<{ item: ReviewItem }> {
    return requestJson<{ ok: boolean; item: ReviewItem }>('/api/v1/reviews', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async replyReview(
    reviewId: string,
    salonReply: string,
    salonReplyDateJalali?: string
  ): Promise<{ reviewId: string; salonReply: string; salonReplyDateJalali: string }> {
    return requestJson<{
      ok: boolean;
      reviewId: string;
      salonReply: string;
      salonReplyDateJalali: string;
    }>(`/api/v1/reviews/${encodeURIComponent(reviewId)}/reply`, {
      method: 'PATCH',
      body: JSON.stringify({ salonReply, salonReplyDateJalali }),
    });
  },

  async reportReview(
    reviewId: string,
    reportReason: string
  ): Promise<{ reviewId: string; isReportedBySalon: boolean; reportReason: string }> {
    return requestJson<{
      ok: boolean;
      reviewId: string;
      isReportedBySalon: boolean;
      reportReason: string;
    }>(`/api/v1/reviews/${encodeURIComponent(reviewId)}/report`, {
      method: 'POST',
      body: JSON.stringify({ reportReason }),
    });
  },

  async deleteReviewAdmin(reviewId: string): Promise<{ deleted: boolean; reviewId: string }> {
    return requestJson<{ ok: boolean; deleted: boolean; reviewId: string }>(
      `/api/v1/admin/reviews/${encodeURIComponent(reviewId)}`,
      {
        method: 'DELETE',
      }
    );
  },

  async syncRegisteredAccounts(input: {
    accounts: Array<{
      phone: string;
      fullName: string;
      city?: string;
      role?: 'customer' | 'owner' | 'admin';
      password?: string;
      joinedJalali?: string;
      businessId?: string;
      businessName?: string;
      businessType?: string;
      categorySlug?: string;
      typeLabel?: string;
      slug?: string;
      approvalStatus?: string;
      neighborhood?: string;
      address?: string;
      mapLat?: number;
      mapLng?: number;
      avatarUrl?: string;
      instagramHandle?: string;
      shortDescription?: string;
      depositEnabled?: boolean;
      depositPercent?: number;
      bankShebaNumber?: string;
      bankCardNumber?: string;
      bankAccountHolder?: string;
      contractAccepted?: boolean;
      contractAcceptedAtJalali?: string;
      isVipPartner?: boolean;
      vipCommissionPercent?: number;
    }>;
    issueSessionForPhone?: string;
    appointments?: AppointmentItem[];
    services?: ServiceItem[];
  }): Promise<{
    registeredUsers: AdminUserRecord[];
    businesses?: BusinessItem[];
    services?: ServiceItem[];
    specialists?: SpecialistItem[];
    appointments?: AppointmentItem[];
    settlementRequests?: SettlementRequestItem[];
    paymentConfig?: Partial<PaymentGatewayConfig>;
    platformBusinessNotices?: PlatformBusinessNoticeItem[];
    paymentOrders?: PaymentOrderItem[];
    sessionToken?: string;
    expiresAt?: string;
    user?: AuthenticatedSessionUser;
  }> {
    const res = await requestJson<{
      ok: boolean;
      registeredUsers: AdminUserRecord[];
      businesses?: BusinessItem[];
      services?: ServiceItem[];
      specialists?: SpecialistItem[];
      appointments?: AppointmentItem[];
      settlementRequests?: SettlementRequestItem[];
      paymentConfig?: Partial<PaymentGatewayConfig>;
      platformBusinessNotices?: PlatformBusinessNoticeItem[];
      paymentOrders?: PaymentOrderItem[];
      sessionToken?: string;
      expiresAt?: string;
      user?: AuthenticatedSessionUser;
    }>('/api/v1/auth/register-sync', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    if (res.sessionToken) {
      saveSessionTokenToStorage(res.sessionToken);
    }
    return res;
  },

  async fetchPlatformSharedState(): Promise<{
    data?: {
      settlementRequests?: SettlementRequestItem[];
      paymentConfig?: Partial<PaymentGatewayConfig>;
      platformBusinessNotices?: PlatformBusinessNoticeItem[];
      paymentOrders?: PaymentOrderItem[];
      referralRedemptions?: ReferralRedemptionItem[];
      referralSettings?: ReferralSettingsConfig;
      adminPromoCodes?: AdminPromoCodeItem[];
    };
  }> {
    if (!getSavedSessionToken()) {
      return { data: undefined };
    }
    return requestJson<{
      ok: boolean;
      data?: {
        settlementRequests?: SettlementRequestItem[];
        paymentConfig?: Partial<PaymentGatewayConfig>;
        platformBusinessNotices?: PlatformBusinessNoticeItem[];
        paymentOrders?: PaymentOrderItem[];
        referralRedemptions?: ReferralRedemptionItem[];
        referralSettings?: ReferralSettingsConfig;
        adminPromoCodes?: AdminPromoCodeItem[];
      };
    }>('/api/v1/platform/shared-state');
  },

  async savePlatformSharedState(patch: {
    settlementRequests?: SettlementRequestItem[];
    paymentConfig?: PaymentGatewayConfig;
    platformBusinessNotices?: PlatformBusinessNoticeItem[];
    paymentOrders?: PaymentOrderItem[];
    referralRedemptions?: ReferralRedemptionItem[];
  }): Promise<{
    data?: {
      settlementRequests?: SettlementRequestItem[];
      paymentConfig?: Partial<PaymentGatewayConfig>;
      platformBusinessNotices?: PlatformBusinessNoticeItem[];
      paymentOrders?: PaymentOrderItem[];
      referralRedemptions?: ReferralRedemptionItem[];
    };
  }> {
    if (!getSavedSessionToken()) {
      return { data: undefined };
    }
    return requestJson<{
      ok: boolean;
      data?: {
        settlementRequests?: SettlementRequestItem[];
        paymentConfig?: Partial<PaymentGatewayConfig>;
        platformBusinessNotices?: PlatformBusinessNoticeItem[];
        paymentOrders?: PaymentOrderItem[];
        referralRedemptions?: ReferralRedemptionItem[];
      };
    }>('/api/v1/platform/shared-state', {
      method: 'POST',
      body: JSON.stringify(patch),
    });
  },

  async updateAdminUser(
    phone: string,
    patch: Partial<Pick<AdminUserRecord, 'fullName' | 'city' | 'roleLabel' | 'isActive'>>
  ): Promise<{ users: AdminUserRecord[] }> {
    return requestJson<{ ok: boolean; users: AdminUserRecord[] }>(
      `/api/v1/admin/users/${encodeURIComponent(phone)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }
    );
  },

  async deleteAdminUser(phone: string): Promise<{ users: AdminUserRecord[] }> {
    return requestJson<{ ok: boolean; users: AdminUserRecord[] }>(
      `/api/v1/admin/users/${encodeURIComponent(phone)}`,
      {
        method: 'DELETE',
      }
    );
  },

  async lookupSpecialists(
    query: string,
    excludeBusinessId?: string
  ): Promise<{
    ok: boolean;
    mode: 'mock' | 'real';
    items: Array<{
      businessId: string;
      slug: string;
      displayName: string;
      businessName: string;
      roleTitle: string;
      city: string;
      avatarUrl?: string;
      maskedPhone: string;
      matchedPhone?: string;
      isIndependentProfile: boolean;
      categorySlugs: string[];
      servicesCount: number;
    }>;
  }> {
    const params = new URLSearchParams({ q: query });
    if (excludeBusinessId) {
      params.set('excludeBusinessId', excludeBusinessId);
    }
    return requestJson(`/api/v1/app/specialists/lookup?${params.toString()}`, {
      method: 'GET',
    });
  },

  async fetchAffiliations(): Promise<{
    ok: boolean;
    mode: 'mock' | 'real';
    items: BusinessSpecialistAffiliation[];
  }> {
    return requestJson('/api/v1/affiliations', { method: 'GET' });
  },

  async createAffiliation(payload: {
    hostBusinessId: string;
    specialistBusinessId?: string;
    specialistPhone: string;
    specialistName: string;
    specialistRoleTitle?: string;
    direction: 'INVITED_BY_HOST' | 'REQUESTED_BY_SPECIALIST';
    settlementMode?: AffiliationSettlementMode;
    commissionPercent?: number;
    allowedCategorySlugs?: string[];
    showAffiliationPublicly?: boolean;
    createdAtJalali?: string;
  }): Promise<{
    ok: boolean;
    mode: 'mock' | 'real';
    item: BusinessSpecialistAffiliation | null;
    smsDispatched?: boolean;
  }> {
    return requestJson('/api/v1/affiliations', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateAffiliation(
    affiliationId: string,
    payload: {
      action?:
        | 'ACCEPT'
        | 'DECLINE'
        | 'PAUSE'
        | 'RESUME'
        | 'REMOVE'
        | 'APPROVE_SETTLEMENT'
        | 'REJECT_SETTLEMENT';
      actorBusinessId?: string;
      specialistBusinessId?: string;
      settlementMode?: AffiliationSettlementMode;
      commissionPercent?: number;
      allowedCategorySlugs?: string[];
      showAffiliationPublicly?: boolean;
    }
  ): Promise<{
    ok: boolean;
    mode: 'mock' | 'real';
    item: BusinessSpecialistAffiliation | null;
  }> {
    return requestJson(
      `/api/v1/affiliations/${encodeURIComponent(affiliationId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
  },

  async deleteAffiliation(affiliationId: string): Promise<{
    ok: boolean;
    mode: 'mock' | 'real';
    deleted: boolean;
  }> {
    return requestJson(
      `/api/v1/affiliations/${encodeURIComponent(affiliationId)}`,
      {
        method: 'DELETE',
      }
    );
  },

  async fetchDiscountCodes(businessId?: string): Promise<{
    ok: boolean;
    mode: 'mock' | 'real';
    items: DiscountCodeItem[];
  }> {
    const query = businessId
      ? `?businessId=${encodeURIComponent(businessId)}`
      : '';
    return requestJson(`/api/v1/discount-codes${query}`, { method: 'GET' });
  },

  async createDiscountCode(
    payload: Omit<DiscountCodeItem, 'id' | 'usedCount' | 'createdAtMs'>
  ): Promise<{
    ok: boolean;
    mode: 'mock' | 'real';
    item: DiscountCodeItem | null;
  }> {
    return requestJson('/api/v1/discount-codes', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateDiscountCode(
    discountId: string,
    patch: Partial<DiscountCodeItem>
  ): Promise<{
    ok: boolean;
    mode: 'mock' | 'real';
    item: DiscountCodeItem | null;
  }> {
    return requestJson(`/api/v1/discount-codes/${encodeURIComponent(discountId)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  async deleteDiscountCode(discountId: string): Promise<{
    ok: boolean;
    mode: 'mock' | 'real';
    deleted: boolean;
  }> {
    return requestJson(`/api/v1/discount-codes/${encodeURIComponent(discountId)}`, {
      method: 'DELETE',
    });
  },

  async validateDiscountCode(payload: {
    businessId: string;
    code: string;
    selectedServices: Array<{ id: string; title?: string; priceToman?: number }>;
    addonsTotalToman?: number;
    customerPhone?: string;
    appointmentDateJalali?: string;
    appointmentTimeSlot?: string;
  }): Promise<{
    ok: boolean;
    mode: 'mock' | 'real';
    result: {
      valid: boolean;
      error?: string;
      discountCode?: DiscountCodeItem;
      originalTotalToman: number;
      eligibleSubtotalToman: number;
      discountAmountToman: number;
      finalTotalToman: number;
      appliedServiceTitles: string[];
    } | null;
  }> {
    return requestJson('/api/v1/discount-codes/validate', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async resolveReferralCode(payload: {
    code: string;
    currentBusinessId?: string;
    currentUserPhone?: string;
    currentUserName?: string;
    planId?: string;
  }): Promise<{
    ok: boolean;
    mode?: 'real' | 'mock';
    result: {
      valid: boolean;
      normalizedCode: string;
      owner?: {
        code: string;
        referrerType: ReferralOwnerType;
        referrerEntityId: string;
        referrerName: string;
        referrerPhone?: string;
        sourceType?: 'GLOBAL_REFERRAL' | 'ADMIN_PROMO';
        promoCodeId?: string;
        promoTitle?: string;
        discountType?: PromoDiscountType;
        discountValue?: number;
        maxDiscountToman?: number | null;
        allowedPlanIds?: string[];
        oncePerBusiness?: boolean;
        maxTotalUses?: number | null;
        expiresAtJalali?: string | null;
        commissionType?: PromoCommissionType;
        commissionValue?: number;
      };
      error?: string;
    } | null;
  }> {
    return requestJson('/api/v1/referrals/resolve', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async fetchPublicReferralSettings(): Promise<{
    ok: boolean;
    mode?: 'real' | 'mock';
    settings: ReferralSettingsConfig | null;
  }> {
    return requestJson('/api/v1/referrals/settings');
  },

  async fetchAdminReferralsOverview(): Promise<{
    ok: boolean;
    mode?: 'real' | 'mock';
    settings: ReferralSettingsConfig | null;
    promoCodes: AdminPromoCodeItem[];
    redemptions: ReferralRedemptionItem[];
  }> {
    return requestJson('/api/v1/admin/referrals/overview');
  },

  async saveAdminReferralSettings(
    settings: Partial<ReferralSettingsConfig>
  ): Promise<{
    ok: boolean;
    settings: ReferralSettingsConfig;
  }> {
    return requestJson('/api/v1/admin/referrals/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
  },

  async createAdminPromoCode(payload: {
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
  }): Promise<{ ok: boolean; item: AdminPromoCodeItem }> {
    return requestJson('/api/v1/admin/referrals/promo-codes', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateAdminPromoCode(
    id: string,
    payload: Partial<{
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
    }>
  ): Promise<{ ok: boolean; item: AdminPromoCodeItem }> {
    return requestJson(
      `/api/v1/admin/referrals/promo-codes/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
  },

  async deleteAdminPromoCode(id: string): Promise<{
    ok: boolean;
    softDisabled: boolean;
    promoCodes: AdminPromoCodeItem[];
  }> {
    return requestJson(
      `/api/v1/admin/referrals/promo-codes/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
      }
    );
  },

  async updateReferralRedemptionPayout(
    id: string,
    payload: { payoutStatus: 'PENDING' | 'PAID'; payoutNote?: string }
  ): Promise<{ ok: boolean; item: ReferralRedemptionItem }> {
    return requestJson(
      `/api/v1/admin/referrals/redemptions/${encodeURIComponent(id)}/payout`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
  },

  async listFlashSlotOffers(businessIdOrSlug: string): Promise<{
    ok: boolean;
    mode: 'mock' | 'real';
    items: FlashSlotOfferItem[];
  }> {
    return requestJson(
      `/api/v1/businesses/${encodeURIComponent(businessIdOrSlug)}/flash-offers`,
      { method: 'GET' }
    );
  },

  async createFlashSlotOffer(
    businessIdOrSlug: string,
    payload: {
      serviceId?: string;
      serviceTitle: string;
      specialistId?: string;
      specialistName?: string;
      dateJalali: string;
      timeSlot: string;
      durationMinutes: number;
      servicePriceToman: number;
      discountType?: FlashSlotDiscountType;
      discountValue?: number;
      discountCode?: string;
      holdMode: FlashSlotHoldMode;
      expiresInMinutes: number;
      note?: string;
    }
  ): Promise<{
    ok: boolean;
    mode: 'mock' | 'real';
    item: FlashSlotOfferItem;
  }> {
    return requestJson(
      `/api/v1/businesses/${encodeURIComponent(businessIdOrSlug)}/flash-offers`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },

  async cancelFlashSlotOffer(idOrToken: string): Promise<{
    ok: boolean;
    mode: 'mock' | 'real';
    item: FlashSlotOfferItem;
  }> {
    return requestJson(
      `/api/v1/flash-offers/${encodeURIComponent(idOrToken)}`,
      { method: 'DELETE' }
    );
  },

  async sendFlashSlotOfferSms(
    idOrToken: string,
    phones: string[],
    origin?: string
  ): Promise<{
    ok: boolean;
    sentCount: number;
    failedCount: number;
    smsGatewayDisabled?: boolean;
    offerUrl?: string;
    message?: string;
    item?: FlashSlotOfferItem;
  }> {
    return requestJson(
      `/api/v1/flash-offers/${encodeURIComponent(idOrToken)}/send-sms`,
      {
        method: 'POST',
        body: JSON.stringify({
          phones,
          origin:
            origin ||
            (typeof window !== 'undefined' ? window.location.origin : undefined),
        }),
      }
    );
  },

  async getPublicFlashSlotOffer(token: string): Promise<{
    ok: boolean;
    mode: 'mock' | 'real';
    item: FlashSlotOfferItem;
  }> {
    return requestJson(
      `/api/v1/public/flash-offers/${encodeURIComponent(token)}`,
      { method: 'GET' }
    );
  },

  async getZibalOrdersAudit(): Promise<{
    ok: boolean;
    items: ZibalOrderAuditItem[];
  }> {
    return requestJson('/api/v1/payments/zibal/orders-audit', {
      method: 'GET',
    });
  },

  async fetchPublicWorkshops(): Promise<{
    ok: boolean;
    mode: 'mock' | 'real';
    items: BusinessWorkshopItem[];
  }> {
    return requestJson('/api/v1/workshops/public', { method: 'GET' });
  },

  async fetchMyWorkshops(): Promise<{
    ok: boolean;
    mode: 'mock' | 'real';
    registrations: WorkshopRegistrationItem[];
    workshops: BusinessWorkshopItem[];
  }> {
    return requestJson('/api/v1/workshops/my', { method: 'GET' });
  },

  async fetchBusinessWorkshopsManage(businessIdOrSlug: string): Promise<{
    ok: boolean;
    mode: 'mock' | 'real';
    workshops: BusinessWorkshopItem[];
    registrations: WorkshopRegistrationItem[];
  }> {
    return requestJson(
      `/api/v1/businesses/${encodeURIComponent(businessIdOrSlug)}/workshops-manage`,
      { method: 'GET' }
    );
  },

  async upsertWorkshop(
    payload: Partial<BusinessWorkshopItem> & { businessId: string; title: string }
  ): Promise<{
    ok: boolean;
    mode: 'mock' | 'real';
    item: BusinessWorkshopItem;
  }> {
    if (payload.id) {
      return requestJson(`/api/v1/workshops/${encodeURIComponent(payload.id)}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
    }
    return requestJson('/api/v1/workshops', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async deleteWorkshop(workshopId: string): Promise<{
    ok: boolean;
    mode: 'mock' | 'real';
    deleted: boolean;
  }> {
    return requestJson(`/api/v1/workshops/${encodeURIComponent(workshopId)}`, {
      method: 'DELETE',
    });
  },

  async registerFreeWorkshop(
    workshopId: string,
    payload: { attendeeName: string; attendeePhone: string; note?: string }
  ): Promise<{
    ok: boolean;
    mode: 'mock' | 'real';
    registration: WorkshopRegistrationItem;
    alreadyRegistered?: boolean;
  }> {
    return requestJson(
      `/api/v1/workshops/${encodeURIComponent(workshopId)}/register-free`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },

  async verifyWorkshopClassroomAccess(
    registrationId: string,
    payload?: { deviceToken?: string; deviceLabel?: string }
  ): Promise<{
    ok: boolean;
    mode: 'mock' | 'real';
    registration: WorkshopRegistrationItem;
    workshop: BusinessWorkshopItem;
    deviceLockedOut: boolean;
    isBusinessActor: boolean;
  }> {
    return requestJson(
      `/api/v1/workshops/registrations/${encodeURIComponent(registrationId)}/classroom-access`,
      {
        method: 'POST',
        body: JSON.stringify(payload || {}),
      }
    );
  },

  async toggleWorkshopStudentProgress(
    registrationId: string,
    kind: 'LESSON' | 'TOOL',
    targetId: string
  ): Promise<{
    ok: boolean;
    mode: 'mock' | 'real';
    registration: WorkshopRegistrationItem;
  }> {
    return requestJson(
      `/api/v1/workshops/registrations/${encodeURIComponent(registrationId)}/progress`,
      {
        method: 'POST',
        body: JSON.stringify({ kind, targetId }),
      }
    );
  },

  async submitWorkshopHomework(
    registrationId: string,
    payload: {
      lessonId?: string;
      lessonTitle?: string;
      note: string;
      imageUrl?: string;
    }
  ): Promise<{
    ok: boolean;
    mode: 'mock' | 'real';
    registration: WorkshopRegistrationItem;
  }> {
    return requestJson(
      `/api/v1/workshops/registrations/${encodeURIComponent(registrationId)}/homework`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },

  async reviewWorkshopHomework(
    registrationId: string,
    homeworkId: string,
    payload: { status: 'APPROVED' | 'NEEDS_REVISION'; feedback?: string }
  ): Promise<{
    ok: boolean;
    mode: 'mock' | 'real';
    registration: WorkshopRegistrationItem;
  }> {
    return requestJson(
      `/api/v1/workshops/registrations/${encodeURIComponent(registrationId)}/homework/${encodeURIComponent(homeworkId)}/review`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },

  async updateWorkshopRegistrationAdmin(
    registrationId: string,
    payload: {
      manualAccessOverride?: boolean;
      resetDeviceLock?: boolean;
      spotPlayerLicenseKey?: string;
      attended?: boolean;
      markInstallmentPaidNumber?: number;
    }
  ): Promise<{
    ok: boolean;
    mode: 'mock' | 'real';
    registration: WorkshopRegistrationItem;
  }> {
    return requestJson(
      `/api/v1/workshops/registrations/${encodeURIComponent(registrationId)}/admin-update`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },

  async sendWorkshopInstallmentReminderSms(registrationId: string): Promise<{
    ok: boolean;
    mode: 'mock' | 'real';
    sent: boolean;
    smsGatewayDisabled?: boolean;
    message?: string;
    registration?: WorkshopRegistrationItem;
  }> {
    return requestJson(
      `/api/v1/workshops/registrations/${encodeURIComponent(registrationId)}/remind-installment`,
      {
        method: 'POST',
      }
    );
  },

  async askWorkshopLessonQuestion(
    registrationId: string,
    payload: {
      lessonId: string;
      lessonTitle?: string;
      questionText: string;
    }
  ): Promise<{
    ok: boolean;
    mode: 'mock' | 'real';
    workshop: BusinessWorkshopItem;
  }> {
    return requestJson(
      `/api/v1/workshops/registrations/${encodeURIComponent(registrationId)}/questions`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },

  async answerWorkshopLessonQuestion(
    workshopId: string,
    questionId: string,
    payload: { answerText: string }
  ): Promise<{
    ok: boolean;
    mode: 'mock' | 'real';
    workshop: BusinessWorkshopItem;
  }> {
    return requestJson(
      `/api/v1/workshops/${encodeURIComponent(workshopId)}/questions/${encodeURIComponent(questionId)}/answer`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },
};

export interface BeautyHubDataService {
  getBusinesses(): Promise<BusinessItem[]>;
  getBusinessBySlug(slug: string): Promise<BusinessItem | undefined>;
  getServicesByBusinessId(businessId: string): Promise<ServiceItem[]>;
  getSpecialistsByBusinessId(businessId: string): Promise<SpecialistItem[]>;
  getSpecialistBySlug(slug: string): Promise<SpecialistItem | undefined>;
  getAppointments(): Promise<AppointmentItem[]>;
  getCategories(): Promise<CategoryItem[]>;
  getSubscriptionPlans(): Promise<SubscriptionPlanItem[]>;
}

export const mockDataService: BeautyHubDataService = {
  async getBusinesses() {
    return SAMPLE_BUSINESSES;
  },
  async getBusinessBySlug(slug: string) {
    return SAMPLE_BUSINESSES.find((b) => b.slug === slug);
  },
  async getServicesByBusinessId(businessId: string) {
    return SAMPLE_SERVICES.filter((s) => s.businessId === businessId);
  },
  async getSpecialistsByBusinessId(businessId: string) {
    return SAMPLE_SPECIALISTS.filter((sp) => sp.businessId === businessId);
  },
  async getSpecialistBySlug(slug: string) {
    return SAMPLE_SPECIALISTS.find((sp) => sp.slug === slug);
  },
  async getAppointments() {
    return SAMPLE_APPOINTMENTS;
  },
  async getCategories() {
    return SAMPLE_CATEGORIES;
  },
  async getSubscriptionPlans() {
    return SAMPLE_SUBSCRIPTION_PLANS;
  },
};
