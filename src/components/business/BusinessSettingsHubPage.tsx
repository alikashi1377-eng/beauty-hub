import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Building2,
  Check,
  ChevronLeft,
  Clock,
  Copy,
  CreditCard,
  Crown,
  ExternalLink,
  GraduationCap,
  HelpCircle,
  Image as ImageIcon,
  LogOut,
  Settings,
  Sparkles,
} from 'lucide-react';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import { toPersianDigits } from '../../utils/formatters';
import { resolveBusinessSubscriptionQuotaStatus } from '../../utils/financialEngine';
import { computeBusinessProfileCompletion } from './BusinessProfileCompletionWidget';
import { ThemeToggleIconButton } from '../ui/ThemeToggleIconButton';
import { PWAProfileInstallRow } from '../ui/PWAInstallPrompt';
import { isWorkshopsAddonActive } from '../../utils/workshopLogic';

interface HubMenuRow {
  id: string;
  to: string;
  label: string;
  icon: React.ReactNode;
  metric?: string;
  attentionDot?: boolean;
  disabled?: boolean;
  disabledBadge?: string;
}

interface HubCategorySection {
  id: string;
  title: string;
  rows: HubMenuRow[];
}

export const BusinessSettingsHubPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    currentBusiness,
    services,
    specialists,
    affiliations,
    gallery,
    plans,
    appointments,
    workshops,
    activePlanId,
    logoutUser,
    showToast,
  } = usePrototypeData();

  const [copiedLink, setCopiedLink] = useState(false);

  const biz = currentBusiness;
  const salonName = biz?.name || 'کسب‌وکار شما';
  const businessSlug = biz?.slug || '';
  const publicProfilePath = `/me/book/${businessSlug}`;

  const quotaStatus = useMemo(
    () =>
      resolveBusinessSubscriptionQuotaStatus({
        business: biz,
        appointments,
        activePlanId,
      }),
    [biz, appointments, activePlanId]
  );

  const completionSummary = useMemo(
    () =>
      computeBusinessProfileCompletion({
        business: biz,
        services,
        specialists,
        affiliations,
        gallery,
        plans,
      }),
    [biz, services, specialists, affiliations, gallery, plans]
  );

  const metrics = useMemo(() => {
    const bizId = biz?.id;
    const bizGallery = bizId
      ? gallery.filter((g) => g.businessId === bizId)
      : gallery;

    const incompleteStepIds = new Set(
      completionSummary.steps.filter((s) => !s.completed).map((s) => s.id)
    );
    const bizWorkshops = bizId
      ? workshops.filter((w) => w.businessId === bizId)
      : [];

    return {
      galleryCount: bizGallery.length,
      workshopsCount: bizWorkshops.length,
      workshopsUnlocked: isWorkshopsAddonActive(biz),
      incompleteStepIds,
    };
  }, [biz, gallery, workshops, completionSummary.steps]);

  const handleCopyBookingLink = async () => {
    if (!businessSlug || typeof window === 'undefined') return;
    const url = `${window.location.origin}${publicProfilePath}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      }
    } catch {
      // ignore clipboard errors
    }
    setCopiedLink(true);
    showToast('لینک صفحه رزرو آنلاین کپی شد ✓');
    window.setTimeout(() => setCopiedLink(false), 2000);
  };

  const sections: HubCategorySection[] = [
    {
      id: 'account-brand',
      title: 'حساب و هویت برند',
      rows: [
        {
          id: 'brand-info',
          to: '/app/profile',
          label: 'پروفایل و امنیت حساب',
          icon: <Building2 className="w-[18px] h-[18px] text-[#0057FF]" />,
          attentionDot: metrics.incompleteStepIds.has('basic_location'),
        },
        {
          id: 'brand-gallery',
          to: '/app/gallery',
          label: 'تصاویر و گالری نمونه‌کار',
          icon: <ImageIcon className="w-[18px] h-[18px] text-[#0057FF]" />,
          metric:
            metrics.galleryCount > 0
              ? `${toPersianDigits(metrics.galleryCount)} تصویر`
              : undefined,
          attentionDot: metrics.incompleteStepIds.has('media_bio'),
        },
      ],
    },
    {
      id: 'booking-finance',
      title: 'رزرو و امور مالی',
      rows: [
        {
          id: 'booking-rules',
          to: '/app/settings',
          label: 'قوانین و تنظیمات رزرو',
          icon: <Settings className="w-[18px] h-[18px] text-[#0057FF]" />,
        },
        {
          id: 'wallet-iban',
          to: '/app/subscription',
          label: 'کیف پول، شبا و تسویه',
          icon: <CreditCard className="w-[18px] h-[18px] text-[#0057FF]" />,
          attentionDot: metrics.incompleteStepIds.has('financial_info'),
        },
        {
          id: 'subscription-plans',
          to: '/app/subscription?tab=plans',
          label: 'اشتراک تایم‌تو',
          icon: <Crown className="w-[18px] h-[18px] text-[#0057FF]" />,
          metric: quotaStatus.isQuotaExhausted
            ? 'نیازمند خرید پلن'
            : quotaStatus.isFreeTrial
              ? quotaStatus.isTrialStarted
                ? `${toPersianDigits(quotaStatus.remainingBookingsCount)} نوبت · ${toPersianDigits(quotaStatus.trialDaysRemaining)} روز`
                : `${toPersianDigits(quotaStatus.remainingBookingsCount)} نوبت · ۷ روز`
              : `${toPersianDigits(quotaStatus.remainingBookingsCount)} نوبت`,
          attentionDot: quotaStatus.isQuotaExhausted,
        },
      ],
    },
    {
      id: 'growth-support',
      title: 'آموزش، رشد و پشتیبانی',
      rows: [
        {
          id: 'workshops',
          to: '/app/workshops',
          label: 'دوره‌ها و ورکشاپ‌های آموزشی',
          icon: <GraduationCap className="w-[18px] h-[18px] text-[#0057FF]" />,
          metric:
            metrics.workshopsCount > 0
              ? `${toPersianDigits(metrics.workshopsCount)} دوره`
              : metrics.workshopsUnlocked
                ? 'فعال'
                : 'آماده راه‌اندازی',
        },
        {
          id: 'sponsored',
          to: '/app/sponsored',
          label: 'تبلیغات و جایگاه ویژه',
          icon: <Sparkles className="w-[18px] h-[18px] text-[#0057FF]" />,
          metric: biz?.isSponsored ? 'فعال' : undefined,
        },
        {
          id: 'help-center',
          to: '/help',
          label: 'مرکز راهنما و سوالات متداول',
          icon: <HelpCircle className="w-[18px] h-[18px] text-[#0057FF]" />,
        },
      ],
    },
  ];

  return (
    <div
      data-testid="business-settings-hub-page"
      className="max-w-[680px] mx-auto space-y-5 pb-4"
    >
      {/* کارت خلاصه برند */}
      <section className="bg-white dark:bg-slate-900 rounded-2xl border border-[#E2E8F0] dark:border-slate-800 p-4 shadow-2xs transition-colors">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {biz?.avatarUrl ? (
              <img
                src={biz.avatarUrl}
                alt={salonName}
                className="w-12 h-12 rounded-2xl object-cover border border-[#E2E8F0] dark:border-slate-700 shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-2xl bg-[#061138] dark:bg-slate-800 text-[#00E5FF] border border-transparent dark:border-[#00E5FF]/30 font-black text-base flex items-center justify-center shrink-0">
                {salonName.slice(0, 1)}
              </div>
            )}

            <div className="min-w-0 space-y-0.5">
              <h1 className="text-sm sm:text-base font-black text-[#061138] dark:text-white truncate">
                {salonName}
              </h1>
              {businessSlug ? (
                <p
                  dir="ltr"
                  className="text-[11px] font-semibold text-[#64748B] dark:text-slate-400 truncate text-right"
                >
                  @{businessSlug}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <ThemeToggleIconButton testId="business-settings-theme-toggle" />
            {businessSlug ? (
              <>
                <button
                  type="button"
                  onClick={handleCopyBookingLink}
                  aria-label="کپی لینک رزرو"
                  title="کپی لینک رزرو"
                  className="w-9 h-9 rounded-xl bg-[#F3F6FC] dark:bg-slate-800 hover:bg-[#EFF6FF] dark:hover:bg-slate-700 border border-[#E2E8F0] dark:border-slate-700 text-[#0057FF] dark:text-[#38BDF8] inline-flex items-center justify-center transition-colors cursor-pointer"
                >
                  {copiedLink ? (
                    <Check className="w-4 h-4 text-[#059669] dark:text-emerald-400" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
                <Link
                  to={publicProfilePath}
                  aria-label="مشاهده ویترین سالن"
                  title="مشاهده ویترین سالن"
                  className="inline-flex items-center gap-1 px-3 h-9 rounded-xl bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0B1E5B] dark:hover:bg-[#0044CC] text-white text-[11px] font-extrabold transition-colors"
                >
                  <span>ویترین</span>
                  <ExternalLink className="w-3.5 h-3.5 text-[#00E5FF]" />
                </Link>
              </>
            ) : (
              <Clock className="w-4 h-4 text-[#94A3B8]" aria-hidden="true" />
            )}
          </div>
        </div>
      </section>

      {/* کارت نصب وب‌اپلیکیشن پنل کسب‌وکار روی گوشی */}
      <PWAProfileInstallRow variant="card" />

      {/* فهرست ساده و دسته‌بندی‌شده تنظیمات با رنگ برند تایم‌تو */}
      <div className="space-y-4">
        {sections.map((section) => (
          <section
            key={section.id}
            aria-labelledby={`settings-hub-heading-${section.id}`}
            className="space-y-1.5"
          >
            <h2
              id={`settings-hub-heading-${section.id}`}
              className="px-1.5 text-xs font-extrabold text-[#475569] dark:text-slate-400"
            >
              {section.title}
            </h2>

            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[#E2E8F0] dark:border-slate-800 divide-y divide-[#F1F5F9] dark:divide-slate-800 overflow-hidden shadow-2xs transition-colors">
              {section.rows.map((row) => {
                if (row.disabled) {
                  return (
                    <button
                      key={row.id}
                      type="button"
                      disabled
                      aria-disabled="true"
                      data-testid={`settings-hub-row-${row.id}`}
                      className="w-full flex items-center justify-between gap-3 px-4 min-h-[52px] bg-[#F8FAFC] dark:bg-slate-800/50 text-[#64748B] dark:text-slate-400 cursor-not-allowed opacity-80 select-none text-right"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="relative flex items-center justify-center shrink-0">
                          {row.icon}
                        </span>
                        <span className="text-[13px] font-bold text-[#64748B] dark:text-slate-400 truncate">
                          {row.label}
                        </span>
                      </div>

                      <span className="px-2 py-0.5 rounded-md bg-[#E2E8F0]/80 dark:bg-slate-800 text-[#64748B] dark:text-slate-400 text-[11px] font-bold whitespace-nowrap shrink-0">
                        {row.disabledBadge || 'به زودی'}
                      </span>
                    </button>
                  );
                }

                return (
                  <Link
                    key={row.id}
                    to={row.to}
                    data-testid={`settings-hub-row-${row.id}`}
                    className="flex items-center justify-between gap-3 px-4 min-h-[52px] hover:bg-[#F8FAFF] dark:hover:bg-slate-800/70 active:bg-[#EFF6FF] dark:active:bg-slate-800 transition-colors group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="relative flex items-center justify-center shrink-0">
                        {row.icon}
                        {row.attentionDot ? (
                          <span
                            aria-label="نیازمند تکمیل"
                            className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[#F59E0B] border border-white dark:border-slate-900"
                          />
                        ) : null}
                      </span>
                      <span className="text-[13px] font-bold text-[#061138] dark:text-slate-100 group-hover:text-[#0057FF] dark:group-hover:text-[#38BDF8] transition-colors truncate">
                        {row.label}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {row.metric ? (
                        <span className="text-[11px] font-bold text-[#64748B] dark:text-slate-400 tabular-nums whitespace-nowrap">
                          {row.metric}
                        </span>
                      ) : null}
                      <ChevronLeft className="w-4 h-4 text-[#94A3B8] group-hover:text-[#0057FF] dark:group-hover:text-[#38BDF8] group-hover:-translate-x-0.5 transition-all shrink-0" />
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      {/* دکمه خروج از حساب در انتها */}
      <button
        type="button"
        onClick={() => {
          navigate('/', { replace: true });
          void logoutUser();
        }}
        className="w-full flex items-center justify-center gap-2 px-4 min-h-[50px] rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 hover:border-[#FECACA] dark:hover:border-red-900/70 hover:bg-[#FEF2F2] dark:hover:bg-red-950/30 text-[13px] font-extrabold text-[#DC2626] dark:text-red-400 transition-colors cursor-pointer shadow-2xs"
      >
        <LogOut className="w-4 h-4" />
        <span>خروج از حساب</span>
      </button>
    </div>
  );
};

export default BusinessSettingsHubPage;
