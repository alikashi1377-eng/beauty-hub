import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Home,
  Minus,
  Palette,
  Plus,
  Share2,
  Sparkles,
  Tag,
} from 'lucide-react';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import {
  formatNumericInputWithCommas,
  formatPriceToman,
  getJalaliMonthCalendarGrid,
  parseNumericInput,
  toEnglishDigitsClient,
  toPersianDigits,
} from '../../utils/formatters';
import {
  CanonicalStoryColorThemeId,
  CanonicalStoryTemplateId,
  SEASONAL_OCCASION_PRESETS,
  STORY_COLOR_THEMES,
  STORY_TEMPLATE_CATALOG,
  SeasonalOccasionId,
  buildCampaignAndDiscountPayloads,
  buildStoryShareCaption,
  computeStoryDiscountPreview,
  extractAvailableStorySlotsForBusiness,
  resolveCanonicalStoryTemplate,
  resolveCanonicalStoryTheme,
} from '../../utils/storyMakerLogic';
import {
  AddStoryCircleButton,
  DEFAULT_STORY_COVER_URL,
  InstagramStoryCircle,
  InstagramStoryViewerModal,
  QuickStoryComposerModal,
} from './StorySystem';
import {
  StoryLivePosterCard,
  StoryPosterPayload,
  exportStoryPosterToPngDataUrl,
} from './StoryPosterRenderer';

type StoryWizardStep =
  | 'STEP_TEMPLATES'
  | 'STEP_CAMPAIGN_PICK'
  | 'STEP_CREATE_CAMPAIGN'
  | 'STEP_READY';

export const BusinessStoryMakerPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    currentBusiness,
    services,
    appointments,
    discountCodes,
    campaigns,
    businessStories,
    addBusinessStory,
    deleteBusinessStory,
    addCampaign,
    addDiscountCode,
    showToast,
  } = usePrototypeData();

  const paramTemplate = searchParams.get('template');
  const initialTemplate = paramTemplate
    ? resolveCanonicalStoryTemplate(paramTemplate)
    : 'GLASS_ANNOUNCEMENT';

  const [step, setStep] = useState<StoryWizardStep>(() =>
    paramTemplate ? 'STEP_READY' : 'STEP_TEMPLATES'
  );

  const [profileStoryViewerIdx, setProfileStoryViewerIdx] = useState<
    number | null
  >(null);
  const [showProfileStoryComposer, setShowProfileStoryComposer] =
    useState(false);

  const [template, setTemplate] =
    useState<CanonicalStoryTemplateId>(initialTemplate);
  const [themeId, setThemeId] = useState<CanonicalStoryColorThemeId>(() => {
    const paramTheme = searchParams.get('theme');
    if (paramTheme) return resolveCanonicalStoryTheme(paramTheme);
    const meta = STORY_TEMPLATE_CATALOG.find((t) => t.id === initialTemplate);
    return meta?.defaultTheme || 'TIMETO_ICE';
  });

  const [occasionId, setOccasionId] = useState<SeasonalOccasionId>('YALDA');
  const [headline, setHeadline] = useState<string>(
    () => searchParams.get('title') || 'جشنواره شب یلدا'
  );
  const [subheadline, setSubheadline] = useState<string>('همراه عزیز');
  const [discountType, setDiscountType] = useState<'PERCENT' | 'FIXED'>(
    'PERCENT'
  );
  const [discountValue, setDiscountValue] = useState<number>(() => {
    const v = Number(searchParams.get('discount'));
    return Number.isFinite(v) && v > 0 ? v : 20;
  });
  const [promoCodeInput, setPromoCodeInput] = useState<string>('YALDA20');
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [applyToAllServices, setApplyToAllServices] = useState<boolean>(true);
  const [usesPerCustomer, setUsesPerCustomer] = useState<number>(1);
  const [dayOffset, setDayOffset] = useState<number>(0);
  const [isSavingCampaign, setIsSavingCampaign] = useState<boolean>(false);

  // تقویم انتخاب بازه تاریخ شمسی برای کمپین
  const [calendarMonthOffset, setCalendarMonthOffset] = useState<number>(0);
  const initialCalendarGrid = useMemo(
    () => getJalaliMonthCalendarGrid(0),
    []
  );
  const defaultStartDay = useMemo(
    () =>
      initialCalendarGrid.days.find((d) => !d.isPast) ||
      initialCalendarGrid.days[0],
    [initialCalendarGrid]
  );
  const defaultEndDay = useMemo(() => {
    const startIdx = initialCalendarGrid.days.findIndex(
      (d) => d.englishDateKey === defaultStartDay?.englishDateKey
    );
    const targetIdx = Math.min(
      initialCalendarGrid.days.length - 1,
      Math.max(0, startIdx) + 3
    );
    return initialCalendarGrid.days[targetIdx] || defaultStartDay;
  }, [initialCalendarGrid, defaultStartDay]);

  const [startDateKey, setStartDateKey] = useState<string>(
    () => defaultStartDay?.englishDateKey || ''
  );
  const [endDateKey, setEndDateKey] = useState<string>(
    () => defaultEndDay?.englishDateKey || ''
  );
  const [startLabelFa, setStartLabelFa] = useState<string>(
    () =>
      defaultStartDay
        ? `${defaultStartDay.dayNumberPersian} ${defaultStartDay.monthNamePersian}`
        : 'امروز'
  );
  const [endLabelFa, setEndLabelFa] = useState<string>(
    () =>
      defaultEndDay
        ? `${defaultEndDay.dayNumberPersian} ${defaultEndDay.monthNamePersian}`
        : 'پایان هفته'
  );
  const [startEpochMs, setStartEpochMs] = useState<number | undefined>(
    () => defaultStartDay?.epochMs
  );
  const [endEpochMs, setEndEpochMs] = useState<number | undefined>(
    () => defaultEndDay?.epochMs
  );
  const [selectingBoundary, setSelectingBoundary] = useState<'START' | 'END'>(
    'START'
  );

  const [dateRangeText, setDateRangeText] = useState<string>(() =>
    defaultStartDay && defaultEndDay
      ? `${defaultStartDay.dayNumberPersian} ${defaultStartDay.monthNamePersian} تا ${defaultEndDay.dayNumberPersian} ${defaultEndDay.monthNamePersian}`
      : 'تا پایان همین هفته'
  );

  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedPromo, setCopiedPromo] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const biz = currentBusiness;
  const salonName = biz?.name || 'سالن شما';
  const handleSlug = biz?.slug || 'your-salon';
  const cityNeighborhood = [biz?.city, biz?.neighborhood]
    .filter(Boolean)
    .join(' · ');

  const bizServices = useMemo(
    () =>
      biz
        ? services.filter(
            (s) =>
              (s.businessId === biz.id || s.businessId === biz.slug) &&
              s.isActive !== false
          )
        : [],
    [biz, services]
  );

  const activeBizDiscounts = useMemo(
    () =>
      biz
        ? discountCodes.filter(
            (d) =>
              d.businessId === biz.id &&
              d.isActive &&
              (!d.expiresAtMs || d.expiresAtMs > Date.now())
          )
        : [],
    [biz, discountCodes]
  );

  const featuredServices = useMemo(() => {
    if (!applyToAllServices && selectedServiceIds.length > 0) {
      const matched = bizServices.filter((s) =>
        selectedServiceIds.includes(s.id)
      );
      if (matched.length > 0) return matched;
    }
    return bizServices;
  }, [applyToAllServices, selectedServiceIds, bizServices]);

  const sampleBasePrice = useMemo(() => {
    const firstFeatured = featuredServices[0] || bizServices[0];
    if (firstFeatured && firstFeatured.priceToman > 0) {
      return firstFeatured.priceToman;
    }
    return 1_000_000;
  }, [featuredServices, bizServices]);

  const discountPreview = useMemo(
    () =>
      computeStoryDiscountPreview({
        sampleBasePriceToman: sampleBasePrice,
        discountType,
        discountValue,
      }),
    [sampleBasePrice, discountType, discountValue]
  );

  const emptySlotsInfo = useMemo(
    () =>
      extractAvailableStorySlotsForBusiness({
        business: biz,
        appointments,
        dayOffset,
        maxSlots: 6,
      }),
    [biz, appointments, dayOffset]
  );

  const publicBookingUrl = useMemo(() => {
    if (typeof window !== 'undefined') {
      return `${window.location.origin}/me/book/${handleSlug}`;
    }
    return `https://timeto24.ir/me/book/${handleSlug}`;
  }, [handleSlug]);

  const shortDisplayUrl = `timeto24.ir/${handleSlug}`;
  const currentMonthGrid = useMemo(
    () => getJalaliMonthCalendarGrid(calendarMonthOffset),
    [calendarMonthOffset]
  );

  const buildPosterPayloadForTemplate = (
    tpl: CanonicalStoryTemplateId,
    overrideThemeId?: CanonicalStoryColorThemeId
  ): StoryPosterPayload => {
    const meta = STORY_TEMPLATE_CATALOG.find((t) => t.id === tpl);
    const resolvedTheme =
      overrideThemeId ||
      (tpl === template ? themeId : meta?.defaultTheme || 'TIMETO_NAVY');
    const tplTheme = STORY_COLOR_THEMES[resolvedTheme];

    const normalizedServices =
      featuredServices.length > 0
        ? featuredServices
        : [
            {
              id: 'sample-1',
              businessId: biz?.id || 'sample',
              title: 'خدمت تخصصی زیبایی',
              category: 'زیبایی',
              categorySlug: biz?.categorySlug || 'beauty',
              durationMinutes: 60,
              priceToman: 850_000,
              description: 'رزرو آنلاین و فوری در تایم‌تو',
            },
            {
              id: 'sample-2',
              businessId: biz?.id || 'sample',
              title: 'پکیج مراقبت و استایل',
              category: 'زیبایی',
              categorySlug: biz?.categorySlug || 'beauty',
              durationMinutes: 45,
              priceToman: 650_000,
              description: 'مراقبت تخصصی با رزرو آنلاین',
            },
          ];

    return {
      template: tpl,
      theme: tplTheme,
      occasionId,
      business: biz || null,
      salonName,
      handleSlug,
      cityNeighborhood,
      avatarUrl: biz?.avatarUrl,
      headline:
        tpl === 'GLASS_ANNOUNCEMENT'
          ? 'رزرو آنلاین بدون معطلی'
          : tpl === 'QUICK_OFFER' && headline === 'جشنواره شب یلدا'
            ? 'آفر ویژه رزرو آنلاین'
            : headline || 'جشنواره شب یلدا',
      subheadline:
        tpl === 'GLASS_ANNOUNCEMENT'
          ? 'همراه عزیز'
          : subheadline || 'رزرو آنلاین و فوری در تایم‌تو',
      dateRangeText,
      promoCode:
        tpl === 'OCCASION_PASS' || tpl === 'QUICK_OFFER'
          ? promoCodeInput.trim() || undefined
          : undefined,
      discountPreview,
      featuredServices: normalizedServices,
      emptySlotsDayLabel: emptySlotsInfo.dayLabel,
      emptySlots: emptySlotsInfo.slots,
      emptySlotsIsClosedDay: emptySlotsInfo.isClosedDay,
      shortDisplayUrl,
    };
  };

  const activePosterPayload = useMemo(
    () => buildPosterPayloadForTemplate(template, themeId),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      template,
      themeId,
      occasionId,
      biz,
      salonName,
      handleSlug,
      cityNeighborhood,
      headline,
      subheadline,
      dateRangeText,
      promoCodeInput,
      discountPreview,
      featuredServices,
      emptySlotsInfo,
      shortDisplayUrl,
    ]
  );

  const shareCaption = useMemo(
    () =>
      buildStoryShareCaption({
        template,
        businessName: salonName,
        headline:
          template === 'EMPTY_SLOTS'
            ? emptySlotsInfo.dayLabel
            : activePosterPayload.headline,
        badgeText:
          template === 'OCCASION_PASS' || template === 'QUICK_OFFER'
            ? discountPreview.badgeText
            : undefined,
        dateRangeText,
        promoCode:
          template === 'OCCASION_PASS' || template === 'QUICK_OFFER'
            ? promoCodeInput.trim() || undefined
            : undefined,
        bookingUrl: publicBookingUrl,
        slots: emptySlotsInfo.slots,
        services: featuredServices,
      }),
    [
      template,
      salonName,
      emptySlotsInfo,
      activePosterPayload.headline,
      discountPreview.badgeText,
      dateRangeText,
      promoCodeInput,
      publicBookingUrl,
      featuredServices,
    ]
  );

  const isCampaignTemplate =
    template === 'OCCASION_PASS' || template === 'QUICK_OFFER';

  const handleBackNavigation = () => {
    if (step === 'STEP_READY') {
      if (isCampaignTemplate) {
        setStep('STEP_CAMPAIGN_PICK');
      } else {
        setStep('STEP_TEMPLATES');
      }
      return;
    }
    if (step === 'STEP_CREATE_CAMPAIGN') {
      setStep('STEP_CAMPAIGN_PICK');
      return;
    }
    if (step === 'STEP_CAMPAIGN_PICK') {
      setStep('STEP_TEMPLATES');
      return;
    }
    navigate('/app/more');
  };

  const handleSelectTemplate = (nextTpl: CanonicalStoryTemplateId) => {
    setTemplate(nextTpl);
    const meta = STORY_TEMPLATE_CATALOG.find((item) => item.id === nextTpl);
    if (meta) {
      setThemeId(meta.defaultTheme);
    }

    if (nextTpl === 'QUICK_OFFER') {
      setHeadline('هدیه اولین مراجعه');
      setPromoCodeInput('WELCOME20');
      setStep('STEP_CAMPAIGN_PICK');
      return;
    }
    if (nextTpl === 'OCCASION_PASS') {
      setHeadline('جشنواره شب یلدا');
      if (!promoCodeInput.trim()) setPromoCodeInput('YALDA20');
      setStep('STEP_CAMPAIGN_PICK');
      return;
    }
    setStep('STEP_READY');
  };

  const handleSelectOccasionPreset = (id: SeasonalOccasionId) => {
    setOccasionId(id);
    const preset = SEASONAL_OCCASION_PRESETS.find((p) => p.id === id);
    if (!preset) return;
    setHeadline(preset.headline);
    setSubheadline(preset.subtitle);
    setThemeId(preset.recommendedTheme);
    if (discountType === 'PERCENT') {
      setDiscountValue(preset.suggestedPercent);
      setPromoCodeInput(`${preset.codePrefix}${preset.suggestedPercent}`);
    } else {
      setPromoCodeInput(`${preset.codePrefix}100`);
    }
  };

  const handleToggleServiceSelection = (serviceId: string) => {
    setApplyToAllServices(false);
    setSelectedServiceIds((prev) =>
      prev.includes(serviceId)
        ? prev.filter((id) => id !== serviceId)
        : [...prev, serviceId]
    );
  };

  const handlePickCalendarDay = (
    day: ReturnType<typeof getJalaliMonthCalendarGrid>['days'][number]
  ) => {
    if (day.isPast) return;
    const shortLabel = `${day.dayNumberPersian} ${day.monthNamePersian}`;

    if (selectingBoundary === 'START' || day.englishDateKey < startDateKey) {
      setStartDateKey(day.englishDateKey);
      setStartLabelFa(shortLabel);
      setStartEpochMs(day.epochMs);
      if (endDateKey < day.englishDateKey) {
        setEndDateKey(day.englishDateKey);
        setEndLabelFa(shortLabel);
        setEndEpochMs(day.epochMs);
        setDateRangeText(shortLabel);
      } else {
        setDateRangeText(
          endLabelFa && endDateKey !== day.englishDateKey
            ? `${shortLabel} تا ${endLabelFa}`
            : shortLabel
        );
      }
      setSelectingBoundary('END');
    } else {
      setEndDateKey(day.englishDateKey);
      setEndLabelFa(shortLabel);
      setEndEpochMs(day.epochMs);
      setDateRangeText(
        startLabelFa && day.englishDateKey !== startDateKey
          ? `${startLabelFa} تا ${shortLabel}`
          : shortLabel
      );
      setSelectingBoundary('START');
    }
  };

  const handleSaveCampaignAndContinue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!biz) return;
    if (headline.trim().length < 2) {
      showToast('لطفاً نام کمپین را وارد کنید.', 'warning');
      return;
    }
    if (!applyToAllServices && selectedServiceIds.length === 0) {
      showToast('حداقل یک خدمت انتخاب کنید یا گزینه همه خدمات را بزنید.', 'warning');
      return;
    }

    setIsSavingCampaign(true);
    try {
      const built = buildCampaignAndDiscountPayloads({
        businessId: biz.id,
        title: headline,
        occasionId,
        discountType,
        discountValue,
        applyToAllServices,
        applicableServiceIds: selectedServiceIds,
        usesPerCustomer,
        startEpochMs,
        endEpochMs,
        startLabelFa,
        endLabelFa,
        customPromoCode: promoCodeInput,
        existingCodes: activeBizDiscounts.map((d) => d.code),
      });

      const codeResult = await addDiscountCode(built.discountCodePayload);
      if (!codeResult.ok) {
        return;
      }

      addCampaign(built.campaignPayload);
      setPromoCodeInput(built.promoCode);
      setDateRangeText(built.dateRangeLabel);
      showToast(
        `کمپین و کد تخفیف «${built.promoCode}» ساخته شد و استوری آماده است ✓`
      );
      setStep('STEP_READY');
    } finally {
      setIsSavingCampaign(false);
    }
  };

  const handleDownloadPng = async () => {
    setIsExporting(true);
    try {
      const dataUrl = await exportStoryPosterToPngDataUrl(activePosterPayload);
      if (!dataUrl) {
        showToast('امکان تولید تصویر در این مرورگر نبود.', 'warning');
        return;
      }
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `timeto-story-${handleSlug}-${Date.now()}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast('تصویر استوری (۱۰۸۰×۱۹۲۰) با نام سالن شما ذخیره شد ✓');
    } finally {
      setIsExporting(false);
    }
  };

  const handlePublishToTimetoShowcase = async () => {
    if (!biz) return;
    const dataUrl = await exportStoryPosterToPngDataUrl(activePosterPayload);
    addBusinessStory({
      businessId: biz.id,
      title:
        template === 'EMPTY_SLOTS'
          ? `تایم‌های خالی ${emptySlotsInfo.dayLabel}`
          : activePosterPayload.headline || salonName,
      badgeLabel: isCampaignTemplate
        ? discountPreview.badgeText
        : template === 'EMPTY_SLOTS'
          ? 'تایم خالی'
          : 'رزرو آنلاین',
      caption: shareCaption,
      imageUrl: dataUrl || undefined,
      ctaLabel: 'رزرو آنلاین',
      linkedServiceId: featuredServices[0]?.id,
    });
    showToast('استوری در پروفایل تایم‌تو شما منتشر شد ✓');
  };

  const handleCopyBookingLink = async () => {
    try {
      await navigator.clipboard?.writeText(publicBookingUrl);
    } catch {
      // ignore
    }
    setCopiedLink(true);
    showToast('لینک صفحه رزرو کپی شد ✓');
    window.setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleCopyPromoCode = async () => {
    if (!promoCodeInput.trim()) return;
    try {
      await navigator.clipboard?.writeText(promoCodeInput.trim());
    } catch {
      // ignore
    }
    setCopiedPromo(true);
    showToast(`کد تخفیف ${promoCodeInput.trim()} کپی شد ✓`);
    window.setTimeout(() => setCopiedPromo(false), 2000);
  };

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard?.writeText(shareCaption);
    } catch {
      // ignore
    }
    setCopiedCaption(true);
    showToast('متن استوری و لینک رزرو کپی شد ✓');
    window.setTimeout(() => setCopiedCaption(false), 2000);
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `${salonName} — ${activePosterPayload.headline}`,
          text: shareCaption,
          url: publicBookingUrl,
        });
        return;
      } catch {
        // user cancelled
      }
    }
    await handleCopyCaption();
  };

  const headerTitle =
    step === 'STEP_CREATE_CAMPAIGN' ? 'کمپین تازه' : 'استوری‌ساز';

  const profileStories = biz
    ? businessStories.filter((st) => st.businessId === biz.id)
    : [];

  return (
    <div
      data-testid="business-story-maker-page"
      className="max-w-3xl mx-auto pb-8 space-y-6"
    >
      {/* نوار کپسولی بالای صفحه */}
      <header className="flex items-center justify-between h-14 px-4 rounded-full bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 shadow-2xs">
        <button
          type="button"
          onClick={handleBackNavigation}
          aria-label="بازگشت به مرحله قبل"
          className="w-9 h-9 rounded-full hover:bg-[#F1F5F9] dark:hover:bg-slate-800 flex items-center justify-center text-[#061138] dark:text-slate-100 cursor-pointer transition-colors"
        >
          <ChevronRight className="w-5 h-5" />
        </button>

        <h1 className="text-sm sm:text-base font-black text-[#061138] dark:text-white">
          {headerTitle}
        </h1>

        <Link
          to="/app"
          aria-label="پیشخوان سالن"
          className="w-9 h-9 rounded-full hover:bg-[#F1F5F9] dark:hover:bg-slate-800 flex items-center justify-center text-[#64748B] dark:text-slate-300 transition-colors"
        >
          <Home className="w-4 h-4" />
        </Link>
      </header>

      {/* گام ۱: گالری ۵ قالب خلاقانه شخصی‌سازی‌شده با اطلاعات هر سالن */}
      {step === 'STEP_TEMPLATES' ? (
        <div className="space-y-5">
          {biz ? (
            <div
              data-testid="profile-edit-stories-card"
              className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 px-3.5 py-2.5 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar">
                <AddStoryCircleButton
                  size="sm"
                  label="استوری سریع"
                  testId="profile-edit-add-story-btn"
                  onClick={() => setShowProfileStoryComposer(true)}
                />
                {profileStories.map((st, idx) => (
                  <InstagramStoryCircle
                    key={st.id}
                    size="sm"
                    title={st.title}
                    imageUrl={st.imageUrl}
                    fallbackAvatar={biz.avatarUrl || DEFAULT_STORY_COVER_URL}
                    onClick={() => setProfileStoryViewerIdx(idx)}
                  />
                ))}
              </div>
              <span className="text-[11px] font-bold text-[#64748B] dark:text-slate-400 whitespace-nowrap shrink-0 tabular-nums">
                {profileStories.length > 0
                  ? `${toPersianDigits(profileStories.length)} استوری پروفایل`
                  : 'استوری پروفایل'}
              </span>

              <InstagramStoryViewerModal
                stories={profileStories}
                activeIndex={profileStoryViewerIdx}
                onChangeIndex={setProfileStoryViewerIdx}
                displayName={biz.name}
                avatarUrl={biz.avatarUrl || DEFAULT_STORY_COVER_URL}
                businessSlug={biz.slug}
                canDelete
                onDeleteStory={deleteBusinessStory}
              />

              <QuickStoryComposerModal
                open={showProfileStoryComposer}
                onClose={() => setShowProfileStoryComposer(false)}
                business={biz}
                services={bizServices}
                onPublish={(input) => addBusinessStory(input)}
                onShowToast={showToast}
              />
            </div>
          ) : null}

          <section className="space-y-3" aria-label="انتخاب قالب استوری">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-base sm:text-lg font-black text-[#061138] dark:text-white">
                قالب‌ها
              </h2>
              <span className="text-xs font-bold text-[#94A3B8]">
                یکی را انتخاب کنید
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 sm:gap-4">
              {STORY_TEMPLATE_CATALOG.map((item) => {
                const thumbPayload = buildPosterPayloadForTemplate(
                  item.id,
                  item.defaultTheme
                );
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`story-template-${item.id}`}
                    onClick={() => handleSelectTemplate(item.id)}
                    className="group relative rounded-3xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 text-right hover:border-[#0057FF] hover:shadow-md transition-all cursor-pointer flex flex-col gap-2"
                  >
                    <div className="relative w-full overflow-hidden rounded-2xl pointer-events-none">
                      <StoryLivePosterCard
                        payload={thumbPayload}
                        compactThumbnail
                      />
                      <span
                        className={`absolute top-2 left-2 px-2 py-0.5 rounded-full text-[9.5px] font-black shadow-2xs ${
                          item.id === 'OCCASION_PASS'
                            ? 'bg-[#FFE4E6] text-[#9E1332]'
                            : item.id === 'SERVICE_MENU'
                              ? 'bg-[#FCE7F3] text-[#9D174D]'
                              : 'bg-[#EFF6FF] text-[#0057FF]'
                        }`}
                      >
                        {item.shortTag}
                      </span>
                    </div>

                    <div className="px-1 flex items-center justify-between gap-1">
                      <div className="min-w-0">
                        <p className="text-xs sm:text-[13px] font-black text-[#061138] dark:text-white truncate">
                          {item.title}
                        </p>
                        <p className="text-[10px] font-semibold text-[#64748B] dark:text-slate-400 truncate">
                          مخصوص «{salonName}»
                        </p>
                      </div>
                      <ChevronLeft className="w-4 h-4 text-[#94A3B8] group-hover:text-[#0057FF] shrink-0" />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      ) : null}

      {/* گام ۲: انتخاب کمپین فعال یا ساخت کمپین جدید */}
      {step === 'STEP_CAMPAIGN_PICK' ? (
        <section
          data-testid="story-step-campaign-pick"
          className="max-w-md mx-auto space-y-4 pt-2"
        >
          <p className="text-xs sm:text-sm font-extrabold text-[#334155] dark:text-slate-300 px-1">
            استوری برای کدام کمپین؟
          </p>

          {activeBizDiscounts.length === 0 && campaigns.length === 0 ? (
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 p-6 sm:p-8 text-center space-y-4 shadow-2xs">
              <div className="space-y-1.5">
                <h2 className="text-base font-black text-[#061138] dark:text-white">
                  کمپین فعالی ندارید.
                </h2>
                <p className="text-xs text-[#64748B] dark:text-slate-400 leading-relaxed">
                  اول یک کمپین بسازید، بعد استوری‌اش را اینجا آماده تحویل بگیرید.
                </p>
              </div>

              <button
                type="button"
                data-testid="open-create-campaign-step-btn"
                onClick={() => setStep('STEP_CREATE_CAMPAIGN')}
                className="w-full py-3.5 px-5 rounded-2xl bg-[#0F172A] hover:bg-[#061138] text-white text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>ساخت کمپین</span>
              </button>

              <button
                type="button"
                onClick={() => setStep('STEP_READY')}
                className="text-xs font-bold text-[#0057FF] hover:underline cursor-pointer"
              >
                ساخت سریع استوری بدون ثبت کد
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="space-y-2">
                {activeBizDiscounts.map((dc) => {
                  const discountText =
                    dc.discountType === 'PERCENT'
                      ? `${toPersianDigits(dc.discountValue)}٪ تخفیف`
                      : `${formatPriceToman(dc.discountValue)} تخفیف`;
                  return (
                    <button
                      key={dc.id}
                      type="button"
                      onClick={() => {
                        setHeadline(dc.title || `جشنواره ${dc.code}`);
                        setDiscountType(dc.discountType);
                        setDiscountValue(dc.discountValue);
                        setPromoCodeInput(dc.code);
                        if (
                          !dc.applyToAllServices &&
                          dc.applicableServiceIds.length > 0
                        ) {
                          setApplyToAllServices(false);
                          setSelectedServiceIds(dc.applicableServiceIds);
                        } else {
                          setApplyToAllServices(true);
                        }
                        setStep('STEP_READY');
                      }}
                      className="w-full rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 hover:border-[#0057FF] px-4 py-3.5 flex items-center justify-between gap-3 text-right cursor-pointer transition-all shadow-2xs"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-sm font-black text-[#061138] dark:text-white truncate">
                          {dc.title || 'کمپین تخفیف'}
                        </p>
                        <p className="text-xs font-bold text-[#64748B] dark:text-slate-400 tabular-nums">
                          {discountText} · کد{' '}
                          <span dir="ltr" className="text-[#0057FF] font-black">
                            {dc.code}
                          </span>
                        </p>
                      </div>
                      <ChevronLeft className="w-4 h-4 text-[#94A3B8] shrink-0" />
                    </button>
                  );
                })}

                {campaigns
                  .filter(
                    (cmp) =>
                      !activeBizDiscounts.some((dc) => dc.title === cmp.title)
                  )
                  .map((cmp) => (
                    <button
                      key={cmp.id}
                      type="button"
                      onClick={() => {
                        setHeadline(cmp.title);
                        if (cmp.discountPercent > 0) {
                          setDiscountType('PERCENT');
                          setDiscountValue(cmp.discountPercent);
                        }
                        if (cmp.createdAtJalali) {
                          setDateRangeText(cmp.createdAtJalali);
                        }
                        setStep('STEP_READY');
                      }}
                      className="w-full rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 hover:border-[#0057FF] px-4 py-3.5 flex items-center justify-between gap-3 text-right cursor-pointer transition-all shadow-2xs"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-sm font-black text-[#061138] dark:text-white truncate">
                          {cmp.title}
                        </p>
                        <p className="text-xs font-bold text-[#64748B] dark:text-slate-400 tabular-nums">
                          {toPersianDigits(cmp.discountPercent)}٪ تخفیف ·{' '}
                          {cmp.createdAtJalali}
                        </p>
                      </div>
                      <ChevronLeft className="w-4 h-4 text-[#94A3B8] shrink-0" />
                    </button>
                  ))}
              </div>

              <button
                type="button"
                data-testid="open-create-campaign-step-btn"
                onClick={() => setStep('STEP_CREATE_CAMPAIGN')}
                className="w-full py-3.5 px-5 rounded-2xl bg-[#0F172A] hover:bg-[#061138] text-white text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>ساخت کمپین جدید</span>
              </button>
            </div>
          )}
        </section>
      ) : null}

      {/* گام ۳: ساخت کمپین تازه */}
      {step === 'STEP_CREATE_CAMPAIGN' ? (
        <form
          onSubmit={(e) => void handleSaveCampaignAndContinue(e)}
          data-testid="inline-campaign-creator-form"
          className="max-w-lg mx-auto space-y-4"
        >
          {/* انتخاب سریع مناسبت‌های کاربردی سالن */}
          <div className="flex flex-wrap gap-1.5">
            {SEASONAL_OCCASION_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectOccasionPreset(preset.id)}
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                  occasionId === preset.id
                    ? 'bg-[#061138] border-[#061138] text-white'
                    : 'bg-white dark:bg-slate-900 border-[#E2E8F0] dark:border-slate-800 text-[#334155] dark:text-slate-200'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="story-campaign-headline"
                className="block text-xs font-bold text-[#64748B] dark:text-slate-400 px-1"
              >
                نام کمپین
              </label>
              <input
                id="story-campaign-headline"
                type="text"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="مثلاً جشنواره شب یلدا"
                className="w-full rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 text-xs font-bold text-[#061138] dark:text-white focus:border-[#0057FF] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="story-promo-code-input"
                className="block text-xs font-bold text-[#64748B] dark:text-slate-400 px-1"
              >
                کد تخفیف واقعی
              </label>
              <input
                id="story-promo-code-input"
                dir="ltr"
                type="text"
                value={promoCodeInput}
                onChange={(e) =>
                  setPromoCodeInput(
                    toEnglishDigitsClient(e.target.value)
                      .replace(/[^A-Za-z0-9_-]/g, '')
                      .toUpperCase()
                  )
                }
                placeholder="YALDA20"
                className="w-full rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 text-xs font-black text-left text-[#061138] dark:text-white tracking-wider focus:border-[#0057FF] focus:outline-none"
              />
            </div>
          </div>

          {/* خدمات کمپین */}
          <div className="space-y-1.5">
            <span className="block text-xs font-bold text-[#64748B] dark:text-slate-400 px-1">
              خدمت‌های کمپین
            </span>
            <div className="rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-2">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setApplyToAllServices(true);
                    setSelectedServiceIds([]);
                  }}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                    applyToAllServices
                      ? 'bg-[#061138] border-[#061138] text-white'
                      : 'bg-[#F8FAFC] dark:bg-slate-800 border-[#E2E8F0] dark:border-slate-700 text-[#334155] dark:text-slate-300'
                  }`}
                >
                  همهٔ خدمت‌ها
                </button>
                {bizServices.map((srv) => {
                  const isPicked =
                    !applyToAllServices && selectedServiceIds.includes(srv.id);
                  return (
                    <button
                      key={srv.id}
                      type="button"
                      onClick={() => handleToggleServiceSelection(srv.id)}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                        isPicked
                          ? 'bg-[#0057FF] border-[#0057FF] text-white'
                          : 'bg-[#F8FAFC] dark:bg-slate-800 border-[#E2E8F0] dark:border-slate-700 text-[#334155] dark:text-slate-300'
                      }`}
                    >
                      {srv.title}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] font-bold text-[#94A3B8] tabular-nums">
                {applyToAllServices
                  ? 'روی همهٔ خدمات سالن اعمال می‌شود'
                  : `${toPersianDigits(selectedServiceIds.length)} خدمت انتخاب شده`}
              </p>
            </div>
          </div>

          {/* نوع و درصد تخفیف */}
          <div className="space-y-1.5">
            <span className="block text-xs font-bold text-[#64748B] dark:text-slate-400 px-1">
              نوع تخفیف
            </span>
            <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#F1F5F9] dark:bg-slate-800">
              <button
                type="button"
                onClick={() => {
                  setDiscountType('PERCENT');
                  if (discountValue > 90) setDiscountValue(20);
                }}
                className={`py-2.5 rounded-xl text-xs font-black cursor-pointer transition-colors ${
                  discountType === 'PERCENT'
                    ? 'bg-white dark:bg-slate-900 text-[#061138] dark:text-white border border-[#0057FF]/30 shadow-2xs'
                    : 'text-[#64748B]'
                }`}
              >
                درصدی
              </button>
              <button
                type="button"
                onClick={() => {
                  setDiscountType('FIXED');
                  if (discountValue < 10_000) setDiscountValue(150_000);
                }}
                className={`py-2.5 rounded-xl text-xs font-black cursor-pointer transition-colors ${
                  discountType === 'FIXED'
                    ? 'bg-white dark:bg-slate-900 text-[#061138] dark:text-white border border-[#0057FF]/30 shadow-2xs'
                    : 'text-[#64748B]'
                }`}
              >
                مبلغ ثابت
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="story-discount-value"
                className="block text-xs font-bold text-[#64748B] dark:text-slate-400 px-1"
              >
                {discountType === 'PERCENT'
                  ? 'درصد تخفیف (%)'
                  : 'مبلغ تخفیف (تومان)'}
              </label>
              <input
                id="story-discount-value"
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={
                  discountValue > 0
                    ? formatNumericInputWithCommas(discountValue)
                    : ''
                }
                placeholder={discountType === 'PERCENT' ? '20' : '150,000'}
                onChange={(e) => {
                  const parsed = parseNumericInput(e.target.value);
                  const capped =
                    discountType === 'PERCENT'
                      ? Math.min(95, parsed)
                      : Math.min(50_000_000, parsed);
                  setDiscountValue(capped);
                }}
                className="w-full rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2.5 text-xs font-black text-left text-[#061138] dark:text-white tabular-nums focus:border-[#0057FF] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-bold text-[#64748B] dark:text-slate-400 px-1">
                تعداد استفادهٔ هر مشتری
              </span>
              <div className="flex items-center justify-between rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-1.5">
                <button
                  type="button"
                  onClick={() => setUsesPerCustomer((c) => Math.max(1, c - 1))}
                  aria-label="کاهش دفعات استفاده"
                  className="w-7 h-7 rounded-xl bg-[#F1F5F9] dark:bg-slate-800 text-[#061138] dark:text-white flex items-center justify-center cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="text-xs font-black text-[#061138] dark:text-white tabular-nums">
                  {toPersianDigits(usesPerCustomer)} بار
                </span>
                <button
                  type="button"
                  onClick={() => setUsesPerCustomer((c) => Math.min(10, c + 1))}
                  aria-label="افزایش دفعات استفاده"
                  className="w-7 h-7 rounded-xl bg-[#F1F5F9] dark:bg-slate-800 text-[#061138] dark:text-white flex items-center justify-center cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          <p
            data-testid="story-live-price-preview"
            className="text-xs font-bold text-[#059669] dark:text-emerald-400 px-1 tabular-nums"
          >
            خدمت {formatPriceToman(discountPreview.originalPriceToman)} با این
            کمپین می‌شود{' '}
            <span className="font-black underline">
              {formatPriceToman(discountPreview.discountedPriceToman)}
            </span>
          </p>

          {/* روزهای کمپین با تقویم شمسی */}
          <div className="space-y-2">
            <span className="block text-xs font-bold text-[#64748B] dark:text-slate-400 px-1">
              روزهای کمپین
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSelectingBoundary('START')}
                className={`p-3 rounded-2xl border text-right cursor-pointer transition-colors ${
                  selectingBoundary === 'START'
                    ? 'border-[#0057FF] bg-white dark:bg-slate-900'
                    : 'border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900'
                }`}
              >
                <span className="block text-[10px] font-bold text-[#94A3B8]">
                  از
                </span>
                <span className="text-xs font-black text-[#061138] dark:text-white tabular-nums">
                  {startLabelFa} {currentMonthGrid.yearPersian}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setSelectingBoundary('END')}
                className={`p-3 rounded-2xl border text-right cursor-pointer transition-colors ${
                  selectingBoundary === 'END'
                    ? 'border-[#0057FF] bg-white dark:bg-slate-900'
                    : 'border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900'
                }`}
              >
                <span className="block text-[10px] font-bold text-[#94A3B8]">
                  تا
                </span>
                <span className="text-xs font-black text-[#061138] dark:text-white tabular-nums">
                  {endLabelFa} {currentMonthGrid.yearPersian}
                </span>
              </button>
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() =>
                    setCalendarMonthOffset((m) => Math.max(0, m - 1))
                  }
                  aria-label="ماه قبل"
                  className="w-7 h-7 rounded-lg hover:bg-[#F1F5F9] dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer text-[#334155] dark:text-slate-300"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <span className="text-xs font-black text-[#061138] dark:text-white">
                  {currentMonthGrid.monthNamePersian}{' '}
                  {currentMonthGrid.yearPersian}
                </span>
                <button
                  type="button"
                  onClick={() => setCalendarMonthOffset((m) => m + 1)}
                  aria-label="ماه بعد"
                  className="w-7 h-7 rounded-lg hover:bg-[#F1F5F9] dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer text-[#334155] dark:text-slate-300"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-[#94A3B8]">
                {['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'].map((wd) => (
                  <span key={wd}>{wd}</span>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1 text-center">
                {Array.from({
                  length: currentMonthGrid.firstDayWeekdayOffset,
                }).map((_, idx) => (
                  <span key={`pad-${idx}`} />
                ))}
                {currentMonthGrid.days.map((day) => {
                  const isStart = day.englishDateKey === startDateKey;
                  const isEnd = day.englishDateKey === endDateKey;
                  const inRange =
                    startDateKey &&
                    endDateKey &&
                    day.englishDateKey >= startDateKey &&
                    day.englishDateKey <= endDateKey;
                  return (
                    <button
                      key={day.englishDateKey}
                      type="button"
                      disabled={day.isPast}
                      onClick={() => handlePickCalendarDay(day)}
                      className={`h-8 rounded-lg text-xs font-bold tabular-nums transition-colors ${
                        day.isPast
                          ? 'text-[#CBD5E1] dark:text-slate-700 cursor-not-allowed'
                          : isStart || isEnd
                            ? 'bg-[#061138] text-white font-black cursor-pointer'
                            : inRange
                              ? 'bg-[#EFF6FF] dark:bg-slate-800 text-[#0057FF] cursor-pointer'
                              : 'text-[#334155] dark:text-slate-200 hover:bg-[#F1F5F9] dark:hover:bg-slate-800 cursor-pointer'
                      }`}
                    >
                      {day.dayNumberPersian}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSavingCampaign}
            data-testid="save-campaign-and-code-btn"
            className="w-full py-3.5 px-5 rounded-2xl bg-[#0F172A] hover:bg-[#061138] disabled:opacity-60 text-white text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Sparkles className="w-4 h-4 text-[#00E5FF]" />
            <span>
              {isSavingCampaign
                ? 'در حال ثبت کمپین...'
                : 'ذخیرهٔ کمپین و ساخت استوری'}
            </span>
          </button>
        </form>
      ) : null}

      {/* گام ۴: تصویر استوری آماده است (به‌همراه انتخاب سریع رنگبندی و تنظیمات سبک هر قالب) */}
      {step === 'STEP_READY' ? (
        <section
          data-testid="story-step-ready"
          className="flex flex-col items-center text-center space-y-4"
        >
          <div className="space-y-1 max-w-md">
            <h2 className="text-lg sm:text-xl font-black text-[#061138] dark:text-white">
              تصویر <span className="text-[#0057FF]">استوری</span> شما آماده است
            </h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400 leading-relaxed">
              رنگبندی دلخواهتان را انتخاب کنید، تصویر را ذخیره کنید و با لینک
              اختصاصی‌تان در اینستاگرام و واتساپ منتشر کنید.
            </p>
          </div>

          <div className="w-full flex justify-center">
            <StoryLivePosterCard payload={activePosterPayload} />
          </div>

          <div className="w-full max-w-[330px] space-y-3 pt-1">
            {/* تنظیم سریع روز برای قالب ساعت‌های خالی */}
            {template === 'EMPTY_SLOTS' ? (
              <div className="space-y-2">
                <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 p-1">
                  {[
                    { offset: 0, label: 'امروز' },
                    { offset: 1, label: 'فردا' },
                    { offset: 2, label: 'پس‌فردا' },
                  ].map((opt) => (
                    <button
                      key={opt.offset}
                      type="button"
                      onClick={() => setDayOffset(opt.offset)}
                      className={`py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
                        dayOffset === opt.offset
                          ? 'bg-[#061138] text-white'
                          : 'text-[#64748B] hover:text-[#061138]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                {emptySlotsInfo.isClosedDay ? (
                  <p className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[11px] font-bold text-[#B91C1C]">
                    «{emptySlotsInfo.dayLabel}» در ساعات کاری سالن تعطیل است؛ برای نمایش تایم‌های خالی روز کاری دیگری را انتخاب کنید.
                  </p>
                ) : emptySlotsInfo.slots.length === 0 ? (
                  <p className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-[11px] font-bold text-[#92400E]">
                    در «{emptySlotsInfo.dayLabel}» ساعت خالی برای رزرو باقی نمانده است.
                  </p>
                ) : null}
              </div>
            ) : null}

            {/* انتخاب سریع خدمات برای قالب منوی خدمات */}
            {template === 'SERVICE_MENU' && bizServices.length > 0 ? (
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {bizServices.slice(0, 6).map((srv) => {
                  const isPicked =
                    applyToAllServices || selectedServiceIds.includes(srv.id);
                  return (
                    <button
                      key={srv.id}
                      type="button"
                      onClick={() => {
                        if (applyToAllServices) {
                          setApplyToAllServices(false);
                          setSelectedServiceIds([srv.id]);
                        } else {
                          handleToggleServiceSelection(srv.id);
                        }
                      }}
                      className={`px-2.5 py-1 rounded-xl border text-[11px] font-bold cursor-pointer transition-colors ${
                        isPicked
                          ? 'bg-[#061138] border-[#061138] text-white'
                          : 'bg-white dark:bg-slate-900 border-[#E2E8F0] dark:border-slate-800 text-[#475569]'
                      }`}
                    >
                      {srv.title}
                    </button>
                  );
                })}
              </div>
            ) : null}

            {/* پالت رنگبندی سریع روی استوری */}
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 px-3 py-2 flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold text-[#475569] dark:text-slate-300 inline-flex items-center gap-1 shrink-0">
                <Palette className="w-3.5 h-3.5 text-[#0057FF]" />
                <span>رنگبندی:</span>
              </span>
              <div className="flex items-center gap-2">
                {Object.values(STORY_COLOR_THEMES).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    title={t.label}
                    aria-label={`رنگبندی ${t.label}`}
                    data-testid={`story-theme-${t.id}`}
                    onClick={() => setThemeId(t.id)}
                    className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                      themeId === t.id
                        ? 'scale-110 ring-2 ring-offset-2 ring-[#0057FF]'
                        : 'opacity-80 hover:opacity-100'
                    }`}
                    style={{
                      background: `linear-gradient(135deg, ${t.bgStart}, ${t.bgEnd})`,
                    }}
                  />
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="w-full py-3.5 px-5 rounded-2xl bg-[#0F172A] hover:bg-[#061138] text-white text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-sm"
            >
              <Share2 className="w-4 h-4 text-[#00E5FF]" />
              <span>
                {copiedCaption
                  ? 'متن و لینک کپی شد ✓'
                  : 'ارسال به اینستاگرام و واتساپ'}
              </span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="download-story-png-btn"
                onClick={() => void handleDownloadPng()}
                disabled={isExporting}
                className="py-2.5 px-3 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 hover:border-[#0057FF] text-xs font-extrabold text-[#061138] dark:text-white inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-[#0057FF]" />
                <span>
                  {isExporting ? 'در حال آماده...' : 'ذخیرهٔ تصویر'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopyBookingLink()}
                className="py-2.5 px-3 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 hover:border-[#0057FF] text-xs font-extrabold text-[#0057FF] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                {copiedLink ? (
                  <Check className="w-3.5 h-3.5 text-[#059669]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedLink ? 'کپی شد ✓' : 'کپی لینک صفحه'}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
              {isCampaignTemplate && promoCodeInput.trim() ? (
                <button
                  type="button"
                  onClick={() => void handleCopyPromoCode()}
                  className="px-3 py-1.5 rounded-xl bg-[#FFF1F2] text-[#9E1332] text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
                >
                  <Tag className="w-3 h-3" />
                  <span>
                    {copiedPromo
                      ? 'کپی شد ✓'
                      : `کپی کد ${promoCodeInput.trim()}`}
                  </span>
                </button>
              ) : null}

              {biz ? (
                <button
                  type="button"
                  data-testid="publish-to-timeto-stories-btn"
                  onClick={() => void handlePublishToTimetoShowcase()}
                  className="px-3 py-1.5 rounded-xl bg-[#EFF6FF] text-[#0057FF] text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>انتشار در استوری پروفایل</span>
                </button>
              ) : null}
            </div>

            <div className="pt-1">
              <button
                type="button"
                onClick={() => setStep('STEP_TEMPLATES')}
                className="text-xs font-bold text-[#64748B] hover:text-[#0057FF] cursor-pointer"
              >
                تغییر قالب یا ساخت استوری دیگر
              </button>
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
};

export default BusinessStoryMakerPage;
