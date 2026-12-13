import React from 'react';
import { Lock, UserPlus, X } from 'lucide-react';
import {
  isAutoPreviewDemoUser,
  type LandingRedirectAuthUser,
} from '../../utils/landingRedirectLogic';
import {
  normalizeIranianCustomerPhone,
  readCustomerAuthDraftFromStorage,
} from '../../utils/customerPortalLogic';

/**
 * تشخیص اینکه آیا کاربر فعلی یک کاربر واقعیِ ثبت‌نام‌شده است یا مهمان/ثبت‌نام نیمه‌کاره
 */
export function isRegisteredCustomerUser(
  authUser: LandingRedirectAuthUser | null | undefined
): boolean {
  if (!authUser || isAutoPreviewDemoUser(authUser)) {
    return false;
  }
  const draft = readCustomerAuthDraftFromStorage();
  if (
    draft &&
    (draft.step === 'PROFILE' ||
      draft.step === 'OTP' ||
      draft.step === 'AVATAR')
  ) {
    const draftPhone = normalizeIranianCustomerPhone(
      draft.normalizedPhone || draft.phoneInput || ''
    );
    const userPhone = normalizeIranianCustomerPhone(authUser.phone || '');
    if (!draftPhone || !userPhone || draftPhone === userPhone) {
      return false;
    }
  }
  return true;
}

/**
 * ساخت لینک امن ورود/ثبت‌نام با بازگشت مستقیم به همان صفحه فعلی پس از تکمیل ثبت‌نام
 */
export function buildGuestLoginRedirectUrl(
  pathname: string,
  search = ''
): string {
  const safePath =
    pathname && pathname.startsWith('/') && !pathname.startsWith('//')
      ? `${pathname}${search || ''}`
      : '/me';
  return `/login?redirect=${encodeURIComponent(safePath)}`;
}

interface GuestRegistrationGateModalProps {
  open: boolean;
  actionLabel: string;
  redirectHref: string;
  onClose: () => void;
  onProceedToAuth: (href: string) => void;
}

export const GuestRegistrationGateModal: React.FC<
  GuestRegistrationGateModalProps
> = ({ open, actionLabel, redirectHref, onClose, onProceedToAuth }) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="تکمیل ثبت‌نام برای ادامه"
      data-testid="guest-registration-gate-modal"
      className="fixed inset-0 z-[90] bg-[#061138]/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[390px] bg-white dark:bg-slate-900 rounded-[26px] border border-[#E8EEF6] dark:border-slate-800 shadow-[0_24px_60px_rgba(6,17,56,0.28)] p-6 space-y-4 text-right"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#EFF6FF] dark:bg-blue-950/60 text-[#0057FF] dark:text-[#38BDF8] flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5" />
          </div>
          <button
            type="button"
            aria-label="بستن"
            onClick={onClose}
            className="w-9 h-9 rounded-full hover:bg-[#F3F6FC] dark:hover:bg-slate-800 text-[#64748B] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-1.5">
          <h2 className="text-base font-black text-[#061138] dark:text-white leading-snug">
            برای {actionLabel || 'انجام این اقدام'} ابتدا ثبت‌نام کنید
          </h2>
          <p className="text-xs leading-6 text-[#64748B] dark:text-slate-400">
            مشاهده دسته‌بندی‌ها، سالن‌ها و فهرست خدمات برای همه آزاد است؛ اما برای
            ثبت نوبت و ذخیره اطلاعات، تکمیل ثبت‌نام در کمتر از ۳۰ ثانیه الزامی
            است و بلافاصله به همین صفحه برمی‌گردید.
          </p>
        </div>

        <div className="flex flex-col gap-2.5 pt-1">
          <button
            type="button"
            data-testid="guest-gate-proceed-auth-btn"
            onClick={() => onProceedToAuth(redirectHref)}
            className="w-full h-12 rounded-[14px] bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0057FF] text-white text-xs sm:text-[13px] font-black inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>ورود یا تکمیل ثبت‌نام</span>
          </button>
          <button
            type="button"
            data-testid="guest-gate-continue-browsing-btn"
            onClick={onClose}
            className="w-full h-10 rounded-[12px] text-xs font-bold text-[#64748B] dark:text-slate-400 hover:text-[#061138] dark:hover:text-white transition-colors cursor-pointer"
          >
            ادامه مشاهده خدمات
          </button>
        </div>
      </div>
    </div>
  );
};
