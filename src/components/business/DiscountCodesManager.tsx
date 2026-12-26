import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarClock,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Gift,
  Instagram,
  Layers,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Tag,
  Trash2,
} from 'lucide-react';
import {
  AppointmentItem,
  DiscountCodeItem,
  DiscountCodeType,
  ServiceItem,
} from '../../types';
import {
  DISCOUNT_QUICK_PRESETS,
  DiscountQuickPreset,
  DiscountQuickPresetId,
  PERSIAN_WEEKDAY_LABELS,
  computeDiscountFinancialSummary,
  formatHappyHoursSummaryPersian,
  formatRemainingTimePersian,
  generateSuggestedDiscountCode,
  getDiscountCodeRuntimeStatus,
  hasNonEnglishDiscountCodeChars,
  normalizeDiscountCode,
} from '../../utils/discountCodeLogic';
import {
  formatNumericInputWithCommas,
  formatPriceToman as formatToman,
  parseNumericInput,
  toEnglishDigitsClient,
  toPersianDigits,
} from '../../utils/formatters';

interface DiscountCodesManagerProps {
  businessId: string;
  businessName: string;
  services: ServiceItem[];
  discountCodes: DiscountCodeItem[];
  appointments: AppointmentItem[];
  initialPresetId?: DiscountQuickPresetId | null;
  onCreateCode: (
    input: Omit<
      DiscountCodeItem,
      'id' | 'usedCount' | 'createdAtMs' | 'createdAtJalali'
    >
  ) => Promise<{ ok: boolean; item?: DiscountCodeItem; error?: string }>;
  onUpdateCode: (
    id: string,
    patch: Partial<DiscountCodeItem>
  ) => Promise<boolean>;
  onDeleteCode: (id: string) => Promise<boolean>;
  onSendCodeViaSms?: (
    code: DiscountCodeItem,
    options?: { targetInactive?: boolean }
  ) => void;
}

type DurationOption = 24 | 48 | 168 | 720 | 'UNLIMITED' | 'CUSTOM';

const DURATION_OPTIONS: Array<{ label: string; value: DurationOption }> = [
  { label: '۲۴ ساعت', value: 24 },
  { label: '۴۸ ساعت', value: 48 },
  { label: '۷ روز', value: 168 },
  { label: '۳۰ روز', value: 720 },
  { label: 'نامحدود', value: 'UNLIMITED' },
  { label: 'دلخواه', value: 'CUSTOM' },
];

const CAMPAIGN_SOURCE_CHIPS = [
  'ساعات خلوت',
  'بازگشت مشتریان',
  'اینستاگرام',
  'معرفی دوستان',
  'خدمت جدید',
] as const;

const HOUR_OPTIONS = Array.from({ length: 17 }, (_, i) => i + 7); // 7 to 23

function toLocalDateTimeInputValue(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const DiscountCodesManager: React.FC<DiscountCodesManagerProps> = ({
  businessId,
  businessName,
  services,
  discountCodes,
  appointments,
  initialPresetId,
  onCreateCode,
  onUpdateCode,
  onDeleteCode,
  onSendCodeViaSms,
}) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>(
    'ALL'
  );
  const [nonEnglishCodeHint, setNonEnglishCodeHint] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [activePresetId, setActivePresetId] =
    useState<DiscountQuickPresetId | null>(null);

  // آکاردئون‌های جمع‌وجور برای خلوت ماندن فرم
  const [showStats, setShowStats] = useState(false);
  const [showPresets, setShowPresets] = useState(Boolean(initialPresetId));
  const [showServiceScope, setShowServiceScope] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const formRef = useRef<HTMLFormElement | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);

  // فیلدهای اصلی (همیشه در دسترس و جمع‌وجور)
  const [codeInput, setCodeInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [discountType, setDiscountType] = useState<DiscountCodeType>('PERCENT');
  const [valueInput, setValueInput] = useState('15');
  const [appliesToAllServices, setAppliesToAllServices] = useState(true);
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [durationOption, setDurationOption] = useState<DurationOption>(168);
  const [customExpiresAtStr, setCustomExpiresAtStr] = useState<string>(() =>
    toLocalDateTimeInputValue(Date.now() + 7 * 24 * 60 * 60 * 1000)
  );

  // تنظیمات پیشرفته داخل آکاردئون
  const [maxDiscountInput, setMaxDiscountInput] = useState('');
  const [minOrderInput, setMinOrderInput] = useState('');
  const [maxTotalUsesInput, setMaxTotalUsesInput] = useState('');
  const [firstVisitOnly, setFirstVisitOnly] = useState(false);
  const [enableHappyHours, setEnableHappyHours] = useState(false);
  const [validWeekdays, setValidWeekdays] = useState<number[]>([0, 1, 2, 3]);
  const [validStartHour, setValidStartHour] = useState<number>(9);
  const [validEndHour, setValidEndHour] = useState<number>(14);
  const [campaignSource, setCampaignSource] = useState<string>('');

  // به‌روزرسانی خودکار وضعیت انقضای کدها هر ۳۰ ثانیه
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const applyQuickPreset = (preset: DiscountQuickPreset) => {
    setActivePresetId(preset.id);
    setFormError(null);
    setCodeInput(
      generateSuggestedDiscountCode(preset.codePrefix, preset.discountValue)
    );
    setTitleInput(preset.defaultTitle);
    setDiscountType(preset.discountType);
    setValueInput(
      preset.discountType === 'FIXED'
        ? formatNumericInputWithCommas(preset.discountValue)
        : String(preset.discountValue)
    );
    setAppliesToAllServices(preset.applyToAllServices);
    if (!preset.applyToAllServices) {
      setShowServiceScope(true);
      if (services.length > 0 && selectedServiceIds.length === 0) {
        setSelectedServiceIds([services[0].id]);
      }
    } else {
      setShowServiceScope(false);
    }

    if (preset.durationHours === null) {
      setDurationOption('UNLIMITED');
    } else if (
      preset.durationHours === 24 ||
      preset.durationHours === 48 ||
      preset.durationHours === 168 ||
      preset.durationHours === 720
    ) {
      setDurationOption(preset.durationHours);
      setCustomExpiresAtStr(
        toLocalDateTimeInputValue(Date.now() + preset.durationHours * 3600 * 1000)
      );
    } else {
      setDurationOption('CUSTOM');
      setCustomExpiresAtStr(
        toLocalDateTimeInputValue(Date.now() + preset.durationHours * 3600 * 1000)
      );
    }
    setMinOrderInput(preset.minOrderToman ? String(preset.minOrderToman) : '');
    setMaxDiscountInput(
      preset.maxDiscountToman ? String(preset.maxDiscountToman) : ''
    );
    setFirstVisitOnly(preset.firstVisitOnly);
    setCampaignSource(preset.campaignSource);

    if (preset.validWeekdays?.length || preset.validStartHour !== undefined) {
      setEnableHappyHours(true);
      setValidWeekdays(preset.validWeekdays || [0, 1, 2, 3]);
      setValidStartHour(preset.validStartHour ?? 9);
      setValidEndHour(preset.validEndHour ?? 14);
    } else {
      setEnableHappyHours(false);
    }
  };

  useEffect(() => {
    if (!initialPresetId) return;
    const found = DISCOUNT_QUICK_PRESETS.find((p) => p.id === initialPresetId);
    if (found) {
      applyQuickPreset(found);
    }
  }, [initialPresetId, businessId]);

  const businessCodes = useMemo(
    () =>
      discountCodes
        .filter((c) => c.businessId === businessId)
        .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)),
    [discountCodes, businessId]
  );

  const financialSummary = useMemo(
    () =>
      computeDiscountFinancialSummary({
        businessId,
        appointments,
        discountCodes: businessCodes,
        nowMs,
      }),
    [businessId, appointments, businessCodes, nowMs]
  );

  const perCodePerfMap = useMemo(() => {
    const map = new Map<
      string,
      { usedCount: number; discountGrantedToman: number; netRevenueToman: number }
    >();
    for (const item of financialSummary.perCodeBreakdown) {
      map.set(normalizeDiscountCode(item.code), {
        usedCount: item.usedCount,
        discountGrantedToman: item.discountGrantedToman,
        netRevenueToman: item.netRevenueToman,
      });
    }
    return map;
  }, [financialSummary.perCodeBreakdown]);

  const stats = useMemo(() => {
    let activeCount = 0;
    let totalRedemptions = 0;
    for (const item of businessCodes) {
      totalRedemptions += Math.max(0, item.usedCount || 0);
      if (getDiscountCodeRuntimeStatus(item, nowMs).status === 'ACTIVE') {
        activeCount += 1;
      }
    }
    return { activeCount, totalRedemptions };
  }, [businessCodes, nowMs]);

  const filteredCodes = useMemo(() => {
    return businessCodes.filter((item) => {
      const runtime = getDiscountCodeRuntimeStatus(item, nowMs).status;
      if (statusFilter === 'ACTIVE') return runtime === 'ACTIVE';
      if (statusFilter === 'INACTIVE') return runtime !== 'ACTIVE';
      return true;
    });
  }, [businessCodes, nowMs, statusFilter]);

  const serviceTitleMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const srv of services) {
      map.set(srv.id, srv.title);
    }
    return map;
  }, [services]);

  const handleGenerateCode = () => {
    const prefix = discountType === 'PERCENT' ? 'OFF' : 'GIFT';
    const numericVal = Math.round(parseNumericInput(valueInput));
    setCodeInput(
      generateSuggestedDiscountCode(
        prefix,
        discountType === 'PERCENT' ? numericVal : undefined
      )
    );
    setFormError(null);
  };

  const toggleServiceSelection = (serviceId: string) => {
    setSelectedServiceIds((prev) =>
      prev.includes(serviceId)
        ? prev.filter((id) => id !== serviceId)
        : [...prev, serviceId]
    );
  };

  const toggleWeekday = (dayIdx: number) => {
    setValidWeekdays((prev) =>
      prev.includes(dayIdx)
        ? prev.filter((d) => d !== dayIdx)
        : [...prev, dayIdx].sort((a, b) => a - b)
    );
  };

  const handleSelectDuration = (val: DurationOption) => {
    setDurationOption(val);
    if (typeof val === 'number') {
      setCustomExpiresAtStr(
        toLocalDateTimeInputValue(Date.now() + val * 60 * 60 * 1000)
      );
    }
  };

  const activeAdvancedTags = useMemo(() => {
    const tags: string[] = [];
    if (enableHappyHours) {
      const summary = formatHappyHoursSummaryPersian({
        validWeekdays,
        validStartHour,
        validEndHour,
      });
      if (summary) tags.push(summary);
    }
    if (firstVisitOnly) tags.push('اولین مراجعه');
    if (campaignSource.trim()) tags.push(campaignSource.trim());
    const minVal = Math.round(Number(minOrderInput.replace(/[^\d]/g, '')) || 0);
    if (minVal > 0) tags.push(`حداقل ${formatToman(minVal)}`);
    const maxUses = Math.round(
      Number(maxTotalUsesInput.replace(/[^\d]/g, '')) || 0
    );
    if (maxUses > 0) tags.push(`سقف ${toPersianDigits(maxUses)} نفر`);
    const maxDisc = Math.round(
      Number(maxDiscountInput.replace(/[^\d]/g, '')) || 0
    );
    if (discountType === 'PERCENT' && maxDisc > 0) {
      tags.push(`سقف ${formatToman(maxDisc)}`);
    }
    return tags;
  }, [
    enableHappyHours,
    validWeekdays,
    validStartHour,
    validEndHour,
    firstVisitOnly,
    campaignSource,
    minOrderInput,
    maxTotalUsesInput,
    maxDiscountInput,
    discountType,
  ]);

  const plainSummaryText = useMemo(() => {
    const cleanCode = normalizeDiscountCode(codeInput) || 'کد شما';
    const numericVal = Math.round(parseNumericInput(valueInput));
    const amountText =
      numericVal > 0
        ? discountType === 'PERCENT'
          ? `${toPersianDigits(numericVal)}٪`
          : formatToman(numericVal)
        : '—';
    const scopeText = appliesToAllServices
      ? 'همه خدمات'
      : selectedServiceIds.length > 0
        ? `${toPersianDigits(selectedServiceIds.length)} خدمت`
        : 'خدمات انتخابی';
    const durationText =
      durationOption === 'UNLIMITED'
        ? 'بدون محدودیت زمان'
        : durationOption === 'CUSTOM'
          ? 'تا تاریخ دلخواه'
          : durationOption === 24
            ? '۲۴ ساعته'
            : durationOption === 48
              ? '۴۸ ساعته'
              : durationOption === 168
                ? '۷ روزه'
                : '۳۰ روزه';

    const hh = enableHappyHours
      ? formatHappyHoursSummaryPersian({
          validWeekdays,
          validStartHour,
          validEndHour,
        })
      : null;

    return `${cleanCode} · ${amountText} روی ${scopeText} · ${durationText}${
      hh ? ` · ${hh}` : ''
    }${firstVisitOnly ? ' · اولین مراجعه' : ''}`;
  }, [
    codeInput,
    valueInput,
    discountType,
    appliesToAllServices,
    selectedServiceIds.length,
    durationOption,
    enableHappyHours,
    validWeekdays,
    validStartHour,
    validEndHour,
    firstVisitOnly,
  ]);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const normalizedCode = normalizeDiscountCode(codeInput);
    const numericVal = Math.round(parseNumericInput(valueInput));
    const maxDiscountVal = Math.round(
      Number(maxDiscountInput.replace(/[^\d]/g, '')) || 0
    );
    const minOrderVal = Math.round(
      Number(minOrderInput.replace(/[^\d]/g, '')) || 0
    );
    const maxUsesVal = Math.round(
      Number(maxTotalUsesInput.replace(/[^\d]/g, '')) || 0
    );

    if (normalizedCode.length < 3) {
      setFormError(
        'لطفاً یک کد حداقل ۳ کاراکتری وارد کنید یا روی «ساخت خودکار» بزنید.'
      );
      return;
    }
    if (numericVal <= 0) {
      setFormError('لطفاً مقدار تخفیف معتبر وارد کنید.');
      return;
    }
    if (discountType === 'PERCENT' && numericVal > 95) {
      setFormError('درصد تخفیف باید بین ۱ تا ۹۵٪ باشد.');
      return;
    }
    if (!appliesToAllServices && selectedServiceIds.length === 0) {
      setShowServiceScope(true);
      setFormError('حداقل یک خدمت را انتخاب کنید یا گزینه «همه خدمات» را بزنید.');
      return;
    }
    if (enableHappyHours) {
      if (validWeekdays.length === 0) {
        setShowAdvanced(true);
        setFormError('برای ساعات خلوت حداقل یک روز هفته انتخاب کنید.');
        return;
      }
      if (validEndHour <= validStartHour) {
        setShowAdvanced(true);
        setFormError('ساعت پایان باید بزرگ‌تر از ساعت شروع باشد.');
        return;
      }
    }

    const isTimeLimited = durationOption !== 'UNLIMITED';
    let expiresAtMs: number | undefined;
    if (isTimeLimited) {
      if (typeof durationOption === 'number') {
        expiresAtMs = Date.now() + durationOption * 60 * 60 * 1000;
      } else {
        const parsed = new Date(customExpiresAtStr).getTime();
        if (!Number.isFinite(parsed) || parsed <= Date.now()) {
          setFormError('تاریخ و ساعت پایان کد تخفیف باید در آینده باشد.');
          return;
        }
        expiresAtMs = parsed;
      }
    }

    setIsSubmitting(true);
    try {
      const res = await onCreateCode({
        businessId,
        code: normalizedCode,
        title:
          titleInput.trim() ||
          (discountType === 'PERCENT'
            ? `تخفیف ${toPersianDigits(numericVal)}٪ خدمات`
            : `تخفیف ${formatToman(numericVal)}`),
        discountType,
        discountValue: numericVal,
        maxDiscountToman:
          discountType === 'PERCENT' && maxDiscountVal > 0
            ? maxDiscountVal
            : undefined,
        minOrderToman: minOrderVal > 0 ? minOrderVal : undefined,
        applyToAllServices: appliesToAllServices,
        applicableServiceIds: appliesToAllServices ? [] : selectedServiceIds,
        isTimeLimited,
        expiresAtMs,
        maxTotalUses: maxUsesVal > 0 ? maxUsesVal : undefined,
        firstVisitOnly,
        validWeekdays: enableHappyHours ? validWeekdays : undefined,
        validStartHour: enableHappyHours ? validStartHour : undefined,
        validEndHour: enableHappyHours ? validEndHour : undefined,
        campaignSource: campaignSource.trim() || undefined,
        isActive: true,
      });
      if (!res.ok) {
        setFormError(res.error || 'خطا در ثبت کد تخفیف.');
        return;
      }
      setCodeInput('');
      setTitleInput('');
      setMaxDiscountInput('');
      setMinOrderInput('');
      setMaxTotalUsesInput('');
      setFirstVisitOnly(false);
      setEnableHappyHours(false);
      setCampaignSource('');
      setActivePresetId(null);
      setShowAdvanced(false);
      setShowServiceScope(false);
      setSelectedServiceIds([]);
      setAppliesToAllServices(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyCode = async (item: DiscountCodeItem) => {
    try {
      await navigator.clipboard.writeText(item.code);
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    }
  };

  const handleExtendSevenDays = async (item: DiscountCodeItem) => {
    await onUpdateCode(item.id, {
      isActive: true,
      isTimeLimited: true,
      expiresAtMs: Date.now() + 7 * 24 * 60 * 60 * 1000,
    });
  };

  const getPresetIcon = (id: DiscountQuickPresetId) => {
    if (id === 'happy_hour') return CalendarClock;
    if (id === 'winback') return RotateCcw;
    if (id === 'instagram') return Instagram;
    return Gift;
  };

  const totalDiscountBookings = Math.max(
    stats.totalRedemptions,
    financialSummary.discountedBookingsCount
  );

  return (
    <div
      dir="rtl"
      className="space-y-4"
      data-testid="discount-codes-manager"
    >
      {/* فرم ساده و کاربردی ساخت کد تخفیف */}
      <form
        ref={formRef}
        onSubmit={handleCreateSubmit}
        className="rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-5 space-y-4"
        data-testid="create-discount-code-form"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold text-[#061138] truncate">
            ساخت کد تخفیف جدید
          </h2>
          <button
            type="button"
            onClick={() => setShowPresets((v) => !v)}
            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0057FF] hover:underline cursor-pointer shrink-0"
          >
            <span>{showPresets ? 'بستن قالب‌های آماده' : 'قالب آماده (۱ کلیک)'}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-200 ${
                showPresets ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>

        {/* قالب‌های آماده ۱-کلیکی (جمع‌شونده) */}
        {showPresets ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-0.5">
            {DISCOUNT_QUICK_PRESETS.map((preset) => {
              const Icon = getPresetIcon(preset.id);
              const isSelected = activePresetId === preset.id;
              const compactLabel =
                preset.id === 'instagram'
                  ? 'اینستاگرام'
                  : preset.id === 'new_service'
                    ? 'خدمت جدید'
                    : preset.shortLabel;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    applyQuickPreset(preset);
                    titleInputRef.current?.focus();
                  }}
                  data-testid={`discount-preset-${preset.id}`}
                  className={`rounded-xl border px-2.5 py-2 transition-all cursor-pointer flex items-center justify-between gap-1 text-right ${
                    isSelected
                      ? 'border-[#0057FF] bg-[#EFF6FF] text-[#0057FF]'
                      : 'border-[#E2E8F0] bg-[#FAFBFD] text-[#334155] hover:border-[#0057FF]/50 hover:bg-white'
                  }`}
                >
                  <span className="inline-flex items-center gap-1 min-w-0">
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="text-[11px] font-extrabold whitespace-nowrap">
                      {compactLabel}
                    </span>
                  </span>
                  <span className="text-[11px] font-black text-[#0057FF] shrink-0 tabular-nums">
                    {toPersianDigits(preset.discountValue)}٪
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}

        {/* ردیف ۱: کد تخفیف + عنوان */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-[#475569] mb-1">
              کد تخفیف (انگلیسی یا عدد) *
            </label>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                dir="ltr"
                value={codeInput}
                onChange={(e) => {
                  const rawVal = e.target.value;
                  if (hasNonEnglishDiscountCodeChars(rawVal)) {
                    setNonEnglishCodeHint(
                      'کد تخفیف فقط باید با حروف انگلیسی (A-Z) و اعداد نوشته شود؛ حروف فارسی پذیرفته نمی‌شوند.'
                    );
                  } else {
                    setNonEnglishCodeHint('');
                  }
                  setCodeInput(normalizeDiscountCode(rawVal));
                }}
                placeholder="مثلاً LASER20"
                maxLength={32}
                data-testid="discount-code-input"
                className="min-w-0 flex-1 w-full rounded-xl border border-stone-300 bg-stone-50/60 px-3 py-2 text-xs sm:text-sm font-mono font-bold tracking-wider text-stone-900 focus:border-rose-500 focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  setNonEnglishCodeHint('');
                  handleGenerateCode();
                }}
                data-testid="discount-code-generate-btn"
                className="shrink-0 whitespace-nowrap rounded-xl border border-stone-300 bg-white px-2.5 py-2 text-[11px] font-bold text-stone-700 hover:bg-stone-50 transition-colors flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                خودکار
              </button>
            </div>
            {nonEnglishCodeHint ? (
              <p
                role="alert"
                data-testid="discount-code-persian-error"
                className="mt-1 text-[11px] font-bold text-rose-600"
              >
                {nonEnglishCodeHint}
              </p>
            ) : null}
          </div>

          <div>
            <label className="block text-[11px] font-bold text-stone-600 mb-1">
              متن / عنوان کد تخفیف (قابل ویرایش)
            </label>
            <input
              ref={titleInputRef}
              type="text"
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              placeholder="مثلاً تخفیف ویژه خدمات لیزر یا رنگ مو"
              maxLength={120}
              data-testid="discount-title-input"
              className="w-full rounded-xl border border-stone-300 bg-stone-50/60 px-3 py-2 text-xs sm:text-sm text-stone-900 focus:border-rose-500 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* ردیف ۲: مقدار تخفیف + مدت اعتبار */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-5">
            <label className="block text-[11px] font-bold text-stone-600 mb-1">
              {discountType === 'PERCENT'
                ? 'مقدار تخفیف (۱ تا ۹۵ درصد) *'
                : 'مبلغ تخفیف (تومان) *'}
            </label>
            <div className="flex items-center gap-1.5">
              <div className="inline-flex shrink-0 rounded-xl bg-stone-100 p-0.5 border border-stone-200">
                <button
                  type="button"
                  onClick={() => {
                    setDiscountType('PERCENT');
                    setValueInput((prev) => {
                      const n = parseNumericInput(prev);
                      return n > 0 ? String(n) : '';
                    });
                  }}
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold transition-all cursor-pointer ${
                    discountType === 'PERCENT'
                      ? 'bg-white text-rose-700 shadow-2xs'
                      : 'text-stone-600'
                  }`}
                >
                  درصد ٪
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDiscountType('FIXED');
                    setValueInput((prev) => formatNumericInputWithCommas(prev));
                  }}
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold transition-all cursor-pointer ${
                    discountType === 'FIXED'
                      ? 'bg-white text-rose-700 shadow-2xs'
                      : 'text-stone-600'
                  }`}
                >
                  تومان
                </button>
              </div>
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={valueInput}
                onChange={(e) =>
                  setValueInput(
                    discountType === 'FIXED'
                      ? formatNumericInputWithCommas(e.target.value)
                      : toEnglishDigitsClient(e.target.value).replace(/[^\d]/g, '')
                  )
                }
                placeholder={discountType === 'PERCENT' ? '20' : '150,000'}
                data-testid="discount-value-input"
                className="min-w-0 flex-1 w-full rounded-xl border border-stone-300 bg-stone-50/60 px-3 py-2 text-xs sm:text-sm font-bold tabular-nums text-stone-900 focus:border-rose-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="sm:col-span-7">
            <label className="block text-[11px] font-bold text-[#475569] mb-1">
              مدت اعتبار
            </label>
            <div className="flex flex-wrap gap-1.5">
              {DURATION_OPTIONS.map((opt) => (
                <button
                  key={String(opt.value)}
                  type="button"
                  onClick={() => handleSelectDuration(opt.value)}
                  data-testid={`discount-duration-${String(opt.value)}`}
                  className={`rounded-xl px-2.5 py-1.5 text-[11px] font-bold border transition-colors cursor-pointer ${
                    durationOption === opt.value
                      ? 'border-[#0057FF] bg-[#0057FF] text-white'
                      : 'border-[#E2E8F0] bg-[#FAFBFD] text-[#334155] hover:bg-[#EFF6FF]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {durationOption === 'CUSTOM' && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-stone-50 border border-stone-200 px-3 py-2">
            <label className="text-[11px] font-bold text-stone-600">
              زمان دقیق پایان اعتبار:
            </label>
            <input
              type="datetime-local"
              dir="ltr"
              value={customExpiresAtStr}
              onChange={(e) => setCustomExpiresAtStr(e.target.value)}
              className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-mono text-stone-900 focus:border-rose-500 focus:outline-none"
            />
          </div>
        )}

        {/* آکاردئون‌های جمع‌وجور (دامنه خدمات + شرایط هوشمند) */}
        <div className="space-y-2">
          {/* آکاردئون ۱: دامنه خدمات */}
          <div className="rounded-xl border border-stone-200 bg-stone-50/40 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowServiceScope((v) => !v)}
              data-testid="discount-services-accordion-toggle"
              className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-right hover:bg-stone-50 transition-colors cursor-pointer"
            >
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <Layers className="w-3.5 h-3.5 text-stone-500 shrink-0" />
                <span className="text-xs font-extrabold text-stone-800">
                  خدمات مشمول تخفیف
                </span>
                <span className="rounded-md bg-white border border-stone-200 px-2 py-0.5 text-[10px] font-bold text-stone-700">
                  {appliesToAllServices
                    ? 'همه خدمات مجموعه'
                    : `${toPersianDigits(selectedServiceIds.length)} خدمت انتخابی`}
                </span>
              </div>
              {showServiceScope ? (
                <ChevronUp className="w-4 h-4 text-stone-500 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-stone-500 shrink-0" />
              )}
            </button>

            {showServiceScope && (
              <div className="border-t border-stone-200/80 p-3 space-y-2.5 bg-white">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAppliesToAllServices(true)}
                    data-testid="discount-scope-all"
                    className={`rounded-lg px-3 py-1.5 text-[11px] font-bold border transition-colors cursor-pointer ${
                      appliesToAllServices
                        ? 'border-stone-900 bg-stone-900 text-white'
                        : 'border-stone-200 bg-stone-50 text-stone-600'
                    }`}
                  >
                    همه خدمات
                  </button>
                  <button
                    type="button"
                    onClick={() => setAppliesToAllServices(false)}
                    data-testid="discount-scope-selected"
                    className={`rounded-lg px-3 py-1.5 text-[11px] font-bold border transition-colors cursor-pointer ${
                      !appliesToAllServices
                        ? 'border-stone-900 bg-stone-900 text-white'
                        : 'border-stone-200 bg-stone-50 text-stone-600'
                    }`}
                  >
                    فقط خدمات انتخابی ({toPersianDigits(selectedServiceIds.length)})
                  </button>
                </div>

                {!appliesToAllServices && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-48 overflow-y-auto">
                    {services.length === 0 ? (
                      <p className="text-xs text-stone-500 col-span-full py-1">
                        هنوز خدمتی ثبت نشده است.
                      </p>
                    ) : (
                      services.map((srv) => {
                        const checked = selectedServiceIds.includes(srv.id);
                        return (
                          <label
                            key={srv.id}
                            className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 cursor-pointer transition-colors ${
                              checked
                                ? 'border-rose-500 bg-rose-50/60'
                                : 'border-stone-200 bg-stone-50/40 hover:border-stone-300'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleServiceSelection(srv.id)}
                                className="h-3.5 w-3.5 rounded border-stone-300 text-rose-600 focus:ring-rose-500"
                              />
                              <span className="text-[11px] font-bold text-stone-800 truncate">
                                {srv.title}
                              </span>
                            </div>
                            <span className="text-[10px] font-medium text-stone-500 shrink-0">
                              {formatToman(srv.priceToman)}
                            </span>
                          </label>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* آکاردئون ۲: شرایط هوشمند و پیشرفته */}
          <div className="rounded-xl border border-stone-200 bg-stone-50/40 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              data-testid="discount-advanced-toggle"
              className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-right hover:bg-stone-50 transition-colors cursor-pointer"
            >
              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                <SlidersHorizontal className="w-3.5 h-3.5 text-stone-500 shrink-0" />
                <span className="text-xs font-extrabold text-stone-800">
                  شرایط هوشمند (اختیاری)
                </span>
                {activeAdvancedTags.length === 0 ? (
                  <span className="text-[11px] text-stone-400">
                    ساعات خلوت، کانال، سقف استفاده
                  </span>
                ) : (
                  activeAdvancedTags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-md bg-rose-50 border border-rose-200 px-1.5 py-0.5 text-[10px] font-bold text-rose-700"
                    >
                      {tag}
                    </span>
                  ))
                )}
              </div>
              {showAdvanced ? (
                <ChevronUp className="w-4 h-4 text-stone-500 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-stone-500 shrink-0" />
              )}
            </button>

            {showAdvanced && (
              <div className="border-t border-stone-200/80 p-3.5 space-y-4 bg-white">
                {/* ساعات خلوت وسط هفته */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <CalendarClock className="w-3.5 h-3.5 text-[#0057FF]" />
                      <span className="text-xs font-extrabold text-[#061138]">
                        محدودیت روز و ساعات خلوت
                      </span>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={enableHappyHours}
                      onClick={() => setEnableHappyHours((v) => !v)}
                      data-testid="discount-happy-hours-toggle"
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                        enableHappyHours ? 'bg-[#0057FF]' : 'bg-stone-300'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                          enableHappyHours ? '-translate-x-5' : '-translate-x-0.5'
                        }`}
                      />
                    </button>
                  </div>

                  {enableHappyHours && (
                    <div className="rounded-xl bg-stone-50 border border-stone-200 p-3 space-y-2.5">
                      <div className="flex flex-wrap gap-1.5">
                        {PERSIAN_WEEKDAY_LABELS.map((dayName, idx) => {
                          const active = validWeekdays.includes(idx);
                          return (
                            <button
                              key={dayName}
                              type="button"
                              onClick={() => toggleWeekday(idx)}
                              className={`rounded-lg px-2 py-1 text-[11px] font-bold border transition-colors cursor-pointer ${
                                active
                                  ? 'border-rose-600 bg-rose-600 text-white'
                                  : 'border-stone-200 bg-white text-stone-600'
                              }`}
                            >
                              {dayName}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-bold text-stone-600">
                          بازه ساعت نوبت:
                        </span>
                        <select
                          value={validStartHour}
                          onChange={(e) =>
                            setValidStartHour(Number(e.target.value))
                          }
                          className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-bold text-stone-900"
                        >
                          {HOUR_OPTIONS.map((h) => (
                            <option key={h} value={h}>
                              از {toPersianDigits(h)}:۰۰
                            </option>
                          ))}
                        </select>
                        <select
                          value={validEndHour}
                          onChange={(e) => setValidEndHour(Number(e.target.value))}
                          className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-bold text-stone-900"
                        >
                          {HOUR_OPTIONS.map((h) => (
                            <option key={h} value={h}>
                              تا {toPersianDigits(h)}:۰۰
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}
                </div>

                {/* کانال تبلیغاتی */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold text-[#334155] block">
                    برچسب کانال / منبع تبلیغ
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {CAMPAIGN_SOURCE_CHIPS.map((src) => (
                      <button
                        key={src}
                        type="button"
                        onClick={() =>
                          setCampaignSource(campaignSource === src ? '' : src)
                        }
                        className={`rounded-lg px-2 py-1 text-[11px] font-bold border transition-colors cursor-pointer ${
                          campaignSource === src
                            ? 'border-stone-900 bg-stone-900 text-white'
                            : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                        }`}
                      >
                        {src}
                      </button>
                    ))}
                    <input
                      type="text"
                      value={campaignSource}
                      onChange={(e) => setCampaignSource(e.target.value)}
                      placeholder="یا نام دلخواه..."
                      maxLength={60}
                      className="w-36 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] text-stone-900 focus:border-rose-500 focus:outline-none"
                    />
                  </div>
                </div>

                {/* سقف، حداقل سفارش و اولین مراجعه */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-stone-600 mb-1">
                      سقف تعداد استفاده
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      dir="ltr"
                      value={maxTotalUsesInput}
                      onChange={(e) =>
                        setMaxTotalUsesInput(e.target.value.replace(/[^\d]/g, ''))
                      }
                      placeholder="نامحدود"
                      className="w-full rounded-lg border border-stone-300 bg-stone-50/60 px-2.5 py-1.5 text-xs text-stone-900 focus:border-rose-500 focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-stone-600 mb-1">
                      حداقل سبد (تومان)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      dir="ltr"
                      value={minOrderInput}
                      onChange={(e) =>
                        setMinOrderInput(e.target.value.replace(/[^\d]/g, ''))
                      }
                      placeholder="بدون حداقل"
                      className="w-full rounded-lg border border-stone-300 bg-stone-50/60 px-2.5 py-1.5 text-xs text-stone-900 focus:border-rose-500 focus:bg-white focus:outline-none"
                    />
                  </div>

                  {discountType === 'PERCENT' ? (
                    <div>
                      <label className="block text-[11px] font-bold text-stone-600 mb-1">
                        سقف تخفیف (تومان)
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        dir="ltr"
                        value={maxDiscountInput}
                        onChange={(e) =>
                          setMaxDiscountInput(e.target.value.replace(/[^\d]/g, ''))
                        }
                        placeholder="مثلاً 300000"
                        className="w-full rounded-lg border border-stone-300 bg-stone-50/60 px-2.5 py-1.5 text-xs text-stone-900 focus:border-rose-500 focus:bg-white focus:outline-none"
                      />
                    </div>
                  ) : null}
                </div>

                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={firstVisitOnly}
                    onChange={(e) => setFirstVisitOnly(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-stone-300 text-rose-600 focus:ring-rose-500"
                  />
                  <span className="text-xs font-bold text-stone-700">
                    فقط ویژه اولین مراجعه مشتری
                  </span>
                </label>
              </div>
            )}
          </div>
        </div>

        {formError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700">
            {formError}
          </div>
        )}

        {/* فوتر یک‌خطی: خلاصه فشرده + دکمه ثبت */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-2 border-t border-[#F1F5F9]">
          <p
            data-testid="discount-live-summary"
            className="text-[11px] font-bold text-[#475569] truncate"
          >
            {plainSummaryText}
          </p>
          <button
            type="submit"
            disabled={isSubmitting}
            data-testid="discount-create-submit-btn"
            className="shrink-0 rounded-xl bg-[#0057FF] px-5 py-2.5 text-xs sm:text-sm font-extrabold text-white hover:bg-[#0044CC] disabled:opacity-50 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {isSubmitting ? 'در حال ثبت...' : 'ساخت و فعال‌سازی'}
          </button>
        </div>
      </form>

      {/* لیست کدهای تخفیف */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs sm:text-sm font-extrabold text-[#061138]">
            کدهای تخفیف ({toPersianDigits(filteredCodes.length)})
          </h3>
          <div className="flex items-center gap-1 rounded-xl bg-[#F1F5F9] p-0.5">
            {(
              [
                { key: 'ALL', label: 'همه' },
                { key: 'ACTIVE', label: 'فعال' },
                { key: 'INACTIVE', label: 'متوقف / منقضی' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                  statusFilter === tab.key
                    ? 'bg-white text-[#061138] shadow-2xs'
                    : 'text-[#64748B] hover:text-[#061138]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredCodes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-6 text-center">
            <Tag className="w-6 h-6 text-[#94A3B8] mx-auto mb-1.5" />
            <p className="text-xs font-bold text-[#64748B]">
              کد تخفیفی در این بخش وجود ندارد
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border border-[#E2E8F0] bg-white divide-y divide-[#F1F5F9] overflow-hidden">
            {filteredCodes.map((item) => {
              const runtimeInfo = getDiscountCodeRuntimeStatus(item, nowMs);
              const runtimeStatus = runtimeInfo.status;
              const statusText =
                runtimeStatus === 'ACTIVE'
                  ? 'فعال'
                  : runtimeStatus === 'EXPIRED'
                    ? 'منقضی'
                    : runtimeStatus === 'EXHAUSTED'
                      ? 'تکمیل ظرفیت'
                      : runtimeStatus === 'SCHEDULED'
                        ? 'زمان‌بندی‌شده'
                        : 'متوقف';
              const statusColor =
                runtimeStatus === 'ACTIVE'
                  ? 'text-[#059669]'
                  : runtimeStatus === 'EXPIRED'
                    ? 'text-[#DC2626]'
                    : 'text-[#64748B]';

              const scopeLabel = item.applyToAllServices
                ? 'همه خدمات'
                : item.applicableServiceIds
                    .map((id) => serviceTitleMap.get(id) || 'خدمت انتخابی')
                    .slice(0, 2)
                    .join('، ') +
                  (item.applicableServiceIds.length > 2
                    ? ` و ${toPersianDigits(item.applicableServiceIds.length - 2)} مورد`
                    : '');

              const happyHoursSummary = formatHappyHoursSummaryPersian(item);
              const perf = perCodePerfMap.get(normalizeDiscountCode(item.code));
              const isWinbackCode =
                (item.campaignSource || '').includes('بازگشت') ||
                item.title.includes('بازگشت');

              return (
                <div
                  key={item.id}
                  data-testid={`discount-code-card-${item.code}`}
                  className={`px-4 py-3.5 sm:px-5 space-y-2.5 ${
                    runtimeStatus === 'ACTIVE' ? 'bg-white' : 'bg-[#FAFBFD] opacity-85'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          dir="ltr"
                          className="rounded-lg bg-[#061138] px-2 py-0.5 text-xs font-mono font-extrabold tracking-wider text-white"
                        >
                          {item.code}
                        </span>
                        <span className="text-xs sm:text-sm font-extrabold text-[#061138] truncate">
                          {item.title}
                        </span>
                        <span className={`text-[11px] font-bold ${statusColor}`}>
                          · {statusText}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#64748B] mt-1.5 tabular-nums">
                        <span>{scopeLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {toPersianDigits(
                            Math.max(item.usedCount, perf?.usedCount || 0)
                          )}
                          {item.maxTotalUses
                            ? `/${toPersianDigits(item.maxTotalUses)}`
                            : ''}{' '}
                          استفاده
                        </span>
                        <span aria-hidden="true">·</span>
                        {item.isTimeLimited && item.expiresAtMs ? (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {runtimeStatus === 'EXPIRED'
                              ? 'منقضی‌شده'
                              : formatRemainingTimePersian(item.expiresAtMs - nowMs)}
                          </span>
                        ) : (
                          <span>نامحدود</span>
                        )}
                        {item.campaignSource ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{item.campaignSource}</span>
                          </>
                        ) : null}
                        {happyHoursSummary ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{happyHoursSummary}</span>
                          </>
                        ) : null}
                        {perf && perf.usedCount > 0 ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-bold text-[#059669]">
                              فروش خالص {formatToman(perf.netRevenueToman)}
                            </span>
                          </>
                        ) : null}
                      </div>
                    </div>

                    <div className="text-left shrink-0 tabular-nums">
                      <span className="text-sm font-black text-[#0057FF]">
                        {item.discountType === 'PERCENT'
                          ? `${toPersianDigits(item.discountValue)}٪`
                          : formatToman(item.discountValue)}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleCopyCode(item)}
                      className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-bold text-[#334155] hover:bg-[#F8FAFC] flex items-center gap-1 cursor-pointer"
                    >
                      {copiedId === item.id ? (
                        <>
                          <Check className="w-3 h-3 text-[#059669]" />
                          کپی شد
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          کپی
                        </>
                      )}
                    </button>

                    {onSendCodeViaSms && runtimeStatus === 'ACTIVE' && (
                      <button
                        type="button"
                        onClick={() =>
                          onSendCodeViaSms(item, {
                            targetInactive: isWinbackCode,
                          })
                        }
                        className="rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-1 text-[11px] font-bold text-[#0057FF] hover:bg-[#DBEAFE] flex items-center gap-1 cursor-pointer"
                      >
                        <Send className="w-3 h-3" />
                        {isWinbackCode ? 'پیامک بازگشت' : 'ارسال پیامک'}
                      </button>
                    )}

                    {runtimeStatus === 'EXPIRED' ? (
                      <button
                        type="button"
                        onClick={() => handleExtendSevenDays(item)}
                        className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-1 text-[11px] font-bold text-[#059669] hover:bg-[#D1FAE5] flex items-center gap-1 cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                        تمدید ۷ روز
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateCode(item.id, { isActive: !item.isActive })
                        }
                        className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-bold text-[#334155] hover:bg-[#F8FAFC] flex items-center gap-1 cursor-pointer"
                      >
                        {item.isActive ? (
                          <>
                            <Pause className="w-3 h-3" />
                            توقف
                          </>
                        ) : (
                          <>
                            <Play className="w-3 h-3" />
                            فعال
                          </>
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onDeleteCode(item.id)}
                      className="mr-auto rounded-lg border border-[#E2E8F0] bg-white p-1.5 text-[#64748B] hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#DC2626] cursor-pointer"
                      title="حذف کد تخفیف"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* آمار عملکرد کدهای تخفیف (جمع‌شونده) */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden">
        <button
          type="button"
          aria-expanded={showStats}
          onClick={() => setShowStats((v) => !v)}
          className="w-full px-4 py-3 sm:px-5 flex items-center justify-between gap-2 text-right bg-[#FAFBFD] hover:bg-[#F3F6FC] transition-colors cursor-pointer"
        >
          <span className="text-xs font-extrabold text-[#334155]">
            گزارش عملکرد کدهای تخفیف
          </span>
          <ChevronDown
            className={`w-4 h-4 text-[#64748B] transition-transform duration-200 ${
              showStats ? 'rotate-180 text-[#0057FF]' : ''
            }`}
          />
        </button>

        {showStats ? (
          <div
            data-testid="discount-minimal-kpi-strip"
            className="grid grid-cols-3 border-t border-[#EEF2F7] divide-x divide-x-reverse divide-[#EEF2F7] bg-white"
          >
            <div className="px-3 py-3 text-center">
              <span className="text-[11px] font-bold text-[#64748B] block">
                کدهای فعال
              </span>
              <p className="text-sm font-black text-[#061138] tabular-nums mt-0.5">
                {toPersianDigits(stats.activeCount)} از {toPersianDigits(businessCodes.length)}
              </p>
            </div>
            <div className="px-3 py-3 text-center">
              <span className="text-[11px] font-bold text-[#64748B] block">
                رزرو با کد
              </span>
              <p className="text-sm font-black text-[#059669] tabular-nums mt-0.5">
                {toPersianDigits(totalDiscountBookings)} نوبت
              </p>
            </div>
            <div className="px-3 py-3 text-center">
              <span className="text-[11px] font-bold text-[#64748B] block">
                کل تخفیف
              </span>
              <p className="text-sm font-black text-[#061138] tabular-nums mt-0.5 truncate">
                {formatToman(financialSummary.totalDiscountGrantedToman)}
              </p>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};
