export interface LandingRedirectAuthUser {
  sessionId?: string | null;
  userId?: string | null;
  phone?: string | null;
  roles?: string[] | null;
  isPlatformAdmin?: boolean;
  businessMemberships?: ReadonlyArray<unknown> | null;
}

export interface LandingOnboardingProgressLike {
  phase: 'REGISTER' | 'ONBOARDING' | 'COMPLETED';
  registerStep?: 'PHONE' | 'OTP' | 'INTRO' | string;
  wizardStage?: string;
  phone?: string;
  updatedAtMs?: number;
}

export interface LandingCustomerAuthDraftLike {
  step: 'PHONE' | 'PROFILE' | 'OTP' | 'AVATAR' | string;
  phoneInput?: string;
  normalizedPhone?: string;
  updatedAtMs?: number;
}

export interface ResolveHomeLandingRedirectInput {
  pathname: string;
  search?: string;
  authUser: LandingRedirectAuthUser | null;
  ownedBusinessId?: string | null;
  isLoadingInitialData?: boolean;
  onboardingProgress?: LandingOnboardingProgressLike | null;
  customerAuthDraft?: LandingCustomerAuthDraftLike | null;
  ownedBusinessIsCompleted?: boolean | null;
}

export interface LandingPanelShortcut {
  to: string;
  label: string;
  roleKind: 'BUSINESS' | 'ADMIN' | 'CUSTOMER';
}

export const PREVIEW_AUTO_DEMO_SESSION_ID = 'sess-preview-admin';
export const PREVIEW_AUTO_DEMO_USER_ID = 'usr-preview-admin';

/**
 * In AI Studio preview mode (mock fallback without an explicit login),
 * the context seeds a synthetic demo admin session (`sess-preview-admin`) so
 * preview shortcuts to `/app` and `/admin` work seamlessly.
 * That synthetic preview session must NOT auto-redirect `/` away from the
 * marketing landing page — only real/explicit user logins (or active drafts) trigger smart redirect.
 */
export function isAutoPreviewDemoUser(
  authUser: LandingRedirectAuthUser | null
): boolean {
  if (!authUser) {
    return false;
  }
  return (
    authUser.sessionId === PREVIEW_AUTO_DEMO_SESSION_ID ||
    authUser.userId === PREVIEW_AUTO_DEMO_USER_ID
  );
}

export function isExplicitLandingBypass(
  pathname: string,
  search = ''
): boolean {
  const cleanPath = (pathname || '/').replace(/\/+$/, '') || '/';
  if (cleanPath === '/intro') {
    return true;
  }
  const normalizedSearch = search.startsWith('?') ? search.slice(1) : search;
  if (!normalizedSearch) {
    return false;
  }
  const params = new URLSearchParams(normalizedSearch);
  const landingParam = (params.get('landing') || '').trim().toLowerCase();
  const viewParam = (params.get('view') || '').trim().toLowerCase();
  return (
    landingParam === '1' ||
    landingParam === 'true' ||
    viewParam === 'landing'
  );
}

/**
 * مسیرهای عمومی و معرفی که برای بازدیدکننده مهمان نیازی به دریافت پایگاه‌داده کامل (/api/v1/bootstrap) در لحظه اول ندارند.
 */
export function isLightweightMarketingRoute(pathname: string): boolean {
  const clean = (pathname || '/').replace(/\/+$/, '') || '/';
  return (
    clean === '/' ||
    clean === '/intro' ||
    clean === '/pricing' ||
    clean === '/about' ||
    clean === '/help' ||
    clean === '/blog' ||
    clean.startsWith('/blog/') ||
    clean === '/guides' ||
    clean.startsWith('/guides/') ||
    clean === '/3d-icons'
  );
}

export function isBusinessAccountUser(
  authUser: LandingRedirectAuthUser | null,
  ownedBusinessId?: string | null
): boolean {
  if (!authUser || isAutoPreviewDemoUser(authUser)) {
    return false;
  }
  if (ownedBusinessId && ownedBusinessId.trim().length > 0) {
    return true;
  }
  const roles = Array.isArray(authUser.roles) ? authUser.roles : [];
  if (roles.includes('BUSINESS_OWNER') || roles.includes('STAFF')) {
    return true;
  }
  return (
    Array.isArray(authUser.businessMemberships) &&
    authUser.businessMemberships.length > 0
  );
}

export function resolveLandingPanelShortcut(
  authUser: LandingRedirectAuthUser | null,
  ownedBusinessId?: string | null
): LandingPanelShortcut | null {
  if (!authUser || isAutoPreviewDemoUser(authUser)) {
    return null;
  }
  if (isBusinessAccountUser(authUser, ownedBusinessId)) {
    return {
      to: '/app',
      label: 'ورود به پیشخوان',
      roleKind: 'BUSINESS',
    };
  }
  if (authUser.isPlatformAdmin) {
    return {
      to: '/admin',
      label: 'پنل مدیریت',
      roleKind: 'ADMIN',
    };
  }
  return {
    to: '/me',
    label: 'صفحه من',
    roleKind: 'CUSTOMER',
  };
}

/**
 * Returning-user smart redirect on `/`:
 * - Visiting `/intro` or `/?landing=1` explicitly bypasses redirect so anyone can view the intro page freely.
 * - While initial bootstrap data is loading, wait before redirecting.
 * - Logged-in business owner / staff:
 *   - If their owned business has not finished onboarding -> `/business/onboarding`.
 *   - Otherwise -> `/app`.
 * - Logged-in platform admin (without business) -> `/admin`.
 * - Logged-in regular customer -> `/me` (never hijacked by stale business registration drafts).
 * - Guest, unregistered, logged-out, or synthetic AI Studio preview user:
 *   - ALWAYS stays on the intro landing page (`null`), even if stale registration drafts exist in localStorage.
 *   - Registration or login only starts when the user explicitly clicks a CTA.
 */
export function resolveHomeLandingRedirect(
  input: ResolveHomeLandingRedirectInput
): string | null {
  const {
    pathname,
    search = '',
    authUser,
    ownedBusinessId = null,
    isLoadingInitialData = false,
    ownedBusinessIsCompleted = null,
  } = input;

  const cleanPath = (pathname || '/').replace(/\/+$/, '') || '/';
  if (cleanPath !== '/') {
    return null;
  }
  if (isExplicitLandingBypass(cleanPath, search)) {
    return null;
  }
  if (isLoadingInitialData) {
    return null;
  }

  if (authUser && !isAutoPreviewDemoUser(authUser)) {
    if (isBusinessAccountUser(authUser, ownedBusinessId)) {
      if (ownedBusinessIsCompleted === false) {
        return '/business/onboarding';
      }
      return '/app';
    }

    const shortcut = resolveLandingPanelShortcut(authUser, ownedBusinessId);
    return shortcut ? shortcut.to : null;
  }

  return null;
}

/**
 * تشخیص مسیرهایی از `/login` که باید کارت یکپارچه ورود (رمز عبور / OTP برای مدیر، کسب‌وکار و کاربران قبلی) نمایش دهند.
 */
export function shouldDelegateToUnifiedAuthCard(search: string): boolean {
  const normalizedSearch = search.startsWith('?') ? search.slice(1) : search;
  const params = new URLSearchParams(normalizedSearch);
  const roleParam = (params.get('role') || '').trim();
  const inviteHostParam = (params.get('inviteHost') || '').trim();
  const modeParam = (params.get('mode') || '').trim().toLowerCase();
  const rawRedirect = params.get('redirect') || '';
  const safeRedirectPath =
    rawRedirect.startsWith('/') && !rawRedirect.startsWith('//')
      ? rawRedirect
      : '';

  return (
    roleParam === 'BUSINESS_OWNER' ||
    Boolean(inviteHostParam) ||
    modeParam === 'login' ||
    modeParam === 'register' ||
    safeRedirectPath.startsWith('/admin') ||
    safeRedirectPath.startsWith('/app')
  );
}

/**
 * تعیین مسیر مقصد پس از ورود موفق (با اولویت هدایت مدیر کل به `/admin` حتی اگر ریدایرکت عمومی `/app` ست شده باشد).
 */
export function resolvePostAuthDestination(params: {
  redirectTo?: string;
  isPlatformAdmin?: boolean;
  isBusinessOwner?: boolean;
  defaultFallback?: string;
}): string | undefined {
  const raw = params.redirectTo || '';
  const cleanRedirect =
    raw.startsWith('/') && !raw.startsWith('//') ? raw : '';

  if (params.isPlatformAdmin) {
    if (!cleanRedirect || cleanRedirect === '/app') {
      return '/admin';
    }
    return cleanRedirect;
  }

  if (cleanRedirect) {
    return cleanRedirect;
  }

  if (params.isBusinessOwner) {
    return '/app';
  }

  return params.defaultFallback;
}


