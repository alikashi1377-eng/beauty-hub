import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { BusinessItem, BusinessStoryItem, ServiceItem } from '../../types';
import { formatServicePriceShort } from '../../utils/formatters';
import { buildSalonBookingTargetUrl } from '../../utils/panelBusinessLogic';
import { Button } from '../ui/Button';
import { ProfilePhotoUploader } from '../ui/ProfilePhotoUploader';

export const DEFAULT_STORY_COVER_URL = '/assets/beauty/story-cover-default.jpg';

export const STORY_COVER_PRESETS: ReadonlyArray<{
  id: string;
  label: string;
  url: string;
}> = [
  {
    id: 'default-luxury',
    label: 'کاور پیش‌فرض لوکس',
    url: DEFAULT_STORY_COVER_URL,
  },
  {
    id: 'skin-facial',
    label: 'پوست و فیشیال',
    url: '/assets/beauty/skin-facial-1.jpg',
  },
  {
    id: 'hair-color',
    label: 'مو و رنگ',
    url: '/assets/beauty/hair-color-1.jpg',
  },
  {
    id: 'makeup-bridal',
    label: 'میکاپ و عروس',
    url: '/assets/beauty/makeup-bridal-1.jpg',
  },
  {
    id: 'nail-art',
    label: 'ناخن و دیزاین',
    url: '/assets/beauty/nail-art-1.jpg',
  },
  {
    id: 'salon-space',
    label: 'فضای سالن',
    url: '/assets/beauty/salon-women-1.jpg',
  },
];

export const STORY_BADGE_PRESETS = [
  'نوبت خالی امروز',
  'تخفیف ویژه امروز',
  'نمونه‌کار جدید',
  'پکیج ویژه',
  'پیشنهاد لحظه‌آخری',
] as const;

export function resolveStoryCoverUrl(
  imageUrl?: string | null,
  fallbackAvatar?: string | null
): string {
  const cleaned = String(imageUrl || '').trim();
  if (cleaned && cleaned !== '/assets/beauty/salon-1.jpg') {
    return cleaned;
  }
  const avatar = String(fallbackAvatar || '').trim();
  if (avatar && avatar !== '/assets/beauty/salon-1.jpg') {
    return avatar;
  }
  return DEFAULT_STORY_COVER_URL;
}

interface InstagramStoryCircleProps {
  title: string;
  imageUrl?: string | null;
  fallbackAvatar?: string | null;
  onClick: () => void;
  size?: 'sm' | 'md';
  testId?: string;
}

export const InstagramStoryCircle: React.FC<InstagramStoryCircleProps> = ({
  title,
  imageUrl,
  fallbackAvatar,
  onClick,
  size = 'md',
  testId,
}) => {
  const coverUrl = resolveStoryCoverUrl(imageUrl, fallbackAvatar);
  const ringDim =
    size === 'sm' ? 'w-14 h-14 sm:w-16 sm:h-16' : 'w-[68px] h-[68px] sm:w-[76px] sm:h-[76px]';
  const labelWidth = size === 'sm' ? 'max-w-[68px]' : 'max-w-[82px]';

  return (
    <button
      type="button"
      onClick={onClick}
      data-testid={testId}
      className="flex flex-col items-center gap-1.5 shrink-0 group cursor-pointer focus:outline-none"
    >
      <div className="p-[2.5px] rounded-full bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] shadow-xs group-hover:scale-105 transition-transform">
        <div className={`${ringDim} rounded-full p-[2.5px] bg-white dark:bg-slate-900`}>
          <img
            src={coverUrl}
            alt={title}
            referrerPolicy="no-referrer"
            onError={(e) => {
              const target = e.currentTarget;
              if (!target.src.endsWith(DEFAULT_STORY_COVER_URL)) {
                target.src = DEFAULT_STORY_COVER_URL;
              }
            }}
            className="w-full h-full rounded-full object-cover"
          />
        </div>
      </div>
      <span
        className={`text-[11px] font-bold text-[#1E1B2E] dark:text-slate-100 ${labelWidth} truncate leading-tight`}
      >
        {title}
      </span>
    </button>
  );
};

interface AddStoryCircleButtonProps {
  onClick: () => void;
  label?: string;
  size?: 'sm' | 'md';
  testId?: string;
}

export const AddStoryCircleButton: React.FC<AddStoryCircleButtonProps> = ({
  onClick,
  label = 'استوری جدید',
  size = 'sm',
  testId,
}) => {
  const circleDim =
    size === 'sm' ? 'w-14 h-14 sm:w-16 sm:h-16' : 'w-[68px] h-[68px] sm:w-[76px] sm:h-[76px]';

  return (
    <button
      type="button"
      onClick={onClick}
      data-testid={testId}
      className="flex flex-col items-center gap-1.5 shrink-0 group cursor-pointer focus:outline-none"
    >
      <div className="p-[2.5px] rounded-full border-2 border-dashed border-[#CBD5E1] group-hover:border-[#0057FF] transition-colors">
        <div
          className={`${circleDim} rounded-full bg-[#F8FAFC] group-hover:bg-[#EFF6FF] flex items-center justify-center transition-colors`}
        >
          <span className="w-8 h-8 rounded-full bg-[#0057FF] text-white flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
            <Plus className="w-4 h-4" />
          </span>
        </div>
      </div>
      <span className="text-[11px] font-extrabold text-[#0057FF] max-w-[82px] truncate leading-tight">
        {label}
      </span>
    </button>
  );
};

interface InstagramStoryViewerModalProps {
  stories: BusinessStoryItem[];
  activeIndex: number | null;
  onChangeIndex: (nextIndex: number | null) => void;
  displayName: string;
  avatarUrl: string;
  businessSlug?: string;
  specialistsCount?: number;
  canDelete?: boolean;
  onDeleteStory?: (storyId: string) => void;
  onBookingLinkClick?: (e: React.MouseEvent, targetUrl: string) => void;
  buildStoryBookingUrl?: (story: BusinessStoryItem) => string;
}

export const InstagramStoryViewerModal: React.FC<
  InstagramStoryViewerModalProps
> = ({
  stories,
  activeIndex,
  onChangeIndex,
  displayName,
  avatarUrl,
  businessSlug,
  specialistsCount = 0,
  canDelete = false,
  onDeleteStory,
  onBookingLinkClick,
  buildStoryBookingUrl,
}) => {
  const safeIndex =
    activeIndex !== null && stories.length > 0
      ? Math.min(Math.max(0, activeIndex), stories.length - 1)
      : null;
  const activeStory = safeIndex !== null ? stories[safeIndex] : null;

  useEffect(() => {
    if (safeIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onChangeIndex(null);
      } else if (e.key === 'ArrowLeft' && stories.length > 1) {
        onChangeIndex((safeIndex + 1) % stories.length);
      } else if (e.key === 'ArrowRight' && stories.length > 1) {
        onChangeIndex((safeIndex - 1 + stories.length) % stories.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [safeIndex, stories.length, onChangeIndex]);

  if (!activeStory || safeIndex === null) return null;

  const coverUrl = resolveStoryCoverUrl(activeStory.imageUrl, avatarUrl);

  const goNext = () => {
    if (safeIndex + 1 < stories.length) {
      onChangeIndex(safeIndex + 1);
    } else {
      onChangeIndex(null);
    }
  };

  const goPrev = () => {
    if (safeIndex > 0) {
      onChangeIndex(safeIndex - 1);
    }
  };

  const storyBookingUrl = buildStoryBookingUrl
    ? buildStoryBookingUrl(activeStory)
    : businessSlug
      ? activeStory.linkedServiceId
        ? buildSalonBookingTargetUrl({
            businessSlug,
            selectedServiceIds: [activeStory.linkedServiceId],
            specialistsCount,
          })
        : `/booking/${businessSlug}`
      : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`استوری ${displayName}`}
      data-testid="instagram-story-viewer-modal"
      className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
      onClick={() => onChangeIndex(null)}
    >
      <div
        className="relative w-full max-w-[400px] aspect-[9/16] max-h-[88vh] rounded-3xl overflow-hidden bg-[#0B0F1A] text-white shadow-2xl border border-white/15 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* نوار پیشرفت سگمنتی بالای استوری (مشابه اینستاگرام) */}
        <div className="flex gap-1 px-3 pt-3 pb-2 absolute top-0 inset-x-0 z-30 bg-gradient-to-b from-black/75 via-black/35 to-transparent">
          {stories.map((sItem, i) => (
            <button
              key={sItem.id}
              type="button"
              aria-label={`استوری ${i + 1}`}
              onClick={() => onChangeIndex(i)}
              className="h-[3px] flex-1 rounded-full bg-white/30 overflow-hidden cursor-pointer"
            >
              <span
                className={`block h-full rounded-full transition-all duration-300 ${
                  i < safeIndex
                    ? 'w-full bg-white'
                    : i === safeIndex
                      ? 'w-full bg-white'
                      : 'w-0 bg-white'
                }`}
              />
            </button>
          ))}
        </div>

        {/* هدر استوری: آواتار، نام سالن، تاریخ و دکمه بستن */}
        <div className="flex items-center justify-between px-3.5 pt-7 pb-3 absolute top-0 inset-x-0 z-30">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-[1.5px] rounded-full bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] shrink-0">
              <img
                src={avatarUrl || DEFAULT_STORY_COVER_URL}
                alt={displayName}
                className="w-9 h-9 rounded-full object-cover border border-black"
              />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-white truncate drop-shadow-xs">
                {displayName}
              </p>
              <p className="text-[10px] text-white/80 truncate">
                {activeStory.createdAtJalali || 'امروز'}
                {activeStory.badgeLabel ? ` · ${activeStory.badgeLabel}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {canDelete && onDeleteStory ? (
              <button
                type="button"
                aria-label="حذف این استوری"
                onClick={() => {
                  const idToRemove = activeStory.id;
                  onDeleteStory(idToRemove);
                  if (stories.length <= 1) {
                    onChangeIndex(null);
                  } else {
                    onChangeIndex(Math.max(0, safeIndex - 1));
                  }
                }}
                className="w-8 h-8 rounded-full bg-black/45 hover:bg-rose-600 text-white flex items-center justify-center transition-colors cursor-pointer"
                title="حذف استوری"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            ) : null}
            <button
              type="button"
              aria-label="بستن استوری"
              onClick={() => onChangeIndex(null)}
              className="w-8 h-8 rounded-full bg-black/45 hover:bg-black/70 text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* تصویر تمام‌صفحه ۹:۱۶ استوری */}
        <img
          src={coverUrl}
          alt={activeStory.title}
          referrerPolicy="no-referrer"
          onError={(e) => {
            const target = e.currentTarget;
            if (!target.src.endsWith(DEFAULT_STORY_COVER_URL)) {
              target.src = DEFAULT_STORY_COVER_URL;
            }
          }}
          className="absolute inset-0 w-full h-full object-cover select-none"
        />

        {/* نواحی لمسی چپ و راست برای جابه‌جایی سریع بین استوری‌ها مثل اینستاگرام */}
        {stories.length > 1 ? (
          <div className="absolute inset-x-0 top-16 bottom-44 z-20 flex">
            <button
              type="button"
              aria-label="استوری قبلی"
              onClick={goPrev}
              disabled={safeIndex === 0}
              className="w-1/3 h-full flex items-center justify-start pr-2 opacity-0 hover:opacity-100 transition-opacity cursor-pointer disabled:cursor-default"
            >
              {safeIndex > 0 ? (
                <span className="w-8 h-8 rounded-full bg-black/45 text-white flex items-center justify-center">
                  <ChevronRight className="w-4 h-4" />
                </span>
              ) : null}
            </button>
            <div className="w-1/3 h-full" />
            <button
              type="button"
              aria-label="استوری بعدی"
              onClick={goNext}
              className="w-1/3 h-full flex items-center justify-end pl-2 opacity-0 hover:opacity-100 transition-opacity cursor-pointer"
            >
              <span className="w-8 h-8 rounded-full bg-black/45 text-white flex items-center justify-center">
                <ChevronLeft className="w-4 h-4" />
              </span>
            </button>
          </div>
        ) : null}

        {/* بخش کپشن و دکمه رزرو پایین استوری */}
        <div className="mt-auto relative z-30 bg-gradient-to-t from-black/95 via-black/75 to-transparent p-4 sm:p-5 pt-20 space-y-2.5">
          {activeStory.badgeLabel ? (
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-white/15 backdrop-blur-xs border border-white/25 text-white text-[10px] font-extrabold">
              {activeStory.badgeLabel}
            </span>
          ) : null}
          <h3 className="text-base sm:text-lg font-black text-white leading-snug">
            {activeStory.title}
          </h3>
          {activeStory.caption ? (
            <p className="text-xs text-white/90 leading-relaxed line-clamp-3">
              {activeStory.caption}
            </p>
          ) : null}

          {storyBookingUrl ? (
            <div className="pt-1.5 flex items-center gap-2">
              <Link
                to={storyBookingUrl}
                onClick={(e) => {
                  onChangeIndex(null);
                  if (onBookingLinkClick) {
                    onBookingLinkClick(e, storyBookingUrl);
                  }
                }}
                className="flex-1 py-2.5 px-4 rounded-2xl bg-white hover:bg-slate-100 text-[#061138] text-xs sm:text-sm font-black text-center shadow-lg transition-colors"
              >
                {activeStory.ctaLabel || 'رزرو آنلاین این پیشنهاد ←'}
              </Link>
              {stories.length > 1 ? (
                <button
                  type="button"
                  onClick={goNext}
                  className="px-3 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 text-white text-xs font-extrabold cursor-pointer transition-colors"
                >
                  بعدی
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};

interface QuickStoryComposerModalProps {
  open: boolean;
  onClose: () => void;
  business: BusinessItem;
  services: ServiceItem[];
  onPublish: (input: {
    businessId: string;
    title: string;
    badgeLabel: string;
    caption: string;
    imageUrl: string;
    ctaLabel: string;
    linkedServiceId?: string;
  }) => void;
  onShowToast?: (message: string, variant?: 'info' | 'warning' | 'danger') => void;
}

export const QuickStoryComposerModal: React.FC<
  QuickStoryComposerModalProps
> = ({ open, onClose, business, services, onPublish, onShowToast }) => {
  const [title, setTitle] = useState('');
  const [badgeLabel, setBadgeLabel] = useState<string>(STORY_BADGE_PRESETS[0]);
  const [caption, setCaption] = useState('');
  const [selectedCoverUrl, setSelectedCoverUrl] = useState<string>(
    DEFAULT_STORY_COVER_URL
  );
  const [showCustomUploader, setShowCustomUploader] = useState(false);
  const [linkedServiceId, setLinkedServiceId] = useState('');
  const [ctaLabel, setCtaLabel] = useState('رزرو آنلاین این پیشنهاد ←');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      onShowToast?.(
        'لطفاً عنوان کوتاه استوری (مثلاً نوبت خالی امروز یا تخفیف فیشیال) را وارد کنید.',
        'warning'
      );
      return;
    }
    onPublish({
      businessId: business.id,
      title: title.trim(),
      badgeLabel,
      caption:
        caption.trim() ||
        `${title.trim()} در ${business.name} — برای رزرو آنلاین روی دکمه زیر کلیک کنید.`,
      imageUrl: selectedCoverUrl || DEFAULT_STORY_COVER_URL,
      ctaLabel: ctaLabel.trim() || 'رزرو آنلاین این پیشنهاد ←',
      linkedServiceId: linkedServiceId || undefined,
    });
    setTitle('');
    setCaption('');
    setSelectedCoverUrl(DEFAULT_STORY_COVER_URL);
    setShowCustomUploader(false);
    setLinkedServiceId('');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="افزودن استوری جدید پروفایل"
      data-testid="quick-story-composer-modal"
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-3xl bg-white border border-[#E2E8F0] shadow-2xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2E8F0]">
          <div className="flex items-center gap-2.5">
            <div className="p-[2px] rounded-full bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF]">
              <img
                src={selectedCoverUrl || DEFAULT_STORY_COVER_URL}
                alt="پیش‌نمایش کاور"
                className="w-9 h-9 rounded-full object-cover border-2 border-white"
              />
            </div>
            <div>
              <h3 className="text-sm font-black text-[#061138]">
                افزودن استوری به پروفایل
              </h3>
              <p className="text-[11px] text-[#64748B]">
                به صورت دایره اینستاگرامی در بالای پروفایل شما نمایش داده می‌شود
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="بستن"
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-[#F1F5F9] text-[#475569] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
          {/* انتخاب کاور آماده یا آپلود تصویر دلخواه */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#061138]">
                کاور استوری
              </span>
              <button
                type="button"
                onClick={() => setShowCustomUploader((prev) => !prev)}
                className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#0057FF] hover:underline cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>
                  {showCustomUploader ? 'انتخاب از کاورهای آماده' : 'آپلود عکس دلخواه'}
                </span>
              </button>
            </div>

            {showCustomUploader ? (
              <ProfilePhotoUploader
                value={selectedCoverUrl}
                businessName={business.name}
                aspectRatio="1:1"
                label="تصویر اختصاصی استوری"
                helperText=""
                onChange={(url) =>
                  setSelectedCoverUrl(url || DEFAULT_STORY_COVER_URL)
                }
              />
            ) : (
              <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                {STORY_COVER_PRESETS.map((preset) => {
                  const isSelected = selectedCoverUrl === preset.url;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setSelectedCoverUrl(preset.url)}
                      className="flex flex-col items-center gap-1 shrink-0 cursor-pointer group"
                    >
                      <div
                        className={`p-[2.5px] rounded-full transition-all ${
                          isSelected
                            ? 'bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] scale-105'
                            : 'bg-[#E2E8F0] group-hover:bg-[#94A3B8]'
                        }`}
                      >
                        <div className="w-14 h-14 rounded-full p-[2px] bg-white">
                          <img
                            src={preset.url}
                            alt={preset.label}
                            className="w-full h-full rounded-full object-cover"
                          />
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-bold max-w-[66px] truncate ${
                          isSelected ? 'text-[#061138]' : 'text-[#64748B]'
                        }`}
                      >
                        {preset.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* عنوان کوتاه زیر دایره استوری */}
          <div className="space-y-1.5">
            <label
              htmlFor="quick-story-title"
              className="text-xs font-extrabold text-[#061138] block"
            >
              عنوان کوتاه زیر دایره استوری <span className="text-rose-500">*</span>
            </label>
            <input
              id="quick-story-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثلاً: تخفیف فیشیال یا نوبت خالی امروز"
              className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] focus:bg-white focus:border-[#0057FF] px-3 py-2.5 text-xs font-bold text-[#061138] focus:outline-none"
            />
          </div>

          {/* برچسب سریع */}
          <div className="space-y-1.5">
            <span className="text-xs font-extrabold text-[#061138] block">
              برچسب استوری
            </span>
            <div className="flex flex-wrap gap-1.5">
              {STORY_BADGE_PRESETS.map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBadgeLabel(b)}
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-extrabold border transition-colors cursor-pointer ${
                    badgeLabel === b
                      ? 'bg-[#061138] text-white border-[#061138]'
                      : 'bg-white text-[#475569] border-[#E2E8F0] hover:border-[#0057FF]'
                  }`}
                >
                  {b}
                </button>
              ))}
            </div>
          </div>

          {/* اتصال اختیاری به خدمت و متن توضیحات */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="quick-story-service"
                className="text-xs font-extrabold text-[#061138] block"
              >
                اتصال دکمه رزرو به خدمت
              </label>
              <select
                id="quick-story-service"
                value={linkedServiceId}
                onChange={(e) => setLinkedServiceId(e.target.value)}
                className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] focus:bg-white focus:border-[#0057FF] px-3 py-2 text-xs font-bold text-[#061138] focus:outline-none"
              >
                <option value="">صفحه اصلی رزرو سالن</option>
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title} ({formatServicePriceShort(s)})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="quick-story-cta"
                className="text-xs font-extrabold text-[#061138] block"
              >
                متن دکمه داخل استوری
              </label>
              <input
                id="quick-story-cta"
                type="text"
                value={ctaLabel}
                onChange={(e) => setCtaLabel(e.target.value)}
                className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] focus:bg-white focus:border-[#0057FF] px-3 py-2 text-xs font-bold text-[#061138] focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="quick-story-caption"
              className="text-xs font-extrabold text-[#061138] block"
            >
              توضیحات داخل استوری (اختیاری)
            </label>
            <textarea
              id="quick-story-caption"
              rows={2}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="توضیح کوتاه درباره تخفیف، ظرفیت خالی یا جزئیات پیشنهاد..."
              className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] focus:bg-white focus:border-[#0057FF] px-3 py-2 text-xs font-medium text-[#061138] focus:outline-none resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              انصراف
            </Button>
            <Button type="submit" variant="primary" size="sm">
              <Plus className="w-4 h-4" />
              <span>انتشار استوری</span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
