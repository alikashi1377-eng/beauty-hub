import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CalendarClock,
  Check,
  Copy,
  Download,
  Instagram,
  Share2,
  Sparkles,
  Tag,
  Wand2,
} from 'lucide-react';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import { BusinessType } from '../../types';
import { formatPriceToman, toPersianDigits } from '../../utils/formatters';
import {
  STORY_COLOR_THEMES,
  StoryColorThemeId,
  StoryTemplateType,
  buildStoryShareCaption,
  computeStoryDiscountPreview,
  extractAvailableStorySlotsForBusiness,
} from '../../utils/storyMakerLogic';
import { PageHeader } from '../ui/PageHeader';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import {
  AddStoryCircleButton,
  DEFAULT_STORY_COVER_URL,
  InstagramStoryCircle,
  InstagramStoryViewerModal,
  QuickStoryComposerModal,
} from './StorySystem';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export const BusinessStoryMakerPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const {
    currentBusiness,
    services,
    appointments,
    discountCodes,
    businessStories,
    addBusinessStory,
    deleteBusinessStory,
    showToast,
  } = usePrototypeData();
  const [profileStoryViewerIdx, setProfileStoryViewerIdx] = useState<
    number | null
  >(null);
  const [showProfileStoryComposer, setShowProfileStoryComposer] =
    useState(false);

  const initialTemplate: StoryTemplateType = (() => {
    const t = String(searchParams.get('template') || '').toUpperCase();
    if (t === 'EMPTY_SLOTS' || t === 'SALON_SHOWCASE') return t;
    return 'DISCOUNT_CAMPAIGN';
  })();

  const [template, setTemplate] = useState<StoryTemplateType>(initialTemplate);
  const [themeId, setThemeId] = useState<StoryColorThemeId>('TIMETO_NAVY');
  const [headline, setHeadline] = useState<string>(
    () => searchParams.get('title') || 'جشنواره تخفیف ویژه'
  );
  const [discountType, setDiscountType] = useState<'PERCENT' | 'FIXED'>(
    'PERCENT'
  );
  const [discountValue, setDiscountValue] = useState<number>(() => {
    const v = Number(searchParams.get('discount'));
    return Number.isFinite(v) && v > 0 ? v : 20;
  });
  const [dateRangeText, setDateRangeText] = useState<string>(
    'تا پایان همین هفته'
  );
  const [dayOffset, setDayOffset] = useState<number>(0);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const biz = currentBusiness;
  const salonName = biz?.name || 'کسب‌وکار شما';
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
        ? discountCodes.filter((d) => d.businessId === biz.id && d.isActive)
        : [],
    [biz, discountCodes]
  );

  const sampleBasePrice = useMemo(() => {
    if (bizServices.length > 0 && bizServices[0].priceToman > 0) {
      return bizServices[0].priceToman;
    }
    return 1_000_000;
  }, [bizServices]);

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
    const slug = biz?.slug || 'salon';
    if (typeof window !== 'undefined') {
      return `${window.location.origin}/me/book/${slug}`;
    }
    return `https://timeto.ir/me/book/${slug}`;
  }, [biz?.slug]);

  const shortDisplayUrl = useMemo(() => {
    const slug = biz?.slug || 'your-salon';
    return `timeto.ir/${slug}`;
  }, [biz?.slug]);

  const theme = STORY_COLOR_THEMES[themeId];

  const shareCaption = useMemo(
    () =>
      buildStoryShareCaption({
        template,
        businessName: salonName,
        headline:
          template === 'EMPTY_SLOTS' ? emptySlotsInfo.dayLabel : headline,
        badgeText:
          template === 'DISCOUNT_CAMPAIGN'
            ? discountPreview.badgeText
            : undefined,
        dateRangeText,
        bookingUrl: publicBookingUrl,
        slots: emptySlotsInfo.slots,
        services: bizServices,
      }),
    [
      template,
      salonName,
      emptySlotsInfo,
      headline,
      discountPreview.badgeText,
      dateRangeText,
      publicBookingUrl,
      bizServices,
    ]
  );

  const renderStoryToDataUrl = (): string | null => {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // پس‌زمینه گرادینت
    const grad = ctx.createLinearGradient(0, 0, 1080, 1920);
    grad.addColorStop(0, theme.bgStart);
    grad.addColorStop(1, theme.bgEnd);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1920);

    // هاله‌های نوری نرم
    ctx.save();
    const glow1 = ctx.createRadialGradient(880, 320, 40, 880, 320, 480);
    glow1.addColorStop(0, `${theme.accent}44`);
    glow1.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow1;
    ctx.fillRect(0, 0, 1080, 1920);

    const glow2 = ctx.createRadialGradient(200, 1550, 40, 200, 1550, 460);
    glow2.addColorStop(0, `${theme.accent}33`);
    glow2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow2;
    ctx.fillRect(0, 0, 1080, 1920);
    ctx.restore();

    ctx.direction = 'rtl';
    ctx.textAlign = 'center';

    // برند بالای پوستر
    drawRoundedRect(ctx, 350, 120, 380, 74, 37);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fill();
    ctx.fillStyle = theme.accent;
    ctx.font = '800 34px Estedad, system-ui, sans-serif';
    ctx.fillText('Timeto · رزرو آنلاین', 540, 169);

    // نام سالن
    ctx.fillStyle = theme.textColor;
    ctx.font = '900 66px Estedad, system-ui, sans-serif';
    ctx.fillText(salonName, 540, 320);

    if (biz?.city || biz?.neighborhood) {
      ctx.fillStyle = theme.mutedText;
      ctx.font = '600 34px Estedad, system-ui, sans-serif';
      ctx.fillText(
        `${biz.city || ''}${biz.neighborhood ? ` · ${biz.neighborhood}` : ''}`,
        540,
        385
      );
    }

    // کارت اصلی میانی
    drawRoundedRect(ctx, 88, 480, 904, 920, 56);
    ctx.fillStyle = theme.cardBg;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.stroke();

    if (template === 'DISCOUNT_CAMPAIGN') {
      // بج درصد تخفیف
      drawRoundedRect(ctx, 270, 560, 540, 130, 65);
      ctx.fillStyle = theme.badgeBg;
      ctx.fill();
      ctx.fillStyle = theme.badgeText;
      ctx.font = '900 62px Estedad, system-ui, sans-serif';
      ctx.fillText(discountPreview.badgeText, 540, 646);

      ctx.fillStyle = theme.textColor;
      ctx.font = '900 58px Estedad, system-ui, sans-serif';
      ctx.fillText(headline || 'جشنواره تخفیف ویژه', 540, 815);

      ctx.fillStyle = theme.mutedText;
      ctx.font = '700 36px Estedad, system-ui, sans-serif';
      ctx.fillText(`اعتبار: ${dateRangeText || 'زمان محدود'}`, 540, 900);

      // کارت نمونه قیمت
      drawRoundedRect(ctx, 160, 980, 760, 210, 36);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fill();
      ctx.fillStyle = theme.mutedText;
      ctx.font = '700 34px Estedad, system-ui, sans-serif';
      ctx.fillText(
        `به‌جای ${formatPriceToman(discountPreview.originalPriceToman)}`,
        540,
        1060
      );
      ctx.fillStyle = theme.accent;
      ctx.font = '900 54px Estedad, system-ui, sans-serif';
      ctx.fillText(
        `فقط ${formatPriceToman(discountPreview.discountedPriceToman)}`,
        540,
        1145
      );

      ctx.fillStyle = theme.mutedText;
      ctx.font = '600 32px Estedad, system-ui, sans-serif';
      ctx.fillText('ظرفیت نوبت‌های تخفیف‌دار محدود است', 540, 1310);
    } else if (template === 'EMPTY_SLOTS') {
      ctx.fillStyle = theme.accent;
      ctx.font = '800 40px Estedad, system-ui, sans-serif';
      ctx.fillText('تایم‌های خالی قابل رزرو', 540, 585);

      ctx.fillStyle = theme.textColor;
      ctx.font = '900 62px Estedad, system-ui, sans-serif';
      ctx.fillText(emptySlotsInfo.dayLabel, 540, 680);

      const slotsToDraw =
        emptySlotsInfo.slots.length > 0
          ? emptySlotsInfo.slots
          : ['۱۱:۰۰', '۱۳:۳۰', '۱۶:۰۰', '۱۸:۳۰'];
      slotsToDraw.slice(0, 6).forEach((slot, i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const bx = col === 0 ? 560 : 155;
        const by = 770 + row * 165;
        drawRoundedRect(ctx, bx, by, 365, 125, 32);
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fill();
        ctx.fillStyle = theme.textColor;
        ctx.font = '900 50px Estedad, system-ui, sans-serif';
        ctx.fillText(slot, bx + 182, by + 80);
      });
    } else {
      ctx.fillStyle = theme.accent;
      ctx.font = '800 42px Estedad, system-ui, sans-serif';
      ctx.fillText('رزرو آنلاین ۲۴ ساعته بدون معطلی', 540, 595);

      ctx.fillStyle = theme.textColor;
      ctx.font = '900 58px Estedad, system-ui, sans-serif';
      ctx.fillText(headline || 'خدمات تخصصی ما', 540, 690);

      const showcaseServices = bizServices.slice(0, 4);
      showcaseServices.forEach((srv, idx) => {
        const y = 785 + idx * 135;
        drawRoundedRect(ctx, 150, y, 780, 105, 28);
        ctx.fillStyle = 'rgba(255,255,255,0.13)';
        ctx.fill();
        ctx.fillStyle = theme.textColor;
        ctx.font = '800 36px Estedad, system-ui, sans-serif';
        ctx.fillText(
          `${srv.title} · ${formatPriceToman(srv.priceToman)}`,
          540,
          y + 66
        );
      });
    }

    // دکمه لینک رزرو پایین استوری
    drawRoundedRect(ctx, 150, 1510, 780, 130, 65);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.fillStyle = '#061138';
    ctx.font = '900 42px Estedad, system-ui, sans-serif';
    ctx.fillText('لینک رزرو آنلاین در بایو صفحه', 540, 1592);

    ctx.fillStyle = theme.accent;
    ctx.font = '700 36px system-ui, sans-serif';
    ctx.fillText(shortDisplayUrl, 540, 1735);

    return canvas.toDataURL('image/png');
  };

  const handleDownloadPng = () => {
    setIsExporting(true);
    try {
      const dataUrl = renderStoryToDataUrl();
      if (!dataUrl) {
        showToast('امکان تولید تصویر در این مرورگر نبود.', 'warning');
        return;
      }
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `timeto-story-${biz?.slug || 'salon'}-${Date.now()}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast('تصویر استوری (۱۰۸۰×۱۹۲۰) آماده و دانلود شد ✓');
    } finally {
      setIsExporting(false);
    }
  };

  const handlePublishToTimetoShowcase = () => {
    if (!biz) return;
    const dataUrl = renderStoryToDataUrl();
    addBusinessStory({
      businessId: biz.id,
      title:
        template === 'EMPTY_SLOTS'
          ? `تایم‌های خالی ${emptySlotsInfo.dayLabel}`
          : headline || 'پیشنهاد ویژه سالن',
      badgeLabel:
        template === 'DISCOUNT_CAMPAIGN'
          ? discountPreview.badgeText
          : template === 'EMPTY_SLOTS'
            ? 'تایم خالی'
            : 'رزرو آنلاین',
      caption: shareCaption,
      imageUrl: dataUrl || undefined,
      ctaLabel: 'رزرو آنلاین',
    });
    showToast('استوری در ویترین تایم‌تو شما نیز منتشر شد ✓');
  };

  const handleCopyBookingLink = async () => {
    try {
      await navigator.clipboard?.writeText(publicBookingUrl);
    } catch {
      // ignore
    }
    setCopiedLink(true);
    showToast('لینک صفحه رزرو سالن کپی شد ✓');
    window.setTimeout(() => setCopiedLink(false), 2000);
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
          title: `${salonName} — ${headline}`,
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

  return (
    <div data-testid="business-story-maker-page" className="space-y-5">
      <PageHeader
        kicker="بازاریابی و جذب مشتری از اینستاگرام"
        title="استوری‌ساز هوشمند اینستاگرام"
        subtitle="در چند ثانیه پوستر استوری آماده (کمپین تخفیف، تایم‌های خالی امروز یا معرفی خدمات) بسازید، با کیفیت اصلی دانلود کنید و در اینستاگرام یا واتساپ بگذارید."
        routePattern="/app/story-maker"
        breadcrumbs={[
          { label: 'پنل کسب‌وکار', href: '/app' },
          { label: 'کمپین‌های تخفیف', href: '/app/campaigns' },
          { label: 'استوری‌ساز' },
        ]}
        actions={
          <Link
            to="/app/discounts"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#CBD5E1] hover:border-[#0057FF] text-xs font-extrabold text-[#061138] transition-colors"
          >
            <Tag className="w-4 h-4 text-[#0057FF]" />
            <span>کدهای تخفیف</span>
          </Link>
        }
      />

      {biz ? (() => {
        const profileStories = businessStories.filter(
          (st) => st.businessId === biz.id
        );
        return (
          <Card
            className="!p-4 space-y-2.5"
            data-testid="profile-edit-stories-card"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-xs sm:text-sm font-black text-[#061138]">
                  استوری‌های بالای پروفایل
                </h2>
                <p className="text-[11px] text-[#64748B] mt-0.5">
                  به صورت دایره اینستاگرامی در پروفایل شما نمایش داده می‌شوند
                </p>
              </div>
              <span className="text-[11px] font-bold text-[#64748B] tabular-nums">
                {profileStories.length > 0
                  ? `${toPersianDigits(profileStories.length)} استوری فعال`
                  : 'بدون استوری'}
              </span>
            </div>

            <div className="flex items-start gap-3.5 overflow-x-auto pb-1 no-scrollbar">
              <AddStoryCircleButton
                size="sm"
                label="استوری جدید"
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
          </Card>
        );
      })() : null}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* تنظیمات و محتوای استوری */}
        <Card padding="lg" className="lg:col-span-7 space-y-5">
          {/* ۱. انتخاب قالب استوری */}
          <div className="space-y-2">
            <span className="block text-xs font-extrabold text-[#061138]">
              ۱. نوع استوری را انتخاب کنید
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  {
                    id: 'DISCOUNT_CAMPAIGN' as const,
                    label: 'کمپین تخفیف',
                    icon: <Tag className="w-4 h-4" />,
                  },
                  {
                    id: 'EMPTY_SLOTS' as const,
                    label: 'تایم‌های خالی',
                    icon: <CalendarClock className="w-4 h-4" />,
                  },
                  {
                    id: 'SALON_SHOWCASE' as const,
                    label: 'معرفی سالن',
                    icon: <Sparkles className="w-4 h-4" />,
                  },
                ]
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`story-template-${item.id}`}
                  onClick={() => setTemplate(item.id)}
                  className={`py-2.5 px-2.5 rounded-xl border text-xs font-extrabold inline-flex flex-col sm:flex-row items-center justify-center gap-1.5 cursor-pointer transition-all ${
                    template === item.id
                      ? 'bg-[#061138] border-[#061138] text-[#00E5FF] shadow-xs'
                      : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#334155] hover:border-[#0057FF]'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* ۲. انتخاب تم رنگی */}
          <div className="space-y-2">
            <span className="block text-xs font-extrabold text-[#061138]">
              ۲. تم رنگی پوستر
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {Object.values(STORY_COLOR_THEMES).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  data-testid={`story-theme-${t.id}`}
                  onClick={() => setThemeId(t.id)}
                  className={`flex items-center gap-2 p-2 rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                    themeId === t.id
                      ? 'border-[#0057FF] bg-[#EFF6FF] text-[#0057FF]'
                      : 'border-[#E2E8F0] bg-white text-[#334155] hover:border-[#94A3B8]'
                  }`}
                >
                  <span
                    className="w-5 h-5 rounded-full shrink-0 border border-white/40 shadow-2xs"
                    style={{
                      background: `linear-gradient(135deg, ${t.bgStart}, ${t.bgEnd})`,
                    }}
                  />
                  <span className="truncate">{t.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* ۳. تنظیمات اختصاصی هر قالب */}
          {template === 'DISCOUNT_CAMPAIGN' ? (
            <div className="space-y-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4">
              {activeBizDiscounts.length > 0 ? (
                <div className="space-y-1.5">
                  <span className="block text-[11px] font-bold text-[#64748B]">
                    بارگذاری سریع از کدهای تخفیف فعال شما:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {activeBizDiscounts.slice(0, 4).map((dc) => (
                      <button
                        key={dc.id}
                        type="button"
                        onClick={() => {
                          setHeadline(dc.title || `کد تخفیف ${dc.code}`);
                          setDiscountType(dc.discountType);
                          setDiscountValue(dc.discountValue);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-white border border-[#CBD5E1] hover:border-[#0057FF] text-[11px] font-extrabold text-[#061138] cursor-pointer"
                      >
                        {dc.title} ({dc.code})
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="space-y-1">
                <label
                  htmlFor="story-campaign-headline"
                  className="block text-xs font-bold text-[#334155]"
                >
                  عنوان کمپین
                </label>
                <input
                  id="story-campaign-headline"
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="مثلاً جشنواره بلک‌فرایدی یا تخفیف آخر هفته"
                  className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2.5 text-xs font-bold text-[#061138] focus:border-[#0057FF] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <span className="block text-xs font-bold text-[#334155]">
                    نوع تخفیف
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setDiscountType('PERCENT');
                        if (discountValue > 90) setDiscountValue(20);
                      }}
                      className={`py-2 rounded-xl border text-xs font-extrabold cursor-pointer ${
                        discountType === 'PERCENT'
                          ? 'bg-[#0057FF] border-[#0057FF] text-white'
                          : 'bg-white border-[#CBD5E1] text-[#475569]'
                      }`}
                    >
                      درصدی (%)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDiscountType('FIXED');
                        if (discountValue < 10_000) setDiscountValue(200_000);
                      }}
                      className={`py-2 rounded-xl border text-xs font-extrabold cursor-pointer ${
                        discountType === 'FIXED'
                          ? 'bg-[#0057FF] border-[#0057FF] text-white'
                          : 'bg-white border-[#CBD5E1] text-[#475569]'
                      }`}
                    >
                      مبلغ ثابت
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="story-discount-value"
                    className="block text-xs font-bold text-[#334155]"
                  >
                    {discountType === 'PERCENT'
                      ? `درصد تخفیف (${toPersianDigits(discountValue)}٪)`
                      : 'مبلغ تخفیف (تومان)'}
                  </label>
                  <input
                    id="story-discount-value"
                    type="number"
                    min={1}
                    max={discountType === 'PERCENT' ? 95 : 50_000_000}
                    value={discountValue}
                    onChange={(e) =>
                      setDiscountValue(Math.max(0, Number(e.target.value) || 0))
                    }
                    className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-black text-[#061138] tabular-nums focus:border-[#0057FF] focus:outline-none"
                  />
                </div>
              </div>

              {discountType === 'PERCENT' ? (
                <input
                  type="range"
                  aria-label="اسلایدر درصد تخفیف"
                  min={5}
                  max={70}
                  step={5}
                  value={Math.min(70, Math.max(5, discountValue))}
                  onChange={(e) => setDiscountValue(Number(e.target.value))}
                  className="w-full accent-[#0057FF] cursor-pointer"
                />
              ) : null}

              {/* پیش‌نمایش زنده قیمت مثل تحلیل */}
              <div
                data-testid="story-live-price-preview"
                className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-3.5 py-2.5 text-xs font-extrabold text-[#065F46] tabular-nums"
              >
                خدمت {formatPriceToman(discountPreview.originalPriceToman)} با این
                کمپین می‌شود{' '}
                <span className="underline">
                  {formatPriceToman(discountPreview.discountedPriceToman)}
                </span>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="story-date-range"
                  className="block text-xs font-bold text-[#334155]"
                >
                  بازه اعتبار کمپین
                </label>
                <input
                  id="story-date-range"
                  type="text"
                  value={dateRangeText}
                  onChange={(e) => setDateRangeText(e.target.value)}
                  placeholder="مثلاً ۱۶ تا ۱۹ آذر"
                  className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2.5 text-xs font-bold text-[#061138] focus:border-[#0057FF] focus:outline-none"
                />
              </div>
            </div>
          ) : template === 'EMPTY_SLOTS' ? (
            <div className="space-y-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4">
              <span className="block text-xs font-extrabold text-[#061138]">
                انتخاب روز برای استخراج خودکار تایم‌های خالی سالن
              </span>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { offset: 0, label: 'امروز' },
                  { offset: 1, label: 'فردا' },
                  { offset: 2, label: 'پس‌فردا' },
                ].map((opt) => (
                  <button
                    key={opt.offset}
                    type="button"
                    onClick={() => setDayOffset(opt.offset)}
                    className={`py-2 rounded-xl border text-xs font-extrabold cursor-pointer ${
                      dayOffset === opt.offset
                        ? 'bg-[#0057FF] border-[#0057FF] text-white'
                        : 'bg-white border-[#CBD5E1] text-[#334155]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-[#64748B] leading-relaxed">
                ساعت‌های آزاد {emptySlotsInfo.dayLabel} با در نظر گرفتن نوبت‌های
                ثبت‌شده و ساعات بسته‌شده شما به‌صورت خودکار روی استوری قرار گرفتند.
              </p>
            </div>
          ) : (
            <div className="space-y-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4">
              <label
                htmlFor="story-showcase-headline"
                className="block text-xs font-bold text-[#334155]"
              >
                تیتر معرفی روی پوستر
              </label>
              <input
                id="story-showcase-headline"
                type="text"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="مثلاً نوبت‌دهی آنلاین بدون معطلی"
                className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2.5 text-xs font-bold text-[#061138] focus:border-[#0057FF] focus:outline-none"
              />
            </div>
          )}

          {/* دکمه‌های اقدام */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <Button
              type="button"
              variant="primary"
              size="md"
              data-testid="download-story-png-btn"
              onClick={handleDownloadPng}
              disabled={isExporting}
              className="justify-center"
            >
              <Download className="w-4 h-4" />
              <span>ذخیره تصویر استوری (PNG)</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={handlePublishToTimetoShowcase}
              className="justify-center"
            >
              <Wand2 className="w-4 h-4 text-[#0057FF]" />
              <span>انتشار در ویترین تایم‌تو</span>
            </Button>

            <button
              type="button"
              onClick={() => void handleCopyBookingLink()}
              className="py-2.5 px-3.5 rounded-xl bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#CBD5E1] text-xs font-extrabold text-[#061138] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              {copiedLink ? (
                <Check className="w-4 h-4 text-[#059669]" />
              ) : (
                <Copy className="w-4 h-4 text-[#0057FF]" />
              )}
              <span>{copiedLink ? 'لینک کپی شد ✓' : 'کپی لینک صفحه رزرو'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="py-2.5 px-3.5 rounded-xl bg-[#061138] hover:bg-[#0B1E5B] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Share2 className="w-4 h-4 text-[#00E5FF]" />
              <span>
                {copiedCaption ? 'کپشن کپی شد ✓' : 'ارسال به اینستاگرام / واتساپ'}
              </span>
            </button>
          </div>
        </Card>

        {/* پیش‌نمایش زنده استوری عمودی ۹:۱۶ */}
        <div className="lg:col-span-5 flex flex-col items-center">
          <div
            data-testid="story-live-preview-card"
            className="w-full max-w-[330px] aspect-[9/16] rounded-[32px] p-5 flex flex-col justify-between text-center shadow-[0_24px_50px_-16px_rgba(6,17,56,0.38)] border border-white/15 relative overflow-hidden"
            style={{
              background: `linear-gradient(155deg, ${theme.bgStart} 0%, ${theme.bgEnd} 100%)`,
              color: theme.textColor,
            }}
          >
            {/* هدر استوری */}
            <div className="space-y-2 relative z-10">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/12 text-[10px] font-extrabold">
                <Instagram className="w-3 h-3" style={{ color: theme.accent }} />
                <span style={{ color: theme.accent }}>Timeto · رزرو آنلاین</span>
              </div>
              <h2 className="text-lg font-black leading-snug">{salonName}</h2>
              {biz?.city ? (
                <p
                  className="text-[11px] font-semibold"
                  style={{ color: theme.mutedText }}
                >
                  {biz.city}
                  {biz.neighborhood ? ` · ${biz.neighborhood}` : ''}
                </p>
              ) : null}
            </div>

            {/* باکس میانی استوری */}
            <div
              className="rounded-3xl p-4 border border-white/15 space-y-3 relative z-10"
              style={{ backgroundColor: theme.cardBg }}
            >
              {template === 'DISCOUNT_CAMPAIGN' ? (
                <>
                  <span
                    className="inline-block px-4 py-1.5 rounded-full text-sm font-black tabular-nums"
                    style={{
                      backgroundColor: theme.badgeBg,
                      color: theme.badgeText,
                    }}
                  >
                    {discountPreview.badgeText}
                  </span>
                  <p className="text-base font-black leading-snug">
                    {headline || 'جشنواره تخفیف ویژه'}
                  </p>
                  <p
                    className="text-[11px] font-bold"
                    style={{ color: theme.mutedText }}
                  >
                    اعتبار: {dateRangeText || 'زمان محدود'}
                  </p>
                  <div className="rounded-2xl bg-white/10 p-2.5 space-y-0.5 tabular-nums">
                    <p
                      className="text-[11px] line-through opacity-80"
                      style={{ color: theme.mutedText }}
                    >
                      {formatPriceToman(discountPreview.originalPriceToman)}
                    </p>
                    <p
                      className="text-sm font-black"
                      style={{ color: theme.accent }}
                    >
                      فقط {formatPriceToman(discountPreview.discountedPriceToman)}
                    </p>
                  </div>
                </>
              ) : template === 'EMPTY_SLOTS' ? (
                <>
                  <p
                    className="text-xs font-extrabold"
                    style={{ color: theme.accent }}
                  >
                    تایم‌های خالی قابل رزرو
                  </p>
                  <p className="text-base font-black">
                    {emptySlotsInfo.dayLabel}
                  </p>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    {(emptySlotsInfo.slots.length > 0
                      ? emptySlotsInfo.slots
                      : ['۱۱:۰۰', '۱۳:۳۰', '۱۶:۰۰', '۱۸:۳۰']
                    )
                      .slice(0, 6)
                      .map((slot) => (
                        <span
                          key={slot}
                          className="py-2 rounded-xl bg-white/15 text-xs font-black tabular-nums"
                        >
                          {slot}
                        </span>
                      ))}
                  </div>
                </>
              ) : (
                <>
                  <p
                    className="text-[11px] font-extrabold"
                    style={{ color: theme.accent }}
                  >
                    رزرو آنلاین ۲۴ ساعته
                  </p>
                  <p className="text-base font-black">
                    {headline || 'خدمات تخصصی ما'}
                  </p>
                  <div className="space-y-1.5 pt-1">
                    {bizServices.slice(0, 3).map((srv) => (
                      <div
                        key={srv.id}
                        className="rounded-xl bg-white/12 px-2.5 py-1.5 text-[11px] font-bold flex items-center justify-between gap-2 tabular-nums"
                      >
                        <span className="truncate">{srv.title}</span>
                        <span style={{ color: theme.accent }}>
                          {formatPriceToman(srv.priceToman)}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* فوتر لینک رزرو */}
            <div className="space-y-2 relative z-10">
              <div className="rounded-full bg-white text-[#061138] py-2.5 px-4 text-xs font-black shadow-sm">
                لینک رزرو آنلاین در بایو صفحه
              </div>
              <p
                dir="ltr"
                className="text-[11px] font-bold tracking-wide"
                style={{ color: theme.accent }}
              >
                {shortDisplayUrl}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BusinessStoryMakerPage;
