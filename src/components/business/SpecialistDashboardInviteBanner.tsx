import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Check, X } from 'lucide-react';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import { BusinessItem, BusinessType } from '../../types';
import { getServiceLineLabel } from '../../utils/clinicAffiliationLogic';
import {
  clearPendingInviteHostSlug,
  findPendingHostInvitesForSpecialist,
} from '../../utils/staffScheduleLogic';
import { toPersianDigits } from '../../utils/formatters';

interface SpecialistDashboardInviteBannerProps {
  specialistBusiness: BusinessItem;
}

/**
 * نمایش کارت مستقیم دعوت‌نامه‌های همکاری از طرف سالن‌ها و کلینیک‌ها در بالای پیشخوان متخصص مستقل
 */
export const SpecialistDashboardInviteBanner: React.FC<
  SpecialistDashboardInviteBannerProps
> = ({ specialistBusiness }) => {
  const { authUser, affiliations, businesses, respondToAffiliation } =
    usePrototypeData();

  const pendingInvites = useMemo(() => {
    if (specialistBusiness.type !== BusinessType.IndependentSpecialist) {
      return [];
    }
    return findPendingHostInvitesForSpecialist({
      affiliations,
      specialistBusiness,
      fallbackPhone: authUser?.phone,
    });
  }, [affiliations, authUser?.phone, specialistBusiness]);

  if (pendingInvites.length === 0) {
    return null;
  }

  return (
    <section
      data-testid="specialist-dashboard-invite-banner"
      aria-label="دعوت‌نامه‌های همکاری در انتظار تایید"
      className="mb-4 rounded-2xl border-2 border-[#0057FF]/35 bg-gradient-to-l from-[#EFF6FF] via-white to-[#F8FAFF] p-4 shadow-2xs space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-8 h-8 rounded-xl bg-[#0057FF] text-white flex items-center justify-center shrink-0">
            <Building2 className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <h2 className="text-xs sm:text-sm font-black text-[#061138]">
              دعوت‌نامه همکاری از طرف سالن / کلینیک (
              {toPersianDigits(pendingInvites.length)})
            </h2>
            <p className="text-[11px] font-medium text-[#475569]">
              با تایید دعوت، پروفایل مستقل شما با تقویم و تعرفه‌های خودتان در ویترین مجموعه نمایش داده می‌شود.
            </p>
          </div>
        </div>
        <Link
          to="/app/profile"
          className="text-[11px] font-extrabold text-[#0057FF] hover:underline shrink-0"
        >
          تنظیمات کامل همکاری ←
        </Link>
      </div>

      <div className="space-y-2.5">
        {pendingInvites.map((inv) => {
          const hostBiz = businesses.find((b) => b.id === inv.hostBusinessId);
          const hostName =
            hostBiz?.name || inv.hostBusinessName || 'سالن / کلینیک زیبایی';
          const settlementText =
            inv.settlementMode === 'HOST_SALON_PAYOUT'
              ? `تسویه از حساب مجموعه (${toPersianDigits(inv.commissionPercent)}٪ سهم مجموعه)`
              : 'تسویه مستقیم به حساب شخصی شما';
          const lineLabels = (inv.allowedCategorySlugs || [])
            .map(getServiceLineLabel)
            .filter(Boolean);

          return (
            <div
              key={inv.id}
              className="rounded-xl border border-[#CBD5E1] bg-white p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <p className="text-xs sm:text-sm font-black text-[#061138] truncate">
                  {hostName}
                  {inv.roleTitle ? (
                    <span className="text-[11px] font-semibold text-[#64748B] mr-1.5">
                      · {inv.roleTitle}
                    </span>
                  ) : null}
                </p>
                <p className="text-[11px] font-semibold text-[#475569]">
                  {settlementText}
                  {lineLabels.length > 0
                    ? ` · لاین‌ها: ${lineLabels.join('، ')}`
                    : ''}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    clearPendingInviteHostSlug();
                    void respondToAffiliation({
                      affiliationId: inv.id,
                      actorBusinessId: specialistBusiness.id,
                      action: 'ACCEPT',
                    });
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>پذیرش و اتصال به مجموعه</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearPendingInviteHostSlug();
                    void respondToAffiliation({
                      affiliationId: inv.id,
                      actorBusinessId: specialistBusiness.id,
                      action: 'DECLINE',
                    });
                  }}
                  className="px-3 py-2 rounded-xl border border-[#CBD5E1] bg-white hover:bg-rose-50 hover:text-rose-600 text-[#475569] text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>رد</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
