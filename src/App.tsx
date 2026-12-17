/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
  useParams,
} from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import {
  PrototypeDataProvider,
  usePrototypeData,
} from './context/PrototypeDataContext';
import { AppLayout } from './layouts/AppLayout';
import { NotFoundState } from './components/ui/StateViews';
import { AppUpdateBanner } from './components/ui/AppUpdateBanner';
import { RouteSeoManager } from './components/seo/RouteSeoManager';
import { isChunkLoadError, lazyWithRetry } from './utils/lazyWithRetry';
import {
  normalizeReferralCodeInput,
  savePendingReferralCodeToStorage,
} from './utils/referralEngine';
import {
  buildMinimalBusinessUrl,
  buildMinimalDiscoveryUrl,
} from './utils/customerPortalLogic';
import {
  doesBusinessBelongToUser,
  isBusinessOnboardingComplete,
} from './utils/businessResolution';
import {
  isAutoPreviewDemoUser,
  isLightweightMarketingRoute,
} from './utils/landingRedirectLogic';
import { isRegisteredCustomerUser } from './components/customer/GuestRegistrationGateModal';
import { HomePage } from './pages/public/HomePage';

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; isChunkError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, isChunkError: false };
  }

  static getDerivedStateFromError(error: unknown) {
    return {
      hasError: true,
      isChunkError: isChunkLoadError(error),
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen flex items-center justify-center bg-[#F8FAFC] p-4"
        >
          <div className="max-w-md w-full rounded-3xl bg-white border border-[#E6E0F5] p-6 text-center space-y-4 shadow-sm">
            <h1 className="text-base font-black text-[#1E1433]">
              {this.state.isChunkError
                ? 'نسخه جدیدی از صفحه آماده شده است'
                : 'خطا در بارگذاری صفحه'}
            </h1>
            <p className="text-xs text-[#6E5C8A] leading-relaxed">
              لطفاً صفحه را مجدداً بارگذاری کنید تا آخرین نسخه بدون خطا نمایش داده شود.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-full bg-[#0057FF] hover:bg-[#0046CC] text-white text-xs font-extrabold cursor-pointer transition-colors"
            >
              بارگذاری مجدد صفحه
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const PricingPage = lazyWithRetry(() =>
  import('./pages/public/PublicPages').then((m) => ({
    default: m.PricingPage,
  }))
);
const AboutPage = lazyWithRetry(() =>
  import('./pages/public/PublicPages').then((m) => ({
    default: m.AboutPage,
  }))
);
const HelpPage = lazyWithRetry(() =>
  import('./pages/public/PublicPages').then((m) => ({
    default: m.HelpPage,
  }))
);
const GuidesIndexPage = lazyWithRetry(() =>
  import('./pages/public/GuidesPages').then((m) => ({
    default: m.GuidesIndexPage,
  }))
);
const GuideDetailPage = lazyWithRetry(() =>
  import('./pages/public/GuidesPages').then((m) => ({
    default: m.GuideDetailPage,
  }))
);
const BlogIndexPage = lazyWithRetry(() =>
  import('./pages/public/BlogPages').then((m) => ({
    default: m.BlogIndexPage,
  }))
);
const BlogArticlePage = lazyWithRetry(() =>
  import('./pages/public/BlogPages').then((m) => ({
    default: m.BlogArticlePage,
  }))
);
const Icons3DShowcasePage = lazyWithRetry(() =>
  import('./pages/public/Icons3DShowcasePage').then((m) => ({
    default: m.Icons3DShowcasePage,
  }))
);

const BookingConfirmPage = lazyWithRetry(() =>
  import('./pages/customer/CustomerPages').then((m) => ({
    default: m.BookingConfirmPage,
  }))
);
const BookingResultPage = lazyWithRetry(() =>
  import('./pages/customer/CustomerPages').then((m) => ({
    default: m.BookingResultPage,
  }))
);
const CustomerAppointmentsPage = lazyWithRetry(() =>
  import('./pages/customer/CustomerMinimalPortalPages').then((m) => ({
    default: m.CustomerMinimalBookingsPage,
  }))
);
const CustomerFavoritesPage = lazyWithRetry(() =>
  import('./pages/customer/CustomerAccountSubPages').then((m) => ({
    default: m.CustomerMinimalFavoritesPage,
  }))
);
const CustomerLoginPage = lazyWithRetry(() =>
  import('./pages/customer/CustomerAuthFlowPage').then((m) => ({
    default: m.CustomerAuthFlowPage,
  }))
);
const CustomerOverviewPage = lazyWithRetry(() =>
  import('./pages/customer/CustomerMinimalPortalPages').then((m) => ({
    default: m.CustomerMinimalDashboardPage,
  }))
);
const CustomerProfilePage = lazyWithRetry(() =>
  import('./pages/customer/CustomerAccountSubPages').then((m) => ({
    default: m.CustomerMinimalAccountHubPage,
  }))
);
const CustomerProfileEditPage = lazyWithRetry(() =>
  import('./pages/customer/CustomerAccountSubPages').then((m) => ({
    default: m.CustomerMinimalProfileEditPage,
  }))
);
const CustomerWalletPage = lazyWithRetry(() =>
  import('./pages/customer/CustomerAccountSubPages').then((m) => ({
    default: m.CustomerMinimalWalletPage,
  }))
);
const CustomerTransactionsPage = lazyWithRetry(() =>
  import('./pages/customer/CustomerAccountSubPages').then((m) => ({
    default: m.CustomerMinimalTransactionsPage,
  }))
);
const CustomerReferralPage = lazyWithRetry(() =>
  import('./pages/customer/CustomerAccountSubPages').then((m) => ({
    default: m.CustomerMinimalReferralPage,
  }))
);
const CustomerRewardsPage = lazyWithRetry(() =>
  import('./pages/customer/CustomerAccountSubPages').then((m) => ({
    default: m.CustomerMinimalRewardsPage,
  }))
);
const CustomerHelpPage = lazyWithRetry(() =>
  import('./pages/customer/CustomerAccountSubPages').then((m) => ({
    default: m.CustomerMinimalHelpPage,
  }))
);
const CustomerMinimalBookingPage = lazyWithRetry(() =>
  import('./pages/customer/CustomerMinimalBookingFlowPage').then((m) => ({
    default: m.CustomerMinimalBookingFlowPage,
  }))
);
const FlashSlotOfferLandingPage = lazyWithRetry(() =>
  import('./pages/public/FlashSlotOfferLandingPage').then((m) => ({
    default: m.FlashSlotOfferLandingPage,
  }))
);

const BusinessRegisterPage = lazyWithRetry(() =>
  import('./pages/business-onboarding/BusinessOnboardingPages').then((m) => ({
    default: m.BusinessRegisterPage,
  }))
);
const BusinessOnboardingStepPage = lazyWithRetry(() =>
  import('./pages/business-onboarding/BusinessOnboardingPages').then((m) => ({
    default: m.BusinessOnboardingStepPage,
  }))
);
const BusinessPreviewStepPage = lazyWithRetry(() =>
  import('./pages/business-onboarding/BusinessOnboardingPages').then((m) => ({
    default: m.BusinessPreviewStepPage,
  }))
);
const BusinessVerificationStepPage = lazyWithRetry(() =>
  import('./pages/business-onboarding/BusinessOnboardingPages').then((m) => ({
    default: m.BusinessVerificationStepPage,
  }))
);
const BusinessReadyStepPage = lazyWithRetry(() =>
  import('./pages/business-onboarding/BusinessOnboardingPages').then((m) => ({
    default: m.BusinessReadyStepPage,
  }))
);

const BusinessDashboardPage = lazyWithRetry(() =>
  import('./pages/business-panel/BusinessPanelPages').then((m) => ({
    default: m.BusinessDashboardPage,
  }))
);
const BusinessCalendarPage = lazyWithRetry(() =>
  import('./pages/business-panel/BusinessPanelPages').then((m) => ({
    default: m.BusinessCalendarPage,
  }))
);
const BusinessAppointmentsPage = lazyWithRetry(() =>
  import('./pages/business-panel/BusinessPanelPages').then((m) => ({
    default: m.BusinessAppointmentsPage,
  }))
);
const BusinessServicesPage = lazyWithRetry(() =>
  import('./pages/business-panel/BusinessPanelPages').then((m) => ({
    default: m.BusinessServicesPage,
  }))
);
const BusinessStaffPage = lazyWithRetry(() =>
  import('./pages/business-panel/BusinessPanelPages').then((m) => ({
    default: m.BusinessStaffPage,
  }))
);
const BusinessCustomersPage = lazyWithRetry(() =>
  import('./pages/business-panel/BusinessPanelPages').then((m) => ({
    default: m.BusinessCustomersPage,
  }))
);
const BusinessGalleryPage = lazyWithRetry(() =>
  import('./pages/business-panel/BusinessPanelPages').then((m) => ({
    default: m.BusinessGalleryPage,
  }))
);
const BusinessProfileEditPage = lazyWithRetry(() =>
  import('./pages/business-panel/BusinessPanelPages').then((m) => ({
    default: m.BusinessProfileEditPage,
  }))
);
const BusinessWorkingHoursPage = lazyWithRetry(() =>
  import('./pages/business-panel/BusinessPanelPages').then((m) => ({
    default: m.BusinessWorkingHoursPage,
  }))
);
const BusinessMarketingPage = lazyWithRetry(() =>
  import('./pages/business-panel/BusinessPanelPages').then((m) => ({
    default: m.BusinessMarketingPage,
  }))
);
const BusinessAnalyticsPage = lazyWithRetry(() =>
  import('./pages/business-panel/BusinessPanelPages').then((m) => ({
    default: m.BusinessAnalyticsPage,
  }))
);
const BusinessSubscriptionPage = lazyWithRetry(() =>
  import('./pages/business-panel/BusinessPanelPages').then((m) => ({
    default: m.BusinessSubscriptionPage,
  }))
);
const BusinessSettingsPage = lazyWithRetry(() =>
  import('./pages/business-panel/BusinessPanelPages').then((m) => ({
    default: m.BusinessSettingsPage,
  }))
);
const BusinessSettingsHubPage = lazyWithRetry(() =>
  import('./components/business/BusinessSettingsHubPage').then((m) => ({
    default: m.BusinessSettingsHubPage,
  }))
);
const BusinessWorkshopsPage = lazyWithRetry(() =>
  import('./components/business/BusinessWorkshopsPage').then((m) => ({
    default: m.BusinessWorkshopsPage,
  }))
);
const BusinessTimeBlockerPage = lazyWithRetry(() =>
  import('./components/business/BusinessTimeBlockerPage').then((m) => ({
    default: m.BusinessTimeBlockerPage,
  }))
);
const BusinessStoryMakerPage = lazyWithRetry(() =>
  import('./components/business/BusinessStoryMakerPage').then((m) => ({
    default: m.BusinessStoryMakerPage,
  }))
);

const AdminDashboardPage = lazyWithRetry(() =>
  import('./pages/admin/AdminPages').then((m) => ({
    default: m.AdminDashboardPage,
  }))
);
const AdminBusinessesPage = lazyWithRetry(() =>
  import('./pages/admin/AdminPages').then((m) => ({
    default: m.AdminBusinessesPage,
  }))
);
const AdminUsersPage = lazyWithRetry(() =>
  import('./pages/admin/AdminUsersCategoriesSupportPages').then((m) => ({
    default: m.AdminUsersPage,
  }))
);
const AdminCategoriesPage = lazyWithRetry(() =>
  import('./pages/admin/AdminUsersCategoriesSupportPages').then((m) => ({
    default: m.AdminCategoriesPage,
  }))
);
const AdminSubscriptionsPage = lazyWithRetry(() =>
  import('./pages/admin/AdminFinanceGrowthSettingsPages').then((m) => ({
    default: m.AdminSubscriptionsPage,
  }))
);
const AdminPaymentsPage = lazyWithRetry(() =>
  import('./pages/admin/AdminFinanceGrowthSettingsPages').then((m) => ({
    default: m.AdminPaymentsPage,
  }))
);
const AdminReportsPage = lazyWithRetry(() =>
  import('./pages/admin/AdminFinanceGrowthSettingsPages').then((m) => ({
    default: m.AdminReportsPage,
  }))
);
const AdminSupportPage = lazyWithRetry(() =>
  import('./pages/admin/AdminUsersCategoriesSupportPages').then((m) => ({
    default: m.AdminSupportPage,
  }))
);
const AdminSettingsPage = lazyWithRetry(() =>
  import('./pages/admin/AdminFinanceGrowthSettingsPages').then((m) => ({
    default: m.AdminSettingsPage,
  }))
);

const NotFoundRouteWrapper: React.FC = () => {
  const location = useLocation();
  return <NotFoundState attemptedPath={location.pathname} />;
};

/**
 * ریدایرکت خودکار مسیرهای جست‌وجو و دسته‌بندی قدیمی (/search، /categories) به ظاهر مینیمال جدید (/me)
 */
const LegacySearchRedirect: React.FC = () => {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const category = params.get('category') || params.get('cat');
  const query = params.get('q');
  const target = buildMinimalDiscoveryUrl({ category, query });
  return <Navigate to={target} replace />;
};

/**
 * ریدایرکت خودکار مسیرهای قدیمی سالن، متخصص و رزرو (/salon/:slug، /pro/:slug، /t/:slug، /booking/:slug) به /me/book/:slug
 */
const LegacyBusinessRedirect: React.FC = () => {
  const { slug, businessSlug } = useParams<{
    slug?: string;
    businessSlug?: string;
  }>();
  const location = useLocation();
  const targetSlug = (slug || businessSlug || '').trim();
  if (!targetSlug) {
    return <Navigate to="/me?cat=all" replace />;
  }
  const basePath = buildMinimalBusinessUrl(targetSlug);
  return <Navigate to={`${basePath}${location.search || ''}`} replace />;
};

/**
 * ریدایرکت لینک کوتاه اختصاصی (/:slug) فقط در صورت تطابق با یک کسب‌وکار واقعی
 */
const LegacySlugRedirect: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const location = useLocation();
  const { businesses, isLoadingInitialData } = usePrototypeData();
  const cleanSlug = (slug || '').trim();

  if (isLoadingInitialData && businesses.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F8FC] dark:bg-[#070D1F]">
        <div className="w-7 h-7 rounded-full border-2 border-[#061138]/15 border-t-[#0057FF] animate-spin" />
      </div>
    );
  }

  const matched = businesses.find(
    (b) => b.slug === cleanSlug || b.id === cleanSlug
  );
  if (matched) {
    return (
      <Navigate
        to={`${buildMinimalBusinessUrl(matched.slug || matched.id)}${location.search || ''}`}
        replace
      />
    );
  }

  return <NotFoundState attemptedPath={location.pathname} />;
};

/**
 * گارد صفحات شخصی و پیشخوان حساب مشتری (/me/appointments، /me/profile، /me/wallet و ...):
 * - مشاهده دسته‌بندی‌ها و سالن‌ها (/me و /me/book/:slug) برای مهمان آزاد است،
 * - اما ورود به صفحات حساب کاربری و پیشخوان شخصی بدون ثبت‌نام کامل مجاز نیست.
 */
const RequireRegisteredCustomer: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const location = useLocation();
  const { authUser, isLoadingInitialData, isLoggingOut } = usePrototypeData();

  if (isLoggingOut) {
    return null;
  }

  if (isLoadingInitialData) {
    return (
      <div
        role="status"
        className="min-h-screen flex items-center justify-center bg-[#F6F8FC] dark:bg-[#070D1F]"
      >
        <div className="w-7 h-7 rounded-full border-2 border-[#061138]/15 border-t-[#0057FF] animate-spin" />
      </div>
    );
  }

  if (!isRegisteredCustomerUser(authUser)) {
    const redirectTarget = `${location.pathname}${location.search || ''}`;
    return (
      <Navigate
        to={`/login?redirect=${encodeURIComponent(redirectTarget)}`}
        replace
      />
    );
  }

  return <>{children}</>;
};

const ReferralCaptureRedirect: React.FC = () => {
  const { code } = useParams<{ code: string }>();
  const normalized = normalizeReferralCodeInput(code);
  React.useEffect(() => {
    if (normalized) {
      savePendingReferralCodeToStorage(normalized);
    }
  }, [normalized]);
  const target = normalized
    ? `/business/register?ref=${encodeURIComponent(normalized)}`
    : '/business/register';
  return <Navigate to={target} replace />;
};

/**
 * گارد سخت‌گیرانه پنل کسب‌وکار (/app/*):
 * - کاربر مهمان -> هدایت به صفحه ورود
 * - مشتری عادی بدون کسب‌وکار -> هدایت به صفحه مشتری (/me)
 * - صاحب کسب‌وکار با ثبت‌نام نیمه‌کاره -> هدایت اجباری به /business/onboarding تا تکمیل کامل
 * - هر کاربر فقط به کسب‌وکار متعلق به خودش دسترسی دارد
 */
const RequireBusinessOwner: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const location = useLocation();
  const {
    authUser,
    isLoadingInitialData,
    isLoggingOut,
    dataMode,
    currentBusiness,
    businesses,
  } = usePrototypeData();

  if (isLoggingOut) {
    return null;
  }

  const hasCachedBusinessContext = Boolean(
    authUser &&
      (Boolean(authUser.isPlatformAdmin && authUser.roles.includes('PLATFORM_ADMIN')) ||
        Boolean(currentBusiness && doesBusinessBelongToUser(currentBusiness, authUser)) ||
        businesses.some((b) => doesBusinessBelongToUser(b, authUser)))
  );

  if (isLoadingInitialData && !hasCachedBusinessContext) {
    return (
      <div
        role="status"
        aria-label="در حال آماده‌سازی پیشخوان"
        className="w-full max-w-5xl mx-auto p-4 sm:p-6 space-y-4 animate-pulse"
      >
        <div className="h-9 w-48 rounded-2xl bg-[#E8EEF6]" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="h-24 rounded-2xl bg-[#F1F5F9]" />
          <div className="h-24 rounded-2xl bg-[#F1F5F9]" />
          <div className="h-24 rounded-2xl bg-[#F1F5F9]" />
          <div className="h-24 rounded-2xl bg-[#F1F5F9]" />
        </div>
        <div className="h-44 rounded-3xl bg-[#F1F5F9]" />
      </div>
    );
  }

  if (dataMode === 'mock' && isAutoPreviewDemoUser(authUser)) {
    return <>{children}</>;
  }

  if (!authUser) {
    const redirectTarget = `${location.pathname}${location.search || ''}`;
    return (
      <Navigate
        to={`/login?redirect=${encodeURIComponent(redirectTarget)}`}
        replace
      />
    );
  }

  const isSuperAdmin =
    Boolean(authUser.isPlatformAdmin) &&
    authUser.roles.includes('PLATFORM_ADMIN');

  if (isSuperAdmin) {
    return <>{children}</>;
  }

  const ownsRealBusiness =
    Boolean(currentBusiness && doesBusinessBelongToUser(currentBusiness, authUser)) ||
    businesses.some((b) => doesBusinessBelongToUser(b, authUser));

  const hasBusinessRole =
    authUser.roles.includes('BUSINESS_OWNER') ||
    (authUser.businessMemberships || []).length > 0;

  if (!ownsRealBusiness && !hasBusinessRole) {
    return <Navigate to="/me" replace />;
  }

  const isCompleted =
    isBusinessOnboardingComplete(currentBusiness) ||
    businesses.some(
      (b) =>
        doesBusinessBelongToUser(b, authUser) &&
        isBusinessOnboardingComplete(b)
    );
  const isStaffMemberOnly =
    (authUser.businessMemberships || []).length > 0 &&
    !authUser.roles.includes('BUSINESS_OWNER');

  if (!isStaffMemberOnly && !isCompleted) {
    return <Navigate to="/business/onboarding" replace />;
  }

  return <>{children}</>;
};

const RequirePlatformAdmin: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const location = useLocation();
  const { authUser, isLoadingInitialData, isLoggingOut, dataMode } = usePrototypeData();

  if (isLoggingOut) {
    return null;
  }

  if (dataMode === 'mock') {
    return <>{children}</>;
  }

  const hasCachedAdminSession = Boolean(
    authUser &&
      authUser.isPlatformAdmin &&
      authUser.roles.includes('PLATFORM_ADMIN')
  );

  if (isLoadingInitialData && !hasCachedAdminSession) {
    return (
      <div
        role="status"
        aria-label="در حال آماده‌سازی پنل مدیریت"
        className="w-full max-w-5xl mx-auto p-4 sm:p-6 space-y-4 animate-pulse"
      >
        <div className="h-9 w-56 rounded-2xl bg-[#E8EEF6]" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="h-24 rounded-2xl bg-[#F1F5F9]" />
          <div className="h-24 rounded-2xl bg-[#F1F5F9]" />
          <div className="h-24 rounded-2xl bg-[#F1F5F9]" />
          <div className="h-24 rounded-2xl bg-[#F1F5F9]" />
        </div>
        <div className="h-52 rounded-3xl bg-[#F1F5F9]" />
      </div>
    );
  }

  if (!authUser) {
    return (
      <Navigate
        to={`/login?redirect=${encodeURIComponent(location.pathname)}`}
        replace
      />
    );
  }

  if (
    !authUser.isPlatformAdmin ||
    !authUser.roles.includes('PLATFORM_ADMIN')
  ) {
    return (
      <div
        role="alert"
        className="max-w-lg mx-auto my-12 p-8 rounded-3xl bg-white border border-[#E6E0F5] text-center space-y-4 shadow-2xs"
      >
        <div className="w-12 h-12 rounded-2xl bg-[#EDE9FE] text-[#8B5CF6] mx-auto flex items-center justify-center">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h1 className="text-lg font-extrabold text-[#1E1B2E]">
          ۴۰۳ — عدم مجوز دسترسی (Forbidden)
        </h1>
        <p className="text-xs sm:text-sm text-[#6B6480] leading-relaxed">
          حساب کاربری شما دارای نقش مدیر کل سامانه (PLATFORM_ADMIN) نیست و مجوز
          دسترسی به کنسول مدیریت کلان را ندارد.
        </p>
        <div className="pt-2">
          <Link
            to="/"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-full bg-[#8B5CF6] text-white text-xs font-semibold hover:bg-[#7C3AED] transition-colors"
          >
            بازگشت به صفحه اصلی
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};

const RouteDataHydrator: React.FC = () => {
  const location = useLocation();
  const { ensureFullDataHydrated } = usePrototypeData();
  const hydrateRef = React.useRef(ensureFullDataHydrated);
  hydrateRef.current = ensureFullDataHydrated;

  React.useEffect(() => {
    if (!isLightweightMarketingRoute(location.pathname)) {
      void hydrateRef.current();
    }
  }, [location.pathname]);

  return null;
};

export default function App() {
  return (
    <AppErrorBoundary>
      <PrototypeDataProvider>
        <BrowserRouter>
          <RouteDataHydrator />
          <RouteSeoManager />
          <AppLayout>
          <React.Suspense
            fallback={
              <div
                role="status"
                aria-label="در حال آماده‌سازی صفحه"
                className="w-full min-h-[40vh]"
              >
                <div className="h-1 w-full bg-[#E0ECFF] overflow-hidden">
                  <div className="h-full w-1/2 bg-[#0057FF] animate-pulse rounded-full" />
                </div>
              </div>
            }
          >
            <Routes>
              {/* ۱. محیط عمومی */}
              <Route path="/" element={<HomePage />} />
              <Route path="/intro" element={<HomePage />} />
              {/* انتقال خودکار آدرس‌های قدیمی جست‌وجو و دسته‌بندی به ظاهر مینیمال جدید */}
              <Route path="/search" element={<LegacySearchRedirect />} />
              <Route path="/categories" element={<Navigate to="/me" replace />} />
              <Route path="/pricing" element={<PricingPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/help" element={<HelpPage />} />
              <Route path="/blog" element={<BlogIndexPage />} />
              <Route path="/blog/:slug" element={<BlogArticlePage />} />
              <Route path="/guides" element={<GuidesIndexPage />} />
              <Route path="/guides/:slug" element={<GuideDetailPage />} />
              <Route path="/3d-icons" element={<Icons3DShowcasePage />} />

            {/* ۲. انتقال خودکار آدرس‌های قدیمی پروفایل کسب‌وکار به ظاهر جدید /me/book/:slug */}
            <Route path="/salon/:slug" element={<LegacyBusinessRedirect />} />
            <Route path="/pro/:slug" element={<LegacyBusinessRedirect />} />

            {/* ۳. محیط ثبت‌نام کسب‌وکار */}
            <Route path="/business/register" element={<BusinessRegisterPage />} />
            <Route
              path="/business/onboarding"
              element={<BusinessOnboardingStepPage />}
            />
            <Route
              path="/business/preview"
              element={<BusinessPreviewStepPage />}
            />
            <Route
              path="/business/verification"
              element={<BusinessVerificationStepPage />}
            />
            <Route path="/business/ready" element={<BusinessReadyStepPage />} />

            {/* ۴. پنل کسب‌وکار — محافظت‌شده با گارد مالکیت و تکمیل ثبت‌نام */}
            <Route
              path="/app"
              element={
                <RequireBusinessOwner>
                  <BusinessDashboardPage />
                </RequireBusinessOwner>
              }
            />
            <Route
              path="/app/calendar"
              element={
                <RequireBusinessOwner>
                  <BusinessCalendarPage />
                </RequireBusinessOwner>
              }
            />
            <Route
              path="/app/appointments"
              element={
                <RequireBusinessOwner>
                  <BusinessAppointmentsPage />
                </RequireBusinessOwner>
              }
            />
            <Route
              path="/app/services"
              element={
                <RequireBusinessOwner>
                  <BusinessServicesPage />
                </RequireBusinessOwner>
              }
            />
            <Route
              path="/app/staff"
              element={
                <RequireBusinessOwner>
                  <BusinessStaffPage />
                </RequireBusinessOwner>
              }
            />
            <Route
              path="/app/customers"
              element={
                <RequireBusinessOwner>
                  <BusinessCustomersPage />
                </RequireBusinessOwner>
              }
            />
            <Route
              path="/app/gallery"
              element={
                <RequireBusinessOwner>
                  <BusinessGalleryPage />
                </RequireBusinessOwner>
              }
            />
            <Route
              path="/app/profile"
              element={
                <RequireBusinessOwner>
                  <BusinessProfileEditPage />
                </RequireBusinessOwner>
              }
            />
            <Route
              path="/app/working-hours"
              element={
                <RequireBusinessOwner>
                  <BusinessWorkingHoursPage />
                </RequireBusinessOwner>
              }
            />
            <Route
              path="/app/marketing"
              element={
                <RequireBusinessOwner>
                  <BusinessMarketingPage />
                </RequireBusinessOwner>
              }
            />
            <Route
              path="/app/discounts"
              element={
                <RequireBusinessOwner>
                  <BusinessMarketingPage forcedSection="DISCOUNTS" />
                </RequireBusinessOwner>
              }
            />
            <Route
              path="/app/sms"
              element={
                <RequireBusinessOwner>
                  <BusinessMarketingPage forcedSection="SMS" />
                </RequireBusinessOwner>
              }
            />
            <Route
              path="/app/campaigns"
              element={
                <RequireBusinessOwner>
                  <BusinessMarketingPage forcedSection="CAMPAIGNS" />
                </RequireBusinessOwner>
              }
            />
            <Route
              path="/app/sponsored"
              element={
                <RequireBusinessOwner>
                  <BusinessMarketingPage forcedSection="SPONSORED" />
                </RequireBusinessOwner>
              }
            />
            <Route
              path="/app/analytics"
              element={
                <RequireBusinessOwner>
                  <BusinessAnalyticsPage />
                </RequireBusinessOwner>
              }
            />
            <Route
              path="/app/subscription"
              element={
                <RequireBusinessOwner>
                  <BusinessSubscriptionPage />
                </RequireBusinessOwner>
              }
            />
            <Route
              path="/app/plans"
              element={<Navigate to="/app/subscription" replace />}
            />
            <Route
              path="/app/settings"
              element={
                <RequireBusinessOwner>
                  <BusinessSettingsPage />
                </RequireBusinessOwner>
              }
            />
            <Route
              path="/app/workshops"
              element={
                <RequireBusinessOwner>
                  <BusinessWorkshopsPage />
                </RequireBusinessOwner>
              }
            />
            <Route
              path="/app/time-blocker"
              element={
                <RequireBusinessOwner>
                  <BusinessTimeBlockerPage />
                </RequireBusinessOwner>
              }
            />
            <Route
              path="/app/story-maker"
              element={
                <RequireBusinessOwner>
                  <BusinessStoryMakerPage />
                </RequireBusinessOwner>
              }
            />
            <Route
              path="/app/more"
              element={
                <RequireBusinessOwner>
                  <BusinessSettingsHubPage />
                </RequireBusinessOwner>
              }
            />

            {/* ۵. محیط مشتری (ظاهر مینیمال جدید) */}
            <Route path="/login" element={<CustomerLoginPage />} />
            <Route path="/booking/confirm" element={<BookingConfirmPage />} />
            <Route path="/booking/result" element={<BookingResultPage />} />
            <Route
              path="/booking/:businessSlug"
              element={<LegacyBusinessRedirect />}
            />
            <Route path="/me" element={<CustomerOverviewPage />} />
            <Route
              path="/me/book/:businessSlug"
              element={<CustomerMinimalBookingPage />}
            />
            <Route
              path="/me/appointments"
              element={
                <RequireRegisteredCustomer>
                  <CustomerAppointmentsPage />
                </RequireRegisteredCustomer>
              }
            />
            <Route
              path="/me/favorites"
              element={
                <RequireRegisteredCustomer>
                  <CustomerFavoritesPage />
                </RequireRegisteredCustomer>
              }
            />
            <Route
              path="/me/profile"
              element={
                <RequireRegisteredCustomer>
                  <CustomerProfilePage />
                </RequireRegisteredCustomer>
              }
            />
            <Route
              path="/me/profile/edit"
              element={
                <RequireRegisteredCustomer>
                  <CustomerProfileEditPage />
                </RequireRegisteredCustomer>
              }
            />
            <Route
              path="/me/wallet"
              element={
                <RequireRegisteredCustomer>
                  <CustomerWalletPage />
                </RequireRegisteredCustomer>
              }
            />
            <Route
              path="/me/transactions"
              element={
                <RequireRegisteredCustomer>
                  <CustomerTransactionsPage />
                </RequireRegisteredCustomer>
              }
            />
            <Route
              path="/me/referral"
              element={
                <RequireRegisteredCustomer>
                  <CustomerReferralPage />
                </RequireRegisteredCustomer>
              }
            />
            <Route
              path="/me/rewards"
              element={
                <RequireRegisteredCustomer>
                  <CustomerRewardsPage />
                </RequireRegisteredCustomer>
              }
            />
            <Route path="/me/help" element={<CustomerHelpPage />} />

            {/* ۶. پنل مدیریت پلتفرم — محافظت‌شده با نشست سرور و نقش PLATFORM_ADMIN */}
            <Route
              path="/admin"
              element={
                <RequirePlatformAdmin>
                  <AdminDashboardPage />
                </RequirePlatformAdmin>
              }
            />
            <Route
              path="/admin/businesses"
              element={
                <RequirePlatformAdmin>
                  <AdminBusinessesPage />
                </RequirePlatformAdmin>
              }
            />
            <Route
              path="/admin/users"
              element={
                <RequirePlatformAdmin>
                  <AdminUsersPage />
                </RequirePlatformAdmin>
              }
            />
            <Route
              path="/admin/categories"
              element={
                <RequirePlatformAdmin>
                  <AdminCategoriesPage />
                </RequirePlatformAdmin>
              }
            />
            <Route
              path="/admin/subscriptions"
              element={
                <RequirePlatformAdmin>
                  <AdminSubscriptionsPage />
                </RequirePlatformAdmin>
              }
            />
            <Route
              path="/admin/payments"
              element={
                <RequirePlatformAdmin>
                  <AdminPaymentsPage />
                </RequirePlatformAdmin>
              }
            />
            <Route
              path="/admin/reports"
              element={
                <RequirePlatformAdmin>
                  <AdminReportsPage />
                </RequirePlatformAdmin>
              }
            />
            <Route
              path="/admin/support"
              element={
                <RequirePlatformAdmin>
                  <AdminSupportPage />
                </RequirePlatformAdmin>
              }
            />
            <Route
              path="/admin/settings"
              element={
                <RequirePlatformAdmin>
                  <AdminSettingsPage />
                </RequirePlatformAdmin>
              }
            />

            {/* مسیر لینک دعوت و کد معرف برای ثبت‌نام با تخفیف ۵۰٪ اولین پلن */}
            <Route path="/r/:code" element={<ReferralCaptureRedirect />} />

            {/* مسیر لینک اختصاصی پیشنهاد ساعت خالی با مهلت انقضا */}
            <Route path="/offer/:token" element={<FlashSlotOfferLandingPage />} />

            {/* مسیرهای کوتاه اختصاصی پروفایل کسب‌وکار با ریدایرکت خودکار به ظاهر جدید */}
            <Route path="/t/:slug" element={<LegacyBusinessRedirect />} />
            <Route path="/:slug" element={<LegacySlugRedirect />} />

              {/* صفحه ۴۰۴ یافت نشد */}
              <Route path="*" element={<NotFoundRouteWrapper />} />
            </Routes>
          </React.Suspense>
          </AppLayout>
          <AppUpdateBanner />
        </BrowserRouter>
      </PrototypeDataProvider>
    </AppErrorBoundary>
  );
}
