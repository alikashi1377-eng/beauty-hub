import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Check } from 'lucide-react';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import { resolveBusinessSubscriptionQuotaStatus } from '../../utils/financialEngine';
import { toPersianDigits } from '../../utils/formatters';
import {
  isBusinessWelcomeNotice,
  normalizePlatformBusinessNotice,
} from '../../utils/businessNotifications';
import {
  AddStoryCircleButton,
  DEFAULT_STORY_COVER_URL,
  InstagramStoryCircle,
  InstagramStoryViewerModal,
  QuickStoryComposerModal,
} from './StorySystem';

/**
 * نوار خلوت اعلان‌های خوانده‌نشده و ردیف دایره‌ای استوری‌های پروفایل (مشابه اینستاگرام) در بالای پیشخوان کسب‌وکار
 */
export const BusinessStoriesBar: React.FC = () => {
  const {
    currentBusiness,
    appointments,
    services,
    specialists,
    activePlanId,
    businessStories,
    addBusinessStory,
    deleteBusinessStory,
    platformBusinessNotices,
    markPlatformBusinessNoticeRead,
    showToast,
  } = usePrototypeData();

  const [activeStoryIndex, setActiveStoryIndex] = useState<number | null>(null);
  const [showComposer, setShowComposer] = useState(false);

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

  const bizStories = currentBusiness
    ? businessStories.filter((st) => st.businessId === currentBusiness.id)
    : [];
  const bizServices = currentBusiness
    ? services.filter((s) => s.businessId === currentBusiness.id)
    : [];
  const bizSpecialistsCount = currentBusiness
    ? specialists.filter(
        (sp) => sp.businessId === currentBusiness.id && sp.isActive !== false
      ).length
    : 0;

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
            {unreadAdminNotices.slice(0, 4).map((rawNotice) => {
              const notice = normalizePlatformBusinessNotice(rawNotice);
              const isWelcome = isBusinessWelcomeNotice(notice);
              return (
                <div
                  key={notice.id}
                  className="p-3 rounded-2xl bg-[#EFF6FF]/75 border border-[#BFDBFE] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                >
                  <div className="space-y-1 min-w-0">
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
                    {isWelcome ? (
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px] text-[#475569]">
                        <span className="font-bold">شروع سریع:</span>
                        <Link
                          to="/app/discounts"
                          className="font-extrabold text-[#0057FF] hover:underline whitespace-nowrap"
                        >
                          کد تخفیف
                        </Link>
                        <span aria-hidden="true" className="text-[#94A3B8]">
                          ·
                        </span>
                        <Link
                          to="/app/story-maker"
                          className="font-extrabold text-[#0057FF] hover:underline whitespace-nowrap"
                        >
                          استوری‌ساز
                        </Link>
                        <span aria-hidden="true" className="text-[#94A3B8]">
                          ·
                        </span>
                        <Link
                          to="/app/campaigns"
                          className="font-extrabold text-[#0057FF] hover:underline whitespace-nowrap"
                        >
                          کمپین تخفیف
                        </Link>
                      </div>
                    ) : null}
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
              );
            })}
          </div>
        </section>
      ) : null}

      {quotaStatus.canPublishStories && currentBusiness ? (
        <section
          aria-label="استوری‌های پروفایل"
          data-testid="dashboard-instagram-stories-bar"
          className="rounded-2xl bg-white border border-[#E2E8F0] px-3.5 py-3"
        >
          <div className="flex items-start gap-3.5 overflow-x-auto pb-0.5 no-scrollbar">
            <AddStoryCircleButton
              size="sm"
              label="استوری جدید"
              testId="dashboard-add-story-circle-btn"
              onClick={() => setShowComposer(true)}
            />
            {bizStories.map((st, idx) => (
              <InstagramStoryCircle
                key={st.id}
                size="sm"
                title={st.title}
                imageUrl={st.imageUrl}
                fallbackAvatar={currentBusiness.avatarUrl || DEFAULT_STORY_COVER_URL}
                testId={`dashboard-story-circle-${idx}`}
                onClick={() => setActiveStoryIndex(idx)}
              />
            ))}
          </div>

          <InstagramStoryViewerModal
            stories={bizStories}
            activeIndex={activeStoryIndex}
            onChangeIndex={setActiveStoryIndex}
            displayName={currentBusiness.name}
            avatarUrl={currentBusiness.avatarUrl || DEFAULT_STORY_COVER_URL}
            businessSlug={currentBusiness.slug}
            specialistsCount={bizSpecialistsCount}
            canDelete
            onDeleteStory={deleteBusinessStory}
          />

          <QuickStoryComposerModal
            open={showComposer}
            onClose={() => setShowComposer(false)}
            business={currentBusiness}
            services={bizServices}
            onPublish={(input) => addBusinessStory(input)}
            onShowToast={showToast}
          />
        </section>
      ) : null}
    </div>
  );
};
