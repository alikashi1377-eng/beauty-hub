import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { BusinessItem } from '../../types';
import { toPersianDigits } from '../../utils/formatters';
import { AnimatePresence, motion } from 'motion/react';
import {
  BusinessQuickTile3DIcon,
  QuickTileVisualKey,
} from '../common/TimetoDashboard3DIcons';
import { StaggerItem, TIMETO_EASE_OUT } from '../ui/MotionPrimitives';
import type { ProfileCompletionStep } from './BusinessProfileCompletionWidget';

export interface BusinessQuickAccessGridProps {
  currentBiz: BusinessItem | null | undefined;
  pendingAppointmentsCount?: number;
  servicesCount?: number;
  staffCount?: number;
  customersCount?: number;
  pendingWorkshopRegsCount?: number;
  pendingAffiliationCount?: number;
  activeDiscountCount?: number;
  incompleteStepIds?: ReadonlySet<ProfileCompletionStep['id']>;
  onOpenManualBooking: () => void;
  onShowToast: (message: string) => void;
  variant?: 'dashboard' | 'hub';
}

type TileVisualKey = QuickTileVisualKey;

export const BusinessQuickAccessGrid: React.FC<BusinessQuickAccessGridProps> = ({
  currentBiz,
  pendingAppointmentsCount = 0,
  pendingWorkshopRegsCount = 0,
  pendingAffiliationCount = 0,
  incompleteStepIds,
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
    needsSetupAttention?: boolean;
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
      needsSetupAttention: incompleteStepIds?.has('services'),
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
      needsSetupAttention: incompleteStepIds?.has('working_hours'),
    },
    {
      id: 'staff',
      label: 'پرسنل و همکار',
      to: '/app/staff',
      badgeCount: pendingAffiliationCount,
      needsSetupAttention: incompleteStepIds?.has('specialists'),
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
    'relative w-full h-full group rounded-2xl bg-white border border-[#E6EEF8] shadow-[0_6px_14px_-6px_rgba(59,130,246,0.14),0_2px_6px_-2px_rgba(6,17,56,0.06),inset_0_1px_0_rgba(255,255,255,0.95),inset_0_-2px_4px_rgba(148,163,184,0.10)] hover:border-[#0057FF]/45 hover:-translate-y-0.5 hover:shadow-[0_12px_22px_-8px_rgba(0,87,255,0.20),0_4px_10px_-3px_rgba(6,17,56,0.08),inset_0_1px_0_rgba(255,255,255,0.95),inset_0_-2px_4px_rgba(148,163,184,0.10)] p-2.5 sm:p-3 flex flex-col items-center justify-center text-center gap-2 min-h-[88px] sm:min-h-[96px] timeto-press cursor-pointer select-none min-w-0';

  const disabledTileClasses =
    'relative rounded-2xl bg-[#F1F5F9] border border-[#E2E8F0] p-2.5 sm:p-3 flex flex-col items-center justify-center text-center gap-2 min-h-[88px] sm:min-h-[96px] cursor-not-allowed select-none min-w-0 opacity-80';

  return (
    <section
      data-testid="business-quick-access-grid"
      aria-label="ابزارهای مدیریت سالن"
    >
      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-7 gap-2.5">
        {tiles.map((tile, idx) => {
          const isDisabled = Boolean(tile.disabled);
          const inner = (
            <>
              {tile.needsSetupAttention ? (
                <span
                  title="نیازمند تکمیل برای نمایش عمومی پروفایل"
                  aria-label="نیازمند تکمیل"
                  className="absolute top-2 left-2 flex h-3 w-3 z-10"
                >
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#EF4444] opacity-80" />
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-[#DC2626] ring-2 ring-white" />
                </span>
              ) : tile.badgeCount && tile.badgeCount > 0 ? (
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
                {tile.id === 'brandLink' ? (
                  <AnimatePresence mode="wait" initial={false}>
                    {copiedLink ? (
                      <motion.div
                        key="copied"
                        initial={{ opacity: 0, scale: 0.7 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.75 }}
                        transition={{ duration: 0.18, ease: TIMETO_EASE_OUT }}
                        className="w-11 h-11 rounded-xl bg-[#ECFDF5] border border-[#BBF7D0] text-[#059669] flex items-center justify-center"
                      >
                        <Check className="w-5 h-5 stroke-[2.5]" />
                      </motion.div>
                    ) : (
                      <motion.div
                        key="default"
                        initial={{ opacity: 0, scale: 0.85 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.85 }}
                        transition={{ duration: 0.16, ease: TIMETO_EASE_OUT }}
                      >
                        <BusinessQuickTile3DIcon
                          kind={tile.id}
                          businessType={currentBiz?.type}
                        />
                      </motion.div>
                    )}
                  </AnimatePresence>
                ) : (
                  <BusinessQuickTile3DIcon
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
              <StaggerItem key={tile.id} index={idx} className="min-w-0">
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  data-testid={`quick-tile-${tile.id}`}
                  className={`w-full h-full ${disabledTileClasses}`}
                >
                  {inner}
                </button>
              </StaggerItem>
            );
          }

          if (tile.to) {
            return (
              <StaggerItem key={tile.id} index={idx} className="min-w-0">
                <Link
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
              </StaggerItem>
            );
          }

          return (
            <StaggerItem key={tile.id} index={idx} className="min-w-0">
              <button
                type="button"
                onClick={tile.onClick}
                data-testid={`quick-tile-${tile.id}`}
                className={activeTileClasses}
              >
                {inner}
              </button>
            </StaggerItem>
          );
        })}
      </div>
    </section>
  );
};
