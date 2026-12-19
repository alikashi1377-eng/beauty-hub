import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Award,
  Check,
  Droplets,
  Edit3,
  Eye,
  Gem,
  Headphones,
  HeartHandshake,
  Phone,
  Plus,
  RefreshCw,
  Scissors,
  Search,
  Send,
  Sparkles,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { BusinessType, CategoryItem } from '../../types';
import { normalizeIranMobileInput, toPersianDigits } from '../../utils/formatters';
import {
  filterAdminUsers,
  filterAndSortAdminSupportTickets,
  normalizeAdminSearchText,
} from '../../utils/panelBusinessLogic';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import { Button } from '../../components/ui/Button';
import { FormField } from '../../components/ui/FormField';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { ResponsiveTable } from '../../components/ui/ResponsiveTable';
import { Select } from '../../components/ui/Select';
import {
  ConfirmationDialog,
  Pagination,
} from '../../components/ui/MarketplaceComponents';
import { BusinessFullInspectModal } from './AdminPages';

const CATEGORY_ICON_COMPONENTS: Record<
  string,
  React.ComponentType<{ className?: string }>
> = {
  Sparkles,
  Gem,
  Scissors,
  Droplets,
  Eye,
  UserCheck,
  Award,
  HeartHandshake,
};

/** ۳. مدیریت کاربران، سالن‌داران و نظارت بر دیدگاه‌ها (/admin/users) */
export const AdminUsersPage: React.FC = () => {
  const {
    adminUsers,
    businesses,
    reviews,
    deleteReviewByAdmin,
    refreshRealData,
    syncAdminLiveNow,
    updateBusinessApproval,
    updateAdminUserRecord,
    deleteAdminUserRecord,
    lastSyncedAtIso,
  } = usePrototypeData();

  const [activeTab, setActiveTab] = useState<
    'CUSTOMERS' | 'BUSINESS_OWNERS' | 'ALL' | 'REVIEWS'
  >('CUSTOMERS');
  const [searchQuery, setSearchQuery] = useState('');
  const [reviewFilter, setReviewFilter] = useState<
    'ALL' | 'REPORTED' | 'CRITICAL'
  >('ALL');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [inspectingBusinessId, setInspectingBusinessId] = useState<
    string | null
  >(null);

  const [editingUser, setEditingUser] = useState<{
    phone: string;
    fullName: string;
    newPhone: string;
    city: string;
    role: 'CUSTOMER' | 'BUSINESS_OWNER';
  } | null>(null);

  const [deletingUser, setDeletingUser] = useState<{
    phone: string;
    name: string;
  } | null>(null);

  const [deletingReview, setDeletingReview] = useState<{
    id: string;
    authorName: string;
  } | null>(null);

  useEffect(() => {
    void syncAdminLiveNow();
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, searchQuery, reviewFilter]);

  const realBusinesses = businesses.filter(
    (b) =>
      !b.isSampleShowcase &&
      !/^biz-[1-8]$/.test(b.id) &&
      b.slug !== 'royal-golzar'
  );

  const enrichedUsers = adminUsers.map((u) => {
    const cleanPhone = normalizeIranMobileInput(u.phone || u.phoneMasked);
    const matchedBiz = realBusinesses.find(
      (b) =>
        normalizeIranMobileInput(b.ownerPhone || b.phoneDisplay) === cleanPhone
    );
    const isSalonOwner =
      Boolean(matchedBiz) ||
      u.roleLabel.includes('سالن') ||
      u.roleLabel.includes('کسب‌وکار') ||
      u.roleLabel.includes('متخصص');
    const isIndependentSpecialist =
      matchedBiz?.type === BusinessType.IndependentSpecialist ||
      u.roleLabel.includes('متخصص مستقل');
    const isPlatformAdmin = u.roleLabel.includes('مدیر کل');

    return {
      id: u.id,
      name: u.fullName,
      roleLabel: isIndependentSpecialist ? 'متخصص مستقل' : u.roleLabel,
      roleType: isSalonOwner
        ? ('BUSINESS_OWNER' as const)
        : ('CUSTOMER' as const),
      isPlatformAdmin,
      phone: cleanPhone || u.phone || u.phoneMasked,
      city: matchedBiz?.city || u.city || 'تعیین‌نشده',
      neighborhood: matchedBiz?.neighborhood || '',
      joinedJalali: u.joinedJalali || 'ثبت‌شده',
      isActive: u.isActive,
      matchedBusiness: matchedBiz || null,
    };
  });

  const customerCount = enrichedUsers.filter(
    (u) => u.roleType === 'CUSTOMER'
  ).length;
  const ownerCount = enrichedUsers.filter(
    (u) => u.roleType === 'BUSINESS_OWNER'
  ).length;
  const reportedReviewsCount = reviews.filter(
    (r) => r.isReportedBySalon
  ).length;
  const criticalReviewsCount = reviews.filter((r) => r.rating <= 2).length;

  const filteredUsers =
    activeTab === 'REVIEWS'
      ? []
      : filterAdminUsers(enrichedUsers, {
          tab: activeTab,
          query: searchQuery,
        });

  const normReviewQuery = normalizeAdminSearchText(searchQuery);
  const filteredReviews = reviews.filter((r) => {
    if (reviewFilter === 'REPORTED' && !r.isReportedBySalon) return false;
    if (reviewFilter === 'CRITICAL' && r.rating > 2) return false;
    if (!normReviewQuery) return true;
    const biz = businesses.find((b) => b.id === r.businessId);
    const hay = normalizeAdminSearchText(
      [r.authorName, r.authorPhone, r.comment, r.serviceTitle, biz?.name].join(
        ' '
      )
    );
    return hay.includes(normReviewQuery);
  });

  const PAGE_SIZE = 12;
  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedUsers = filteredUsers.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const inspectingBusiness = inspectingBusinessId
    ? businesses.find((b) => b.id === inspectingBusinessId) ?? null
    : null;

  const lastSyncTimeLabel = lastSyncedAtIso
    ? new Date(lastSyncedAtIso).toLocaleTimeString('fa-IR', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  const handleSaveEditUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    const ok = updateAdminUserRecord(editingUser.phone, {
      fullName: editingUser.fullName.trim(),
      newPhone: editingUser.newPhone.trim(),
      city: editingUser.city.trim(),
      role: editingUser.role,
    });
    if (ok) {
      setEditingUser(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* ۱. هدر یکپارچه اجرایی */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-slate-200">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>مدیریت کلان</span>
            <span aria-hidden="true">/</span>
            <span>کاربران و دیدگاه‌ها</span>
            {lastSyncTimeLabel ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  به‌روزرسانی {lastSyncTimeLabel}
                </span>
              </>
            ) : null}
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#061138] tracking-tight">
            کاربران سامانه و نظارت بر دیدگاه‌ها
          </h1>
        </div>

        <button
          type="button"
          disabled={isRefreshing}
          onClick={async () => {
            setIsRefreshing(true);
            try {
              await Promise.all([refreshRealData(), syncAdminLiveNow()]);
            } finally {
              setIsRefreshing(false);
            }
          }}
          className="inline-flex items-center justify-center gap-1.5 h-10 px-3.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-[#061138] hover:border-[#0057FF] hover:text-[#0057FF] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
          />
          <span>{isRefreshing ? 'در حال دریافت...' : 'بروزرسانی زنده'}</span>
        </button>
      </div>

      {/* ۲. نوار ۴ شاخص کلیدی */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 rounded-2xl overflow-hidden border border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab('ALL')}
          className="bg-white p-4 sm:p-5 text-right hover:bg-slate-50/70 transition-colors cursor-pointer"
        >
          <p className="text-xs font-semibold text-slate-500">کل حساب‌ها</p>
          <p className="text-2xl font-extrabold text-[#061138] mt-1 tabular-nums">
            {toPersianDigits(enrichedUsers.length)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {toPersianDigits(
              enrichedUsers.filter((u) => u.isActive).length
            )}{' '}
            حساب فعال
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('CUSTOMERS')}
          className="bg-white p-4 sm:p-5 text-right hover:bg-slate-50/70 transition-colors cursor-pointer"
        >
          <p className="text-xs font-semibold text-slate-500">مشتریان عادی</p>
          <p className="text-2xl font-extrabold text-[#0057FF] mt-1 tabular-nums">
            {toPersianDigits(customerCount)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            کاربران رزروکننده نوبت
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('BUSINESS_OWNERS')}
          className="bg-white p-4 sm:p-5 text-right hover:bg-slate-50/70 transition-colors cursor-pointer"
        >
          <p className="text-xs font-semibold text-slate-500">
            صاحبان کسب‌وکار
          </p>
          <p className="text-2xl font-extrabold text-[#061138] mt-1 tabular-nums">
            {toPersianDigits(ownerCount)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {toPersianDigits(realBusinesses.length)} مرکز واقعی متصل
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('REVIEWS')}
          className="bg-white p-4 sm:p-5 text-right hover:bg-slate-50/70 transition-colors cursor-pointer"
        >
          <p className="text-xs font-semibold text-slate-500">
            دیدگاه‌ها و گزارش‌ها
          </p>
          <p
            className={`text-2xl font-extrabold mt-1 tabular-nums ${
              reportedReviewsCount > 0 ? 'text-rose-700' : 'text-emerald-700'
            }`}
          >
            {toPersianDigits(reviews.length)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {reportedReviewsCount > 0
              ? `${toPersianDigits(reportedReviewsCount)} گزارش تخلف`
              : 'بدون گزارش تخلف'}
          </p>
        </button>
      </div>

      {/* ۳. فضای کاری تب‌بندی‌شده */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div
          role="tablist"
          aria-label="بخش‌های مدیریت کاربران"
          className="flex items-center gap-1 px-4 sm:px-5 pt-3 border-b border-slate-200 overflow-x-auto no-scrollbar"
        >
          {(
            [
              { id: 'CUSTOMERS', label: 'مشتریان عادی', count: customerCount },
              {
                id: 'BUSINESS_OWNERS',
                label: 'صاحبان کسب‌وکار',
                count: ownerCount,
              },
              {
                id: 'ALL',
                label: 'همه حساب‌ها',
                count: enrichedUsers.length,
              },
              {
                id: 'REVIEWS',
                label: 'نظارت بر دیدگاه‌ها',
                count: reviews.length,
                alert: reportedReviewsCount,
              },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`relative px-3.5 py-2.5 text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer tabular-nums ${
                  active
                    ? 'text-[#0057FF]'
                    : 'text-slate-600 hover:text-[#061138]'
                }`}
              >
                <span>
                  {tab.label} ({toPersianDigits(tab.count)})
                </span>
                {'alert' in tab && tab.alert > 0 ? (
                  <span className="text-rose-600 font-extrabold mr-1.5">
                    · {toPersianDigits(tab.alert)} گزارش
                  </span>
                ) : null}
                {active ? (
                  <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-[#0057FF]" />
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {/* نوار فیلتر و جست‌وجو */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {activeTab === 'REVIEWS' ? (
              <div
                className="flex flex-wrap items-center gap-1.5"
                role="group"
                aria-label="فیلتر دیدگاه‌ها"
              >
                {(
                  [
                    { id: 'ALL', label: 'همه', count: reviews.length },
                    {
                      id: 'REPORTED',
                      label: 'گزارش‌شده',
                      count: reportedReviewsCount,
                    },
                    {
                      id: 'CRITICAL',
                      label: '۱ و ۲ ستاره',
                      count: criticalReviewsCount,
                    },
                  ] as const
                ).map((flt) => {
                  const active = reviewFilter === flt.id;
                  return (
                    <button
                      key={flt.id}
                      type="button"
                      onClick={() => setReviewFilter(flt.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                        active
                          ? 'bg-[#061138] text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-[#061138]'
                      }`}
                    >
                      {flt.label} ({toPersianDigits(flt.count)})
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-500 tabular-nums">
                نمایش {toPersianDigits(paginatedUsers.length)} از{' '}
                {toPersianDigits(filteredUsers.length)} حساب کاربری
              </p>
            )}

            <div className="relative w-full sm:w-72 shrink-0">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="جست‌وجو در کاربران و دیدگاه‌ها"
                placeholder={
                  activeTab === 'REVIEWS'
                    ? 'جست‌وجوی متن نظر، نویسنده یا سالن...'
                    : 'جست‌وجوی نام، موبایل (۰۹...)، سالن یا شهر...'
                }
                className="w-full h-9 pr-8 pl-3 rounded-lg border border-slate-200 bg-white text-xs text-[#061138] placeholder:text-slate-400 focus:outline-none focus:border-[#0057FF]"
              />
            </div>
          </div>

          {activeTab === 'REVIEWS' ? (
            <div className="space-y-3">
              <p className="text-xs text-slate-500 pb-2 border-b border-slate-100">
                دیدگاه‌های انتقادی منصفانه حفظ می‌شوند؛ صرفاً موارد حاوی توهین یا
                محتوای نامرتبط پس از بررسی مدیر قابل حذف هستند.
              </p>

              {filteredReviews.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500">
                  دیدگاهی با فیلتر انتخابی یافت نشد.
                </div>
              ) : (
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                  {filteredReviews.map((rev) => {
                    const targetBiz = businesses.find(
                      (b) => b.id === rev.businessId
                    );
                    return (
                      <div
                        key={rev.id}
                        className={`p-4 space-y-2 ${
                          rev.isReportedBySalon ? 'bg-rose-50/40' : 'bg-white'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex flex-wrap items-center gap-1.5 text-slate-600">
                            <span className="font-extrabold text-[#061138]">
                              {rev.authorName}
                            </span>
                            {rev.authorPhone ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span
                                  dir="ltr"
                                  className="font-mono text-[11px] tabular-nums"
                                >
                                  {rev.authorPhone}
                                </span>
                              </>
                            ) : null}
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-[#0057FF]">
                              {targetBiz?.name || rev.businessId}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{rev.serviceTitle}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={`font-bold tabular-nums ${
                                rev.rating <= 2
                                  ? 'text-amber-700'
                                  : 'text-emerald-700'
                              }`}
                            >
                              امتیاز {toPersianDigits(rev.rating)} از ۵
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {rev.dateJalali}
                            </span>
                            {rev.isReportedBySalon ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-bold text-rose-700">
                                  گزارش تخلف:{' '}
                                  {rev.reportReason || 'نیازمند بررسی'}
                                </span>
                              </>
                            ) : null}
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              setDeletingReview({
                                id: rev.id,
                                authorName: rev.authorName,
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>حذف دیدگاه</span>
                          </button>
                        </div>

                        <p className="text-xs sm:text-sm text-[#1E293B] leading-relaxed">
                          {rev.comment}
                        </p>

                        {rev.salonReply ? (
                          <div className="pt-2 border-t border-slate-100 text-xs text-slate-600">
                            <span className="font-bold text-[#061138]">
                              پاسخ سالن:{' '}
                            </span>
                            {rev.salonReply}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <ResponsiveTable
                keyExtractor={(u) => `${u.phone}-${u.id}`}
                data={paginatedUsers}
                emptyMessage="کاربری با این مشخصات یافت نشد."
                columns={[
                  {
                    key: 'name',
                    header: 'نام و عضویت',
                    render: (u) => (
                      <div className="space-y-0.5">
                        <span className="font-extrabold text-[13px] text-[#061138] block">
                          {u.name}
                        </span>
                        <span className="text-[11px] text-slate-500 tabular-nums block">
                          عضویت: {u.joinedJalali}
                        </span>
                      </div>
                    ),
                  },
                  {
                    key: 'phone',
                    header: 'شماره همراه',
                    render: (u) => (
                      <a
                        href={`tel:${u.phone}`}
                        dir="ltr"
                        className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#0057FF] hover:underline tabular-nums whitespace-nowrap"
                      >
                        <Phone className="w-3 h-3 shrink-0" />
                        <span>{u.phone}</span>
                      </a>
                    ),
                  },
                  {
                    key: 'role',
                    header: 'نقش و کسب‌وکار',
                    render: (u) => (
                      <div className="space-y-0.5 text-xs">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`font-bold ${
                              u.isPlatformAdmin
                                ? 'text-indigo-700'
                                : u.roleType === 'BUSINESS_OWNER'
                                  ? 'text-[#0057FF]'
                                  : 'text-emerald-700'
                            }`}
                          >
                            {u.roleLabel}
                          </span>
                          {!u.isActive ? (
                            <span className="text-[11px] text-rose-600 font-semibold">
                              · غیرفعال
                            </span>
                          ) : null}
                        </div>
                        {u.matchedBusiness ? (
                          <p className="text-[11px] text-slate-500">
                            {u.matchedBusiness.name} ·{' '}
                            <span
                              className={
                                u.matchedBusiness.approvalStatus === 'APPROVED'
                                  ? 'text-emerald-700 font-semibold'
                                  : u.matchedBusiness.approvalStatus ===
                                      'PENDING_REVIEW'
                                    ? 'text-amber-700 font-semibold'
                                    : 'text-rose-700 font-semibold'
                              }
                            >
                              {u.matchedBusiness.approvalStatus === 'APPROVED'
                                ? 'تاییدشده'
                                : u.matchedBusiness.approvalStatus ===
                                    'PENDING_REVIEW'
                                  ? 'در انتظار بررسی'
                                  : 'ردشده'}
                            </span>
                          </p>
                        ) : null}
                      </div>
                    ),
                  },
                  {
                    key: 'city',
                    header: 'شهر و محدوده',
                    render: (u) => (
                      <span className="text-xs text-slate-600">
                        {u.city}
                        {u.neighborhood ? ` · ${u.neighborhood}` : ''}
                      </span>
                    ),
                  },
                  {
                    key: 'actions',
                    header: 'عملیات',
                    render: (u) => (
                      <div className="flex flex-wrap items-center gap-2 whitespace-nowrap text-xs">
                        {u.matchedBusiness ? (
                          <button
                            type="button"
                            onClick={() =>
                              setInspectingBusinessId(u.matchedBusiness!.id)
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#061138] font-bold transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>پرونده سالن</span>
                          </button>
                        ) : null}

                        <button
                          type="button"
                          onClick={() =>
                            setEditingUser({
                              phone: u.phone,
                              fullName: u.name,
                              newPhone: u.phone,
                              city: u.city,
                              role: u.roleType,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 hover:border-[#0057FF] hover:text-[#0057FF] text-slate-700 font-bold transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>ویرایش</span>
                        </button>

                        {!u.isPlatformAdmin ? (
                          <button
                            type="button"
                            onClick={() =>
                              setDeletingUser({ phone: u.phone, name: u.name })
                            }
                            aria-label={`حذف حساب ${u.name}`}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-rose-600 hover:bg-rose-50 font-bold transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>حذف</span>
                          </button>
                        ) : null}
                      </div>
                    ),
                  },
                ]}
              />

              {totalPages > 1 ? (
                <Pagination
                  currentPage={safePage}
                  totalPages={totalPages}
                  onPageChange={setCurrentPage}
                />
              ) : null}
            </div>
          )}
        </div>
      </div>

      <BusinessFullInspectModal
        business={inspectingBusiness}
        onClose={() => setInspectingBusinessId(null)}
        onApprove={(id) => updateBusinessApproval(id, 'APPROVED')}
        onReject={(id) => updateBusinessApproval(id, 'REJECTED')}
      />

      <Modal
        isOpen={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        title={`ویرایش حساب کاربری: ${editingUser?.fullName ?? ''}`}
        description="نام، شماره همراه ۱۱ رقمی، شهر یا نقش کاربری را به‌روزرسانی کنید"
      >
        {editingUser ? (
          <form onSubmit={handleSaveEditUser} className="space-y-4">
            <FormField id="adm-edit-usr-name" label="نام و نام خانوادگی" required>
              <Input
                id="adm-edit-usr-name"
                value={editingUser.fullName}
                onChange={(e) =>
                  setEditingUser({ ...editingUser, fullName: e.target.value })
                }
              />
            </FormField>

            <FormField
              id="adm-edit-usr-phone"
              label="شماره همراه ۱۱ رقمی"
              required
            >
              <Input
                id="adm-edit-usr-phone"
                dir="ltr"
                inputMode="tel"
                value={editingUser.newPhone}
                onChange={(e) =>
                  setEditingUser({
                    ...editingUser,
                    newPhone: normalizeIranMobileInput(e.target.value),
                  })
                }
              />
            </FormField>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField id="adm-edit-usr-city" label="شهر">
                <Input
                  id="adm-edit-usr-city"
                  value={editingUser.city}
                  onChange={(e) =>
                    setEditingUser({ ...editingUser, city: e.target.value })
                  }
                />
              </FormField>

              <FormField id="adm-edit-usr-role" label="نوع حساب کاربری">
                <Select
                  id="adm-edit-usr-role"
                  value={editingUser.role}
                  onChange={(e) =>
                    setEditingUser({
                      ...editingUser,
                      role: e.target.value as 'CUSTOMER' | 'BUSINESS_OWNER',
                    })
                  }
                  options={[
                    { value: 'CUSTOMER', label: 'کاربر عادی (مشتری)' },
                    {
                      value: 'BUSINESS_OWNER',
                      label: 'صاحب کسب‌وکار (سالن‌دار)',
                    },
                  ]}
                />
              </FormField>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditingUser(null)}
              >
                انصراف
              </Button>
              <Button type="submit" variant="primary" size="sm">
                <Check className="w-4 h-4" />
                <span>ذخیره تغییرات</span>
              </Button>
            </div>
          </form>
        ) : null}
      </Modal>

      <ConfirmationDialog
        isOpen={Boolean(deletingUser)}
        onClose={() => setDeletingUser(null)}
        onConfirm={() => {
          if (deletingUser) {
            deleteAdminUserRecord(deletingUser.phone);
            setDeletingUser(null);
          }
        }}
        title="حذف حساب کاربری"
        confirmLabel="بله، حذف شود"
        message={`آیا از حذف حساب «${deletingUser?.name ?? ''}» با شماره ${deletingUser?.phone ?? ''} اطمینان دارید؟`}
      />

      <ConfirmationDialog
        isOpen={Boolean(deletingReview)}
        onClose={() => setDeletingReview(null)}
        onConfirm={() => {
          if (deletingReview) {
            void deleteReviewByAdmin(deletingReview.id);
            setDeletingReview(null);
          }
        }}
        title="حذف دیدگاه"
        confirmLabel="بله، دیدگاه حذف شود"
        message={`آیا از حذف دیدگاه ثبت‌شده توسط «${deletingReview?.authorName ?? ''}» اطمینان دارید؟`}
      />
    </div>
  );
};

/** ۴. مدیریت دسته‌بندی‌های خدمات (/admin/categories) */
export const AdminCategoriesPage: React.FC = () => {
  const {
    categories,
    services,
    businesses,
    addCategory,
    updateCategory,
    deleteCategory,
    reorderCategory,
  } = usePrototypeData();

  const [searchQuery, setSearchQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<CategoryItem | null>(null);
  const [deletingCat, setDeletingCat] = useState<CategoryItem | null>(null);

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [iconName, setIconName] = useState('Sparkles');

  const realBusinesses = businesses.filter(
    (b) =>
      !b.isSampleShowcase &&
      !/^biz-[1-8]$/.test(b.id) &&
      b.slug !== 'royal-golzar'
  );
  const realBusinessIds = new Set(realBusinesses.map((b) => b.id));
  const realServices = services.filter((s) => realBusinessIds.has(s.businessId));

  const countServicesInCategory = (cat: CategoryItem) => {
    const normTitle = normalizeAdminSearchText(cat.title);
    const normSlug = normalizeAdminSearchText(cat.slug);
    return realServices.filter((s) => {
      const sc = normalizeAdminSearchText(s.category);
      return sc === normTitle || sc === normSlug || sc.includes(normTitle);
    }).length;
  };

  const normQuery = normalizeAdminSearchText(searchQuery);
  const filteredCategories = categories.filter((c) => {
    if (!normQuery) return true;
    const hay = normalizeAdminSearchText(
      [c.title, c.slug, c.subtitle].join(' ')
    );
    return hay.includes(normQuery);
  });

  const openAdd = () => {
    setEditingCat(null);
    setTitle('');
    setSlug('');
    setSubtitle('');
    setIconName('Sparkles');
    setModalOpen(true);
  };

  const openEdit = (cat: CategoryItem) => {
    setEditingCat(cat);
    setTitle(cat.title);
    setSlug(cat.slug);
    setSubtitle(cat.subtitle);
    setIconName(cat.iconName || 'Sparkles');
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !slug.trim()) return;
    const cleanSlug = slug
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-');
    if (editingCat) {
      updateCategory(editingCat.id, {
        title: title.trim(),
        slug: cleanSlug || editingCat.slug,
        subtitle: subtitle.trim(),
        iconName,
      });
    } else {
      addCategory({
        title: title.trim(),
        slug: cleanSlug || `cat-${Date.now()}`,
        subtitle: subtitle.trim() || 'دسته‌بندی خدمات زیبایی',
        serviceCount: 0,
        targetAudience: 'سالن‌ها و متخصصان زیبایی',
        iconName,
      });
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-slate-200">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>پیکربندی سامانه</span>
            <span aria-hidden="true">/</span>
            <span>دسته‌بندی خدمات</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#061138] tracking-tight">
            دسته‌بندی‌های خدمات و ترتیب ویترین
          </h1>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-[#0057FF] text-white text-xs font-bold hover:bg-[#0046CC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>افزودن دسته‌بندی</span>
        </button>
      </div>

      {/* نوار شاخص‌ها */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 rounded-2xl overflow-hidden border border-slate-200">
        <div className="bg-white p-4 sm:p-5">
          <p className="text-xs font-semibold text-slate-500">کل دسته‌بندی‌ها</p>
          <p className="text-2xl font-extrabold text-[#061138] mt-1 tabular-nums">
            {toPersianDigits(categories.length)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            فعال در صفحه اصلی و جست‌وجو
          </p>
        </div>
        <div className="bg-white p-4 sm:p-5">
          <p className="text-xs font-semibold text-slate-500">خدمات واقعی ثبت‌شده</p>
          <p className="text-2xl font-extrabold text-[#0057FF] mt-1 tabular-nums">
            {toPersianDigits(realServices.length)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            در سالن‌های فعال سامانه
          </p>
        </div>
        <div className="bg-white p-4 sm:p-5">
          <p className="text-xs font-semibold text-slate-500">کسب‌وکارهای فعال</p>
          <p className="text-2xl font-extrabold text-[#061138] mt-1 tabular-nums">
            {toPersianDigits(realBusinesses.length)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            قابل فیلتر بر اساس دسته‌بندی
          </p>
        </div>
        <div className="bg-white p-4 sm:p-5">
          <p className="text-xs font-semibold text-slate-500">اولویت اول ویترین</p>
          <p className="text-lg font-extrabold text-emerald-700 mt-1.5 truncate">
            {categories[0]?.title || '—'}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            قابل جابه‌جایی با دکمه‌های بالا و پایین
          </p>
        </div>
      </div>

      {/* جدول دسته‌بندی‌ها */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-slate-500 tabular-nums">
            ترتیب ردیف‌ها دقیقاً معادل ترتیب نمایش آیکون‌ها در صفحه اصلی است (
            {toPersianDigits(filteredCategories.length)} دسته)
          </p>
          <div className="relative w-full sm:w-64 shrink-0">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="جست‌وجوی دسته‌بندی"
              placeholder="جست‌وجوی عنوان یا شناسه..."
              className="w-full h-9 pr-8 pl-3 rounded-lg border border-slate-200 bg-white text-xs text-[#061138] placeholder:text-slate-400 focus:outline-none focus:border-[#0057FF]"
            />
          </div>
        </div>

        <ResponsiveTable
          keyExtractor={(c) => c.id}
          data={filteredCategories}
          emptyMessage="دسته‌بندی‌ای با این عبارت یافت نشد."
          columns={[
            {
              key: 'order',
              header: 'ترتیب',
              render: (c) => {
                const actualIdx = categories.findIndex((item) => item.id === c.id);
                return (
                  <div className="flex items-center gap-1.5 tabular-nums">
                    <span className="w-6 text-xs font-bold text-slate-500">
                      {toPersianDigits(actualIdx + 1)}
                    </span>
                    <button
                      type="button"
                      onClick={() => reorderCategory(c.id, 'UP')}
                      disabled={actualIdx <= 0}
                      aria-label={`انتقال ${c.title} به بالا`}
                      className="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:border-[#0057FF] hover:text-[#0057FF] disabled:opacity-35 inline-flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => reorderCategory(c.id, 'DOWN')}
                      disabled={actualIdx >= categories.length - 1}
                      aria-label={`انتقال ${c.title} به پایین`}
                      className="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:border-[#0057FF] hover:text-[#0057FF] disabled:opacity-35 inline-flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              },
            },
            {
              key: 'title',
              header: 'عنوان و زیرخدمات',
              render: (c) => {
                const IconComp =
                  CATEGORY_ICON_COMPONENTS[c.iconName] || Sparkles;
                return (
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-slate-100 text-[#0057FF] flex items-center justify-center shrink-0">
                      <IconComp className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="font-extrabold text-[13px] text-[#061138] block">
                        {c.title}
                      </span>
                      <span className="text-[11px] text-slate-500 block truncate max-w-[260px]">
                        {c.subtitle}
                      </span>
                    </div>
                  </div>
                );
              },
            },
            {
              key: 'slug',
              header: 'شناسه مسیر',
              render: (c) => (
                <span dir="ltr" className="font-mono text-xs text-slate-600">
                  {c.slug}
                </span>
              ),
            },
            {
              key: 'servicesCount',
              header: 'خدمات متصل',
              render: (c) => (
                <span className="text-xs font-bold text-[#061138] tabular-nums whitespace-nowrap">
                  {toPersianDigits(countServicesInCategory(c))} خدمت
                </span>
              ),
            },
            {
              key: 'actions',
              header: 'عملیات',
              render: (c) => (
                <div className="flex items-center gap-1.5 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => openEdit(c)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 hover:border-[#0057FF] hover:text-[#0057FF] text-xs font-bold text-slate-700 transition-colors cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>ویرایش</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingCat(c)}
                    aria-label={`حذف دسته‌بندی ${c.title}`}
                    className="inline-flex items-center justify-center w-8 h-7 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ),
            },
          ]}
        />
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingCat ? 'ویرایش دسته‌بندی خدمات' : 'افزودن دسته‌بندی جدید'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <FormField id="cat-title" label="عنوان فارسی دسته‌بندی" required>
            <Input
              id="cat-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثلاً آرایش و میکاپ"
            />
          </FormField>
          <FormField id="cat-slug" label="شناسه انگلیسی (Slug)" required>
            <Input
              id="cat-slug"
              dir="ltr"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="makeup"
            />
          </FormField>
          <FormField id="cat-icon" label="آیکون نمایشی در صفحه اول">
            <Select
              id="cat-icon"
              value={iconName}
              onChange={(e) => setIconName(e.target.value)}
              options={[
                { value: 'Sparkles', label: 'درخشش — آرایش و میکاپ' },
                { value: 'Gem', label: 'نگین — ناخن و مانیکور' },
                { value: 'Scissors', label: 'قیچی — مو، رنگ و کوتاهی' },
                { value: 'Droplets', label: 'قطره — پوست و فیشیال' },
                { value: 'Eye', label: 'چشم — ابرو و مژه' },
                { value: 'UserCheck', label: 'پیرایش — آرایشگاه مردانه' },
                { value: 'Award', label: 'نشان — پکیج عروس و ویژه' },
                { value: 'HeartHandshake', label: 'مراقبت — اسپا و ماساژ' },
              ]}
            />
          </FormField>
          <FormField id="cat-sub" label="توضیح کوتاه خدمات زیرمجموعه">
            <Input
              id="cat-sub"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="میکاپ تخصصی، گریم عروس، شینیون..."
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setModalOpen(false)}
            >
              انصراف
            </Button>
            <Button type="submit" variant="primary" size="sm">
              <Check className="w-4 h-4" />
              <span>ذخیره دسته‌بندی</span>
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmationDialog
        isOpen={Boolean(deletingCat)}
        onClose={() => setDeletingCat(null)}
        onConfirm={() => {
          if (deletingCat) {
            deleteCategory(deletingCat.id);
            setDeletingCat(null);
          }
        }}
        title="حذف دسته‌بندی خدمات"
        confirmLabel="بله، حذف شود"
        message={`آیا از حذف دسته‌بندی «${deletingCat?.title ?? ''}» اطمینان دارید؟`}
      />
    </div>
  );
};

/** ۸. مدیریت تیکت‌ها و پشتیبانی (/admin/support) */
export const AdminSupportPage: React.FC = () => {
  const { supportTickets, replySupportTicket, syncAdminLiveNow } =
    usePrototypeData();
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'OPEN' | 'ANSWERED'>(
    'ALL'
  );
  const [roleFilter, setRoleFilter] = useState<
    'ALL' | 'CUSTOMER' | 'BUSINESS_OWNER'
  >('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [expandedTicketId, setExpandedTicketId] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  useEffect(() => {
    void syncAdminLiveNow();
  }, []);

  const openCount = supportTickets.filter(
    (t) => String(t.status) === 'OPEN' || String(t.status) === 'IN_PROGRESS'
  ).length;
  const answeredCount = supportTickets.length - openCount;
  const ownerTicketsCount = supportTickets.filter(
    (t) => t.senderRole === 'BUSINESS_OWNER'
  ).length;

  const filteredTickets = filterAndSortAdminSupportTickets(supportTickets, {
    statusFilter,
    roleFilter,
    query: searchQuery,
  });

  return (
    <div className="space-y-5">
      {/* هدر */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-slate-200">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>عملیات روزانه</span>
            <span aria-hidden="true">/</span>
            <span>پشتیبانی و تیکت‌ها</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#061138] tracking-tight">
            مرکز پاسخ‌گویی به تیکت‌ها
          </h1>
        </div>

        <button
          type="button"
          disabled={isSyncing}
          onClick={async () => {
            setIsSyncing(true);
            try {
              await syncAdminLiveNow();
            } finally {
              setIsSyncing(false);
            }
          }}
          className="inline-flex items-center justify-center gap-1.5 h-10 px-3.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-[#061138] hover:border-[#0057FF] hover:text-[#0057FF] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`}
          />
          <span>{isSyncing ? 'در حال بررسی...' : 'بروزرسانی تیکت‌ها'}</span>
        </button>
      </div>

      {/* ۴ شاخص کلیدی */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 rounded-2xl overflow-hidden border border-slate-200">
        <button
          type="button"
          onClick={() => {
            setStatusFilter('ALL');
            setRoleFilter('ALL');
          }}
          className="bg-white p-4 sm:p-5 text-right hover:bg-slate-50/70 transition-colors cursor-pointer"
        >
          <p className="text-xs font-semibold text-slate-500">کل تیکت‌ها</p>
          <p className="text-2xl font-extrabold text-[#061138] mt-1 tabular-nums">
            {toPersianDigits(supportTickets.length)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            درخواست‌های ثبت‌شده در پشتیبانی
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('OPEN')}
          className="bg-white p-4 sm:p-5 text-right hover:bg-slate-50/70 transition-colors cursor-pointer"
        >
          <p className="text-xs font-semibold text-slate-500">در انتظار پاسخ</p>
          <p
            className={`text-2xl font-extrabold mt-1 tabular-nums ${
              openCount > 0 ? 'text-amber-600' : 'text-emerald-700'
            }`}
          >
            {toPersianDigits(openCount)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {openCount > 0 ? 'اولویت پاسخ‌گویی فوری' : 'صف پشتیبانی خالی'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('ANSWERED')}
          className="bg-white p-4 sm:p-5 text-right hover:bg-slate-50/70 transition-colors cursor-pointer"
        >
          <p className="text-xs font-semibold text-slate-500">پاسخ داده‌شده</p>
          <p className="text-2xl font-extrabold text-emerald-700 mt-1 tabular-nums">
            {toPersianDigits(answeredCount)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            قابل مشاهده و ویرایش پاسخ
          </p>
        </button>

        <button
          type="button"
          onClick={() => setRoleFilter('BUSINESS_OWNER')}
          className="bg-white p-4 sm:p-5 text-right hover:bg-slate-50/70 transition-colors cursor-pointer"
        >
          <p className="text-xs font-semibold text-slate-500">
            تیکت‌های سالن‌داران
          </p>
          <p className="text-2xl font-extrabold text-[#0057FF] mt-1 tabular-nums">
            {toPersianDigits(ownerTicketsCount)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {toPersianDigits(supportTickets.length - ownerTicketsCount)} تیکت از
            مشتریان
          </p>
        </button>
      </div>

      {/* فضای کاری تیکت‌ها */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
        {/* نوار فیلتر و جست‌وجو */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-200">
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="flex items-center gap-1"
              role="group"
              aria-label="فیلتر وضعیت تیکت"
            >
              {(
                [
                  { id: 'ALL', label: 'همه', count: supportTickets.length },
                  { id: 'OPEN', label: 'در انتظار پاسخ', count: openCount },
                  {
                    id: 'ANSWERED',
                    label: 'پاسخ داده‌شده',
                    count: answeredCount,
                  },
                ] as const
              ).map((tab) => {
                const active = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                      active
                        ? 'bg-[#061138] text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-[#061138]'
                    }`}
                  >
                    {tab.label} ({toPersianDigits(tab.count)})
                  </button>
                );
              })}
            </div>

            <span aria-hidden="true" className="hidden sm:inline text-slate-300">
              |
            </span>

            <div
              className="flex items-center gap-1"
              role="group"
              aria-label="فیلتر نوع فرستنده"
            >
              {(
                [
                  { id: 'ALL', label: 'همه فرستنده‌ها' },
                  { id: 'BUSINESS_OWNER', label: 'سالن‌داران' },
                  { id: 'CUSTOMER', label: 'مشتریان' },
                ] as const
              ).map((r) => {
                const active = roleFilter === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setRoleFilter(r.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#0057FF] text-white'
                        : 'bg-white border border-slate-200 text-slate-600 hover:border-slate-300 hover:text-[#061138]'
                    }`}
                  >
                    {r.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="relative w-full lg:w-64 shrink-0">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="جست‌وجو در تیکت‌ها"
              placeholder="جست‌وجوی موضوع، نام یا موبایل..."
              className="w-full h-9 pr-8 pl-3 rounded-lg border border-slate-200 bg-white text-xs text-[#061138] placeholder:text-slate-400 focus:outline-none focus:border-[#0057FF]"
            />
          </div>
        </div>

        {/* فهرست تیکت‌ها */}
        {filteredTickets.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <Headphones className="w-7 h-7 text-slate-400 mx-auto" />
            <p className="text-sm font-bold text-[#061138]">
              تیکتی با این فیلتر یافت نشد
            </p>
            <p className="text-xs text-slate-500">
              درخواست‌های ثبت‌شده توسط مشتریان و صاحبان سالن بلافاصله در این بخش
              نمایش داده می‌شوند.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {filteredTickets.map((ticket) => {
              const isPending =
                String(ticket.status) === 'OPEN' ||
                String(ticket.status) === 'IN_PROGRESS';
              const isOpenReply = expandedTicketId === ticket.id || isPending;
              const draftValue =
                replyDrafts[ticket.id] !== undefined
                  ? replyDrafts[ticket.id]
                  : ticket.adminReply || '';

              return (
                <article
                  key={ticket.id}
                  className="py-4 first:pt-1 last:pb-1 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span
                          className={`font-bold ${
                            isPending ? 'text-amber-700' : 'text-emerald-700'
                          }`}
                        >
                          {isPending ? 'در انتظار پاسخ' : 'پاسخ داده‌شده'}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span
                          className={
                            ticket.senderRole === 'BUSINESS_OWNER'
                              ? 'font-bold text-[#0057FF]'
                              : 'text-slate-600 font-semibold'
                          }
                        >
                          {ticket.senderRole === 'BUSINESS_OWNER'
                            ? `صاحب سالن (${ticket.businessName || 'کسب‌وکار'})`
                            : 'مشتری'}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="text-slate-500 tabular-nums">
                          {ticket.createdAtJalali}
                        </span>
                      </div>
                      <h2 className="text-sm font-extrabold text-[#061138]">
                        {ticket.subject}
                      </h2>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs shrink-0">
                      <span className="text-slate-600 font-semibold">
                        {ticket.senderName}
                      </span>
                      <a
                        href={`tel:${ticket.senderPhone}`}
                        dir="ltr"
                        className="inline-flex items-center gap-1 font-mono font-bold text-[#0057FF] hover:underline tabular-nums"
                      >
                        <Phone className="w-3 h-3" />
                        <span>{ticket.senderPhone}</span>
                      </a>
                    </div>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-700 bg-slate-50 rounded-xl px-3.5 py-2.5 leading-relaxed">
                    {ticket.message}
                  </p>

                  {ticket.adminReply ? (
                    <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/80 px-3.5 py-2.5 text-xs text-emerald-950 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-emerald-800">
                          پاسخ مدیریت ({ticket.repliedAtJalali || 'ثبت‌شده'})
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedTicketId(
                              expandedTicketId === ticket.id ? null : ticket.id
                            )
                          }
                          className="text-[11px] font-bold text-[#0057FF] hover:underline cursor-pointer"
                        >
                          {expandedTicketId === ticket.id
                            ? 'بستن ویرایش'
                            : 'ویرایش پاسخ'}
                        </button>
                      </div>
                      <p className="leading-relaxed">{ticket.adminReply}</p>
                    </div>
                  ) : null}

                  {isOpenReply ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!draftValue.trim()) return;
                        replySupportTicket(ticket.id, draftValue.trim());
                        setExpandedTicketId(null);
                      }}
                      className="space-y-2 pt-1"
                    >
                      <label
                        htmlFor={`reply-${ticket.id}`}
                        className="block text-xs font-bold text-slate-700"
                      >
                        پاسخ مدیریت به «{ticket.senderName}»
                      </label>
                      <textarea
                        id={`reply-${ticket.id}`}
                        rows={2}
                        value={draftValue}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({
                            ...prev,
                            [ticket.id]: e.target.value,
                          }))
                        }
                        placeholder="پاسخ یا نتیجه بررسی خود را بنویسید..."
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-[#061138] focus:outline-none focus:border-[#0057FF]"
                      />
                      <div className="flex justify-end">
                        <Button type="submit" variant="primary" size="sm">
                          <Send className="w-3.5 h-3.5" />
                          <span>ثبت و ارسال پاسخ</span>
                        </Button>
                      </div>
                    </form>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
