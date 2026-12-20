import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Edit3,
  Gift,
  Plus,
  RefreshCw,
  Search,
  Shuffle,
  TicketPercent,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import {
  AdminPromoCodeItem,
  PromoCommissionType,
  PromoDiscountType,
  ReferralOwnerType,
  ReferralRedemptionItem,
  ReferralSettingsConfig,
} from '../../types';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import {
  formatPriceToman,
  toEnglishDigitsClient,
  toPersianDigits,
} from '../../utils/formatters';
import { TIMETO_MONTHLY_PACKAGES } from '../../utils/financialEngine';
import {
  computeCommissionAmountToman,
  evaluateAdminPromoCode,
  generateReadablePromoCode,
  isAdminPromoCodeExpired,
  normalizePlanShortId,
  normalizeReferralCodeInput,
  resolvePromoCodeUsageCount,
  sanitizeReferralSettings,
} from '../../utils/referralEngine';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';

type WorkspaceTab = 'settings' | 'codes' | 'ledger';
type CodeStatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE' | 'EXPIRED' | 'EXHAUSTED';
type LedgerSourceFilter = 'ALL' | 'GLOBAL_REFERRAL' | 'ADMIN_PROMO';
type LedgerPayoutFilter = 'ALL' | 'PENDING' | 'PAID';

const PLAN_OPTIONS: Array<{ id: 'basic' | 'pro' | 'vip'; label: string }> = [
  { id: 'basic', label: 'پایه' },
  { id: 'pro', label: 'حرفه‌ای' },
  { id: 'vip', label: 'VIP' },
];

const OWNER_TYPE_LABELS: Record<ReferralOwnerType, string> = {
  CUSTOMER: 'کاربر / مشتری',
  BUSINESS: 'کسب‌وکار همکار',
  MARKETER: 'بازاریاب / همکار فروش',
  CUSTOM: 'کمپین اختصاصی',
};

function getCodeStatus(
  promo: AdminPromoCodeItem,
  redemptions: ReferralRedemptionItem[]
): { key: Exclude<CodeStatusFilter, 'ALL'>; label: string; toneClass: string } {
  if (!promo.isActive) {
    return {
      key: 'INACTIVE',
      label: 'غیرفعال',
      toneClass: 'text-slate-600 bg-slate-100',
    };
  }
  if (isAdminPromoCodeExpired(promo.expiresAtJalali)) {
    return {
      key: 'EXPIRED',
      label: 'منقضی',
      toneClass: 'text-rose-700 bg-rose-50',
    };
  }
  const used = resolvePromoCodeUsageCount(promo, redemptions);
  if (
    typeof promo.maxTotalUses === 'number' &&
    promo.maxTotalUses > 0 &&
    used >= promo.maxTotalUses
  ) {
    return {
      key: 'EXHAUSTED',
      label: 'تکمیل ظرفیت',
      toneClass: 'text-amber-700 bg-amber-50',
    };
  }
  return {
    key: 'ACTIVE',
    label: 'فعال',
    toneClass: 'text-emerald-700 bg-emerald-50',
  };
}

function formatPlanRestrictionLabel(allowedPlanIds?: string[]): string {
  if (!Array.isArray(allowedPlanIds) || allowedPlanIds.length === 0) {
    return 'همه پلن‌ها';
  }
  const labels = allowedPlanIds
    .map((id) => {
      const s = normalizePlanShortId(id);
      return PLAN_OPTIONS.find((p) => p.id === s)?.label || id;
    })
    .filter(Boolean);
  return labels.join('، ');
}

function parseOptionalPositiveInt(raw: string): number | null {
  const digits = toEnglishDigitsClient(raw).replace(/[^\d]/g, '');
  if (!digits) return null;
  const num = Number(digits);
  return Number.isFinite(num) && num > 0 ? Math.round(num) : null;
}

function parseNonNegativeInt(raw: string): number {
  const digits = toEnglishDigitsClient(raw).replace(/[^\d]/g, '');
  if (!digits) return 0;
  const num = Number(digits);
  return Number.isFinite(num) && num >= 0 ? Math.round(num) : 0;
}

interface PromoFormState {
  id?: string;
  code: string;
  title: string;
  discountType: PromoDiscountType;
  discountValue: string;
  maxDiscountToman: string;
  allowedPlanIds: string[];
  maxTotalUses: string;
  oncePerBusiness: boolean;
  expiresAtJalali: string;
  isActive: boolean;
  assignedOwnerName: string;
  assignedOwnerPhone: string;
  assignedEntityType: ReferralOwnerType;
  commissionType: PromoCommissionType;
  commissionValue: string;
  notes: string;
}

const EMPTY_PROMO_FORM: PromoFormState = {
  code: '',
  title: '',
  discountType: 'PERCENT',
  discountValue: '30',
  maxDiscountToman: '',
  allowedPlanIds: [],
  maxTotalUses: '',
  oncePerBusiness: true,
  expiresAtJalali: '',
  isActive: true,
  assignedOwnerName: '',
  assignedOwnerPhone: '',
  assignedEntityType: 'MARKETER',
  commissionType: 'FIXED',
  commissionValue: '100000',
  notes: '',
};

export const AdminReferralsPage: React.FC = () => {
  const {
    referralSettings,
    adminPromoCodes,
    referralRedemptions,
    refreshAdminReferralsOverview,
    saveAdminReferralSettings,
    upsertAdminPromoCode,
    deleteAdminPromoCode,
    updateReferralRedemptionPayout,
    showToast,
  } = usePrototypeData();

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('codes');
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState('');

  // فرم تنظیمات معرفی سراسری
  const [settingsDraft, setSettingsDraft] = useState<ReferralSettingsConfig>(
    () => sanitizeReferralSettings(referralSettings)
  );
  const [discountPctInput, setDiscountPctInput] = useState(
    String(referralSettings.firstPlanDiscountPercent)
  );
  const [rewardTomanInput, setRewardTomanInput] = useState(
    String(referralSettings.referrerRewardToman)
  );
  const [maxDiscountInput, setMaxDiscountInput] = useState(
    referralSettings.maxDiscountToman
      ? String(referralSettings.maxDiscountToman)
      : ''
  );
  const [isSavingSettings, setIsSavingSettings] = useState(false);

  // فیلترهای تب کدهای اختصاصی
  const [codeSearch, setCodeSearch] = useState('');
  const [codeStatusFilter, setCodeStatusFilter] =
    useState<CodeStatusFilter>('ALL');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // مودال ساخت/ویرایش کد
  const [isPromoModalOpen, setIsPromoModalOpen] = useState(false);
  const [promoForm, setPromoForm] = useState<PromoFormState>(EMPTY_PROMO_FORM);
  const [promoFormError, setPromoFormError] = useState('');
  const [isSavingPromo, setIsSavingPromo] = useState(false);

  // مودال حذف / غیرفعال‌سازی کد
  const [deleteTarget, setDeleteTarget] = useState<AdminPromoCodeItem | null>(
    null
  );
  const [isDeleting, setIsDeleting] = useState(false);

  // فیلترهای تب گزارش استفاده‌ها
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [ledgerCodeFilter, setLedgerCodeFilter] = useState('');
  const [ledgerSourceFilter, setLedgerSourceFilter] =
    useState<LedgerSourceFilter>('ALL');
  const [ledgerPayoutFilter, setLedgerPayoutFilter] =
    useState<LedgerPayoutFilter>('ALL');

  // مودال ثبت تسویه پورسانت
  const [payoutTarget, setPayoutTarget] =
    useState<ReferralRedemptionItem | null>(null);
  const [payoutNoteInput, setPayoutNoteInput] = useState('');
  const [isUpdatingPayout, setIsUpdatingPayout] = useState(false);

  const syncSettingsDraft = (next: ReferralSettingsConfig) => {
    const clean = sanitizeReferralSettings(next);
    setSettingsDraft(clean);
    setDiscountPctInput(String(clean.firstPlanDiscountPercent));
    setRewardTomanInput(String(clean.referrerRewardToman));
    setMaxDiscountInput(
      clean.maxDiscountToman ? String(clean.maxDiscountToman) : ''
    );
  };

  const loadOverview = async () => {
    setIsLoading(true);
    setLoadError('');
    try {
      const res = await refreshAdminReferralsOverview();
      syncSettingsDraft(res.settings);
    } catch (err) {
      setLoadError(
        err instanceof Error && err.message
          ? err.message
          : 'دریافت اطلاعات کدهای تخفیف و معرفی ناموفق بود.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadOverview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // محاسبه شاخص‌های کلیدی بالای صفحه
  const kpiStats = useMemo(() => {
    const activeCodesCount = adminPromoCodes.filter(
      (p) => getCodeStatus(p, referralRedemptions).key === 'ACTIVE'
    ).length;
    const totalRedemptionsCount = referralRedemptions.length;
    const totalDiscountGivenToman = referralRedemptions.reduce(
      (sum, r) => sum + (Number(r.discountAmountToman) || 0),
      0
    );
    const pendingCommissionToman = referralRedemptions.reduce((sum, r) => {
      const status = r.payoutStatus || 'PENDING';
      if (status !== 'PENDING') return sum;
      return sum + (Number(r.rewardAmountToman) || 0);
    }, 0);
    const totalRevenueToman = referralRedemptions.reduce(
      (sum, r) => sum + (Number(r.finalAmountToman) || 0),
      0
    );
    return {
      activeCodesCount,
      totalRedemptionsCount,
      totalDiscountGivenToman,
      pendingCommissionToman,
      totalRevenueToman,
    };
  }, [adminPromoCodes, referralRedemptions]);

  // کدهای فیلترشده
  const filteredPromoCodes = useMemo(() => {
    const q = codeSearch.trim().toLowerCase();
    return adminPromoCodes.filter((p) => {
      const status = getCodeStatus(p, referralRedemptions).key;
      if (codeStatusFilter !== 'ALL' && status !== codeStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.code.toLowerCase().includes(q) ||
        (p.title || '').toLowerCase().includes(q) ||
        (p.assignedOwnerName || '').toLowerCase().includes(q) ||
        (p.assignedOwnerPhone || '').toLowerCase().includes(q)
      );
    });
  }, [adminPromoCodes, referralRedemptions, codeSearch, codeStatusFilter]);

  // گزارش‌های فیلترشده
  const filteredRedemptions = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    const codeFilter = normalizeReferralCodeInput(ledgerCodeFilter);
    return [...referralRedemptions]
      .sort((a, b) => (b.redeemedAtMs || 0) - (a.redeemedAtMs || 0))
      .filter((r) => {
        const src = r.sourceType || 'GLOBAL_REFERRAL';
        if (ledgerSourceFilter !== 'ALL' && src !== ledgerSourceFilter) {
          return false;
        }
        const payout = r.payoutStatus || 'PENDING';
        if (ledgerPayoutFilter !== 'ALL' && payout !== ledgerPayoutFilter) {
          return false;
        }
        if (
          codeFilter &&
          normalizeReferralCodeInput(r.referralCode) !== codeFilter
        ) {
          return false;
        }
        if (!q) return true;
        return (
          r.referralCode.toLowerCase().includes(q) ||
          (r.referredBusinessName || '').toLowerCase().includes(q) ||
          (r.referrerName || '').toLowerCase().includes(q) ||
          (r.planTitle || '').toLowerCase().includes(q) ||
          (r.promoTitle || '').toLowerCase().includes(q)
        );
      });
  }, [
    referralRedemptions,
    ledgerSearch,
    ledgerCodeFilter,
    ledgerSourceFilter,
    ledgerPayoutFilter,
  ]);

  const handleCopyCode = async (code: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
      }
    } catch {
      // ignore
    }
    setCopiedCode(code);
    showToast(`کد ${code} کپی شد.`);
    window.setTimeout(() => {
      setCopiedCode((prev) => (prev === code ? null : prev));
    }, 1800);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingSettings(true);
    try {
      const pct = Math.max(0, Math.min(90, parseNonNegativeInt(discountPctInput)));
      const reward = parseNonNegativeInt(rewardTomanInput);
      const maxCap = parseOptionalPositiveInt(maxDiscountInput);
      const saved = await saveAdminReferralSettings({
        enabled: settingsDraft.enabled,
        firstPlanDiscountPercent: pct,
        referrerRewardToman: reward,
        maxDiscountToman: maxCap,
        helperNote: settingsDraft.helperNote || '',
      });
      syncSettingsDraft(saved);
    } catch (err) {
      showToast(
        err instanceof Error && err.message
          ? err.message
          : 'ذخیره تنظیمات با خطا مواجه شد.',
        'danger'
      );
    } finally {
      setIsSavingSettings(false);
    }
  };

  const openCreatePromoModal = () => {
    setPromoForm({
      ...EMPTY_PROMO_FORM,
      code: generateReadablePromoCode('TIMETO'),
    });
    setPromoFormError('');
    setIsPromoModalOpen(true);
  };

  const openEditPromoModal = (promo: AdminPromoCodeItem) => {
    setPromoForm({
      id: promo.id,
      code: promo.code,
      title: promo.title || '',
      discountType: promo.discountType,
      discountValue: String(promo.discountValue ?? 0),
      maxDiscountToman: promo.maxDiscountToman
        ? String(promo.maxDiscountToman)
        : '',
      allowedPlanIds: Array.isArray(promo.allowedPlanIds)
        ? promo.allowedPlanIds.map((p) => normalizePlanShortId(p) || p)
        : [],
      maxTotalUses: promo.maxTotalUses ? String(promo.maxTotalUses) : '',
      oncePerBusiness: Boolean(promo.oncePerBusiness),
      expiresAtJalali: promo.expiresAtJalali || '',
      isActive: Boolean(promo.isActive),
      assignedOwnerName: promo.assignedOwnerName || '',
      assignedOwnerPhone: promo.assignedOwnerPhone || '',
      assignedEntityType: promo.assignedEntityType || 'MARKETER',
      commissionType: promo.commissionType || 'NONE',
      commissionValue: String(promo.commissionValue ?? 0),
      notes: promo.notes || '',
    });
    setPromoFormError('');
    setIsPromoModalOpen(true);
  };

  const handleSavePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    setPromoFormError('');
    const cleanCode = normalizeReferralCodeInput(promoForm.code);
    if (!cleanCode || cleanCode.length < 3) {
      setPromoFormError('کد تخفیف باید حداقل ۳ کاراکتر انگلیسی/عدد باشد.');
      return;
    }
    const discountVal = parseNonNegativeInt(promoForm.discountValue);
    if (discountVal <= 0) {
      setPromoFormError('مقدار تخفیف باید بیشتر از صفر باشد.');
      return;
    }
    if (promoForm.discountType === 'PERCENT' && discountVal > 95) {
      setPromoFormError('درصد تخفیف نمی‌تواند بیشتر از ۹۵٪ باشد.');
      return;
    }
    const commissionVal =
      promoForm.commissionType === 'NONE'
        ? 0
        : parseNonNegativeInt(promoForm.commissionValue);
    if (promoForm.commissionType === 'PERCENT' && commissionVal > 100) {
      setPromoFormError('درصد پورسانت نمی‌تواند بیشتر از ۱۰۰٪ باشد.');
      return;
    }
    const expiryClean = toEnglishDigitsClient(promoForm.expiresAtJalali).trim();
    if (expiryClean && !/^\d{4}[\/-]\d{1,2}[\/-]\d{1,2}$/.test(expiryClean)) {
      setPromoFormError('فرمت تاریخ انقضا باید شبیه 1405/06/31 باشد.');
      return;
    }

    setIsSavingPromo(true);
    try {
      await upsertAdminPromoCode({
        id: promoForm.id,
        code: cleanCode,
        title: promoForm.title.trim() || cleanCode,
        discountType: promoForm.discountType,
        discountValue: discountVal,
        maxDiscountToman:
          promoForm.discountType === 'PERCENT'
            ? parseOptionalPositiveInt(promoForm.maxDiscountToman)
            : null,
        allowedPlanIds: promoForm.allowedPlanIds,
        maxTotalUses: parseOptionalPositiveInt(promoForm.maxTotalUses),
        oncePerBusiness: promoForm.oncePerBusiness,
        expiresAtJalali: expiryClean ? expiryClean.replace(/-/g, '/') : null,
        isActive: promoForm.isActive,
        assignedOwnerName: promoForm.assignedOwnerName.trim(),
        assignedOwnerPhone: toEnglishDigitsClient(
          promoForm.assignedOwnerPhone
        ).trim(),
        assignedEntityType: promoForm.assignedEntityType,
        commissionType: promoForm.commissionType,
        commissionValue: commissionVal,
        notes: promoForm.notes.trim(),
      });
      setIsPromoModalOpen(false);
    } catch (err) {
      setPromoFormError(
        err instanceof Error && err.message
          ? err.message
          : 'خطا در ذخیره کد تخفیف.'
      );
    } finally {
      setIsSavingPromo(false);
    }
  };

  const handleTogglePromoActive = async (promo: AdminPromoCodeItem) => {
    try {
      await upsertAdminPromoCode({
        id: promo.id,
        code: promo.code,
        title: promo.title,
        discountType: promo.discountType,
        discountValue: promo.discountValue,
        maxDiscountToman: promo.maxDiscountToman ?? null,
        allowedPlanIds: promo.allowedPlanIds || [],
        maxTotalUses: promo.maxTotalUses ?? null,
        oncePerBusiness: Boolean(promo.oncePerBusiness),
        expiresAtJalali: promo.expiresAtJalali ?? null,
        isActive: !promo.isActive,
        assignedOwnerName: promo.assignedOwnerName || '',
        assignedOwnerPhone: promo.assignedOwnerPhone || '',
        assignedEntityType: promo.assignedEntityType || 'MARKETER',
        commissionType: promo.commissionType || 'NONE',
        commissionValue: promo.commissionValue || 0,
        notes: promo.notes || '',
      });
    } catch (err) {
      showToast(
        err instanceof Error && err.message
          ? err.message
          : 'تغییر وضعیت کد ناموفق بود.',
        'danger'
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await deleteAdminPromoCode(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      showToast(
        err instanceof Error && err.message
          ? err.message
          : 'حذف کد تخفیف ناموفق بود.',
        'danger'
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const handleConfirmPayout = async () => {
    if (!payoutTarget) return;
    const currentStatus = payoutTarget.payoutStatus || 'PENDING';
    const nextStatus: 'PENDING' | 'PAID' =
      currentStatus === 'PAID' ? 'PENDING' : 'PAID';
    setIsUpdatingPayout(true);
    try {
      await updateReferralRedemptionPayout(payoutTarget.id, {
        payoutStatus: nextStatus,
        payoutNote: payoutNoteInput.trim(),
      });
      setPayoutTarget(null);
      setPayoutNoteInput('');
    } catch (err) {
      showToast(
        err instanceof Error && err.message
          ? err.message
          : 'ثبت وضعیت تسویه ناموفق بود.',
        'danger'
      );
    } finally {
      setIsUpdatingPayout(false);
    }
  };

  const toggleAllowedPlan = (planId: 'basic' | 'pro' | 'vip') => {
    setPromoForm((prev) => {
      const exists = prev.allowedPlanIds.includes(planId);
      return {
        ...prev,
        allowedPlanIds: exists
          ? prev.allowedPlanIds.filter((id) => id !== planId)
          : [...prev.allowedPlanIds, planId],
      };
    });
  };

  // پیش‌نمایش زنده در تب تنظیمات سراسری
  const previewSettings = useMemo(() => {
    const pct = Math.max(0, Math.min(90, parseNonNegativeInt(discountPctInput)));
    const reward = parseNonNegativeInt(rewardTomanInput);
    const maxCap = parseOptionalPositiveInt(maxDiscountInput);
    return { enabled: settingsDraft.enabled, pct, reward, maxCap };
  }, [settingsDraft.enabled, discountPctInput, rewardTomanInput, maxDiscountInput]);

  // پیش‌نمایش زنده داخل مودال ساخت/ویرایش کد
  const modalPreview = useMemo(() => {
    const samplePro =
      TIMETO_MONTHLY_PACKAGES.find((p) => p.code === 'PRO') ||
      TIMETO_MONTHLY_PACKAGES[1] ||
      TIMETO_MONTHLY_PACKAGES[0];
    if (!samplePro) return null;
    const evalRes = evaluateAdminPromoCode({
      promo: {
        id: 'preview',
        code: promoForm.code || 'PREVIEW',
        title: promoForm.title || 'پیش‌نمایش',
        discountType: promoForm.discountType,
        discountValue: parseNonNegativeInt(promoForm.discountValue),
        maxDiscountToman:
          promoForm.discountType === 'PERCENT'
            ? parseOptionalPositiveInt(promoForm.maxDiscountToman)
            : null,
        allowedPlanIds: [],
        maxTotalUses: null,
        oncePerBusiness: false,
        expiresAtJalali: null,
        isActive: true,
        commissionType: promoForm.commissionType,
        commissionValue:
          promoForm.commissionType === 'NONE'
            ? 0
            : parseNonNegativeInt(promoForm.commissionValue),
        usedCount: 0,
      },
      planPriceToman: samplePro.monthlyPriceToman,
    });
    const comm = computeCommissionAmountToman(
      promoForm.commissionType,
      parseNonNegativeInt(promoForm.commissionValue),
      evalRes.finalPayableToman
    );
    return {
      planName: samplePro.name,
      basePrice: samplePro.monthlyPriceToman,
      discountAmt: evalRes.discountAmountToman,
      finalPaid: evalRes.finalPayableToman,
      commissionAmt: comm,
    };
  }, [promoForm]);

  const jumpToCodeLedger = (code: string) => {
    setLedgerCodeFilter(code);
    setActiveTab('ledger');
  };

  return (
    <div
      data-testid="admin-referrals-page"
      className="space-y-5 max-w-[1280px] mx-auto"
    >
      {/* هدر اصلی */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-lg sm:text-xl font-black text-[#061138] tracking-tight">
            کدهای تخفیف و معرفی
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            مدیریت درصد و پاداش معرفی سراسری، ساخت کدهای اختصاصی برای افراد و
            پیگیری دقیق استفاده‌ها و پورسانت‌ها.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadOverview()}
            disabled={isLoading}
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`}
            />
            <span>بروزرسانی</span>
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={openCreatePromoModal}
          >
            <Plus className="w-4 h-4" />
            <span>ساخت کد جدید</span>
          </Button>
        </div>
      </div>

      {loadError ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 flex items-center gap-2 text-xs font-bold text-rose-700"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{loadError}</span>
        </div>
      ) : null}

      {/* نوار شاخص‌های کلیدی (۴ KPI تک‌سطحی بدون شلوغی) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl bg-white border border-slate-200 px-4 py-3.5 space-y-1">
          <p className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5">
            <TicketPercent className="w-3.5 h-3.5 text-[#0057FF]" />
            <span>کدهای اختصاصی فعال</span>
          </p>
          <p className="text-xl font-black text-[#061138] tabular-nums">
            {toPersianDigits(kpiStats.activeCodesCount)}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            از مجموع {toPersianDigits(adminPromoCodes.length)} کد ثبت‌شده
          </p>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 px-4 py-3.5 space-y-1">
          <p className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-emerald-600" />
            <span>کل استفاده‌های موفق</span>
          </p>
          <p className="text-xl font-black text-[#061138] tabular-nums">
            {toPersianDigits(kpiStats.totalRedemptionsCount)}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            فروش خالص: {formatPriceToman(kpiStats.totalRevenueToman)}
          </p>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 px-4 py-3.5 space-y-1">
          <p className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5">
            <Gift className="w-3.5 h-3.5 text-[#0057FF]" />
            <span>جمع تخفیف داده‌شده</span>
          </p>
          <p className="text-xl font-black text-[#061138] tabular-nums">
            {formatPriceToman(kpiStats.totalDiscountGivenToman)}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            نرخ فعلی معرفی: {toPersianDigits(referralSettings.firstPlanDiscountPercent)}٪
          </p>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 px-4 py-3.5 space-y-1">
          <p className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5">
            <Wallet className="w-3.5 h-3.5 text-amber-600" />
            <span>پورسانت در انتظار تسویه</span>
          </p>
          <p className="text-xl font-black text-amber-700 tabular-nums">
            {formatPriceToman(kpiStats.pendingCommissionToman)}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            پاداش فعلی معرفی: {formatPriceToman(referralSettings.referrerRewardToman)}
          </p>
        </div>
      </div>

      {/* تب‌های اصلی */}
      <div
        role="tablist"
        aria-label="بخش‌های مدیریت تخفیف و معرفی"
        className="flex items-center gap-1 border-b border-slate-200 overflow-x-auto"
      >
        {(
          [
            { id: 'codes', label: `کدهای تخفیف اختصاصی (${toPersianDigits(adminPromoCodes.length)})` },
            { id: 'settings', label: 'قوانین معرفی سراسری' },
            { id: 'ledger', label: `گزارش استفاده‌ها و پورسانت‌ها (${toPersianDigits(referralRedemptions.length)})` },
          ] as Array<{ id: WorkspaceTab; label: string }>
        ).map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2.5 text-xs sm:text-sm font-bold whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                isActive
                  ? 'border-[#0057FF] text-[#0057FF]'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* تب ۱: قوانین معرفی سراسری */}
      {activeTab === 'settings' ? (
        <form
          onSubmit={handleSaveSettings}
          className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start"
        >
          <div className="lg:col-span-2 rounded-xl bg-white border border-slate-200 p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-sm font-black text-[#061138]">
                  تنظیمات برنامه معرفی همگانی
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  تغییرات فقط روی خریدها و معرفی‌های جدید اعمال می‌شود و سوابق
                  قبلی دست‌نخورده می‌مانند.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={settingsDraft.enabled}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({
                      ...prev,
                      enabled: e.target.checked,
                    }))
                  }
                  className="w-4 h-4 accent-[#0057FF] rounded"
                />
                <span className="text-xs font-bold text-[#061138]">
                  {settingsDraft.enabled ? 'برنامه فعال است' : 'برنامه متوقف است'}
                </span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  درصد تخفیف ماه اول (۰ تا ۹۰٪)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={discountPctInput}
                  onChange={(e) => setDiscountPctInput(e.target.value)}
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-bold text-[#061138] outline-none focus:border-[#0057FF] tabular-nums"
                  placeholder="50"
                />
                <p className="text-[11px] text-slate-500">
                  روی اولین خرید اشتراک ماهانه با کد معرف مشتری یا سالن.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  پاداش معرف (تومان)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={rewardTomanInput}
                  onChange={(e) => setRewardTomanInput(e.target.value)}
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-bold text-[#061138] outline-none focus:border-[#0057FF] tabular-nums"
                  placeholder="100000"
                />
                <p className="text-[11px] text-slate-500">
                  مبلغی که پس از خرید موفق اولین پلن برای معرف ثبت می‌شود.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  سقف ریالی تخفیف (اختیاری - تومان)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={maxDiscountInput}
                  onChange={(e) => setMaxDiscountInput(e.target.value)}
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-bold text-[#061138] outline-none focus:border-[#0057FF] tabular-nums"
                  placeholder="مثلاً 600000 (خالی = بدون سقف)"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  یادداشت راهنما (اختیاری)
                </label>
                <input
                  type="text"
                  value={settingsDraft.helperNote || ''}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({
                      ...prev,
                      helperNote: e.target.value,
                    }))
                  }
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs text-[#061138] outline-none focus:border-[#0057FF]"
                  placeholder="توضیح کوتاه کمپین یا قوانین معرفی"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[11px] text-slate-500">
                {referralSettings.updatedAt
                  ? `آخرین ویرایش توسط ${referralSettings.updatedByName || 'مدیر سامانه'}`
                  : 'تنظیمات پیش‌فرض سامانه فعال است.'}
              </p>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={isSavingSettings}
              >
                <Check className="w-4 h-4" />
                <span>
                  {isSavingSettings ? 'در حال ذخیره...' : 'ذخیره قوانین معرفی'}
                </span>
              </Button>
            </div>
          </div>

          {/* پیش‌نمایش زنده روی پکیج‌ها */}
          <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-3">
            <h3 className="text-sm font-black text-[#061138]">
              پیش‌نمایش روی پلن‌های ماهانه
            </h3>
            <p className="text-[11px] text-slate-500 leading-5">
              {previewSettings.enabled
                ? `خریداران جدید با کد معرف، ${toPersianDigits(previewSettings.pct)}٪ تخفیف می‌گیرند${previewSettings.maxCap ? ` (حداکثر ${formatPriceToman(previewSettings.maxCap)})` : ''} و معرف ${formatPriceToman(previewSettings.reward)} پاداش دریافت می‌کند.`
                : 'برنامه معرفی سراسری فعلاً غیرفعال است و فقط کدهای اختصاصی مدیر عمل می‌کنند.'}
            </p>
            <div className="divide-y divide-slate-100 border-t border-slate-100">
              {TIMETO_MONTHLY_PACKAGES.map((pkg) => {
                const rawDiscount = previewSettings.enabled
                  ? Math.round((pkg.monthlyPriceToman * previewSettings.pct) / 100)
                  : 0;
                const cappedDiscount =
                  previewSettings.maxCap && previewSettings.maxCap > 0
                    ? Math.min(rawDiscount, previewSettings.maxCap)
                    : rawDiscount;
                const finalPrice = Math.max(0, pkg.monthlyPriceToman - cappedDiscount);
                return (
                  <div
                    key={pkg.id}
                    className="py-3 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#061138]">{pkg.name}</p>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        اصلی: {formatPriceToman(pkg.monthlyPriceToman)}
                      </p>
                    </div>
                    <div className="text-left tabular-nums">
                      <p className="font-black text-emerald-700">
                        {formatPriceToman(finalPrice)}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        تخفیف: {formatPriceToman(cappedDiscount)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </form>
      ) : null}

      {/* تب ۲: کدهای تخفیف اختصاصی */}
      {activeTab === 'codes' ? (
        <div className="space-y-3">
          {/* نوار جست‌وجو و فیلتر وضعیت */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={codeSearch}
                onChange={(e) => setCodeSearch(e.target.value)}
                placeholder="جست‌وجو بر اساس کد، عنوان، نام یا موبایل مالک کد..."
                className="w-full h-9 rounded-lg border border-slate-300 bg-white pr-9 pl-3 text-xs text-[#061138] outline-none focus:border-[#0057FF]"
              />
            </div>

            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              {(
                [
                  { id: 'ALL', label: 'همه' },
                  { id: 'ACTIVE', label: 'فعال' },
                  { id: 'INACTIVE', label: 'غیرفعال' },
                  { id: 'EXPIRED', label: 'منقضی' },
                  { id: 'EXHAUSTED', label: 'تکمیل ظرفیت' },
                ] as Array<{ id: CodeStatusFilter; label: string }>
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setCodeStatusFilter(f.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                    codeStatusFilter === f.id
                      ? 'bg-[#061138] text-white'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {filteredPromoCodes.length === 0 ? (
            <div className="rounded-xl bg-white border border-slate-200 px-6 py-12 text-center space-y-3">
              <TicketPercent className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-[#061138]">
                {adminPromoCodes.length === 0
                  ? 'هنوز کد تخفیف اختصاصی ساخته نشده است'
                  : 'کدی با فیلتر انتخاب‌شده پیدا نشد'}
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                می‌توانید برای هر بازاریاب، سالن همکار یا کمپین فروش یک کد با
                درصد/مبلغ ثابت، محدودیت پلن، سقف تعداد و پورسانت اختصاصی تعریف
                کنید.
              </p>
              {adminPromoCodes.length === 0 ? (
                <div className="pt-1">
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={openCreatePromoModal}
                  >
                    <Plus className="w-4 h-4" />
                    <span>ساخت اولین کد تخفیف</span>
                  </Button>
                </div>
              ) : null}
            </div>
          ) : (
            <>
              {/* جدول دسکتاپ */}
              <div className="hidden md:block rounded-xl bg-white border border-slate-200 overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-500 font-bold">
                      <th className="py-3 px-4">کد و عنوان</th>
                      <th className="py-3 px-3">مالک / بازاریاب</th>
                      <th className="py-3 px-3">نوع تخفیف</th>
                      <th className="py-3 px-3">محدودیت</th>
                      <th className="py-3 px-3">استفاده</th>
                      <th className="py-3 px-3">پورسانت کد</th>
                      <th className="py-3 px-3">وضعیت</th>
                      <th className="py-3 px-4 text-left">عملیات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredPromoCodes.map((promo) => {
                      const status = getCodeStatus(promo, referralRedemptions);
                      const usedCount = resolvePromoCodeUsageCount(
                        promo,
                        referralRedemptions
                      );
                      const discountText =
                        promo.discountType === 'PERCENT'
                          ? `${toPersianDigits(promo.discountValue)}٪${promo.maxDiscountToman ? ` (تا ${formatPriceToman(promo.maxDiscountToman)})` : ''}`
                          : formatPriceToman(promo.discountValue);
                      const commissionText =
                        promo.commissionType === 'FIXED' && promo.commissionValue > 0
                          ? formatPriceToman(promo.commissionValue)
                          : promo.commissionType === 'PERCENT' &&
                              promo.commissionValue > 0
                            ? `${toPersianDigits(promo.commissionValue)}٪ فروش`
                            : 'ندارد';

                      return (
                        <tr
                          key={promo.id}
                          className="hover:bg-slate-50/60 transition-colors"
                        >
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1.5">
                              <span
                                dir="ltr"
                                className="font-mono font-black text-[#061138] text-xs"
                              >
                                {promo.code}
                              </span>
                              <button
                                type="button"
                                onClick={() => void handleCopyCode(promo.code)}
                                title="کپی کد"
                                className="text-slate-400 hover:text-[#0057FF] cursor-pointer"
                              >
                                {copiedCode === promo.code ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                            <p className="text-[11px] text-slate-500 mt-0.5 truncate max-w-[200px]">
                              {promo.title}
                            </p>
                          </td>
                          <td className="py-3 px-3">
                            <p className="font-bold text-[#061138]">
                              {promo.assignedOwnerName || 'عمومی / کمپین'}
                            </p>
                            <p className="text-[11px] text-slate-500 tabular-nums">
                              {OWNER_TYPE_LABELS[promo.assignedEntityType || 'MARKETER']}
                              {promo.assignedOwnerPhone
                                ? ` · ${promo.assignedOwnerPhone}`
                                : ''}
                            </p>
                          </td>
                          <td className="py-3 px-3 font-bold text-[#061138] tabular-nums">
                            {discountText}
                          </td>
                          <td className="py-3 px-3 text-[11px] text-slate-600">
                            <p>{formatPlanRestrictionLabel(promo.allowedPlanIds)}</p>
                            <p className="text-slate-400 tabular-nums">
                              {promo.expiresAtJalali
                                ? `تا ${toPersianDigits(promo.expiresAtJalali)}`
                                : 'بدون انقضا'}
                              {promo.oncePerBusiness ? ' · یک‌بار هر سالن' : ''}
                            </p>
                          </td>
                          <td className="py-3 px-3 tabular-nums">
                            <button
                              type="button"
                              onClick={() => jumpToCodeLedger(promo.code)}
                              className="font-black text-[#0057FF] hover:underline cursor-pointer"
                            >
                              {toPersianDigits(usedCount)}
                              {promo.maxTotalUses
                                ? ` / ${toPersianDigits(promo.maxTotalUses)}`
                                : ' / ∞'}
                            </button>
                            <p className="text-[11px] text-slate-500">
                              {formatPriceToman(
                                referralRedemptions
                                  .filter(
                                    (r) =>
                                      r.promoCodeId === promo.id ||
                                      normalizeReferralCodeInput(r.referralCode) ===
                                        normalizeReferralCodeInput(promo.code)
                                  )
                                  .reduce(
                                    (sum, r) =>
                                      sum + (Number(r.finalAmountToman) || 0),
                                    0
                                  )
                              )}
                            </p>
                          </td>
                          <td className="py-3 px-3 tabular-nums">
                            <p className="font-bold text-slate-700">
                              {commissionText}
                            </p>
                            {(promo.totalCommissionAccruedToman || 0) > 0 ? (
                              <p className="text-[11px] text-amber-700">
                                کل: {formatPriceToman(promo.totalCommissionAccruedToman)}
                              </p>
                            ) : null}
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-bold whitespace-nowrap ${status.toneClass}`}
                            >
                              {status.label}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditPromoModal(promo)}
                                className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1 text-[11px] font-bold cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>ویرایش</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleTogglePromoActive(promo)}
                                className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[11px] font-bold cursor-pointer"
                              >
                                {promo.isActive ? 'توقف' : 'فعال'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(promo)}
                                title="حذف یا غیرفعال‌سازی"
                                className="h-8 w-8 rounded-lg border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 inline-flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* کارت‌های موبایل */}
              <div className="md:hidden space-y-2.5">
                {filteredPromoCodes.map((promo) => {
                  const status = getCodeStatus(promo, referralRedemptions);
                  const usedCount = resolvePromoCodeUsageCount(
                    promo,
                    referralRedemptions
                  );
                  const discountText =
                    promo.discountType === 'PERCENT'
                      ? `${toPersianDigits(promo.discountValue)}٪ تخفیف`
                      : `${formatPriceToman(promo.discountValue)} تخفیف`;

                  return (
                    <div
                      key={promo.id}
                      className="rounded-xl bg-white border border-slate-200 p-4 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span
                              dir="ltr"
                              className="font-mono font-black text-sm text-[#061138]"
                            >
                              {promo.code}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleCopyCode(promo.code)}
                              className="text-slate-400 hover:text-[#0057FF]"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <p className="text-xs text-slate-600 mt-0.5">
                            {promo.title}
                          </p>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-bold whitespace-nowrap ${status.toneClass}`}
                        >
                          {status.label}
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-600 tabular-nums leading-5">
                        {discountText} · {formatPlanRestrictionLabel(promo.allowedPlanIds)} ·{' '}
                        {promo.assignedOwnerName || 'عمومی'}
                        {promo.expiresAtJalali
                          ? ` · تا ${toPersianDigits(promo.expiresAtJalali)}`
                          : ''}
                      </p>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs tabular-nums">
                        <button
                          type="button"
                          onClick={() => jumpToCodeLedger(promo.code)}
                          className="font-bold text-[#0057FF]"
                        >
                          {toPersianDigits(usedCount)}
                          {promo.maxTotalUses
                            ? ` / ${toPersianDigits(promo.maxTotalUses)}`
                            : ''}{' '}
                          استفاده
                        </button>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditPromoModal(promo)}
                            className="h-8 px-2.5 rounded-lg border border-slate-200 text-slate-700 font-bold"
                          >
                            ویرایش
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleTogglePromoActive(promo)}
                            className="h-8 px-2.5 rounded-lg border border-slate-200 text-slate-700 font-bold"
                          >
                            {promo.isActive ? 'توقف' : 'فعال'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(promo)}
                            className="h-8 w-8 rounded-lg border border-rose-200 text-rose-600 inline-flex items-center justify-center"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      ) : null}

      {/* تب ۳: گزارش استفاده‌ها و پورسانت‌ها */}
      {activeTab === 'ledger' ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={ledgerSearch}
                onChange={(e) => setLedgerSearch(e.target.value)}
                placeholder="جست‌وجو کسب‌وکار، معرف یا پلن..."
                className="w-full h-9 rounded-lg border border-slate-300 bg-white pr-9 pl-3 text-xs text-[#061138] outline-none focus:border-[#0057FF]"
              />
            </div>

            {ledgerCodeFilter ? (
              <button
                type="button"
                onClick={() => setLedgerCodeFilter('')}
                className="h-9 px-3 rounded-lg bg-[#EFF4FF] text-[#0057FF] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span dir="ltr" className="font-mono">
                  {ledgerCodeFilter}
                </span>
                <span>×</span>
              </button>
            ) : null}

            <select
              value={ledgerSourceFilter}
              onChange={(e) =>
                setLedgerSourceFilter(e.target.value as LedgerSourceFilter)
              }
              className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-bold text-[#061138] outline-none focus:border-[#0057FF]"
            >
              <option value="ALL">همه منابع</option>
              <option value="GLOBAL_REFERRAL">معرفی سراسری</option>
              <option value="ADMIN_PROMO">کد اختصاصی مدیر</option>
            </select>

            <select
              value={ledgerPayoutFilter}
              onChange={(e) =>
                setLedgerPayoutFilter(e.target.value as LedgerPayoutFilter)
              }
              className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-bold text-[#061138] outline-none focus:border-[#0057FF]"
            >
              <option value="ALL">همه وضعیت‌های تسویه</option>
              <option value="PENDING">در انتظار تسویه</option>
              <option value="PAID">تسویه‌شده</option>
            </select>
          </div>

          {filteredRedemptions.length === 0 ? (
            <div className="rounded-xl bg-white border border-slate-200 px-6 py-12 text-center space-y-2">
              <Users className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-[#061138]">
                هنوز استفاده موفقی با این فیلتر ثبت نشده است
              </p>
              <p className="text-xs text-slate-500">
                هر خرید موفقی که با کد معرف یا کد اختصاصی انجام شود، همراه با
                مبلغ دقیق تخفیف و پورسانت اینجا نمایش داده می‌شود.
              </p>
            </div>
          ) : (
            <>
              <div className="hidden md:block rounded-xl bg-white border border-slate-200 overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-500 font-bold">
                      <th className="py-3 px-4">کد و نوع</th>
                      <th className="py-3 px-3">کسب‌وکار خریدار</th>
                      <th className="py-3 px-3">پلن و مبالغ</th>
                      <th className="py-3 px-3">معرف / مالک کد</th>
                      <th className="py-3 px-3">پورسانت / پاداش</th>
                      <th className="py-3 px-3">تاریخ</th>
                      <th className="py-3 px-4 text-left">وضعیت تسویه</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRedemptions.map((r) => {
                      const isPaid = (r.payoutStatus || 'PENDING') === 'PAID';
                      const isPromo = r.sourceType === 'ADMIN_PROMO';
                      return (
                        <tr key={r.id} className="hover:bg-slate-50/60">
                          <td className="py-3 px-4">
                            <span
                              dir="ltr"
                              className="font-mono font-black text-[#061138] block"
                            >
                              {r.referralCode}
                            </span>
                            <span className="text-[11px] text-slate-500">
                              {isPromo
                                ? r.promoTitle || 'کد اختصاصی'
                                : 'معرفی سراسری'}
                            </span>
                          </td>
                          <td className="py-3 px-3 font-bold text-[#061138]">
                            {r.referredBusinessName}
                          </td>
                          <td className="py-3 px-3 tabular-nums">
                            <p className="font-bold text-[#061138]">
                              {r.planTitle}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              تخفیف: {formatPriceToman(r.discountAmountToman)}
                              {typeof r.discountPercent === 'number' &&
                              r.discountPercent > 0
                                ? ` (${toPersianDigits(r.discountPercent)}٪)`
                                : ''}{' '}
                              · پرداختی: {formatPriceToman(r.finalAmountToman)}
                            </p>
                          </td>
                          <td className="py-3 px-3">
                            <p className="font-bold text-[#061138]">
                              {r.referrerName}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {OWNER_TYPE_LABELS[r.referrerType] || 'معرف'}
                            </p>
                          </td>
                          <td className="py-3 px-3 font-black text-[#061138] tabular-nums">
                            {formatPriceToman(r.rewardAmountToman)}
                          </td>
                          <td className="py-3 px-3 text-slate-600 tabular-nums whitespace-nowrap">
                            {toPersianDigits(r.redeemedAtJalali)}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center justify-end gap-2">
                              <span
                                className={`px-2 py-0.5 rounded-md text-[11px] font-bold whitespace-nowrap ${
                                  isPaid
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-amber-50 text-amber-700'
                                }`}
                              >
                                {isPaid ? 'تسویه‌شده' : 'در انتظار'}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setPayoutTarget(r);
                                  setPayoutNoteInput(r.payoutNote || '');
                                }}
                                className="h-7 px-2.5 rounded-lg border border-slate-200 bg-white text-[11px] font-bold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                              >
                                {isPaid ? 'تغییر وضعیت' : 'ثبت تسویه'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="md:hidden space-y-2.5">
                {filteredRedemptions.map((r) => {
                  const isPaid = (r.payoutStatus || 'PENDING') === 'PAID';
                  return (
                    <div
                      key={r.id}
                      className="rounded-xl bg-white border border-slate-200 p-4 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          dir="ltr"
                          className="font-mono font-black text-xs text-[#061138]"
                        >
                          {r.referralCode}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                            isPaid
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {isPaid ? 'تسویه‌شده' : 'در انتظار'}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-[#061138]">
                        {r.referredBusinessName} · {r.planTitle}
                      </p>
                      <p className="text-[11px] text-slate-600 tabular-nums">
                        معرف: {r.referrerName} · تخفیف:{' '}
                        {formatPriceToman(r.discountAmountToman)} · پرداختی:{' '}
                        {formatPriceToman(r.finalAmountToman)}
                      </p>
                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs tabular-nums">
                        <span className="font-black text-[#061138]">
                          پورسانت: {formatPriceToman(r.rewardAmountToman)}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setPayoutTarget(r);
                            setPayoutNoteInput(r.payoutNote || '');
                          }}
                          className="h-8 px-3 rounded-lg border border-slate-200 font-bold text-slate-700"
                        >
                          {isPaid ? 'تغییر وضعیت' : 'ثبت تسویه'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      ) : null}

      {/* مودال ساخت / ویرایش کد تخفیف اختصاصی */}
      <Modal
        isOpen={isPromoModalOpen}
        onClose={() => setIsPromoModalOpen(false)}
        title={promoForm.id ? 'ویرایش کد تخفیف اختصاصی' : 'ساخت کد تخفیف اختصاصی'}
        size="lg"
      >
        <form onSubmit={handleSavePromo} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                کد تخفیف (انگلیسی و عدد)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  dir="ltr"
                  value={promoForm.code}
                  onChange={(e) =>
                    setPromoForm((prev) => ({
                      ...prev,
                      code: normalizeReferralCodeInput(e.target.value),
                    }))
                  }
                  placeholder="SARA30"
                  className="flex-1 min-w-0 h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-mono font-black text-[#061138] outline-none focus:border-[#0057FF]"
                />
                <button
                  type="button"
                  onClick={() =>
                    setPromoForm((prev) => ({
                      ...prev,
                      code: generateReadablePromoCode('TM'),
                    }))
                  }
                  title="تولید کد تصادفی"
                  className="h-10 px-3 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 inline-flex items-center gap-1 text-xs font-bold cursor-pointer shrink-0"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>تصادفی</span>
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                عنوان / توضیح کمپین
              </label>
              <input
                type="text"
                value={promoForm.title}
                onChange={(e) =>
                  setPromoForm((prev) => ({ ...prev, title: e.target.value }))
                }
                placeholder="مثلاً کمپین سارا رضایی - تابستان"
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs text-[#061138] outline-none focus:border-[#0057FF]"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                نوع تخفیف
              </label>
              <select
                value={promoForm.discountType}
                onChange={(e) =>
                  setPromoForm((prev) => ({
                    ...prev,
                    discountType: e.target.value as PromoDiscountType,
                  }))
                }
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs font-bold text-[#061138] outline-none focus:border-[#0057FF]"
              >
                <option value="PERCENT">درصدی (٪)</option>
                <option value="FIXED">مبلغ ثابت (تومان)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                {promoForm.discountType === 'PERCENT'
                  ? 'درصد تخفیف (۱ تا ۹۵٪)'
                  : 'مبلغ تخفیف (تومان)'}
              </label>
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={promoForm.discountValue}
                onChange={(e) =>
                  setPromoForm((prev) => ({
                    ...prev,
                    discountValue: e.target.value,
                  }))
                }
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-bold text-[#061138] outline-none focus:border-[#0057FF] tabular-nums"
              />
            </div>

            {promoForm.discountType === 'PERCENT' ? (
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700">
                  سقف ریالی تخفیف (اختیاری - تومان)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={promoForm.maxDiscountToman}
                  onChange={(e) =>
                    setPromoForm((prev) => ({
                      ...prev,
                      maxDiscountToman: e.target.value,
                    }))
                  }
                  placeholder="خالی = بدون سقف"
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs text-[#061138] outline-none focus:border-[#0057FF] tabular-nums"
                />
              </div>
            ) : null}

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                سقف کل استفاده (اختیاری)
              </label>
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={promoForm.maxTotalUses}
                onChange={(e) =>
                  setPromoForm((prev) => ({
                    ...prev,
                    maxTotalUses: e.target.value,
                  }))
                }
                placeholder="خالی = نامحدود"
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs text-[#061138] outline-none focus:border-[#0057FF] tabular-nums"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                تاریخ انقضای شمسی (اختیاری)
              </label>
              <input
                type="text"
                dir="ltr"
                value={promoForm.expiresAtJalali}
                onChange={(e) =>
                  setPromoForm((prev) => ({
                    ...prev,
                    expiresAtJalali: e.target.value,
                  }))
                }
                placeholder="1405/12/29"
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs text-[#061138] outline-none focus:border-[#0057FF] tabular-nums"
              />
            </div>
          </div>

          {/* محدودیت پلن‌ها */}
          <div className="space-y-1.5 pt-2 border-t border-slate-100">
            <label className="block text-xs font-bold text-slate-700">
              پلن‌های مجاز (اگر هیچ‌کدام انتخاب نشود، روی همه پلن‌ها فعال است)
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {PLAN_OPTIONS.map((p) => {
                const checked = promoForm.allowedPlanIds.includes(p.id);
                return (
                  <label
                    key={p.id}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer select-none ${
                      checked
                        ? 'border-[#0057FF] bg-[#EFF4FF] text-[#0057FF]'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleAllowedPlan(p.id)}
                      className="accent-[#0057FF]"
                    />
                    <span>{p.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* تخصیص به فرد / بازاریاب و پورسانت */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                نام مالک کد / بازاریاب
              </label>
              <input
                type="text"
                value={promoForm.assignedOwnerName}
                onChange={(e) =>
                  setPromoForm((prev) => ({
                    ...prev,
                    assignedOwnerName: e.target.value,
                  }))
                }
                placeholder="مثلاً سارا رضایی"
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs text-[#061138] outline-none focus:border-[#0057FF]"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                موبایل مالک کد
              </label>
              <input
                type="text"
                dir="ltr"
                value={promoForm.assignedOwnerPhone}
                onChange={(e) =>
                  setPromoForm((prev) => ({
                    ...prev,
                    assignedOwnerPhone: e.target.value,
                  }))
                }
                placeholder="0912..."
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs font-mono text-[#061138] outline-none focus:border-[#0057FF]"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                نوع مالک
              </label>
              <select
                value={promoForm.assignedEntityType}
                onChange={(e) =>
                  setPromoForm((prev) => ({
                    ...prev,
                    assignedEntityType: e.target.value as ReferralOwnerType,
                  }))
                }
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs font-bold text-[#061138] outline-none focus:border-[#0057FF]"
              >
                <option value="MARKETER">بازاریاب / همکار فروش</option>
                <option value="BUSINESS">کسب‌وکار همکار</option>
                <option value="CUSTOMER">کاربر / مشتری</option>
                <option value="CUSTOM">کمپین اختصاصی</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                نوع پورسانت بازاریاب
              </label>
              <select
                value={promoForm.commissionType}
                onChange={(e) =>
                  setPromoForm((prev) => ({
                    ...prev,
                    commissionType: e.target.value as PromoCommissionType,
                  }))
                }
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs font-bold text-[#061138] outline-none focus:border-[#0057FF]"
              >
                <option value="NONE">بدون پورسانت</option>
                <option value="FIXED">مبلغ ثابت (تومان)</option>
                <option value="PERCENT">درصدی از مبلغ پرداختی (٪)</option>
              </select>
            </div>

            {promoForm.commissionType !== 'NONE' ? (
              <div className="space-y-1 sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700">
                  {promoForm.commissionType === 'FIXED'
                    ? 'مبلغ پورسانت بابت هر خرید (تومان)'
                    : 'درصد پورسانت از مبلغ نهایی پرداختی (٪)'}
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={promoForm.commissionValue}
                  onChange={(e) =>
                    setPromoForm((prev) => ({
                      ...prev,
                      commissionValue: e.target.value,
                    }))
                  }
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-bold text-[#061138] outline-none focus:border-[#0057FF] tabular-nums"
                />
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={promoForm.oncePerBusiness}
                onChange={(e) =>
                  setPromoForm((prev) => ({
                    ...prev,
                    oncePerBusiness: e.target.checked,
                  }))
                }
                className="accent-[#0057FF]"
              />
              <span className="font-bold text-slate-700">
                حداکثر یک‌بار استفاده برای هر کسب‌وکار
              </span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={promoForm.isActive}
                onChange={(e) =>
                  setPromoForm((prev) => ({
                    ...prev,
                    isActive: e.target.checked,
                  }))
                }
                className="accent-[#0057FF]"
              />
              <span className="font-bold text-slate-700">کد فعال باشد</span>
            </label>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold text-slate-700">
              یادداشت داخلی (اختیاری)
            </label>
            <input
              type="text"
              value={promoForm.notes}
              onChange={(e) =>
                setPromoForm((prev) => ({ ...prev, notes: e.target.value }))
              }
              placeholder="توضیح هماهنگی یا نحوه تسویه با بازاریاب"
              className="w-full h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs text-[#061138] outline-none focus:border-[#0057FF]"
            />
          </div>

          {modalPreview ? (
            <div className="rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-[11px] text-slate-600 tabular-nums leading-5">
              نمونه محاسبه روی <strong>{modalPreview.planName}</strong> (
              {formatPriceToman(modalPreview.basePrice)}): تخفیف{' '}
              <strong className="text-emerald-700">
                {formatPriceToman(modalPreview.discountAmt)}
              </strong>{' '}
              · پرداختی خریدار{' '}
              <strong className="text-[#061138]">
                {formatPriceToman(modalPreview.finalPaid)}
              </strong>
              {modalPreview.commissionAmt > 0
                ? ` · پورسانت مالک کد ${formatPriceToman(modalPreview.commissionAmt)}`
                : ''}
            </div>
          ) : null}

          {promoFormError ? (
            <p
              role="alert"
              className="text-xs font-bold text-rose-600 flex items-center gap-1.5"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{promoFormError}</span>
            </p>
          ) : null}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsPromoModalOpen(false)}
            >
              انصراف
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={isSavingPromo}
            >
              {isSavingPromo ? 'در حال ذخیره...' : 'ذخیره کد تخفیف'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* مودال تایید حذف / غیرفعال‌سازی */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="حذف یا غیرفعال‌سازی کد تخفیف"
        size="md"
      >
        {deleteTarget ? (
          <div className="space-y-4 text-xs text-slate-600 leading-6">
            <p>
              آیا از حذف کد{' '}
              <span dir="ltr" className="font-mono font-black text-[#061138]">
                {deleteTarget.code}
              </span>{' '}
              مطمئن هستید؟ در صورتی که قبلاً استفاده شده باشد، برای حفظ سابقه
              مالی به‌صورت خودکار غیرفعال می‌شود.
            </p>
            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => setDeleteTarget(null)}
              >
                انصراف
              </Button>
              <Button
                type="button"
                variant="primary"
                size="md"
                className="!bg-rose-600 hover:!bg-rose-700"
                disabled={isDeleting}
                onClick={() => void handleConfirmDelete()}
              >
                {isDeleting ? 'در حال انجام...' : 'تایید'}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* مودال ثبت تسویه پورسانت */}
      <Modal
        isOpen={Boolean(payoutTarget)}
        onClose={() => setPayoutTarget(null)}
        title="تغییر وضعیت تسویه پورسانت"
        size="md"
      >
        {payoutTarget ? (
          <div className="space-y-4 text-xs text-slate-600">
            <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2.5 space-y-1 tabular-nums">
              <p className="font-bold text-[#061138]">
                {payoutTarget.referrerName} ·{' '}
                <span dir="ltr" className="font-mono">
                  {payoutTarget.referralCode}
                </span>
              </p>
              <p>
                مبلغ پورسانت:{' '}
                <strong className="text-[#061138]">
                  {formatPriceToman(payoutTarget.rewardAmountToman)}
                </strong>
              </p>
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                شماره پیگیری / یادداشت تسویه (اختیاری)
              </label>
              <input
                type="text"
                value={payoutNoteInput}
                onChange={(e) => setPayoutNoteInput(e.target.value)}
                placeholder="مثلاً واریز کارت‌به‌کارت شماره پیگیری ۴۸۲۹۱"
                className="w-full h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs text-[#061138] outline-none focus:border-[#0057FF]"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPayoutTarget(null)}
              >
                انصراف
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={isUpdatingPayout}
                onClick={() => void handleConfirmPayout()}
              >
                {isUpdatingPayout
                  ? 'در حال ثبت...'
                  : (payoutTarget.payoutStatus || 'PENDING') === 'PAID'
                    ? 'برگشت به در انتظار تسویه'
                    : 'تایید و ثبت تسویه‌شده'}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
};
