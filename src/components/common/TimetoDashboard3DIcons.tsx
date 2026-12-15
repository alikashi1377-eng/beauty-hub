import React, { useState } from 'react';
import { BusinessType } from '../../types';
import { CustomerDashboardCategoryId } from '../../utils/customerPortalLogic';

import imgHairComb from '../../assets/images/sample_hair_comb_1797365109628.jpg';
import imgSkinBrush from '../../assets/images/sample_skin_brush_1797365110921.jpg';
import imgNailsPolish from '../../assets/images/sample_nails_polish_1797365110684.jpg';
import imgBookingCalendar from '../../assets/images/sample_booking_calendar_1797365110663.jpg';
import imgDiscountTag from '../../assets/images/sample_discount_tag_1797365111885.jpg';
import imgCustomersSms from '../../assets/images/sample_customers_sms_1797365112853.jpg';
import imgWorkingClock from '../../assets/images/timeto_working_clock_1797365772945.jpg';
import imgStaffTeam from '../../assets/images/timeto_staff_team_1797365773407.jpg';
import imgStoryStudio from '../../assets/images/timeto_story_studio_1797365778752.jpg';
import imgWorkshopsCap from '../../assets/images/timeto_workshops_cap_1797365779413.jpg';
import imgFinanceWallet from '../../assets/images/timeto_finance_wallet_1797365777811.jpg';
import imgMakeupDuo from '../../assets/images/timeto_makeup_duo_1797365780723.jpg';

export type QuickTileVisualKey =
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

const ClayRasterImage: React.FC<{
  src: string;
  alt: string;
  className?: string;
  fallback: React.ReactNode;
}> = ({ src, alt, className = 'w-full h-full object-contain', fallback }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return <>{fallback}</>;
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

/* ============================================================================
 * آیکون‌های حجمی ۳بعدی نرم (Soft-Clay Matte SVG) هماهنگ با پالت تایم‌تو
 * ============================================================================ */

const ClaySvgNewBooking: React.FC<{ className?: string }> = ({
  className = 'w-11 h-11',
}) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <defs>
      <radialGradient id="clay-nb-body" cx="32%" cy="25%" r="78%">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="72%" stopColor="#EFF6FF" />
        <stop offset="100%" stopColor="#DBEAFE" />
      </radialGradient>
      <linearGradient id="clay-nb-head" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#3B82F6" />
        <stop offset="55%" stopColor="#0057FF" />
        <stop offset="100%" stopColor="#003BB5" />
      </linearGradient>
      <radialGradient id="clay-nb-plus" cx="30%" cy="25%" r="75%">
        <stop offset="0%" stopColor="#67E8F9" />
        <stop offset="55%" stopColor="#00C6FF" />
        <stop offset="100%" stopColor="#0284C7" />
      </radialGradient>
      <radialGradient id="clay-nb-sh" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#061138" stopOpacity="0.16" />
        <stop offset="100%" stopColor="#061138" stopOpacity="0" />
      </radialGradient>
    </defs>
    <ellipse cx="31" cy="57" rx="19" ry="4" fill="url(#clay-nb-sh)" />
    <rect
      x="10"
      y="14"
      width="39"
      height="39"
      rx="11"
      fill="url(#clay-nb-body)"
      stroke="#CBD5E1"
      strokeWidth="0.9"
    />
    <path
      d="M10 25C10 18.925 14.925 14 21 14H38C44.075 14 49 18.925 49 25V27H10V25Z"
      fill="url(#clay-nb-head)"
    />
    <rect x="18" y="8" width="6" height="12" rx="3" fill="#061138" />
    <rect x="19.3" y="9" width="2" height="5" rx="1" fill="#3B82F6" fillOpacity="0.45" />
    <rect x="35" y="8" width="6" height="12" rx="3" fill="#061138" />
    <rect x="36.3" y="9" width="2" height="5" rx="1" fill="#3B82F6" fillOpacity="0.45" />
    <rect x="17" y="33" width="6" height="5" rx="2" fill="#061138" />
    <rect x="26" y="33" width="6" height="5" rx="2" fill="#061138" />
    <rect x="17" y="41" width="6" height="5" rx="2" fill="#93C5FD" />
    <rect x="26" y="41" width="6" height="5" rx="2" fill="#93C5FD" />
    <circle cx="44.5" cy="44.5" r="12.5" fill="url(#clay-nb-plus)" stroke="#FFFFFF" strokeWidth="2.5" />
    <path
      d="M44.5 39V50M39 44.5H50"
      stroke="#FFFFFF"
      strokeWidth="3.4"
      strokeLinecap="round"
    />
  </svg>
);

const ClaySvgAppointmentsList: React.FC<{ className?: string }> = ({
  className = 'w-11 h-11',
}) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="clay-al-board" x1="0.1" y1="0" x2="0.9" y2="1">
        <stop offset="0%" stopColor="#3B82F6" />
        <stop offset="60%" stopColor="#0057FF" />
        <stop offset="100%" stopColor="#0039A6" />
      </linearGradient>
      <linearGradient id="clay-al-paper" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="100%" stopColor="#EFF6FF" />
      </linearGradient>
      <radialGradient id="clay-al-badge" cx="30%" cy="28%" r="75%">
        <stop offset="0%" stopColor="#67E8F9" />
        <stop offset="65%" stopColor="#00C6FF" />
        <stop offset="100%" stopColor="#0284C7" />
      </radialGradient>
      <radialGradient id="clay-al-sh" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#061138" stopOpacity="0.16" />
        <stop offset="100%" stopColor="#061138" stopOpacity="0" />
      </radialGradient>
    </defs>
    <ellipse cx="32" cy="57.5" rx="18" ry="3.8" fill="url(#clay-al-sh)" />
    <rect x="12" y="11" width="37" height="44" rx="10" fill="url(#clay-al-board)" />
    <rect x="16.5" y="16.5" width="28" height="33.5" rx="6.5" fill="url(#clay-al-paper)" />
    <rect x="22" y="7.5" width="17" height="8" rx="4" fill="#061138" />
    <circle cx="30.5" cy="11.5" r="1.8" fill="#00C6FF" />
    <rect x="21" y="23" width="18" height="4" rx="2" fill="#061138" />
    <rect x="21" y="31" width="14" height="4" rx="2" fill="#0057FF" fillOpacity="0.75" />
    <rect x="21" y="39" width="16" height="4" rx="2" fill="#93C5FD" />
    <circle cx="46" cy="45" r="11" fill="url(#clay-al-badge)" stroke="#FFFFFF" strokeWidth="2.4" />
    <path
      d="M41.3 45.2L44.4 48.3L50.8 41.9"
      fill="none"
      stroke="#FFFFFF"
      strokeWidth="3.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const ClaySvgBlockTime: React.FC<{ className?: string }> = ({
  className = 'w-11 h-11',
}) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="clay-bt-ring" x1="0.1" y1="0" x2="0.9" y2="1">
        <stop offset="0%" stopColor="#38BDF8" />
        <stop offset="45%" stopColor="#0057FF" />
        <stop offset="100%" stopColor="#0038A8" />
      </linearGradient>
      <radialGradient id="clay-bt-face" cx="35%" cy="30%" r="72%">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="100%" stopColor="#EFF6FF" />
      </radialGradient>
      <radialGradient id="clay-bt-stop" cx="32%" cy="28%" r="74%">
        <stop offset="0%" stopColor="#FB7185" />
        <stop offset="65%" stopColor="#F43F5E" />
        <stop offset="100%" stopColor="#BE123C" />
      </radialGradient>
      <radialGradient id="clay-bt-sh" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#061138" stopOpacity="0.16" />
        <stop offset="100%" stopColor="#061138" stopOpacity="0" />
      </radialGradient>
    </defs>
    <ellipse cx="31" cy="57" rx="18" ry="3.8" fill="url(#clay-bt-sh)" />
    <circle cx="30" cy="31" r="22" fill="url(#clay-bt-ring)" />
    <circle cx="30" cy="31" r="15.5" fill="url(#clay-bt-face)" />
    <path
      d="M30 21.5V31.5L36.5 35"
      fill="none"
      stroke="#061138"
      strokeWidth="3.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="30" cy="31.5" r="2.6" fill="#0057FF" />
    <circle cx="46" cy="45.5" r="12" fill="url(#clay-bt-stop)" stroke="#FFFFFF" strokeWidth="2.5" />
    <rect x="40" y="43.6" width="12" height="3.8" rx="1.9" fill="#FFFFFF" />
  </svg>
);

const ClaySvgCampaigns: React.FC<{ className?: string }> = ({
  className = 'w-11 h-11',
}) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="clay-cp-cone" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#3B82F6" />
        <stop offset="55%" stopColor="#0057FF" />
        <stop offset="100%" stopColor="#0037A6" />
      </linearGradient>
      <linearGradient id="clay-cp-rim" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#67E8F9" />
        <stop offset="100%" stopColor="#00C6FF" />
      </linearGradient>
      <radialGradient id="clay-cp-sh" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#061138" stopOpacity="0.16" />
        <stop offset="100%" stopColor="#061138" stopOpacity="0" />
      </radialGradient>
    </defs>
    <ellipse cx="32" cy="57" rx="18" ry="3.8" fill="url(#clay-cp-sh)" />
    <rect x="19" y="34" width="8.5" height="16" rx="4.2" transform="rotate(-12 19 34)" fill="#061138" />
    <path
      d="M15 26.5C15 24 17 22 19.5 22L42.5 13.5C45.2 12.5 48 14.5 48 17.4V42.6C48 45.5 45.2 47.5 42.5 46.5L19.5 38C17 37.1 15 35.1 15 32.6V26.5Z"
      fill="url(#clay-cp-cone)"
    />
    <rect x="9" y="23.5" width="9" height="13" rx="4.5" fill="#061138" />
    <rect x="43" y="13" width="6.5" height="34" rx="3.25" fill="url(#clay-cp-rim)" />
    <path
      d="M53.5 22.5C56 25.5 56 34.5 53.5 37.5"
      fill="none"
      stroke="#00C6FF"
      strokeWidth="3.4"
      strokeLinecap="round"
    />
    <circle cx="55.5" cy="16.5" r="2.6" fill="#0057FF" />
  </svg>
);

const ClaySvgCustomersProfile: React.FC<{ className?: string }> = ({
  className = 'w-11 h-11',
}) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="clay-cu-card" x1="0.1" y1="0" x2="0.9" y2="1">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="100%" stopColor="#E0F2FE" />
      </linearGradient>
      <linearGradient id="clay-cu-main" x1="0.1" y1="0" x2="0.9" y2="1">
        <stop offset="0%" stopColor="#3B82F6" />
        <stop offset="60%" stopColor="#0057FF" />
        <stop offset="100%" stopColor="#003BB5" />
      </linearGradient>
      <radialGradient id="clay-cu-sh" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#061138" stopOpacity="0.16" />
        <stop offset="100%" stopColor="#061138" stopOpacity="0" />
      </radialGradient>
    </defs>
    <ellipse cx="32" cy="57" rx="20" ry="3.8" fill="url(#clay-cu-sh)" />
    <rect
      x="9"
      y="14"
      width="46"
      height="35"
      rx="10"
      fill="url(#clay-cu-card)"
      stroke="#BFDBFE"
      strokeWidth="1.2"
    />
    <rect x="34" y="24" width="14" height="4" rx="2" fill="#061138" />
    <rect x="34" y="31.5" width="11" height="3.5" rx="1.75" fill="#00C6FF" />
    <rect x="34" y="38.5" width="8" height="3.5" rx="1.75" fill="#93C5FD" />
    <circle cx="22.5" cy="26.5" r="6.8" fill="url(#clay-cu-main)" />
    <path
      d="M12.5 44.5C12.5 38.2 16.9 35 22.5 35C28.1 35 32.5 38.2 32.5 44.5C32.5 45.6 31.6 46.5 30.5 46.5H14.5C13.4 46.5 12.5 45.6 12.5 44.5Z"
      fill="url(#clay-cu-main)"
    />
    <circle cx="48.5" cy="14.5" r="6.5" fill="#00C6FF" stroke="#FFFFFF" strokeWidth="2" />
    <path
      d="M48.5 11.4L49.4 13.4L51.6 13.7L50 15.2L50.4 17.4L48.5 16.3L46.6 17.4L47 15.2L45.4 13.7L47.6 13.4L48.5 11.4Z"
      fill="#FFFFFF"
    />
  </svg>
);

const ClaySvgBrandLink: React.FC<{ className?: string }> = ({
  className = 'w-11 h-11',
}) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="clay-bl-1" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#3B82F6" />
        <stop offset="60%" stopColor="#0057FF" />
        <stop offset="100%" stopColor="#0038A8" />
      </linearGradient>
      <linearGradient id="clay-bl-2" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#67E8F9" />
        <stop offset="65%" stopColor="#00C6FF" />
        <stop offset="100%" stopColor="#0284C7" />
      </linearGradient>
      <radialGradient id="clay-bl-sh" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#061138" stopOpacity="0.16" />
        <stop offset="100%" stopColor="#061138" stopOpacity="0" />
      </radialGradient>
    </defs>
    <ellipse cx="32" cy="56.5" rx="19" ry="3.8" fill="url(#clay-bl-sh)" />
    <g transform="rotate(-40 32 32)">
      <rect
        x="8"
        y="21"
        width="28"
        height="18"
        rx="9"
        fill="none"
        stroke="url(#clay-bl-1)"
        strokeWidth="7.5"
      />
      <rect
        x="28"
        y="25"
        width="28"
        height="18"
        rx="9"
        fill="none"
        stroke="url(#clay-bl-2)"
        strokeWidth="7.5"
      />
      <path
        d="M25 32H39"
        stroke="#061138"
        strokeWidth="5.5"
        strokeLinecap="round"
      />
    </g>
    <circle cx="49" cy="16" r="4.5" fill="#00C6FF" />
  </svg>
);

const ClaySvgBarberClipper: React.FC<{ className?: string }> = ({
  className = 'w-11 h-11',
}) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="clay-br-body" x1="0.1" y1="0" x2="0.9" y2="1">
        <stop offset="0%" stopColor="#3B82F6" />
        <stop offset="55%" stopColor="#0057FF" />
        <stop offset="100%" stopColor="#0038A8" />
      </linearGradient>
      <linearGradient id="clay-br-head" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#67E8F9" />
        <stop offset="100%" stopColor="#00C6FF" />
      </linearGradient>
      <radialGradient id="clay-br-sh" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#061138" stopOpacity="0.16" />
        <stop offset="100%" stopColor="#061138" stopOpacity="0" />
      </radialGradient>
    </defs>
    <ellipse cx="32" cy="57" rx="18" ry="3.8" fill="url(#clay-br-sh)" />
    <g transform="rotate(24 32 32)">
      <rect x="20" y="10" width="24" height="9" rx="3" fill="url(#clay-br-head)" />
      <rect x="22" y="7" width="3" height="5" rx="1.5" fill="#061138" />
      <rect x="27.5" y="7" width="3" height="5" rx="1.5" fill="#061138" />
      <rect x="33" y="7" width="3" height="5" rx="1.5" fill="#061138" />
      <rect x="38.5" y="7" width="3" height="5" rx="1.5" fill="#061138" />
      <rect x="21" y="18" width="22" height="34" rx="10" fill="url(#clay-br-body)" />
      <rect x="24" y="29" width="16" height="17" rx="7" fill="#061138" />
      <circle cx="32" cy="24" r="2.8" fill="#00C6FF" />
    </g>
  </svg>
);

const ClaySvgBrowsLashes: React.FC<{ className?: string }> = ({
  className = 'w-full h-full',
}) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="clay-bw-wand" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#3B82F6" />
        <stop offset="65%" stopColor="#0057FF" />
        <stop offset="100%" stopColor="#0038A8" />
      </linearGradient>
      <radialGradient id="clay-bw-iris" cx="35%" cy="30%" r="75%">
        <stop offset="0%" stopColor="#67E8F9" />
        <stop offset="60%" stopColor="#00C6FF" />
        <stop offset="100%" stopColor="#0057FF" />
      </radialGradient>
      <radialGradient id="clay-bw-sh" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#061138" stopOpacity="0.16" />
        <stop offset="100%" stopColor="#061138" stopOpacity="0" />
      </radialGradient>
    </defs>
    <ellipse cx="32" cy="56" rx="20" ry="3.8" fill="url(#clay-bw-sh)" />
    {/* ابروی قوس‌دار نرم */}
    <path
      d="M12 20C19 13 33 13 42 18.5"
      fill="none"
      stroke="#061138"
      strokeWidth="5.2"
      strokeLinecap="round"
    />
    {/* چشم و مژه‌های سه‌بعدی */}
    <path
      d="M11 33C16 25.5 38 25.5 43 33C38 40.5 16 40.5 11 33Z"
      fill="#EFF6FF"
      stroke="#0057FF"
      strokeWidth="2.8"
    />
    <circle cx="27" cy="33" r="6.8" fill="url(#clay-bw-iris)" />
    <circle cx="27" cy="33" r="2.8" fill="#061138" />
    <circle cx="29" cy="31" r="1.4" fill="#FFFFFF" />
    <path d="M16 26L13 21.5M23 24L22 19M31 24L32 19M38 26.5L41 22" stroke="#061138" strokeWidth="2.8" strokeLinecap="round" />
    {/* فرچه مژه و ابرو */}
    <g transform="rotate(-32 48 42)">
      <rect x="44" y="34" width="7.5" height="20" rx="3.75" fill="url(#clay-bw-wand)" />
      <rect x="46.5" y="24" width="2.5" height="11" rx="1.25" fill="#061138" />
      <rect x="44.2" y="16" width="7" height="10" rx="3.5" fill="#00C6FF" />
    </g>
  </svg>
);

const ClaySvgMassageSpa: React.FC<{ className?: string }> = ({
  className = 'w-full h-full',
}) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <defs>
      <radialGradient id="clay-sp-1" cx="35%" cy="28%" r="75%">
        <stop offset="0%" stopColor="#1E3A8A" />
        <stop offset="70%" stopColor="#061138" />
        <stop offset="100%" stopColor="#020617" />
      </radialGradient>
      <radialGradient id="clay-sp-2" cx="35%" cy="28%" r="75%">
        <stop offset="0%" stopColor="#60A5FA" />
        <stop offset="60%" stopColor="#0057FF" />
        <stop offset="100%" stopColor="#0038A8" />
      </radialGradient>
      <radialGradient id="clay-sp-3" cx="35%" cy="25%" r="75%">
        <stop offset="0%" stopColor="#A5F3FC" />
        <stop offset="60%" stopColor="#00C6FF" />
        <stop offset="100%" stopColor="#0284C7" />
      </radialGradient>
      <radialGradient id="clay-sp-sh" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#061138" stopOpacity="0.16" />
        <stop offset="100%" stopColor="#061138" stopOpacity="0" />
      </radialGradient>
    </defs>
    <ellipse cx="32" cy="56.5" rx="21" ry="4" fill="url(#clay-sp-sh)" />
    {/* سنگ‌های تعادل اسپا */}
    <ellipse cx="30" cy="46" rx="19" ry="8.5" fill="url(#clay-sp-1)" />
    <ellipse cx="30" cy="34.5" rx="14.5" ry="7" fill="url(#clay-sp-2)" />
    <ellipse cx="30" cy="24" rx="10" ry="5.5" fill="url(#clay-sp-3)" />
    {/* برگ گیاهی نرم اسپا */}
    <path
      d="M44 49C44 37 51 28 57 26C56 36 51 45 44 49Z"
      fill="#00C6FF"
      stroke="#FFFFFF"
      strokeWidth="1.5"
    />
    <path d="M46 46C48 41 51 35 54 31" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

const ClaySvgBridalVip: React.FC<{ className?: string }> = ({
  className = 'w-full h-full',
}) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="clay-bd-crown" x1="0.1" y1="0" x2="0.9" y2="1">
        <stop offset="0%" stopColor="#60A5FA" />
        <stop offset="55%" stopColor="#0057FF" />
        <stop offset="100%" stopColor="#0038A8" />
      </linearGradient>
      <radialGradient id="clay-bd-gem" cx="35%" cy="28%" r="75%">
        <stop offset="0%" stopColor="#E0F2FE" />
        <stop offset="55%" stopColor="#00C6FF" />
        <stop offset="100%" stopColor="#0284C7" />
      </radialGradient>
      <radialGradient id="clay-bd-sh" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#061138" stopOpacity="0.16" />
        <stop offset="100%" stopColor="#061138" stopOpacity="0" />
      </radialGradient>
    </defs>
    <ellipse cx="32" cy="56.5" rx="19" ry="3.8" fill="url(#clay-bd-sh)" />
    {/* تاج عروس */}
    <path
      d="M13 36L10 20L22 27L32 14L42 27L54 20L51 36C51 38.2 49.2 40 47 40H17C14.8 40 13 38.2 13 36Z"
      fill="url(#clay-bd-crown)"
    />
    <rect x="14" y="36" width="36" height="5.5" rx="2.75" fill="#061138" />
    <circle cx="32" cy="13" r="3.6" fill="url(#clay-bd-gem)" />
    <circle cx="10.5" cy="19.5" r="3" fill="url(#clay-bd-gem)" />
    <circle cx="53.5" cy="19.5" r="3" fill="url(#clay-bd-gem)" />
    {/* پاپیون داماد در پایین */}
    <path d="M21 44L32 49L21 54C19.5 54 19 52.8 19 51.5V46.5C19 45.2 19.5 44 21 44Z" fill="#00C6FF" />
    <path d="M43 44L32 49L43 54C44.5 54 45 52.8 45 51.5V46.5C45 45.2 44.5 44 43 44Z" fill="#00C6FF" />
    <circle cx="32" cy="49" r="4" fill="#061138" />
  </svg>
);

const ClaySvgInjectables: React.FC<{ className?: string }> = ({
  className = 'w-full h-full',
}) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="clay-ij-barrel" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="100%" stopColor="#DBEAFE" />
      </linearGradient>
      <linearGradient id="clay-ij-serum" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#67E8F9" />
        <stop offset="100%" stopColor="#00C6FF" />
      </linearGradient>
      <radialGradient id="clay-ij-sh" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#061138" stopOpacity="0.16" />
        <stop offset="100%" stopColor="#061138" stopOpacity="0" />
      </radialGradient>
    </defs>
    <ellipse cx="32" cy="57" rx="18" ry="3.8" fill="url(#clay-ij-sh)" />
    <g transform="rotate(42 32 31)">
      <rect x="26" y="7" width="12" height="4.5" rx="2.2" fill="#0057FF" />
      <rect x="29.5" y="10" width="5" height="9" rx="2" fill="#061138" />
      <rect x="22" y="17" width="20" height="4.5" rx="2.2" fill="#0057FF" />
      <rect
        x="24.5"
        y="21"
        width="15"
        height="22"
        rx="5"
        fill="url(#clay-ij-barrel)"
        stroke="#93C5FD"
        strokeWidth="1.2"
      />
      <rect x="26" y="29" width="12" height="12.5" rx="3.5" fill="url(#clay-ij-serum)" />
      <path d="M26 27H30M26 32H29.5M26 37H30" stroke="#061138" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="28.5" y="42.5" width="7" height="5" rx="2" fill="#061138" />
      <path d="M32 47.5V56" stroke="#061138" strokeWidth="2.4" strokeLinecap="round" />
    </g>
    {/* قطره سرم جوانسازی */}
    <path
      d="M47 41C47 41 53 47.5 53 51.2C53 54.4 50.3 57 47 57C43.7 57 41 54.4 41 51.2C41 47.5 47 41 47 41Z"
      fill="url(#clay-ij-serum)"
    />
  </svg>
);

const ClaySvgPackages: React.FC<{ className?: string }> = ({
  className = 'w-full h-full',
}) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="clay-pk-box" x1="0.1" y1="0" x2="0.9" y2="1">
        <stop offset="0%" stopColor="#3B82F6" />
        <stop offset="60%" stopColor="#0057FF" />
        <stop offset="100%" stopColor="#0038A8" />
      </linearGradient>
      <linearGradient id="clay-pk-rib" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#67E8F9" />
        <stop offset="100%" stopColor="#00C6FF" />
      </linearGradient>
      <radialGradient id="clay-pk-sh" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#061138" stopOpacity="0.16" />
        <stop offset="100%" stopColor="#061138" stopOpacity="0" />
      </radialGradient>
    </defs>
    <ellipse cx="32" cy="57" rx="19" ry="3.8" fill="url(#clay-pk-sh)" />
    <rect x="13" y="27" width="38" height="25" rx="7" fill="url(#clay-pk-box)" />
    <rect x="10" y="20" width="44" height="10" rx="4.5" fill="#061138" />
    <rect x="28.5" y="20" width="7" height="32" rx="2.5" fill="url(#clay-pk-rib)" />
    <path
      d="M32 20C27 11 19 12 20 17.5C20.7 20.5 28 20.5 32 20ZM32 20C37 11 45 12 44 17.5C43.3 20.5 36 20.5 32 20Z"
      fill="url(#clay-pk-rib)"
    />
    <circle cx="48" cy="46.5" r="9.5" fill="#00C6FF" stroke="#FFFFFF" strokeWidth="2.2" />
    <circle cx="45.2" cy="43.8" r="1.4" fill="#FFFFFF" />
    <circle cx="50.8" cy="49.2" r="1.4" fill="#FFFFFF" />
    <path d="M45 49.5L51 43.5" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" />
  </svg>
);

/* فالبک‌های سبک نرم برای رسترها */
const ClaySvgFallbackBadge: React.FC<{ className?: string }> = ({
  className = 'w-full h-full',
}) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <rect x="10" y="10" width="44" height="44" rx="14" fill="#0057FF" />
    <circle cx="32" cy="32" r="12" fill="#00C6FF" />
    <circle cx="32" cy="32" r="5" fill="#FFFFFF" />
  </svg>
);

/* ============================================================================
 * رندرر آیکون‌های ۱۵ کاشی پیشخوان کسب‌وکار
 * ============================================================================ */

export const BusinessQuickTile3DIcon: React.FC<{
  kind: QuickTileVisualKey;
  businessType?: BusinessType;
}> = ({ kind, businessType }) => {
  switch (kind) {
    case 'calendar':
      return (
        <div className="w-11 h-11 rounded-xl bg-white flex items-center justify-center overflow-hidden p-0.5">
          <ClayRasterImage
            src={imgBookingCalendar}
            alt="تقویم هوشمند"
            className="w-full h-full object-contain scale-[1.08]"
            fallback={<ClaySvgNewBooking />}
          />
        </div>
      );

    case 'services': {
      if (businessType === BusinessType.MenBarbershop) {
        return (
          <div className="w-11 h-11 rounded-xl bg-white flex items-center justify-center overflow-hidden">
            <ClaySvgBarberClipper />
          </div>
        );
      }
      const serviceImg =
        businessType === BusinessType.BeautyClinic ? imgSkinBrush : imgHairComb;
      return (
        <div className="w-11 h-11 rounded-xl bg-white flex items-center justify-center overflow-hidden p-0.5">
          <ClayRasterImage
            src={serviceImg}
            alt="خدمات سالن"
            className="w-full h-full object-contain scale-[1.08]"
            fallback={<ClaySvgFallbackBadge />}
          />
        </div>
      );
    }

    case 'workingHours':
      return (
        <div className="w-11 h-11 rounded-xl bg-white flex items-center justify-center overflow-hidden p-0.5">
          <ClayRasterImage
            src={imgWorkingClock}
            alt="ساعات کاری"
            className="w-full h-full object-contain scale-[1.08]"
            fallback={<ClaySvgBlockTime />}
          />
        </div>
      );

    case 'staff':
      return (
        <div className="w-11 h-11 rounded-xl bg-white flex items-center justify-center overflow-hidden p-0.5">
          <ClayRasterImage
            src={imgStaffTeam}
            alt="پرسنل و همکار"
            className="w-full h-full object-contain scale-[1.08]"
            fallback={<ClaySvgCustomersProfile />}
          />
        </div>
      );

    case 'storyMaker':
      return (
        <div className="w-11 h-11 rounded-xl bg-white flex items-center justify-center overflow-hidden p-0.5">
          <ClayRasterImage
            src={imgStoryStudio}
            alt="استوری‌ساز"
            className="w-full h-full object-contain scale-[1.08]"
            fallback={<ClaySvgFallbackBadge />}
          />
        </div>
      );

    case 'discounts':
      return (
        <div className="w-11 h-11 rounded-xl bg-white flex items-center justify-center overflow-hidden p-0.5">
          <ClayRasterImage
            src={imgDiscountTag}
            alt="کد تخفیف"
            className="w-full h-full object-contain scale-[1.08]"
            fallback={<ClaySvgPackages />}
          />
        </div>
      );

    case 'workshops':
      return (
        <div className="w-11 h-11 rounded-xl bg-white flex items-center justify-center overflow-hidden p-0.5">
          <ClayRasterImage
            src={imgWorkshopsCap}
            alt="دوره‌ها و ثبت‌نام"
            className="w-full h-full object-contain scale-[1.08]"
            fallback={<ClaySvgFallbackBadge />}
          />
        </div>
      );

    case 'finance':
      return (
        <div className="w-11 h-11 rounded-xl bg-white flex items-center justify-center overflow-hidden p-0.5">
          <ClayRasterImage
            src={imgFinanceWallet}
            alt="مالی و تسویه"
            className="w-full h-full object-contain scale-[1.08]"
            fallback={<ClaySvgFallbackBadge />}
          />
        </div>
      );

    case 'smsContacts':
      return (
        <div className="w-11 h-11 rounded-xl bg-white flex items-center justify-center overflow-hidden p-0.5">
          <ClayRasterImage
            src={imgCustomersSms}
            alt="ارسال پیامک"
            className="w-full h-full object-contain scale-[1.08]"
            fallback={<ClaySvgFallbackBadge />}
          />
        </div>
      );

    case 'newBooking':
      return (
        <div className="w-11 h-11 rounded-xl bg-white flex items-center justify-center overflow-hidden">
          <ClaySvgNewBooking />
        </div>
      );

    case 'appointmentsList':
      return (
        <div className="w-11 h-11 rounded-xl bg-white flex items-center justify-center overflow-hidden">
          <ClaySvgAppointmentsList />
        </div>
      );

    case 'blockTime':
      return (
        <div className="w-11 h-11 rounded-xl bg-white flex items-center justify-center overflow-hidden">
          <ClaySvgBlockTime />
        </div>
      );

    case 'campaigns':
      return (
        <div className="w-11 h-11 rounded-xl bg-white flex items-center justify-center overflow-hidden">
          <ClaySvgCampaigns />
        </div>
      );

    case 'customers':
      return (
        <div className="w-11 h-11 rounded-xl bg-white flex items-center justify-center overflow-hidden">
          <ClaySvgCustomersProfile />
        </div>
      );

    case 'brandLink':
      return (
        <div className="w-11 h-11 rounded-xl bg-white flex items-center justify-center overflow-hidden">
          <ClaySvgBrandLink />
        </div>
      );

    default:
      return null;
  }
};

/* ============================================================================
 * رندرر آیکون‌های ۱۱ دسته‌بندی خدمات زیبایی در داشبورد مشتری
 * ============================================================================ */

export const CustomerCategory3DIcon: React.FC<{
  categoryId: CustomerDashboardCategoryId;
  alt: string;
  size?: 'tile' | 'header';
}> = ({ categoryId, alt, size = 'tile' }) => {
  const imgCls =
    size === 'header'
      ? 'w-full h-full object-contain scale-[1.06]'
      : 'w-full h-full object-contain scale-[1.08]';
  const svgCls = size === 'header' ? 'w-7 h-7' : 'w-14 h-14 sm:w-15 sm:h-15';

  switch (categoryId) {
    case 'hair-beauty':
    case 'all':
      return (
        <ClayRasterImage
          src={imgHairComb}
          alt={alt}
          className={imgCls}
          fallback={<ClaySvgFallbackBadge className={svgCls} />}
        />
      );

    case 'laser-skin':
      return (
        <ClayRasterImage
          src={imgSkinBrush}
          alt={alt}
          className={imgCls}
          fallback={<ClaySvgFallbackBadge className={svgCls} />}
        />
      );

    case 'nails':
      return (
        <ClayRasterImage
          src={imgNailsPolish}
          alt={alt}
          className={imgCls}
          fallback={<ClaySvgFallbackBadge className={svgCls} />}
        />
      );

    case 'makeup':
      return (
        <ClayRasterImage
          src={imgMakeupDuo}
          alt={alt}
          className={imgCls}
          fallback={<ClaySvgFallbackBadge className={svgCls} />}
        />
      );

    case 'workshops':
      return (
        <ClayRasterImage
          src={imgWorkshopsCap}
          alt={alt}
          className={imgCls}
          fallback={<ClaySvgFallbackBadge className={svgCls} />}
        />
      );

    case 'barber':
      return <ClaySvgBarberClipper className={svgCls} />;

    case 'brows-lashes':
      return <ClaySvgBrowsLashes className={svgCls} />;

    case 'massage-spa':
      return <ClaySvgMassageSpa className={svgCls} />;

    case 'bridal':
      return <ClaySvgBridalVip className={svgCls} />;

    case 'injectables':
      return <ClaySvgInjectables className={svgCls} />;

    case 'packages':
      return <ClaySvgPackages className={svgCls} />;

    default:
      return <ClaySvgFallbackBadge className={svgCls} />;
  }
};
