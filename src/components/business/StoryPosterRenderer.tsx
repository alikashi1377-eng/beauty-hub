import React from 'react';
import { CalendarClock, Scissors, Tag } from 'lucide-react';
import { BusinessItem, ServiceItem } from '../../types';
import { formatPriceToman, toPersianDigits } from '../../utils/formatters';
import {
  CanonicalStoryTemplateId,
  DiscountPricePreviewResult,
  SeasonalOccasionId,
  StoryColorTheme,
  resolveCanonicalStoryTemplate,
} from '../../utils/storyMakerLogic';
import { TIMETO_LOGO_IMAGE_PATH } from '../ui/TimetoLogo';
import salonAnnouncementBg from '../../assets/images/salon_announcement_story_1797341824121.jpg';
import quickOfferBg from '../../assets/images/quick_offer_story_1797341822524.jpg';
import emptySlotsBg from '../../assets/images/empty_slots_story_1797341823941.jpg';
import serviceMenuBg from '../../assets/images/service_menu_story_1797342119396.jpg';

export const YALDA_COUPON_ARTWORK_PATH =
  '/assets/aistudio/Modern_Yalda_Night_Coupon_Template_c5501c2e.png';

export function getStoryTemplateArtworkUrl(
  tpl: CanonicalStoryTemplateId
): string {
  if (tpl === 'GLASS_ANNOUNCEMENT') return salonAnnouncementBg;
  if (tpl === 'OCCASION_PASS') return YALDA_COUPON_ARTWORK_PATH;
  if (tpl === 'QUICK_OFFER') return quickOfferBg;
  if (tpl === 'EMPTY_SLOTS') return emptySlotsBg;
  return serviceMenuBg;
}

export interface StoryPosterPayload {
  template: CanonicalStoryTemplateId;
  theme: StoryColorTheme;
  occasionId: SeasonalOccasionId;
  business: BusinessItem | null;
  salonName: string;
  handleSlug: string;
  cityNeighborhood: string;
  avatarUrl?: string;
  headline: string;
  subheadline: string;
  dateRangeText: string;
  promoCode?: string;
  discountPreview: DiscountPricePreviewResult;
  featuredServices: ServiceItem[];
  emptySlotsDayLabel: string;
  emptySlots: string[];
  emptySlotsIsClosedDay?: boolean;
  shortDisplayUrl: string;
  showTicketNotches?: boolean;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function loadImageSafe(url?: string): Promise<HTMLImageElement | null> {
  if (!url || typeof Image === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    if (!url.startsWith('data:') && !url.startsWith('/')) {
      img.crossOrigin = 'anonymous';
    }
    const timer = window.setTimeout(() => resolve(null), 4500);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = url;
  });
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  targetW: number,
  targetH: number
) {
  const srcRatio = img.width / Math.max(1, img.height);
  const dstRatio = targetW / targetH;
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;

  if (srcRatio > dstRatio) {
    sw = img.height * dstRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / dstRatio;
    sy = (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
}

function drawTimetoOfficialLogoOnCanvas(
  ctx: CanvasRenderingContext2D,
  logoImg: HTMLImageElement | null,
  centerX: number,
  centerY: number,
  accentColor: string,
  maskFill?: string
) {
  ctx.save();
  if (maskFill) {
    const maskGrad = ctx.createRadialGradient(
      centerX,
      centerY,
      40,
      centerX,
      centerY,
      240
    );
    maskGrad.addColorStop(0, maskFill);
    maskGrad.addColorStop(0.75, maskFill);
    maskGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = maskGrad;
    ctx.fillRect(centerX - 240, centerY - 62, 480, 124);
  }

  const pillW = 286;
  const pillH = 74;
  const pillX = centerX - pillW / 2;
  const pillY = centerY - pillH / 2;

  ctx.shadowColor = 'rgba(6, 17, 56, 0.08)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 37);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(0, 87, 255, 0.14)';
  ctx.stroke();

  const iconSize = 48;
  const iconX = pillX + 14;
  const iconY = centerY - iconSize / 2;
  ctx.save();
  drawRoundedRect(ctx, iconX, iconY, iconSize, iconSize, 14);
  ctx.clip();
  if (logoImg && logoImg.width > 0) {
    ctx.drawImage(logoImg, iconX, iconY, iconSize, iconSize);
  } else {
    ctx.fillStyle = '#061138';
    ctx.fillRect(iconX, iconY, iconSize, iconSize);
  }
  ctx.restore();

  ctx.direction = 'ltr';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#061138';
  ctx.font = '900 30px "Plus Jakarta Sans", Estedad, system-ui, sans-serif';
  ctx.fillText('Timeto', iconX + iconSize + 12, centerY + 1);

  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = accentColor;
  ctx.font = '800 22px Estedad, system-ui, sans-serif';
  ctx.fillText('تایم‌تو', pillX + pillW - 18, centerY + 2);
  ctx.restore();
}

function drawCircularAvatarOnCanvas(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  cx: number,
  cy: number,
  radius: number,
  fallbackLetter: string,
  fallbackBg: string
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  if (img && img.width > 0 && img.height > 0) {
    const size = Math.min(img.width, img.height);
    const sx = (img.width - size) / 2;
    const sy = (img.height - size) / 2;
    ctx.drawImage(
      img,
      sx,
      sy,
      size,
      size,
      cx - radius,
      cy - radius,
      radius * 2,
      radius * 2
    );
  } else {
    ctx.fillStyle = fallbackBg;
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 ${Math.round(radius * 0.95)}px Estedad, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(fallbackLetter || 'ت', cx, cy + 2);
  }
  ctx.restore();
}

function drawSalonIdentityPillOnCanvas(
  ctx: CanvasRenderingContext2D,
  avatarImg: HTMLImageElement | null,
  salonName: string,
  salonInitial: string,
  centerX: number,
  topY: number,
  theme: StoryColorTheme
) {
  ctx.save();
  ctx.direction = 'rtl';
  const namePx = getFittedFontPx(salonName, 30, 22);
  ctx.font = `900 ${namePx}px Estedad, system-ui, sans-serif`;
  const textW = Math.min(640, ctx.measureText(salonName).width);
  const badgeW = Math.max(300, textW + 120);
  const badgeH = 68;
  const badgeX = centerX - badgeW / 2;

  ctx.shadowColor = 'rgba(6, 17, 56, 0.08)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 5;
  drawRoundedRect(ctx, badgeX, topY, badgeW, badgeH, 34);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  ctx.lineWidth = 2;
  ctx.strokeStyle = theme.cardBorder;
  ctx.stroke();

  drawCircularAvatarOnCanvas(
    ctx,
    avatarImg,
    badgeX + badgeW - 38,
    topY + badgeH / 2,
    22,
    salonInitial,
    theme.accent
  );

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = theme.posterTitleColor;
  ctx.fillText(salonName, centerX - 18, topY + badgeH / 2 + 2);
  ctx.restore();
}

function getFittedFontPx(text: string, basePx: number, maxLen: number): number {
  const len = text.trim().length;
  if (len <= maxLen) return basePx;
  return Math.max(Math.round(basePx * 0.62), Math.round((basePx * maxLen) / len));
}

export async function exportStoryPosterToPngDataUrl(
  payload: StoryPosterPayload
): Promise<string | null> {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const { theme } = payload;
  const canonical = resolveCanonicalStoryTemplate(payload.template);
  const artworkUrl = getStoryTemplateArtworkUrl(canonical);

  const [bgImg, logoImg, avatarImg] = await Promise.all([
    loadImageSafe(artworkUrl),
    loadImageSafe(TIMETO_LOGO_IMAGE_PATH),
    loadImageSafe(payload.avatarUrl),
  ]);

  if (bgImg && bgImg.width > 0) {
    drawCoverImage(ctx, bgImg, 1080, 1920);
  } else {
    const grad = ctx.createLinearGradient(0, 0, 1080, 1920);
    grad.addColorStop(0, '#F8FAFF');
    grad.addColorStop(1, '#E2E8F0');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1920);
  }

  // هاله نوری ملایم متناسب با رنگبندی انتخابی
  const tintGrad = ctx.createLinearGradient(0, 0, 0, 1100);
  tintGrad.addColorStop(0, theme.posterTint);
  tintGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = tintGrad;
  ctx.fillRect(0, 0, 1080, 1100);

  const salonDisplayName = payload.salonName.trim() || 'سالن شما';
  const salonInitial = salonDisplayName.slice(0, 1) || 'ت';

  if (canonical === 'GLASS_ANNOUNCEMENT') {
    // ۱. اطلاع‌رسانی و معرفی سالن (بدون هیچ نوشته‌ی از پیش‌چاپ‌شده روی پس‌زمینه جدید)
    drawTimetoOfficialLogoOnCanvas(ctx, logoImg, 540, 104, theme.accent);

    ctx.save();
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = theme.mutedText;
    ctx.font = '700 32px Estedad, system-ui, sans-serif';
    ctx.fillText(payload.subheadline || 'همراه عزیز', 540, 212);

    ctx.fillStyle = theme.posterTitleColor;
    const namePx = getFittedFontPx(salonDisplayName, 66, 18);
    ctx.font = `900 ${namePx}px Estedad, system-ui, sans-serif`;
    ctx.fillText(salonDisplayName, 540, 294);

    // خط تأکید هماهنگ با رنگبندی
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(410, 352);
    ctx.quadraticCurveTo(540, 344, 670, 352);
    ctx.stroke();

    ctx.fillStyle = theme.mutedText;
    ctx.font = '700 32px Estedad, system-ui, sans-serif';
    ctx.fillText(
      'وقت خودت رو با آرامش و بدون معطلی رزرو کن',
      540,
      432
    );
    ctx.restore();

    // لینک رزرو داخل کپسول سفید هدیه
    ctx.save();
    ctx.direction = 'ltr';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = theme.posterTitleColor;
    const urlPx = getFittedFontPx(payload.shortDisplayUrl, 34, 24);
    ctx.font = `800 ${urlPx}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillText(payload.shortDisplayUrl, 610, 682);
    ctx.restore();
  } else if (canonical === 'OCCASION_PASS') {
    // ۲. جشنواره شب یلدا و مناسبت‌ها
    drawTimetoOfficialLogoOnCanvas(
      ctx,
      logoImg,
      540,
      148,
      theme.accent,
      '#FCF8FB'
    );
    drawSalonIdentityPillOnCanvas(
      ctx,
      avatarImg,
      salonDisplayName,
      salonInitial,
      540,
      218,
      theme
    );

    ctx.save();
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const pillPrimary = payload.promoCode
      ? `${payload.discountPreview.badgeText} · کد ${payload.promoCode}`
      : payload.discountPreview.badgeText;
    ctx.fillStyle = theme.ctaBg;
    const pillPx = getFittedFontPx(pillPrimary, 33, 24);
    ctx.font = `900 ${pillPx}px Estedad, system-ui, sans-serif`;
    ctx.fillText(pillPrimary, 616, 878);

    const subInfo = [
      payload.dateRangeText ? `اعتبار: ${payload.dateRangeText}` : null,
      payload.shortDisplayUrl,
    ]
      .filter(Boolean)
      .join('  |  ');
    ctx.fillStyle = theme.posterTitleColor;
    ctx.font = '800 24px Estedad, system-ui, sans-serif';
    ctx.fillText(subInfo, 540, 1012);
    ctx.restore();
  } else {
    // ۳، ۴ و ۵: تخفیف فوری، ساعت‌های خالی و منوی خدمات
    drawTimetoOfficialLogoOnCanvas(ctx, logoImg, 540, 108, theme.accent);
    drawSalonIdentityPillOnCanvas(
      ctx,
      avatarImg,
      salonDisplayName,
      salonInitial,
      540,
      180,
      theme
    );

    // کارت شیشه‌ای شناور در نیمه بالایی (فضای کاملاً باز روی تصویر)
    const cardX = 88;
    const cardY = 295;
    const cardW = 904;
    const cardH = 770;

    ctx.save();
    ctx.shadowColor = 'rgba(6, 17, 56, 0.08)';
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 12;
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 48);
    ctx.fillStyle = theme.cardBg;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.lineWidth = 3;
    ctx.strokeStyle = theme.cardBorder;
    ctx.stroke();

    ctx.direction = 'rtl';
    ctx.textAlign = 'center';

    if (canonical === 'QUICK_OFFER') {
      drawRoundedRect(ctx, 270, cardY + 52, 540, 104, 52);
      ctx.fillStyle = theme.badgeBg;
      ctx.fill();
      ctx.fillStyle = theme.badgeText;
      ctx.font = '900 50px Estedad, system-ui, sans-serif';
      ctx.fillText(payload.discountPreview.badgeText, 540, cardY + 120);

      ctx.fillStyle = theme.posterTitleColor;
      const headPx = getFittedFontPx(payload.headline || 'پیشنهاد ویژه سالن', 52, 22);
      ctx.font = `900 ${headPx}px Estedad, system-ui, sans-serif`;
      ctx.fillText(payload.headline || 'پیشنهاد ویژه سالن', 540, cardY + 235);

      drawRoundedRect(ctx, 165, cardY + 295, 750, 175, 32);
      ctx.fillStyle = '#F8FAFC';
      ctx.fill();
      ctx.fillStyle = '#94A3B8';
      ctx.font = '700 30px Estedad, system-ui, sans-serif';
      ctx.fillText(
        `تعرفه عادی: ${formatPriceToman(payload.discountPreview.originalPriceToman)}`,
        540,
        cardY + 358
      );
      ctx.fillStyle = theme.accent;
      ctx.font = '900 46px Estedad, system-ui, sans-serif';
      ctx.fillText(
        `با تخفیف فقط ${formatPriceToman(payload.discountPreview.discountedPriceToman)}`,
        540,
        cardY + 426
      );

      if (payload.promoCode) {
        ctx.fillStyle = theme.posterTitleColor;
        ctx.font = '900 34px Estedad, system-ui, sans-serif';
        ctx.fillText(
          `کد تخفیف رزرو: ${payload.promoCode}  ·  ${payload.dateRangeText}`,
          540,
          cardY + 538
        );
      }
    } else if (canonical === 'EMPTY_SLOTS') {
      drawRoundedRect(ctx, 300, cardY + 48, 480, 76, 38);
      ctx.fillStyle = theme.badgeBg;
      ctx.fill();
      ctx.fillStyle = theme.badgeText;
      ctx.font = '900 32px Estedad, system-ui, sans-serif';
      ctx.fillText('ساعت‌های خالی قابل رزرو', 540, cardY + 98);

      ctx.fillStyle = theme.posterTitleColor;
      ctx.font = '900 50px Estedad, system-ui, sans-serif';
      ctx.fillText(payload.emptySlotsDayLabel, 540, cardY + 195);

      const slots =
        payload.emptySlots.length > 0
          ? payload.emptySlots
          : payload.business
            ? []
            : ['۱۱:۰۰', '۱۳:۳۰', '۱۶:۰۰', '۱۸:۳۰'];
      if (slots.length === 0) {
        drawRoundedRect(ctx, 155, cardY + 295, 770, 150, 32);
        ctx.fillStyle = payload.emptySlotsIsClosedDay ? '#FEF2F2' : '#FFFBEB';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = payload.emptySlotsIsClosedDay ? '#FECACA' : '#FDE68A';
        ctx.stroke();

        ctx.fillStyle = payload.emptySlotsIsClosedDay ? '#B91C1C' : '#92400E';
        ctx.font = '900 40px Estedad, system-ui, sans-serif';
        ctx.fillText(
          payload.emptySlotsIsClosedDay
            ? 'سالن در این روز تعطیل است'
            : 'ظرفیت نوبت‌های این روز تکمیل شده است',
          540,
          cardY + 382
        );
      } else {
        slots.slice(0, 6).forEach((slot, i) => {
          const col = i % 2;
          const row = Math.floor(i / 2);
          const bx = col === 0 ? 560 : 155;
          const by = cardY + 255 + row * 122;
          drawRoundedRect(ctx, bx, by, 365, 96, 28);
          ctx.fillStyle = '#F8FAFC';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = theme.cardBorder;
          ctx.stroke();

          ctx.fillStyle = theme.posterTitleColor;
          ctx.font = '900 44px Estedad, system-ui, sans-serif';
          ctx.fillText(slot, bx + 182, by + 62);
        });
      }
    } else {
      // SERVICE_MENU
      drawRoundedRect(ctx, 290, cardY + 46, 500, 76, 38);
      ctx.fillStyle = theme.badgeBg;
      ctx.fill();
      ctx.fillStyle = theme.badgeText;
      ctx.font = '900 32px Estedad, system-ui, sans-serif';
      ctx.fillText('منوی خدمات و تعرفه سالن', 540, cardY + 96);

      const list = payload.featuredServices.slice(0, 4);
      list.forEach((srv, idx) => {
        const y = cardY + 165 + idx * 118;
        drawRoundedRect(ctx, 138, y, 804, 98, 24);
        ctx.fillStyle = '#F8FAFC';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = theme.cardBorder;
        ctx.stroke();

        ctx.textAlign = 'right';
        ctx.fillStyle = theme.posterTitleColor;
        ctx.font = '800 30px Estedad, system-ui, sans-serif';
        ctx.fillText(srv.title, 902, y + 44);

        ctx.fillStyle = '#64748B';
        ctx.font = '600 22px Estedad, system-ui, sans-serif';
        ctx.fillText(`${toPersianDigits(srv.durationMinutes)} دقیقه`, 902, y + 78);

        ctx.textAlign = 'left';
        ctx.fillStyle = theme.accent;
        ctx.font = '900 30px Estedad, system-ui, sans-serif';
        ctx.fillText(formatPriceToman(srv.priceToman), 174, y + 60);
      });
      ctx.textAlign = 'center';
    }

    // نوار لینک رزرو پایین کارت شیشه‌ای
    drawRoundedRect(ctx, 180, cardY + cardH - 122, 720, 86, 43);
    ctx.fillStyle = theme.ctaBg;
    ctx.fill();
    ctx.fillStyle = theme.ctaText;
    ctx.direction = 'ltr';
    ctx.font = '900 32px "Plus Jakarta Sans", Estedad, system-ui, sans-serif';
    ctx.fillText(payload.shortDisplayUrl, 540, cardY + cardH - 76);

    ctx.restore();
  }

  return canvas.toDataURL('image/png');
}

const SalonAvatarMini: React.FC<{
  avatarUrl?: string;
  salonName: string;
  accentColor: string;
  compact?: boolean;
}> = ({ avatarUrl, salonName, accentColor, compact = false }) => {
  const [failed, setFailed] = React.useState(false);
  const initial = salonName.trim().slice(0, 1) || 'ت';
  const sizeClass = compact ? 'w-3.5 h-3.5 text-[7px]' : 'w-5 h-5 text-[10px]';

  if (avatarUrl && !failed) {
    return (
      <img
        src={avatarUrl}
        alt={salonName}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${sizeClass} rounded-full object-cover shrink-0 border border-white`}
      />
    );
  }
  return (
    <span
      className={`${sizeClass} rounded-full text-white font-black flex items-center justify-center shrink-0`}
      style={{ backgroundColor: accentColor }}
    >
      {initial}
    </span>
  );
};

export const StoryLivePosterCard: React.FC<{
  payload: StoryPosterPayload;
  compactThumbnail?: boolean;
}> = ({ payload, compactThumbnail = false }) => {
  const { theme } = payload;
  const canonical = resolveCanonicalStoryTemplate(payload.template);
  const artworkUrl = getStoryTemplateArtworkUrl(canonical);
  const salonName = payload.salonName.trim() || 'سالن شما';

  const nameLen = salonName.length;
  const heroNameSizeClass = compactThumbnail
    ? nameLen > 18
      ? 'text-[9.5px]'
      : 'text-[11.5px]'
    : nameLen > 20
      ? 'text-[16px]'
      : nameLen > 14
        ? 'text-[18px]'
        : 'text-[21px]';

  return (
    <div
      data-testid={compactThumbnail ? undefined : 'story-live-preview-card'}
      className={`w-full aspect-[9/16] relative overflow-hidden select-none bg-[#F6F8FF] ${
        compactThumbnail
          ? 'rounded-2xl shadow-sm border border-[#E2E8F0]'
          : 'max-w-[330px] rounded-[30px] shadow-[0_24px_56px_-16px_rgba(6,17,56,0.32)] border border-white/60'
      }`}
    >
      <img
        src={artworkUrl}
        alt={salonName}
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover object-center pointer-events-none"
      />

      {/* هاله رنگی ملایم مطابق پالت انتخابی */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[58%]"
        style={{
          background: `linear-gradient(180deg, ${theme.posterTint} 0%, rgba(255,255,255,0) 100%)`,
        }}
      />

      {canonical === 'GLASS_ANNOUNCEMENT' ? (
        <>
          {/* لوگوی رسمی تایم‌تو */}
          <div
            className="absolute inset-x-0 flex items-center justify-center pointer-events-none"
            style={{ top: '2.8%' }}
          >
            <div
              className={`inline-flex items-center bg-white border border-[#0057FF]/15 shadow-xs rounded-full ${
                compactThumbnail
                  ? 'gap-1 px-2 py-0.5'
                  : 'gap-1.5 px-3 py-1'
              }`}
            >
              <img
                src={TIMETO_LOGO_IMAGE_PATH}
                alt="Timeto"
                className={
                  compactThumbnail
                    ? 'w-3 h-3 rounded object-cover'
                    : 'w-5 h-5 rounded-md object-cover'
                }
              />
              <span
                dir="ltr"
                className={`font-black text-[#061138] tracking-tight ${
                  compactThumbnail ? 'text-[8px]' : 'text-[12px]'
                }`}
              >
                Timeto
              </span>
              <span
                className="font-extrabold"
                style={{
                  color: theme.accent,
                  fontSize: compactThumbnail ? '7px' : '10px',
                }}
              >
                تایم‌تو
              </span>
            </div>
          </div>

          {/* معرفی پویا و نام اختصاصی هر سالن روی فضای تمیز استودیو */}
          <div
            className="absolute inset-x-4 flex flex-col items-center text-center pointer-events-none"
            style={{ top: '10.6%' }}
          >
            <p
              className={
                compactThumbnail
                  ? 'text-[7.5px] font-bold'
                  : 'text-[11px] font-bold'
              }
              style={{ color: theme.mutedText }}
            >
              {payload.subheadline || 'همراه عزیز'}
            </p>
            <h3
              className={`font-black leading-tight truncate max-w-full mt-0.5 ${heroNameSizeClass}`}
              style={{ color: theme.posterTitleColor }}
            >
              {salonName}
            </h3>
            <span
              className={`mt-1 rounded-full ${
                compactThumbnail ? 'w-8 h-[1.5px]' : 'w-16 h-[2.5px]'
              }`}
              style={{ backgroundColor: theme.accent }}
            />
            {!compactThumbnail ? (
              <p
                className="text-[11px] font-bold mt-2"
                style={{ color: theme.mutedText }}
              >
                وقت خودت رو با آرامش و بدون معطلی رزرو کن
              </p>
            ) : null}
          </div>

          {/* لینک اختصاصی سالن داخل کپسول سفید هدیه */}
          <div
            className="absolute flex items-center justify-center px-2 pointer-events-none"
            style={{
              top: '32.2%',
              left: '28.5%',
              width: '55%',
              height: '6.6%',
            }}
          >
            <span
              dir="ltr"
              className={`font-extrabold truncate ${
                compactThumbnail ? 'text-[7.5px]' : 'text-[11px]'
              }`}
              style={{ color: theme.posterTitleColor }}
            >
              {payload.shortDisplayUrl}
            </span>
          </div>
        </>
      ) : canonical === 'OCCASION_PASS' ? (
        <>
          {/* لوگوی رسمی تایم‌تو */}
          <div
            className="absolute inset-x-0 flex items-center justify-center pointer-events-none"
            style={{ top: '4.5%', height: '6.4%' }}
          >
            <div
              className="absolute inset-x-[24%] inset-y-0 rounded-full blur-[6px]"
              style={{ backgroundColor: '#FCF8FB' }}
            />
            <div
              className={`relative z-10 inline-flex items-center bg-white border border-[#E11D48]/15 shadow-xs rounded-full ${
                compactThumbnail
                  ? 'gap-1 px-2 py-0.5'
                  : 'gap-1.5 px-3 py-1'
              }`}
            >
              <img
                src={TIMETO_LOGO_IMAGE_PATH}
                alt="Timeto"
                className={
                  compactThumbnail
                    ? 'w-3 h-3 rounded object-cover'
                    : 'w-5 h-5 rounded-md object-cover'
                }
              />
              <span
                dir="ltr"
                className={`font-black text-[#061138] tracking-tight ${
                  compactThumbnail ? 'text-[8px]' : 'text-[12px]'
                }`}
              >
                Timeto
              </span>
              <span
                className="font-extrabold"
                style={{
                  color: theme.accent,
                  fontSize: compactThumbnail ? '7px' : '10px',
                }}
              >
                تایم‌تو
              </span>
            </div>
          </div>

          {/* نشان نام و آواتار هر سالن */}
          <div
            className="absolute inset-x-4 flex items-center justify-center pointer-events-none"
            style={{ top: '11.4%' }}
          >
            <div
              className={`inline-flex items-center max-w-full rounded-full bg-white/95 border shadow-2xs ${
                compactThumbnail
                  ? 'gap-1 px-2 py-0.5'
                  : 'gap-1.5 px-3 py-1'
              }`}
              style={{ borderColor: theme.cardBorder }}
            >
              <SalonAvatarMini
                avatarUrl={payload.avatarUrl}
                salonName={salonName}
                accentColor={theme.accent}
                compact={compactThumbnail}
              />
              <span
                className={`font-black truncate ${
                  compactThumbnail ? 'text-[8px]' : 'text-[11px]'
                }`}
                style={{ color: theme.posterTitleColor }}
              >
                {salonName}
              </span>
            </div>
          </div>

          {/* تخفیف و کد داخل کپسول سفید هدیه */}
          <div
            className="absolute flex items-center justify-center px-2 pointer-events-none"
            style={{
              top: '42.3%',
              left: '29.8%',
              width: '55%',
              height: '6.8%',
            }}
          >
            <span
              className={`font-black truncate tabular-nums ${
                compactThumbnail ? 'text-[7.5px]' : 'text-[11.5px]'
              }`}
              style={{ color: theme.ctaBg }}
            >
              {payload.promoCode
                ? `${payload.discountPreview.badgeText} · کد ${payload.promoCode}`
                : payload.discountPreview.badgeText}
            </span>
          </div>

          <div
            className="absolute inset-x-4 flex items-center justify-center pointer-events-none"
            style={{ top: '50.8%' }}
          >
            <p
              className={`font-extrabold truncate ${
                compactThumbnail ? 'text-[6.5px]' : 'text-[9.5px]'
              }`}
              style={{ color: theme.posterTitleColor }}
            >
              {payload.dateRangeText ? `اعتبار: ${payload.dateRangeText} | ` : ''}
              <span dir="ltr">{payload.shortDisplayUrl}</span>
            </p>
          </div>
        </>
      ) : (
        /* قالب‌های تخفیف فوری، ساعت‌های خالی و منوی خدمات */
        <>
          <div
            className="absolute inset-x-0 flex items-center justify-center pointer-events-none"
            style={{ top: '3.2%' }}
          >
            <div
              className={`inline-flex items-center bg-white border border-[#0057FF]/12 shadow-xs rounded-full ${
                compactThumbnail
                  ? 'gap-1 px-2 py-0.5'
                  : 'gap-1.5 px-3 py-1'
              }`}
            >
              <img
                src={TIMETO_LOGO_IMAGE_PATH}
                alt="Timeto"
                className={
                  compactThumbnail
                    ? 'w-3 h-3 rounded object-cover'
                    : 'w-5 h-5 rounded-md object-cover'
                }
              />
              <span
                dir="ltr"
                className={`font-black text-[#061138] tracking-tight ${
                  compactThumbnail ? 'text-[8px]' : 'text-[12px]'
                }`}
              >
                Timeto
              </span>
              <span
                className="font-extrabold"
                style={{
                  color: theme.accent,
                  fontSize: compactThumbnail ? '7px' : '10px',
                }}
              >
                تایم‌تو
              </span>
            </div>
          </div>

          <div
            className="absolute inset-x-3 flex items-center justify-center pointer-events-none"
            style={{ top: '9.8%' }}
          >
            <div
              className={`inline-flex items-center max-w-full rounded-full bg-white/95 border shadow-2xs ${
                compactThumbnail
                  ? 'gap-1 px-2 py-0.5'
                  : 'gap-1.5 px-3 py-1'
              }`}
              style={{ borderColor: theme.cardBorder }}
            >
              <SalonAvatarMini
                avatarUrl={payload.avatarUrl}
                salonName={salonName}
                accentColor={theme.accent}
                compact={compactThumbnail}
              />
              <span
                className={`font-black truncate ${
                  compactThumbnail ? 'text-[8px]' : 'text-[11px]'
                }`}
                style={{ color: theme.posterTitleColor }}
              >
                {salonName}
              </span>
            </div>
          </div>

          {/* کارت شیشه‌ای محتوای پویا در نیمه بالایی */}
          <div
            className={`absolute inset-x-[8%] rounded-3xl border backdrop-blur-md shadow-lg text-center flex flex-col justify-between pointer-events-none ${
              compactThumbnail ? 'p-2' : 'p-3.5'
            }`}
            style={{
              top: '16.5%',
              height: '41%',
              backgroundColor: theme.cardBg,
              borderColor: theme.cardBorder,
            }}
          >
            {canonical === 'QUICK_OFFER' ? (
              <div className="flex-1 flex flex-col justify-center items-center gap-1.5">
                <span
                  className={`inline-block rounded-full font-black tabular-nums ${
                    compactThumbnail
                      ? 'px-2 py-0.5 text-[7.5px]'
                      : 'px-3.5 py-1 text-[11px]'
                  }`}
                  style={{
                    backgroundColor: theme.badgeBg,
                    color: theme.badgeText,
                  }}
                >
                  {payload.discountPreview.badgeText}
                </span>
                <p
                  className={`font-black leading-snug truncate max-w-full ${
                    compactThumbnail ? 'text-[9px]' : 'text-sm'
                  }`}
                  style={{ color: theme.posterTitleColor }}
                >
                  {payload.headline || 'پیشنهاد ویژه هفته'}
                </p>
                {!compactThumbnail ? (
                  <>
                    <div className="w-full rounded-xl bg-[#F8FAFC] py-1.5 px-2 tabular-nums">
                      <p className="text-[9.5px] line-through text-[#94A3B8]">
                        {formatPriceToman(payload.discountPreview.originalPriceToman)}
                      </p>
                      <p
                        className="text-xs font-black"
                        style={{ color: theme.accent }}
                      >
                        فقط {formatPriceToman(payload.discountPreview.discountedPriceToman)}
                      </p>
                    </div>
                    {payload.promoCode ? (
                      <p
                        className="text-[10px] font-extrabold inline-flex items-center gap-1 tabular-nums"
                        style={{ color: theme.posterTitleColor }}
                      >
                        <Tag className="w-3 h-3" />
                        <span>
                          کد: {payload.promoCode} · {payload.dateRangeText}
                        </span>
                      </p>
                    ) : null}
                  </>
                ) : null}
              </div>
            ) : canonical === 'EMPTY_SLOTS' ? (
              <div className="flex-1 flex flex-col justify-center items-center gap-1.5">
                <span
                  className={`inline-flex items-center gap-1 rounded-full font-black ${
                    compactThumbnail
                      ? 'px-2 py-0.5 text-[7px]'
                      : 'px-3 py-0.5 text-[10px]'
                  }`}
                  style={{
                    backgroundColor: theme.badgeBg,
                    color: theme.badgeText,
                  }}
                >
                  <CalendarClock className="w-2.5 h-2.5" />
                  <span>ساعت‌های خالی</span>
                </span>
                <p
                  className={`font-black truncate max-w-full ${
                    compactThumbnail ? 'text-[8.5px]' : 'text-xs'
                  }`}
                  style={{ color: theme.posterTitleColor }}
                >
                  {payload.emptySlotsDayLabel}
                </p>
                {(() => {
                  const previewSlots =
                    payload.emptySlots.length > 0
                      ? payload.emptySlots
                      : payload.business
                        ? []
                        : ['۱۱:۰۰', '۱۳:۳۰', '۱۶:۰۰', '۱۸:۳۰'];
                  if (previewSlots.length === 0) {
                    return (
                      <div
                        data-testid="story-empty-slots-closed-notice"
                        className={`w-full rounded-xl border text-center font-extrabold ${
                          payload.emptySlotsIsClosedDay
                            ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
                            : 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                        } ${compactThumbnail ? 'px-1.5 py-1 text-[7px]' : 'px-2.5 py-2 text-[11px]'}`}
                      >
                        {payload.emptySlotsIsClosedDay
                          ? 'سالن در این روز تعطیل است'
                          : 'ظرفیت این روز تکمیل شده است'}
                      </div>
                    );
                  }
                  return (
                    <div className="w-full grid grid-cols-2 gap-1 pt-0.5">
                      {previewSlots
                        .slice(0, compactThumbnail ? 4 : 6)
                        .map((slot) => (
                          <span
                            key={slot}
                            className={`rounded-lg bg-[#F8FAFC] border font-black tabular-nums ${
                              compactThumbnail ? 'py-0.5 text-[7.5px]' : 'py-1 text-[11px]'
                            }`}
                            style={{
                              borderColor: theme.cardBorder,
                              color: theme.posterTitleColor,
                            }}
                          >
                            {slot}
                          </span>
                        ))}
                    </div>
                  );
                })()}
              </div>
            ) : (
              /* SERVICE_MENU */
              <div className="flex-1 flex flex-col justify-center items-center gap-1.5">
                <span
                  className={`inline-flex items-center gap-1 rounded-full font-black ${
                    compactThumbnail
                      ? 'px-2 py-0.5 text-[7px]'
                      : 'px-3 py-0.5 text-[10px]'
                  }`}
                  style={{
                    backgroundColor: theme.badgeBg,
                    color: theme.badgeText,
                  }}
                >
                  <Scissors className="w-2.5 h-2.5" />
                  <span>منوی خدمات سالن</span>
                </span>
                <div className="w-full space-y-1">
                  {payload.featuredServices
                    .slice(0, compactThumbnail ? 2 : 4)
                    .map((srv) => (
                      <div
                        key={srv.id}
                        className={`rounded-lg bg-[#F8FAFC] border flex items-center justify-between gap-1.5 tabular-nums ${
                          compactThumbnail
                            ? 'px-1.5 py-0.5 text-[7px]'
                            : 'px-2.5 py-1 text-[10px]'
                        }`}
                        style={{ borderColor: theme.cardBorder }}
                      >
                        <span
                          className="font-bold truncate"
                          style={{ color: theme.posterTitleColor }}
                        >
                          {srv.title}
                        </span>
                        <span
                          className="font-black shrink-0"
                          style={{ color: theme.accent }}
                        >
                          {formatPriceToman(srv.priceToman)}
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            )}

            <div
              dir="ltr"
              className={`rounded-full font-black truncate ${
                compactThumbnail
                  ? 'py-0.5 px-2 text-[7px]'
                  : 'py-1.5 px-3 text-[10.5px]'
              }`}
              style={{
                backgroundColor: theme.ctaBg,
                color: theme.ctaText,
              }}
            >
              {payload.shortDisplayUrl}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
