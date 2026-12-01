import React from 'react';
import { ChevronLeft, Sparkles, Store } from 'lucide-react';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import { canCustomerUpgradeToBusiness } from '../../utils/panelBusinessLogic';

export interface BecomeProviderCardProps {
  compact?: boolean;
}

/**
 * کارت ارتقای حساب مشتری عادی به «سالن‌دار» یا «متخصص مستقل زیبایی»
 * به کاربر اجازه می‌دهد با همان شماره موبایل و بدون ثبت‌نام مجدد وارد گام ثبت سالن/تخصص و سپس مراحل تکمیل سالن شود.
 */
export const BecomeProviderCard: React.FC<BecomeProviderCardProps> = ({
  compact = false,
}) => {
  const { authUser, ownedBusinessId, businesses, openAuthModal } =
    usePrototypeData();

  const canUpgrade = canCustomerUpgradeToBusiness({
    authUser,
    ownedBusinessId,
    businesses,
  });

  if (!canUpgrade) return null;

  const openUpgradeFlow = (providerSubType: 'SALON' | 'SPECIALIST') => {
    openAuthModal({
      initialScreen: 'REGISTER_STEP_4_SALON',
      defaultRole: 'BUSINESS_OWNER',
      defaultProviderSubType: providerSubType,
      redirectTo: '/app/profile?setup=1',
      promptReason:
        providerSubType === 'SPECIALIST'
          ? 'تکمیل مشخصات پروفایل متخصص مستقل و ورود به مراحل راه‌اندازی پیشخوان'
          : 'تکمیل مشخصات سالن زیبایی و ورود به مراحل تکمیل اطلاعات سالن',
    });
  };

  return (
    <section
      aria-label="ثبت سالن یا فعالیت به عنوان متخصص"
      className={`rounded-3xl bg-white border border-[#BFDBFE] shadow-[0_10px_28px_-14px_rgba(0,87,255,0.22)] ${
        compact ? 'p-4 space-y-3' : 'p-4 sm:p-5 space-y-3.5'
      }`}
    >
      <div className="space-y-1">
        <h2 className="text-sm sm:text-base font-extrabold text-[#061138]">
          صاحب سالن هستید یا متخصص مستقل؟
        </h2>
        <p className="text-xs text-[#475569] leading-relaxed">
          با همین شماره موبایل، صفحه سالن یا پروفایل تخصصی خود را بسازید و وارد
          مراحل تکمیل سالن و پیشخوان مدیریت شوید.
        </p>
      </div>

      <div
        className={`grid gap-2.5 ${compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}
      >
        <button
          type="button"
          onClick={() => openUpgradeFlow('SALON')}
          className="group w-full min-h-[58px] rounded-2xl bg-[#0057FF] hover:bg-[#0046CC] text-white px-3.5 py-3 flex items-center justify-between gap-2.5 text-right transition-colors shadow-[0_8px_20px_-8px_rgba(0,87,255,0.55)] cursor-pointer"
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-white/15 text-white flex items-center justify-center shrink-0">
              <Store className="w-4.5 h-4.5" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs sm:text-sm font-extrabold leading-tight">
                ثبت سالن زیبایی / مرکز
              </span>
              <span className="block text-[11px] text-white/80 mt-0.5 truncate">
                مدیریت خدمات، پرسنل و نوبت‌دهی آنلاین
              </span>
            </span>
          </span>
          <ChevronLeft className="w-4 h-4 text-white/80 shrink-0 transition-transform group-hover:-translate-x-0.5" />
        </button>

        <button
          type="button"
          onClick={() => openUpgradeFlow('SPECIALIST')}
          className="group w-full min-h-[58px] rounded-2xl bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] text-[#061138] px-3.5 py-3 flex items-center justify-between gap-2.5 text-right transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-white text-[#0057FF] border border-[#BFDBFE] flex items-center justify-center shrink-0">
              <Sparkles className="w-4.5 h-4.5" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs sm:text-sm font-extrabold text-[#061138] leading-tight">
                ثبت‌نام به عنوان متخصص مستقل
              </span>
              <span className="block text-[11px] text-[#475569] mt-0.5 truncate">
                ویترین تخصصی شخصی و تقویم رزرو مستقیم
              </span>
            </span>
          </span>
          <ChevronLeft className="w-4 h-4 text-[#0057FF] shrink-0 transition-transform group-hover:-translate-x-0.5" />
        </button>
      </div>
    </section>
  );
};
