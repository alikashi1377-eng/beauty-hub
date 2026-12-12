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
import { HomePage } from './pages/public/HomePage';
import { NotFoundState } from './components/ui/StateViews';
import { AppUpdateBanner } from './components/ui/AppUpdateBanner';
import { RouteSeoManager } from './components/seo/RouteSeoManager';
import { isChunkLoadError, lazyWithRetry } from './utils/lazyWithRetry';
import {
  normalizeReferralCodeInput,
  savePendingReferralCodeToStorage,
} from './utils/referralEngine';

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

const SearchPage = lazyWithRetry(() =>
  import('./pages/public/PublicPages').then((m) => ({
    default: m.SearchPage,
  }))
);
const CategoriesPage = lazyWithRetry(() =>
  import('./pages/public/PublicPages').then((m) => ({
    default: m.CategoriesPage,
  }))
);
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
const Icons3DShowcasePage = lazyWithRetry(() =>
  import('./pages/public/Icons3DShowcasePage').then((m) => ({
    default: m.Icons3DShowcasePage,
  }))
);

const BusinessPublicProfileView = lazyWithRetry(() =>
  import('./pages/public/BusinessPublicPages').then((m) => ({
    default: m.BusinessPublicProfileView,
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
const BookingStepPage = lazyWithRetry(() =>
  import('./pages/customer/CustomerPages').then((m) => ({
    default: m.BookingStepPage,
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

const RequirePlatformAdmin: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const location = useLocation();
  const { authUser, isLoadingInitialData, dataMode } = usePrototypeData();

  if (dataMode === 'mock') {
    return <>{children}</>;
  }

  if (isLoadingInitialData) {
    return (
      <div
        role="status"
        className="max-w-md mx-auto my-16 p-8 rounded-3xl bg-white border border-[#E6E0F5] text-center space-y-3"
      >
        <p className="text-sm font-bold text-[#1E1B2E]">
          در حال بررسی اعتبار نشست و مجوز دسترسی...
        </p>
        <p className="text-xs text-[#6B6480]">لطفاً چند لحظه صبر کنید.</p>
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

export default function App() {
  return (
    <AppErrorBoundary>
      <PrototypeDataProvider>
        <BrowserRouter>
          <RouteSeoManager />
          <AppLayout>
          <React.Suspense
            fallback={
              <div className="py-12 text-center text-xs font-bold text-[#64748B]">
                در حال بارگذاری...
              </div>
            }
          >
            <Routes>
              {/* ۱. محیط عمومی */}
              <Route path="/" element={<HomePage />} />
              <Route path="/intro" element={<HomePage />} />
              <Route path="/search" element={<SearchPage />} />
              <Route path="/categories" element={<CategoriesPage />} />
              <Route path="/pricing" element={<PricingPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/help" element={<HelpPage />} />
              <Route path="/guides" element={<GuidesIndexPage />} />
              <Route path="/guides/:slug" element={<GuideDetailPage />} />
              <Route path="/3d-icons" element={<Icons3DShowcasePage />} />

            {/* ۲. صفحه عمومی کسب‌وکار */}
            <Route
              path="/salon/:slug"
              element={<BusinessPublicProfileView mode="salon" />}
            />
            <Route
              path="/pro/:slug"
              element={<BusinessPublicProfileView mode="pro" />}
            />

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

            {/* ۴. پنل کسب‌وکار */}
            <Route path="/app" element={<BusinessDashboardPage />} />
            <Route path="/app/calendar" element={<BusinessCalendarPage />} />
            <Route
              path="/app/appointments"
              element={<BusinessAppointmentsPage />}
            />
            <Route path="/app/services" element={<BusinessServicesPage />} />
            <Route path="/app/staff" element={<BusinessStaffPage />} />
            <Route path="/app/customers" element={<BusinessCustomersPage />} />
            <Route path="/app/gallery" element={<BusinessGalleryPage />} />
            <Route path="/app/profile" element={<BusinessProfileEditPage />} />
            <Route
              path="/app/working-hours"
              element={<BusinessWorkingHoursPage />}
            />
            <Route path="/app/marketing" element={<BusinessMarketingPage />} />
            <Route path="/app/analytics" element={<BusinessAnalyticsPage />} />
            <Route
              path="/app/subscription"
              element={<BusinessSubscriptionPage />}
            />
            <Route path="/app/settings" element={<BusinessSettingsPage />} />
            <Route path="/app/workshops" element={<BusinessWorkshopsPage />} />
            <Route
              path="/app/time-blocker"
              element={<BusinessTimeBlockerPage />}
            />
            <Route
              path="/app/story-maker"
              element={<BusinessStoryMakerPage />}
            />
            <Route path="/app/more" element={<BusinessSettingsHubPage />} />

            {/* ۵. محیط مشتری */}
            <Route path="/login" element={<CustomerLoginPage />} />
            <Route path="/booking/confirm" element={<BookingConfirmPage />} />
            <Route path="/booking/result" element={<BookingResultPage />} />
            <Route
              path="/booking/:businessSlug"
              element={<BookingStepPage />}
            />
            <Route path="/me" element={<CustomerOverviewPage />} />
            <Route
              path="/me/book/:businessSlug"
              element={<CustomerMinimalBookingPage />}
            />
            <Route
              path="/me/appointments"
              element={<CustomerAppointmentsPage />}
            />
            <Route path="/me/favorites" element={<CustomerFavoritesPage />} />
            <Route path="/me/profile" element={<CustomerProfilePage />} />
            <Route
              path="/me/profile/edit"
              element={<CustomerProfileEditPage />}
            />
            <Route path="/me/wallet" element={<CustomerWalletPage />} />
            <Route
              path="/me/transactions"
              element={<CustomerTransactionsPage />}
            />
            <Route path="/me/referral" element={<CustomerReferralPage />} />
            <Route path="/me/rewards" element={<CustomerRewardsPage />} />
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

            {/* مسیرهای کوتاه اختصاصی پروفایل کسب‌وکار برای لینک بایو و اشتراک‌گذاری */}
            <Route
              path="/t/:slug"
              element={<BusinessPublicProfileView mode="salon" />}
            />
            <Route
              path="/:slug"
              element={<BusinessPublicProfileView mode="salon" />}
            />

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
