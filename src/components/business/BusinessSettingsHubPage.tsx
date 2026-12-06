import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  CalendarClock,
  Check,
  ChevronLeft,
  Copy,
  CreditCard,
  Crown,
  ExternalLink,
  GraduationCap,
  HelpCircle,
  Image,
  Lock,
  Megaphone,
  Scissors,
  Settings,
  Sparkles,
  Store,
  Tag,
  Users,
} from 'lucide-react';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import { formatPriceToman, toPersianDigits } from '../../utils/formatters';
import {
  FREE_TRIAL_BOOKING_QUOTA,
  resolveBusinessSubscriptionQuotaStatus,
} from '../../utils/financialEngine';
import { computeBusinessProfileCompletion } from './BusinessProfileCompletionWidget';
import { isWorkshopsAddonActive } from '../../utils/workshopLogic';
import { AppointmentStatus, BusinessType } from '../../types';

interface HubMenuRow {
  to: string;
  label: string;
  description: string;
  icon: React.ReactNode;
  iconBgClass: string;
  metric?: string;
  attentionDot?: boolean;
}

interface HubCategorySection {
  id: string;
  title: string;
  rows: HubMenuRow[];
}

export const BusinessSettingsHubPage: React.FC = () => {
  const {
    currentBusiness,
    services,
    specialists,
    affiliations,
    gallery,
    plans,
    appointments,
    discountCodes,
    activePlanId,
    showToast,
  } = usePrototypeData();

  const [copiedLink, setCopiedLink] = useState(false);

  const biz = currentBusiness;
  const salonName = biz?.name || 'کسب‌وکار شما';
  const businessSlug = biz?.slug || '';
  const publicProfilePath =
    biz?.type === BusinessType.IndependentSpecialist
      ? `/pro/${businessSlug}`
      : `/salon/${businessSlug}`;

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
      id: 'finance',
      title: 'مالی، اشتراک و صدرنشینی',
      rows: [
        {
          to: '/app/subscription?tab=plans',
          label: 'خرید پلن و ارتقا اشتراک',
          description: 'انتخاب پکیج ماهانه و افزایش ظرفیت نوبت',
          icon: <Crown className="w-[18px] h-[18px] text-[#D97706]" />,
          iconBgClass: 'bg-[#FFFBEB]',
          metric: `${toPersianDigits(quotaStatus.remainingBookingsCount)} نوبت باقی‌مانده`,
        },
        {
          to: '/app/marketing?tab=sponsored',
          label: 'صدرنشینی و جایگاه ویژه (تبلیغات)',
          description: 'نمایش در صدر جست‌وجو و بنر صفحه اصلی',
          icon: <Sparkles className="w-[18px] h-[18px] text-[#7C3AED]" />,
          iconBgClass: 'bg-[#F5F3FF]',
          metric: biz?.isSponsored ? 'فعال' : 'رزرو جایگاه',
        },
        {
          to: '/app/analytics',
          label: 'گزارش درآمد و دخل روزانه',
          description: 'فروش خالص و آمار روزانه',
          icon: <BarChart3 className="w-[18px] h-[18px] text-[#059669]" />,
          iconBgClass: 'bg-[#ECFDF5]',
          metric:
            metrics.confirmedOrDoneRevenue > 0
              ? formatPriceToman(metrics.confirmedOrDoneRevenue)
              : undefined,
        },
        {
          to: '/app/subscription',
          label: 'شبا، بیعانه و تسویه',
          description: 'کیف پول، تنظیم بیعانه و درخواست تسویه',
          icon: <CreditCard className="w-[18px] h-[18px] text-[#0057FF]" />,
          iconBgClass: 'bg-[#EFF6FF]',
          attentionDot: metrics.incompleteStepIds.has('financial_info'),
        },
      ],
    },
    {
      id: 'salon',
      title: 'ویترین، خدمات و تیم سالن',
      rows: [
        {
          to: '/app/services',
          label: 'خدمات و تعرفه‌ها',
          description: 'تعریف خدمات، قیمت و مدت زمان',
          icon: <Scissors className="w-[18px] h-[18px] text-[#0284C7]" />,
          iconBgClass: 'bg-[#F0F9FF]',
          metric: `${toPersianDigits(metrics.servicesCount)} خدمت`,
          attentionDot: metrics.incompleteStepIds.has('services'),
        },
        {
          to: '/app/staff',
          label: 'متخصصان و تخصیص لاین',
          description: 'تیم سالن، همکاران و درصد توافقی',
          icon: <Users className="w-[18px] h-[18px] text-[#4F46E5]" />,
          iconBgClass: 'bg-[#EEF2FF]',
          metric: `${toPersianDigits(metrics.specialistsCount)} متخصص`,
          attentionDot: metrics.incompleteStepIds.has('specialists'),
        },
        {
          to: '/app/working-hours',
          label: 'روزها و ساعات کاری',
          description: 'شیفت کاری، استراحت و تعطیلات',
          icon: <CalendarClock className="w-[18px] h-[18px] text-[#D97706]" />,
          iconBgClass: 'bg-[#FFFBEB]',
          attentionDot: metrics.incompleteStepIds.has('working_hours'),
        },
        {
          to: '/app/gallery',
          label: 'گالری نمونه‌کار',
          description: 'تصاویر نمونه‌کار در ویترین سالن',
          icon: <Image className="w-[18px] h-[18px] text-[#DB2777]" />,
          iconBgClass: 'bg-[#FDF2F8]',
          metric:
            metrics.galleryCount > 0
              ? `${toPersianDigits(metrics.galleryCount)} تصویر`
              : undefined,
          attentionDot: metrics.incompleteStepIds.has('media_bio'),
        },
        {
          to: '/app/profile',
          label: 'مشخصات و اطلاعات سالن',
          description: 'نام، نشانی، نقشه، لوگو و بنر',
          icon: <Store className="w-[18px] h-[18px] text-[#0F766E]" />,
          iconBgClass: 'bg-[#F0FDFA]',
          attentionDot: metrics.incompleteStepIds.has('basic_location'),
        },
      ],
    },
    {
      id: 'marketing',
      title: 'بازاریابی و وفاداری مشتریان',
      rows: [
        {
          to: '/app/marketing?tab=discounts',
          label: 'کدهای تخفیف خدمات',
          description: 'تخفیف زمان‌دار و ساعات خلوت',
          icon: <Tag className="w-[18px] h-[18px] text-[#EA580C]" />,
          iconBgClass: 'bg-[#FFF7ED]',
          metric:
            metrics.activeDiscountCount > 0
              ? `${toPersianDigits(metrics.activeDiscountCount)} کد فعال`
              : undefined,
        },
        {
          to: '/app/marketing',
          label: 'پیامک و باشگاه مشتریان',
          description: 'پیامک یادآور خودکار و کمپین‌ها',
          icon: <Megaphone className="w-[18px] h-[18px] text-[#7C3AED]" />,
          iconBgClass: 'bg-[#F5F3FF]',
        },
      ],
    },
    {
      id: 'addons',
      title: 'افزونه‌ها و امکانات تخصصی',
      rows: [
        {
          to: '/app/workshops',
          label: 'دوره‌ها و ورکشاپ‌های آموزشی',
          description: workshopsActive
            ? 'مدیریت کلاس‌ها، ثبت‌نام آنلاین و هنرجویان'
            : 'ویژه مدرسین و مسترها · لینک ثبت‌نام و دریافت شهریه',
          icon: workshopsActive ? (
            <GraduationCap className="w-[18px] h-[18px] text-[#059669]" />
          ) : (
            <Lock className="w-[18px] h-[18px] text-[#4F46E5]" />
          ),
          iconBgClass: workshopsActive ? 'bg-[#ECFDF5]' : 'bg-[#EEF2FF]',
          metric: workshopsActive ? 'فعال' : 'افزونه ویژه',
        },
      ],
    },
    {
      id: 'system',
      title: 'تنظیمات، قوانین و پشتیبانی',
      rows: [
        {
          to: '/app/settings',
          label: 'تنظیمات رزرو، قوانین و پشتیبانی',
          description: 'قوانین لغو، یادآور و تیکت پشتیبانی',
          icon: <Settings className="w-[18px] h-[18px] text-[#475569]" />,
          iconBgClass: 'bg-[#F1F5F9]',
        },
        {
          to: '/help',
          label: 'مرکز راهنما و سوالات متداول',
          description: 'آموزش سریع کار با بخش‌های پنل',
          icon: <HelpCircle className="w-[18px] h-[18px] text-[#0057FF]" />,
          iconBgClass: 'bg-[#EFF6FF]',
        },
      ],
    },
  ];

  return (
    <div
      data-testid="business-settings-hub-page"
      className="space-y-4 sm:space-y-5"
    >
      {/* نوار خلاصه سالن و دسترسی سریع ویترین */}
      <section className="bg-white rounded-2xl border border-[#E2E8F0] p-3.5 sm:p-4 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {biz?.avatarUrl ? (
              <img
                src={biz.avatarUrl}
                alt={salonName}
                className="w-11 h-11 rounded-2xl object-cover border border-[#E2E8F0] shrink-0"
              />
            ) : (
              <div className="w-11 h-11 rounded-2xl bg-[#061138] text-[#00E5FF] font-black text-base flex items-center justify-center shrink-0">
                {salonName.slice(0, 1)}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-[10px] font-extrabold text-[#64748B]">
                مدیریت و تنظیمات کسب‌وکار
              </p>
              <h1 className="text-sm sm:text-base font-black text-[#061138] truncate">
                {salonName}
              </h1>
              <p className="text-[11px] font-semibold text-[#64748B] mt-0.5 tabular-nums">
                {quotaStatus.isFreeTrial
                  ? `پلن هدیه شروع (${toPersianDigits(FREE_TRIAL_BOOKING_QUOTA)} نوبت)`
                  : quotaStatus.planTitle}
                {' · '}
                تکمیل پروفایل: {toPersianDigits(completionSummary.totalPercent)}٪
              </p>
            </div>
          </div>

          {businessSlug ? (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyBookingLink}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#CBD5E1] text-[#061138] text-xs font-extrabold transition-colors cursor-pointer"
              >
                {copiedLink ? (
                  <Check className="w-3.5 h-3.5 text-[#059669]" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-[#0057FF]" />
                )}
                <span>{copiedLink ? 'کپی شد' : 'کپی لینک رزرو'}</span>
              </button>
              <Link
                to={publicProfilePath}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#061138] hover:bg-[#0B1E5B] text-white text-xs font-extrabold transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#00E5FF]" />
                <span>ویترین سالن</span>
              </Link>
            </div>
          ) : null}
        </div>
      </section>

      {/* دسته‌بندی‌های منظم تنظیمات و مدیریت کسب‌وکار */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5 items-start">
        {sections.map((section) => (
          <section
            key={section.id}
            aria-labelledby={`settings-hub-heading-${section.id}`}
            className="space-y-2"
          >
            <h2
              id={`settings-hub-heading-${section.id}`}
              className="px-1 text-xs font-black text-[#475569] tracking-tight"
            >
              {section.title}
            </h2>

            <div className="bg-white rounded-2xl border border-[#E2E8F0] divide-y divide-[#F1F5F9] overflow-hidden shadow-2xs">
              {section.rows.map((row) => (
                <Link
                  key={row.to}
                  to={row.to}
                  className="flex items-center justify-between gap-3 px-3.5 py-3 min-h-[60px] hover:bg-[#F8FAFC] active:bg-[#EFF6FF] transition-colors group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`relative w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${row.iconBgClass}`}
                    >
                      {row.icon}
                      {row.attentionDot ? (
                        <span
                          aria-label="نیازمند تکمیل"
                          className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#F59E0B] border-2 border-white"
                        />
                      ) : null}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-[13px] font-extrabold text-[#061138] group-hover:text-[#0057FF] transition-colors truncate">
                        {row.label}
                      </p>
                      <p className="text-[11px] font-medium text-[#64748B] truncate mt-0.5">
                        {row.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {row.metric ? (
                      <span className="text-[11px] font-bold text-[#334155] tabular-nums whitespace-nowrap">
                        {row.metric}
                      </span>
                    ) : null}
                    <ChevronLeft className="w-4 h-4 text-[#94A3B8] group-hover:text-[#0057FF] group-hover:-translate-x-0.5 transition-all shrink-0" />
                  </div>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
};

export default BusinessSettingsHubPage;
