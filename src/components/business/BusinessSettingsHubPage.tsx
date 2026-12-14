import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Ban,
  BarChart3,
  Building2,
  CalendarClock,
  Check,
  ChevronLeft,
  Clock,
  Copy,
  CreditCard,
  Crown,
  Edit3,
  ExternalLink,
  GraduationCap,
  HelpCircle,
  Home,
  Image as ImageIcon,
  LogOut,
  Megaphone,
  Scissors,
  Settings,
  Sparkles,
  Tag,
  Users,
  Wand2,
} from 'lucide-react';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import { formatPriceToman, toPersianDigits } from '../../utils/formatters';
import { resolveBusinessSubscriptionQuotaStatus } from '../../utils/financialEngine';
import { computeBusinessProfileCompletion } from './BusinessProfileCompletionWidget';
import { isWorkshopsAddonActive } from '../../utils/workshopLogic';
import { AppointmentStatus, BusinessType } from '../../types';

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
    discountCodes,
    campaigns,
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
    const bizServices = bizId
      ? services.filter((s) => s.businessId === bizId)
      : services;
    const bizSpecialists = bizId
      ? specialists.filter((sp) => sp.businessId === bizId)
      : specialists;
    const bizGallery = bizId
      ? gallery.filter((g) => g.businessId === bizId)
      : gallery;
    const bizAppointments = bizId
      ? appointments.filter(
          (a) =>
            a.businessId === bizId ||
            a.businessSlug === biz?.slug ||
            a.businessName === biz?.name
        )
      : appointments;

    const confirmedOrDoneRevenue = bizAppointments
      .filter(
        (a) =>
          a.status === AppointmentStatus.Confirmed ||
          a.status === AppointmentStatus.Completed
      )
      .reduce(
        (sum, a) =>
          sum +
          Math.max(0, (a.priceToman ?? 0) - (a.discountAmountToman ?? 0)),
        0
      );

    const activeDiscountCount = discountCodes.filter((d) => {
      if (bizId && d.businessId !== bizId) return false;
      if (!d.isActive) return false;
      if (d.expiresAtMs && d.expiresAtMs <= Date.now()) {
        return false;
      }
      return true;
    }).length;

    const incompleteStepIds = new Set(
      completionSummary.steps.filter((s) => !s.completed).map((s) => s.id)
    );

    return {
      servicesCount: bizServices.length,
      specialistsCount: bizSpecialists.length,
      galleryCount: bizGallery.length,
      confirmedOrDoneRevenue,
      activeDiscountCount,
      incompleteStepIds,
    };
  }, [
    biz,
    services,
    specialists,
    gallery,
    appointments,
    discountCodes,
    completionSummary.steps,
  ]);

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

  const workshopsActive = useMemo(() => isWorkshopsAddonActive(biz), [biz]);

  const sections: HubCategorySection[] = [
    {
      id: 'general',
      title: 'عمومی',
      rows: [
        {
          id: 'brand-info',
          to: '/app/profile',
          label: 'اطلاعات برند و سالن',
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
        {
          id: 'brand-stories',
          to: '/app/story-maker',
          label: 'استوری‌های پروفایل و استوری‌ساز',
          icon: <Wand2 className="w-[18px] h-[18px] text-[#94A3B8]" />,
          disabled: true,
          disabledBadge: 'به زودی',
        },
        {
          id: 'discounts',
          to: '/app/discounts',
          label: 'کدهای تخفیف خدمات',
          icon: <Tag className="w-[18px] h-[18px] text-[#0057FF]" />,
          metric:
            metrics.activeDiscountCount > 0
              ? `${toPersianDigits(metrics.activeDiscountCount)} فعال`
              : undefined,
        },
        {
          id: 'sms-club',
          to: '/app/sms',
          label: 'ارسال پیامک مشتریان',
          icon: <Megaphone className="w-[18px] h-[18px] text-[#0057FF]" />,
        },
        {
          id: 'campaigns',
          to: '/app/campaigns',
          label: 'کمپین‌های تخفیف',
          icon: <Sparkles className="w-[18px] h-[18px] text-[#0057FF]" />,
          metric:
            campaigns.length > 0
              ? `${toPersianDigits(campaigns.length)} کمپین`
              : undefined,
        },
      ],
    },
    {
      id: 'services',
      title: 'خدمات و تیم',
      rows: [
        {
          id: 'services-catalog',
          to: '/app/services',
          label: 'خدمات و تعرفه‌ها',
          icon: <Scissors className="w-[18px] h-[18px] text-[#0057FF]" />,
          metric: `${toPersianDigits(metrics.servicesCount)} خدمت`,
          attentionDot: metrics.incompleteStepIds.has('services'),
        },
        {
          id: 'staff',
          to: '/app/staff',
          label: 'متخصصان و تخصیص لاین',
          icon: <Users className="w-[18px] h-[18px] text-[#0057FF]" />,
          metric: `${toPersianDigits(metrics.specialistsCount)} متخصص`,
          attentionDot: metrics.incompleteStepIds.has('specialists'),
        },
        {
          id: 'workshops',
          to: '/app/workshops',
          label: 'دوره‌ها و ورکشاپ‌های آموزشی',
          icon: <GraduationCap className="w-[18px] h-[18px] text-[#0057FF]" />,
          metric: workshopsActive ? 'فعال' : 'افزونه ویژه',
        },
      ],
    },
    {
      id: 'booking',
      title: 'رزرو و زمان‌بندی',
      rows: [
        {
          id: 'booking-rules',
          to: '/app/settings',
          label: 'قوانین و تنظیمات رزرو',
          icon: <Settings className="w-[18px] h-[18px] text-[#0057FF]" />,
        },
        {
          id: 'time-blocker',
          to: '/app/time-blocker',
          label: 'بستن ساعت و مرخصی',
          icon: <Ban className="w-[18px] h-[18px] text-[#0057FF]" />,
          metric:
            (biz?.blockedTimeSlots?.filter((s) => s.isActive).length || 0) > 0
              ? `${toPersianDigits(biz?.blockedTimeSlots?.filter((s) => s.isActive).length || 0)} بازه`
              : undefined,
        },
        {
          id: 'working-hours',
          to: '/app/working-hours',
          label: 'روزها و ساعات کاری',
          icon: <CalendarClock className="w-[18px] h-[18px] text-[#0057FF]" />,
          attentionDot: metrics.incompleteStepIds.has('working_hours'),
        },
      ],
    },
    {
      id: 'finance',
      title: 'بانک و مالی',
      rows: [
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
        {
          id: 'wallet-iban',
          to: '/app/subscription',
          label: 'کیف پول، شبا و تسویه',
          icon: <CreditCard className="w-[18px] h-[18px] text-[#0057FF]" />,
          attentionDot: metrics.incompleteStepIds.has('financial_info'),
        },
        {
          id: 'analytics',
          to: '/app/analytics',
          label: 'گزارش درآمد و دخل روزانه',
          icon: <BarChart3 className="w-[18px] h-[18px] text-[#0057FF]" />,
          metric:
            metrics.confirmedOrDoneRevenue > 0
              ? formatPriceToman(metrics.confirmedOrDoneRevenue)
              : undefined,
        },
        {
          id: 'sponsored',
          to: '/app/sponsored',
          label: 'تبلیغات و جایگاه ویژه',
          icon: <Sparkles className="w-[18px] h-[18px] text-[#0057FF]" />,
          metric: biz?.isSponsored ? 'فعال' : undefined,
        },
      ],
    },
    {
      id: 'support',
      title: 'پشتیبانی و راهنما',
      rows: [
        {
          id: 'help-center',
          to: '/help',
          label: 'مرکز راهنما و سوالات متداول',
          icon: <HelpCircle className="w-[18px] h-[18px] text-[#0057FF]" />,
        },
        {
          id: 'public-home',
          to: '/',
          label: 'صفحه اصلی تایم‌تو',
          icon: <Home className="w-[18px] h-[18px] text-[#0057FF]" />,
        },
      ],
    },
  ];

  return (
    <div
      data-testid="business-settings-hub-page"
      className="max-w-[680px] mx-auto space-y-5 pb-4"
    >
      {/* کارت خلاصه برند و ویرایش اطلاعات */}
      <section className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-2xs">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {biz?.avatarUrl ? (
              <img
                src={biz.avatarUrl}
                alt={salonName}
                className="w-12 h-12 rounded-2xl object-cover border border-[#E2E8F0] shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-2xl bg-[#061138] text-[#00E5FF] font-black text-base flex items-center justify-center shrink-0">
                {salonName.slice(0, 1)}
              </div>
            )}

            <div className="min-w-0 space-y-0.5">
              <h1 className="text-sm sm:text-base font-black text-[#061138] truncate">
                {salonName}
              </h1>
              {businessSlug ? (
                <p
                  dir="ltr"
                  className="text-[11px] font-semibold text-[#64748B] truncate text-right"
                >
                  @{businessSlug}
                </p>
              ) : null}
              <Link
                to="/app/profile"
                className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#0057FF] hover:underline pt-0.5"
              >
                <Edit3 className="w-3 h-3" />
                <span>ویرایش اطلاعات</span>
              </Link>
            </div>
          </div>

          {businessSlug ? (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleCopyBookingLink}
                aria-label="کپی لینک رزرو"
                title="کپی لینک رزرو"
                className="w-9 h-9 rounded-xl bg-[#F3F6FC] hover:bg-[#EFF6FF] border border-[#E2E8F0] text-[#0057FF] inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                {copiedLink ? (
                  <Check className="w-4 h-4 text-[#059669]" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
              <Link
                to={publicProfilePath}
                aria-label="مشاهده ویترین سالن"
                title="مشاهده ویترین سالن"
                className="inline-flex items-center gap-1 px-3 h-9 rounded-xl bg-[#061138] hover:bg-[#0B1E5B] text-white text-[11px] font-extrabold transition-colors"
              >
                <span>ویترین</span>
                <ExternalLink className="w-3.5 h-3.5 text-[#00E5FF]" />
              </Link>
            </div>
          ) : (
            <Clock className="w-4 h-4 text-[#94A3B8]" aria-hidden="true" />
          )}
        </div>
      </section>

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
              className="px-1.5 text-xs font-extrabold text-[#475569]"
            >
              {section.title}
            </h2>

            <div className="bg-white rounded-2xl border border-[#E2E8F0] divide-y divide-[#F1F5F9] overflow-hidden shadow-2xs">
              {section.rows.map((row) => {
                if (row.disabled) {
                  return (
                    <button
                      key={row.id}
                      type="button"
                      disabled
                      aria-disabled="true"
                      data-testid={`settings-hub-row-${row.id}`}
                      className="w-full flex items-center justify-between gap-3 px-4 min-h-[52px] bg-[#F8FAFC] text-[#64748B] cursor-not-allowed opacity-80 select-none text-right"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="relative flex items-center justify-center shrink-0">
                          {row.icon}
                        </span>
                        <span className="text-[13px] font-bold text-[#64748B] truncate">
                          {row.label}
                        </span>
                      </div>

                      <span className="px-2 py-0.5 rounded-md bg-[#E2E8F0]/80 text-[#64748B] text-[11px] font-bold whitespace-nowrap shrink-0">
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
                    className="flex items-center justify-between gap-3 px-4 min-h-[52px] hover:bg-[#F8FAFF] active:bg-[#EFF6FF] transition-colors group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="relative flex items-center justify-center shrink-0">
                        {row.icon}
                        {row.attentionDot ? (
                          <span
                            aria-label="نیازمند تکمیل"
                            className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[#F59E0B] border border-white"
                          />
                        ) : null}
                      </span>
                      <span className="text-[13px] font-bold text-[#061138] group-hover:text-[#0057FF] transition-colors truncate">
                        {row.label}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {row.metric ? (
                        <span className="text-[11px] font-bold text-[#64748B] tabular-nums whitespace-nowrap">
                          {row.metric}
                        </span>
                      ) : null}
                      <ChevronLeft className="w-4 h-4 text-[#94A3B8] group-hover:text-[#0057FF] group-hover:-translate-x-0.5 transition-all shrink-0" />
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
          void logoutUser();
          navigate('/intro', { replace: true });
        }}
        className="w-full flex items-center justify-center gap-2 px-4 min-h-[50px] rounded-2xl bg-white border border-[#E2E8F0] hover:border-[#FECACA] hover:bg-[#FEF2F2] text-[13px] font-extrabold text-[#DC2626] transition-colors cursor-pointer shadow-2xs"
      >
        <LogOut className="w-4 h-4" />
        <span>خروج از حساب</span>
      </button>
    </div>
  );
};

export default BusinessSettingsHubPage;
