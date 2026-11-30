import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Check, Plus, Sparkles } from 'lucide-react';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import { resolveBusinessSubscriptionQuotaStatus } from '../../utils/financialEngine';
import { toPersianDigits } from '../../utils/formatters';

/**
 * نوار خلوت اعلان‌های خوانده‌نشده و میانبر استوری (فقط برای پلن‌های مجاز) در بالای پیشخوان کسب‌وکار:
 * - تب شلوغ «راهنمای تصویری» حذف شده است.
 * - پیام‌ها پس از کلیک روی «خواندم» فوراً ناپدید می‌شوند و دیگر نمایش داده نمی‌شوند.
 * - بخش افزودن استوری فقط برای کسب‌وکارهایی با پلن مجاز (حرفه‌ای / VIP) نمایش داده می‌شود.
 */
export const BusinessStoriesBar: React.FC = () => {
  const navigate = useNavigate();
  const {
    currentBusiness,
    appointments,
    activePlanId,
    platformBusinessNotices,
    markPlatformBusinessNoticeRead,
  } = usePrototypeData();

  const bizId = currentBusiness?.id || 'biz-owner-zero';

  const unreadAdminNotices = platformBusinessNotices.filter(
    (n) =>
      (n.targetBusinessId === 'ALL' || n.targetBusinessId === bizId) &&
      !(Array.isArray(n.readByBusinessIds) && n.readByBusinessIds.includes(bizId))
  );

  const quotaStatus = resolveBusinessSubscriptionQuotaStatus({
    business: currentBusiness,
    appointments,
    activePlanId,
  });

  if (unreadAdminNotices.length === 0 && !quotaStatus.canPublishStories) {
    return null;
  }

  return (
    <div className="space-y-3">
      {unreadAdminNotices.length > 0 ? (
        <section
          aria-label="پیام‌ها و اعلان‌های جدید کسب‌وکار"
          className="rounded-3xl bg-white border border-[#93C5FD] p-3.5 sm:p-4 shadow-2xs space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-xl bg-[#EFF6FF] text-[#0057FF] inline-flex items-center justify-center shrink-0">
                <Bell className="w-4 h-4" />
              </span>
              <h2 className="text-xs sm:text-sm font-extrabold text-[#061138]">
                پیام‌های جدید ({toPersianDigits(unreadAdminNotices.length)})
              </h2>
            </div>
            {unreadAdminNotices.length > 1 ? (
              <button
                type="button"
                onClick={() => {
                  unreadAdminNotices.forEach((n) =>
                    markPlatformBusinessNoticeRead(n.id, bizId)
                  );
                }}
                className="text-[11px] font-bold text-[#64748B] hover:text-[#0057FF] cursor-pointer"
              >
                خواندن همه
              </button>
            ) : null}
          </div>

          <div className="space-y-2">
            {unreadAdminNotices.slice(0, 4).map((notice) => (
              <div
                key={notice.id}
                className="p-3 rounded-2xl bg-[#EFF6FF]/75 border border-[#BFDBFE] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-[#061138]">
                      {notice.title}
                    </span>
                    <span className="text-[10px] text-[#64748B]">
                      {notice.createdAtJalali}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#334155]">
                    {notice.message}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => markPlatformBusinessNoticeRead(notice.id, bizId)}
                  className="inline-flex items-center justify-center gap-1 px-3.5 py-1.5 rounded-full bg-[#0057FF] hover:bg-[#0044CC] text-white text-[11px] font-extrabold shrink-0 cursor-pointer transition-colors"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>خواندم</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {quotaStatus.canPublishStories ? (
        <section
          aria-label="میانبر انتشار استوری پروفایل"
          className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl bg-gradient-to-l from-[#FAF5FF] via-[#EFF6FF] to-white border border-[#DDD6FE] px-4 py-2.5"
        >
          <div className="flex items-center gap-2 text-xs">
            <span className="w-7 h-7 rounded-xl bg-gradient-to-tr from-[#7C3AED] to-[#EC4899] text-white inline-flex items-center justify-center shrink-0">
              <Sparkles className="w-3.5 h-3.5" />
            </span>
            <p className="font-bold text-[#1E1B4B]">
              انتشار استوری و هایلایت بالای پروفایل برای مشتریان فعال است.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/app/gallery#story-publisher-section')}
            className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-[11px] font-extrabold cursor-pointer transition-colors shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>افزودن استوری</span>
          </button>
        </section>
      ) : null}
    </div>
  );
};
