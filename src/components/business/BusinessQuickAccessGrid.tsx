import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { TIMETO_3D_CATEGORY_ICONS } from '../../data/timetoAvatars';
import { BusinessItem, BusinessType } from '../../types';
import { toPersianDigits } from '../../utils/formatters';

export interface BusinessQuickAccessGridProps {
  currentBiz: BusinessItem | null | undefined;
  pendingAppointmentsCount?: number;
  servicesCount?: number;
  staffCount?: number;
  customersCount?: number;
  pendingWorkshopRegsCount?: number;
  pendingAffiliationCount?: number;
  activeDiscountCount?: number;
  onOpenManualBooking: () => void;
  onShowToast: (message: string) => void;
  variant?: 'dashboard' | 'hub';
}

type TileVisualKey =
  | 'newBooking'
  | 'appointmentsList'
  | 'calendar'
  | 'services'
  | 'blockTime'
  | 'workingHours'
  | 'staff'
  | 'storyMaker'
  | 'discounts'
  | 'campaigns'
  | 'workshops'
  | 'finance'
  | 'customers'
  | 'smsContacts'
  | 'brandLink';

const QuickTile3DSvgIcon: React.FC<{
  kind: TileVisualKey;
  businessType?: BusinessType;
}> = ({ kind, businessType }) => {
  if (kind === 'services') {
    const src =
      businessType === BusinessType.MenBarbershop
        ? TIMETO_3D_CATEGORY_ICONS.barberGrooming
        : businessType === BusinessType.BeautyClinic
          ? TIMETO_3D_CATEGORY_ICONS.laserSkincare
          : TIMETO_3D_CATEGORY_ICONS.hairBeauty;
    return (
      <img
        src={src}
        alt=""
        referrerPolicy="no-referrer"
        className="w-11 h-11 rounded-xl object-cover shadow-xs"
      />
    );
  }
  if (kind === 'storyMaker') {
    return (
      <img
        src={TIMETO_3D_CATEGORY_ICONS.storyStudio}
        alt=""
        referrerPolicy="no-referrer"
        className="w-11 h-11 rounded-xl object-cover shadow-xs"
      />
    );
  }
  if (kind === 'finance') {
    return (
      <img
        src={TIMETO_3D_CATEGORY_ICONS.walletPayment}
        alt=""
        referrerPolicy="no-referrer"
        className="w-11 h-11 rounded-xl object-cover shadow-xs"
      />
    );
  }
  if (kind === 'calendar') {
    return (
      <img
        src={TIMETO_3D_CATEGORY_ICONS.bookingCalendar}
        alt=""
        referrerPolicy="no-referrer"
        className="w-11 h-11 rounded-xl object-cover shadow-xs"
      />
    );
  }

  // آیکون‌های ۳بعدی هماهنگ با پالت تایم‌تو (سرمه‌ای، آبی الکتریک و فیروزه‌ای)
  switch (kind) {
    case 'newBooking':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
          <defs>
            <linearGradient id="tt-nb-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0057FF" />
              <stop offset="100%" stopColor="#061138" />
            </linearGradient>
          </defs>
          <rect x="6" y="10" width="34" height="32" rx="9" fill="url(#tt-nb-bg)" />
          <rect x="6" y="10" width="34" height="10" rx="5" fill="#00C6FF" fillOpacity="0.28" />
          <rect x="13" y="6" width="5" height="8" rx="2.5" fill="#00E5FF" />
          <rect x="28" y="6" width="5" height="8" rx="2.5" fill="#00E5FF" />
          <circle cx="34" cy="34" r="9.5" fill="#00E5FF" stroke="#FFFFFF" strokeWidth="2" />
          <path d="M34 30v8M30 34h8" stroke="#061138" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );

    case 'appointmentsList':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
          <defs>
            <linearGradient id="tt-al-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#2563EB" />
              <stop offset="100%" stopColor="#1E3A8A" />
            </linearGradient>
          </defs>
          <rect x="7" y="9" width="32" height="32" rx="9" fill="url(#tt-al-bg)" />
          <rect x="13" y="17" width="14" height="3" rx="1.5" fill="#FFFFFF" />
          <rect x="13" y="24" width="10" height="3" rx="1.5" fill="#93C5FD" />
          <rect x="13" y="31" width="12" height="3" rx="1.5" fill="#93C5FD" />
          <circle cx="35" cy="34" r="9" fill="#FFFFFF" stroke="#2563EB" strokeWidth="2" />
          <path d="M35 30v4.5l3 1.5" stroke="#061138" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    case 'blockTime':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
          <defs>
            <linearGradient id="tt-bt-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#0057FF" />
            </linearGradient>
          </defs>
          <rect x="7" y="10" width="32" height="30" rx="9" fill="url(#tt-bt-bg)" />
          <rect x="11" y="18" width="24" height="18" rx="6" fill="#FFFFFF" fillOpacity="0.94" />
          <rect x="14" y="6" width="4" height="7" rx="2" fill="#00E5FF" />
          <rect x="28" y="6" width="4" height="7" rx="2" fill="#00E5FF" />
          <path d="M23 22v5.5l3.5 2" stroke="#0057FF" strokeWidth="2.3" strokeLinecap="round" />
          <circle cx="35" cy="34" r="8.5" fill="#F43F5E" stroke="#FFFFFF" strokeWidth="2" />
          <path d="M32 34h6" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );

    case 'workingHours':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
          <defs>
            <linearGradient id="tt-wh-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0EA5E9" />
              <stop offset="100%" stopColor="#0057FF" />
            </linearGradient>
          </defs>
          <circle cx="24" cy="24" r="17" fill="url(#tt-wh-bg)" />
          <circle cx="24" cy="24" r="11.5" fill="#FFFFFF" fillOpacity="0.95" />
          <path d="M24 17v7.5l5 3" stroke="#061138" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );

    case 'staff':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
          <defs>
            <linearGradient id="tt-st-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#4F46E5" />
              <stop offset="100%" stopColor="#061138" />
            </linearGradient>
          </defs>
          <circle cx="20" cy="18" r="6.5" fill="url(#tt-st-bg)" />
          <path d="M9 36c0-5.5 4.9-9.5 11-9.5s11 4 11 9.5" fill="url(#tt-st-bg)" />
          <circle cx="33" cy="20" r="5" fill="#00C6FF" />
          <path d="M29 36c1.2-3.8 4.4-6.2 8.5-6.2 2.4 0 4.5.8 6 2.2" fill="#00C6FF" />
        </svg>
      );

    case 'discounts':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
          <defs>
            <linearGradient id="tt-dc-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#00C6FF" />
              <stop offset="100%" stopColor="#0057FF" />
            </linearGradient>
          </defs>
          <path
            d="M23.5 7.5H12.5A4.5 4.5 0 0 0 8 12v11l16.5 16.5a4 4 0 0 0 5.6 0l9.4-9.4a4 4 0 0 0 0-5.6L23.5 7.5Z"
            fill="url(#tt-dc-bg)"
          />
          <circle cx="15.5" cy="15.5" r="2.8" fill="#FFFFFF" />
          <circle cx="22.5" cy="22.5" r="2.1" fill="#FFFFFF" />
          <circle cx="30" cy="28" r="2.1" fill="#FFFFFF" />
          <path d="M21 29.5l10-9" stroke="#FFFFFF" strokeWidth="2.3" strokeLinecap="round" />
        </svg>
      );

    case 'campaigns':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
          <defs>
            <linearGradient id="tt-cp-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0057FF" />
              <stop offset="100%" stopColor="#061138" />
            </linearGradient>
          </defs>
          <path
            d="M12 20L34 11v26L12 28V20Z"
            fill="url(#tt-cp-bg)"
          />
          <rect x="7" y="19" width="6" height="10" rx="3" fill="#00C6FF" />
          <path d="M16 30l2.5 8h4.5l-2-8" fill="#0057FF" />
          <circle cx="37" cy="24" r="4" fill="#00E5FF" />
        </svg>
      );

    case 'workshops':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
          <defs>
            <linearGradient id="tt-ws-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#061138" />
              <stop offset="100%" stopColor="#0057FF" />
            </linearGradient>
          </defs>
          <path d="M24 9L5 18.5L24 28L43 18.5L24 9Z" fill="url(#tt-ws-bg)" />
          <path
            d="M12 22.5V31.5C12 34.5 17.4 37.5 24 37.5C30.6 37.5 36 34.5 36 31.5V22.5L24 28.5L12 22.5Z"
            fill="#00C6FF"
          />
          <path d="M40 20v11" stroke="#061138" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="40" cy="32" r="2.5" fill="#0057FF" />
        </svg>
      );

    case 'customers':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
          <defs>
            <linearGradient id="tt-cs-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0057FF" />
              <stop offset="100%" stopColor="#4338CA" />
            </linearGradient>
          </defs>
          <circle cx="24" cy="17" r="6.5" fill="url(#tt-cs-bg)" />
          <path d="M12 37c0-6 5.4-10.5 12-10.5S36 31 36 37" fill="url(#tt-cs-bg)" />
          <circle cx="35.5" cy="18.5" r="4.5" fill="#00E5FF" />
          <circle cx="12.5" cy="18.5" r="4.5" fill="#93C5FD" />
        </svg>
      );

    case 'smsContacts':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
          <defs>
            <linearGradient id="tt-sm-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0057FF" />
              <stop offset="100%" stopColor="#0284C7" />
            </linearGradient>
          </defs>
          <rect x="7" y="10" width="34" height="24" rx="8" fill="url(#tt-sm-bg)" />
          <path d="M15 34l-3 7 8-7h-5Z" fill="#0284C7" />
          <circle cx="17" cy="22" r="2.3" fill="#FFFFFF" />
          <circle cx="24" cy="22" r="2.3" fill="#FFFFFF" />
          <circle cx="31" cy="22" r="2.3" fill="#00E5FF" />
        </svg>
      );

    case 'brandLink':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
          <defs>
            <linearGradient id="tt-bl-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#00E5FF" />
              <stop offset="100%" stopColor="#0057FF" />
            </linearGradient>
          </defs>
          <circle cx="24" cy="24" r="17" fill="#EFF6FF" />
          <path
            d="M20.5 27.5l7-7M17.2 23.2l-2.6 2.6a5.4 5.4 0 0 0 7.6 7.6l2.6-2.6M23.2 17.2l2.6-2.6a5.4 5.4 0 0 1 7.6 7.6l-2.6 2.6"
            stroke="url(#tt-bl-bg)"
            strokeWidth="3.4"
            strokeLinecap="round"
          />
        </svg>
      );

    default:
      return null;
  }
};

export const BusinessQuickAccessGrid: React.FC<BusinessQuickAccessGridProps> = ({
  currentBiz,
  pendingAppointmentsCount = 0,
  pendingWorkshopRegsCount = 0,
  pendingAffiliationCount = 0,
  onOpenManualBooking,
  onShowToast,
}) => {
  const [copiedLink, setCopiedLink] = useState(false);

  const businessSlug = currentBiz?.slug || '';
  const publicProfilePath = `/me/book/${businessSlug}`;

  const handleCopyBrandLink = async () => {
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
    onShowToast('لینک اختصاصی برند کپی شد؛ آماده درج در بایو اینستاگرام و واتساپ ✓');
    window.setTimeout(() => setCopiedLink(false), 2200);
  };

  interface TileItem {
    id: TileVisualKey;
    label: string;
    to?: string;
    onClick?: () => void;
    badgeCount?: number;
    highlightTag?: string;
    disabled?: boolean;
  }

  const tiles: TileItem[] = [
    {
      id: 'newBooking',
      label: 'رزرو جدید',
      onClick: onOpenManualBooking,
    },
    {
      id: 'appointmentsList',
      label: 'لیست رزروها',
      to: '/app/appointments',
      badgeCount: pendingAppointmentsCount,
    },
    {
      id: 'calendar',
      label: 'تقویم هوشمند',
      to: '/app/calendar',
    },
    {
      id: 'services',
      label: 'خدمات',
      to: '/app/services',
    },
    {
      id: 'blockTime',
      label: 'بستن ساعت',
      to: '/app/time-blocker',
    },
    {
      id: 'workingHours',
      label: 'ساعات کاری',
      to: '/app/working-hours',
    },
    {
      id: 'staff',
      label: 'پرسنل و همکار',
      to: '/app/staff',
      badgeCount: pendingAffiliationCount,
    },
    {
      id: 'storyMaker',
      label: 'استوری‌ساز',
      to: '/app/story-maker',
    },
    {
      id: 'discounts',
      label: 'کد تخفیف',
      to: '/app/discounts',
    },
    {
      id: 'campaigns',
      label: 'کمپین تخفیف',
      to: '/app/campaigns',
    },
    {
      id: 'workshops',
      label: 'دوره‌ها و ثبت‌نام',
      to: '/app/workshops',
      badgeCount: pendingWorkshopRegsCount,
    },
    {
      id: 'finance',
      label: 'مالی و تسویه',
      to: '/app/analytics',
    },
    {
      id: 'customers',
      label: 'مشتریان',
      to: '/app/customers',
    },
    {
      id: 'smsContacts',
      label: 'ارسال پیامک',
      to: '/app/sms',
    },
    {
      id: 'brandLink',
      label: copiedLink ? 'کپی شد' : 'لینک صفحه برند',
      onClick: () => void handleCopyBrandLink(),
    },
  ];

  const activeTileClasses =
    'relative group rounded-2xl bg-white border border-[#E2E8F0] hover:border-[#0057FF] hover:shadow-[0_12px_26px_-14px_rgba(0,87,255,0.35)] active:scale-[0.98] p-2.5 sm:p-3 flex flex-col items-center justify-center text-center gap-2 min-h-[88px] sm:min-h-[96px] transition-all cursor-pointer select-none min-w-0';

  const disabledTileClasses =
    'relative rounded-2xl bg-[#F1F5F9] border border-[#E2E8F0] p-2.5 sm:p-3 flex flex-col items-center justify-center text-center gap-2 min-h-[88px] sm:min-h-[96px] cursor-not-allowed select-none min-w-0 opacity-80';

  return (
    <section
      data-testid="business-quick-access-grid"
      aria-label="ابزارهای مدیریت سالن"
    >
      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-7 gap-2.5">
        {tiles.map((tile) => {
          const isDisabled = Boolean(tile.disabled);
          const inner = (
            <>
              {tile.badgeCount && tile.badgeCount > 0 ? (
                <span className="absolute top-2 left-2 min-w-[18px] h-[18px] px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {toPersianDigits(tile.badgeCount)}
                </span>
              ) : tile.highlightTag ? (
                <span
                  className={`absolute top-2 left-2 px-1.5 py-0.5 rounded-md text-[9px] font-bold ${
                    isDisabled
                      ? 'bg-[#E2E8F0] text-[#64748B]'
                      : 'bg-[#E0ECFF] text-[#0057FF]'
                  }`}
                >
                  {tile.highlightTag}
                </span>
              ) : null}

              <div
                className={
                  isDisabled
                    ? 'grayscale opacity-65'
                    : 'transition-transform duration-200 group-hover:-translate-y-0.5'
                }
              >
                {tile.id === 'brandLink' && copiedLink ? (
                  <div className="w-11 h-11 rounded-xl bg-[#ECFDF5] border border-[#BBF7D0] text-[#059669] flex items-center justify-center">
                    <Check className="w-5 h-5" />
                  </div>
                ) : (
                  <QuickTile3DSvgIcon
                    kind={tile.id}
                    businessType={currentBiz?.type}
                  />
                )}
              </div>

              <div className="w-full min-w-0">
                <p
                  className={`text-xs font-bold truncate whitespace-nowrap ${
                    isDisabled
                      ? 'text-[#64748B]'
                      : 'text-[#061138] group-hover:text-[#0057FF] transition-colors'
                  }`}
                >
                  {tile.label}
                </p>
              </div>
            </>
          );

          if (isDisabled) {
            return (
              <button
                key={tile.id}
                type="button"
                disabled
                aria-disabled="true"
                data-testid={`quick-tile-${tile.id}`}
                className={disabledTileClasses}
              >
                {inner}
              </button>
            );
          }

          if (tile.to) {
            return (
              <Link
                key={tile.id}
                to={tile.to}
                data-testid={`quick-tile-${tile.id}`}
                className={
                  tile.id === 'storyMaker'
                    ? `${activeTileClasses} timeto-story-aura-tile`
                    : activeTileClasses
                }
              >
                {inner}
              </Link>
            );
          }

          return (
            <button
              key={tile.id}
              type="button"
              onClick={tile.onClick}
              data-testid={`quick-tile-${tile.id}`}
              className={activeTileClasses}
            >
              {inner}
            </button>
          );
        })}
      </div>
    </section>
  );
};
