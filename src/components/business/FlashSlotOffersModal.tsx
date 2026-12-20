import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  ExternalLink,
  Hourglass,
  Lock,
  MessageSquare,
  Search,
  Send,
  Share2,
  Sparkles,
  Tag,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  AppointmentItem,
  BusinessItem,
  CustomerRecord,
  FlashSlotDiscountType,
  FlashSlotHoldMode,
  FlashSlotOfferItem,
  ServiceItem,
  SpecialistItem,
  WorkingHourItem,
} from '../../types';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';
import { realApiClient } from '../../services/apiClient';
import {
  buildCustomerBookingTimeSlots,
  findWorkingHourForDay,
  formatPriceToman,
  getUpcomingJalaliDays,
  isValidIranMobile,
  normalizeIranMobileInput,
  toEnglishDigitsClient,
  toPersianDigits,
} from '../../utils/formatters';
import {
  buildFlashOfferPublicUrl,
  buildFlashOfferShareMessage,
  computeFlashOfferPricing,
  FLASH_OFFER_DURATION_PRESETS_MINUTES,
  formatFlashCountdownPersian,
  resolveEffectiveFlashOfferStatus,
} from '../../utils/flashSlotOfferLogic';
import { calculateBookingFinancialBreakdown } from '../../utils/financialEngine';

const MOCK_FLASH_OFFERS_STORAGE_KEY = 'timeto_flash_slot_offers_v1';

function readLocalFlashOffers(): FlashSlotOfferItem[] {
  try {
    const raw = window.localStorage.getItem(MOCK_FLASH_OFFERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as FlashSlotOfferItem[]) : [];
  } catch {
    return [];
  }
}

function writeLocalFlashOffers(items: FlashSlotOfferItem[]): void {
  try {
    window.localStorage.setItem(
      MOCK_FLASH_OFFERS_STORAGE_KEY,
      JSON.stringify(items.slice(0, 120))
    );
  } catch {
    // ignore storage quota errors
  }
}

function buildDeviceSmsHref(phones: string[], body: string): string {
  const cleanPhones = Array.from(
    new Set(
      phones
        .map((p) => normalizeIranMobileInput(p))
        .filter((p) => isValidIranMobile(p))
    )
  );
  const isIOS =
    typeof navigator !== 'undefined' &&
    /iPad|iPhone|iPod/i.test(navigator.userAgent);
  const sep = isIOS ? '&' : '?';
  const encodedBody = encodeURIComponent(body);
  if (cleanPhones.length === 0) {
    return `sms:${sep}body=${encodedBody}`;
  }
  return `sms:${cleanPhones.join(',')}${sep}body=${encodedBody}`;
}

async function copyTextToClipboardSafe(text: string): Promise<boolean> {
  try {
    if (
      typeof navigator !== 'undefined' &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === 'function'
    ) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }
  try {
    if (typeof document === 'undefined') return false;
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    ta.style.pointerEvents = 'none';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export interface FlashSlotOffersModalProps {
  isOpen: boolean;
  onClose: () => void;
  business: BusinessItem | null | undefined;
  services: ServiceItem[];
  specialists: SpecialistItem[];
  appointments: AppointmentItem[];
  customers: CustomerRecord[];
  workingHours: WorkingHourItem[];
  dataMode: 'mock' | 'real';
  showToast: (
    message: string,
    tone?: 'success' | 'info' | 'warning' | 'danger'
  ) => void;
}

export const FlashSlotOffersModal: React.FC<FlashSlotOffersModalProps> = ({
  isOpen,
  onClose,
  business,
  services,
  specialists,
  appointments,
  customers,
  workingHours,
  dataMode,
  showToast,
}) => {
  const [activeTab, setActiveTab] = useState<'CREATE' | 'LIST'>('CREATE');
  const [offers, setOffers] = useState<FlashSlotOfferItem[]>([]);
  const [isLoadingOffers, setIsLoadingOffers] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const upcomingDays = useMemo(() => getUpcomingJalaliDays(14), []);
  const activeServices = useMemo(
    () => services.filter((s) => s.isActive !== false),
    [services]
  );

  const [selectedDateJalali, setSelectedDateJalali] = useState(
    () => upcomingDays[0]?.dateJalali || ''
  );
  const [selectedServiceId, setSelectedServiceId] = useState(
    () => activeServices[0]?.id || ''
  );
  const [selectedSpecialistId, setSelectedSpecialistId] = useState(
    () => specialists[0]?.id || ''
  );
  const [selectedTimeSlot, setSelectedTimeSlot] = useState('');
  const [customTimeInput, setCustomTimeInput] = useState('');
  const [expiresInMinutes, setExpiresInMinutes] = useState<number>(60);
  const [holdMode, setHoldMode] = useState<FlashSlotHoldMode>('COMPETITIVE');
  const [discountType, setDiscountType] =
    useState<FlashSlotDiscountType>('NONE');
  const [discountValueInput, setDiscountValueInput] = useState('');
  const [discountCodeInput, setDiscountCodeInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [formError, setFormError] = useState('');

  const [sharingOffer, setSharingOffer] = useState<FlashSlotOfferItem | null>(
    null
  );
  const [smsSearchQuery, setSmsSearchQuery] = useState('');
  const [selectedRecipientPhones, setSelectedRecipientPhones] = useState<
    string[]
  >([]);
  const [customShareMessage, setCustomShareMessage] = useState('');

  useEffect(() => {
    if (!sharingOffer) {
      setCustomShareMessage('');
      return;
    }
    setCustomShareMessage(
      buildFlashOfferShareMessage(sharingOffer, window.location.origin)
    );
  }, [sharingOffer?.id]);

  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !business) return;
    setFormError('');
    if (!selectedServiceId && activeServices[0]) {
      setSelectedServiceId(activeServices[0].id);
    }
    if (!selectedSpecialistId && specialists[0]) {
      setSelectedSpecialistId(specialists[0].id);
    }
    if (!selectedDateJalali && upcomingDays[0]) {
      setSelectedDateJalali(upcomingDays[0].dateJalali);
    }

    let alive = true;
    const load = async () => {
      setIsLoadingOffers(true);
      try {
        if (dataMode === 'real' && !business.isSampleShowcase) {
          const res = await realApiClient.listFlashSlotOffers(business.id);
          if (alive && Array.isArray(res.items)) {
            setOffers(res.items);
            return;
          }
        }
      } catch {
        // fallback to local list
      } finally {
        if (alive) setIsLoadingOffers(false);
      }
      if (alive) {
        const local = readLocalFlashOffers()
          .filter(
            (o) =>
              o.businessId === business.id || o.businessSlug === business.slug
          )
          .map((o) => ({
            ...o,
            status: resolveEffectiveFlashOfferStatus(o),
          }));
        setOffers(local);
      }
    };
    void load();
    return () => {
      alive = false;
    };
  }, [isOpen, business?.id, dataMode]);

  const selectedService = useMemo(
    () =>
      activeServices.find((s) => s.id === selectedServiceId) ||
      activeServices[0],
    [activeServices, selectedServiceId]
  );

  const selectedSpecialist = useMemo(
    () =>
      specialists.find((sp) => sp.id === selectedSpecialistId) ||
      specialists[0],
    [specialists, selectedSpecialistId]
  );

  const selectedDayMeta = useMemo(
    () =>
      upcomingDays.find((d) => d.dateJalali === selectedDateJalali) ||
      upcomingDays[0],
    [upcomingDays, selectedDateJalali]
  );

  const availableTimeSlots = useMemo(() => {
    if (!business || !selectedDayMeta) return [];
    const dayWorking = findWorkingHourForDay(
      workingHours,
      selectedDayMeta.dayName
    );
    const dayOffsetFromToday = Math.max(
      0,
      upcomingDays.findIndex(
        (d) => d.dateJalali === selectedDayMeta.dateJalali
      )
    );
    const normalizedDate = toEnglishDigitsClient(selectedDayMeta.dateJalali);
    const dayBooked = appointments
      .filter((apt) => {
        if (apt.businessId !== business.id) return false;
        if (apt.status === 'CANCELLED') return false;
        if (toEnglishDigitsClient(apt.dateJalali) !== normalizedDate) {
          return false;
        }
        if (
          selectedSpecialist?.id &&
          apt.specialistId &&
          apt.specialistId !== selectedSpecialist.id
        ) {
          return false;
        }
        return true;
      })
      .map((apt) => ({
        timeSlot: apt.timeSlot,
        durationMinutes: apt.durationMinutes,
        status: apt.status,
      }));
    const result = buildCustomerBookingTimeSlots({
      dayWorkingHour: dayWorking,
      durationMinutes: selectedService?.durationMinutes || 60,
      bookedAppointments: dayBooked,
      minAdvanceNoticeMinutes: 0,
      dayOffsetFromToday,
    });
    return result.allSlots.filter((s) => s.available);
  }, [
    business,
    selectedDayMeta,
    upcomingDays,
    workingHours,
    selectedService?.durationMinutes,
    selectedSpecialist?.id,
    appointments,
  ]);

  useEffect(() => {
    if (
      availableTimeSlots.length > 0 &&
      !availableTimeSlots.some((s) => s.time === selectedTimeSlot)
    ) {
      setSelectedTimeSlot(availableTimeSlots[0].time);
    }
  }, [availableTimeSlots, selectedTimeSlot]);

  const parsedDiscountValue = useMemo(() => {
    const num = Number(
      toEnglishDigitsClient(discountValueInput).replace(/[^\d]/g, '')
    );
    return Number.isFinite(num) && num > 0 ? num : 0;
  }, [discountValueInput]);

  const baseServicePrice = Math.max(
    80_000,
    Number(selectedService?.priceToman) || 80_000
  );

  const livePricing = useMemo(
    () =>
      computeFlashOfferPricing({
        servicePriceToman: baseServicePrice,
        discountType,
        discountValue: parsedDiscountValue,
      }),
    [baseServicePrice, discountType, parsedDiscountValue]
  );

  const depositPreview = useMemo(
    () =>
      calculateBookingFinancialBreakdown({
        totalServicePriceToman: livePricing.finalPriceToman,
        depositPercent: business?.depositPercent,
        business,
      }).baseDepositToman,
    [livePricing.finalPriceToman, business]
  );

  const smsEligibleCustomers = useMemo(() => {
    const map = new Map<string, { fullName: string; phone: string }>();
    for (const c of customers) {
      if (c.isBlocked) continue;
      const clean = normalizeIranMobileInput(c.phone || '');
      if (!isValidIranMobile(clean)) continue;
      if (!map.has(clean)) {
        map.set(clean, { fullName: c.fullName || 'مشتری', phone: clean });
      }
    }
    const q = smsSearchQuery.trim().toLowerCase();
    const list = Array.from(map.values());
    if (!q) return list;
    return list.filter(
      (item) =>
        item.fullName.toLowerCase().includes(q) || item.phone.includes(q)
    );
  }, [customers, smsSearchQuery]);

  const handleCreateOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!business) return;
    setFormError('');

    const effectiveTime = (customTimeInput.trim() || selectedTimeSlot).trim();
    if (!selectedDateJalali || !effectiveTime) {
      setFormError('لطفاً تاریخ و یک ساعت خالی معتبر را انتخاب کنید.');
      return;
    }
    if (!selectedService) {
      setFormError('ابتدا حداقل یک خدمت فعال با قیمت معتبر در پنل ثبت کنید.');
      return;
    }
    if (
      discountType === 'PERCENT' &&
      (parsedDiscountValue < 1 || parsedDiscountValue > 80)
    ) {
      setFormError('درصد تخفیف باید بین ۱ تا ۸۰ درصد باشد.');
      return;
    }
    if (discountType === 'FIXED' && parsedDiscountValue < 10_000) {
      setFormError('مبلغ تخفیف باید حداقل ۱۰٬۰۰۰ تومان باشد.');
      return;
    }

    setIsCreating(true);
    try {
      let createdOffer: FlashSlotOfferItem;
      if (dataMode === 'real' && !business.isSampleShowcase) {
        const res = await realApiClient.createFlashSlotOffer(business.id, {
          serviceId: selectedService.id,
          serviceTitle: selectedService.title,
          specialistId: selectedSpecialist?.id,
          specialistName: selectedSpecialist?.fullName,
          dateJalali: selectedDateJalali,
          timeSlot: effectiveTime,
          durationMinutes: selectedService.durationMinutes || 60,
          servicePriceToman: baseServicePrice,
          discountType,
          discountValue: discountType === 'NONE' ? 0 : parsedDiscountValue,
          discountCode: discountCodeInput.trim() || undefined,
          holdMode,
          expiresInMinutes,
          note: noteInput.trim() || undefined,
        });
        createdOffer = res.item;
      } else {
        const now = Date.now();
        const token = `fl-${Math.random().toString(36).slice(2, 10)}${now.toString(36).slice(-4)}`;
        createdOffer = {
          id: `fso-${now}`,
          token,
          businessId: business.id,
          businessSlug: business.slug,
          businessName: business.name,
          serviceId: selectedService.id,
          serviceTitle: selectedService.title,
          servicePriceToman: baseServicePrice,
          durationMinutes: selectedService.durationMinutes || 60,
          specialistId: selectedSpecialist?.id,
          specialistName: selectedSpecialist?.fullName,
          dateJalali: selectedDateJalali,
          timeSlot: effectiveTime,
          holdMode,
          discountType,
          discountValue: discountType === 'NONE' ? 0 : parsedDiscountValue,
          discountCode: discountCodeInput.trim() || undefined,
          note: noteInput.trim() || undefined,
          expiresAtMs: now + expiresInMinutes * 60_000,
          createdAtMs: now,
          status: 'ACTIVE',
          smsSentCount: 0,
        };
        const nextLocal = [createdOffer, ...readLocalFlashOffers()];
        writeLocalFlashOffers(nextLocal);
      }

      setOffers((prev) => [createdOffer, ...prev]);
      setSharingOffer(createdOffer);
      setSelectedRecipientPhones([]);
      setCustomTimeInput('');
      setNoteInput('');
      showToast(
        'پیشنهاد ساعت خالی ساخته شد؛ حالا می‌توانید لینک آن را کپی یا پیامک کنید ✓'
      );
    } catch (err) {
      setFormError(
        err instanceof Error && err.message
          ? err.message
          : 'خطا در ساخت پیشنهاد ساعت خالی. لطفاً دوباره تلاش کنید.'
      );
    } finally {
      setIsCreating(false);
    }
  };

  const getActiveShareMessage = (offer: FlashSlotOfferItem): string => {
    const trimmed = customShareMessage.trim();
    return trimmed || buildFlashOfferShareMessage(offer, window.location.origin);
  };

  const handleCopyOfferLink = async (offer: FlashSlotOfferItem) => {
    const url = buildFlashOfferPublicUrl(offer.token, window.location.origin);
    const ok = await copyTextToClipboardSafe(url);
    if (ok) {
      showToast('لینک اختصاصی پیشنهاد کپی شد ✓');
    } else {
      showToast(
        'امکان کپی خودکار در این مرورگر نبود؛ لینک را به صورت دستی کپی کنید.',
        'warning'
      );
    }
  };

  const handleCopyOfferMessage = async (offer: FlashSlotOfferItem) => {
    const msg = getActiveShareMessage(offer);
    const ok = await copyTextToClipboardSafe(msg);
    if (ok) {
      showToast('متن کامل پیام کپی شد؛ می‌توانید آن را در هر پیام‌رسان یا پیامک بفرستید ✓');
    } else {
      showToast(
        'امکان کپی خودکار نبود؛ متن پیام را به صورت دستی انتخاب و کپی کنید.',
        'warning'
      );
    }
  };

  const handleCopySelectedPhones = async () => {
    if (selectedRecipientPhones.length === 0) {
      showToast('ابتدا حداقل یک مشتری را انتخاب کنید.', 'warning');
      return;
    }
    const ok = await copyTextToClipboardSafe(selectedRecipientPhones.join(', '));
    if (ok) {
      showToast(
        `${toPersianDigits(selectedRecipientPhones.length)} شماره انتخاب‌شده کپی شد ✓`
      );
    } else {
      showToast('امکان کپی خودکار شماره‌ها نبود.', 'warning');
    }
  };

  const handleShareWhatsapp = (offer: FlashSlotOfferItem) => {
    const msg = getActiveShareMessage(offer);
    const waHref = `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.location.assign(waHref);
  };

  const handleNativeShare = async (offer: FlashSlotOfferItem) => {
    const url = buildFlashOfferPublicUrl(offer.token, window.location.origin);
    const msg = getActiveShareMessage(offer);
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function'
    ) {
      try {
        await navigator.share({
          title: `وقت خالی فوری — ${offer.businessName}`,
          text: msg,
          url,
        });
        return;
      } catch {
        // user cancelled
      }
    }
    await handleCopyOfferMessage(offer);
  };

  const handleSendOfferSms = async (overridePhones?: string[]) => {
    if (!sharingOffer) return;
    const targetPhones = overridePhones ?? selectedRecipientPhones;
    const msg = getActiveShareMessage(sharingOffer);
    await copyTextToClipboardSafe(msg);
    const smsHref = buildDeviceSmsHref(targetPhones, msg);
    window.location.assign(smsHref);
    if (targetPhones.length === 0) {
      showToast(
        'برنامه پیامک گوشی باز شد (متن پیام هم کپی شد تا در صورت نیاز دستی جایگذاری کنید).'
      );
    } else {
      showToast(
        `پیامک گوشی برای ${toPersianDigits(targetPhones.length)} مشتری آماده ارسال شد (متن هم کپی گردید) ✓`
      );
    }
  };

  const handleCancelOffer = async (offer: FlashSlotOfferItem) => {
    try {
      if (dataMode === 'real' && !business?.isSampleShowcase) {
        const res = await realApiClient.cancelFlashSlotOffer(offer.id);
        setOffers((prev) =>
          prev.map((o) => (o.id === offer.id ? res.item : o))
        );
      } else {
        const nextLocal = readLocalFlashOffers().map((o) =>
          o.id === offer.id ? { ...o, status: 'CANCELLED' as const } : o
        );
        writeLocalFlashOffers(nextLocal);
        setOffers((prev) =>
          prev.map((o) =>
            o.id === offer.id ? { ...o, status: 'CANCELLED' as const } : o
          )
        );
      }
      if (sharingOffer?.id === offer.id) {
        setSharingOffer(null);
      }
      showToast('پیشنهاد لغو شد و ساعت آن در تقویم آزاد گردید ✓');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'خطا در لغو پیشنهاد.',
        'danger'
      );
    }
  };

  const activeOffersCount = useMemo(
    () =>
      offers.filter(
        (o) => resolveEffectiveFlashOfferStatus(o, nowMs) === 'ACTIVE'
      ).length,
    [offers, nowMs]
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="ارسال ساعت خالی با مهلت انقضا"
      size="lg"
    >
      <div className="space-y-4">
        <div
          className="grid grid-cols-2 gap-1 rounded-2xl bg-[#F4F0FC] border border-[#E6E0F5] p-1"
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'CREATE'}
            onClick={() => {
              setActiveTab('CREATE');
              setSharingOffer(null);
            }}
            className={`min-h-[40px] rounded-xl py-2 px-3 text-xs font-extrabold transition-all cursor-pointer ${
              activeTab === 'CREATE'
                ? 'bg-white text-[#1E1433] shadow-xs'
                : 'text-[#6E5C8A] hover:text-[#1E1433]'
            }`}
          >
            ساخت پیشنهاد جدید
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'LIST'}
            onClick={() => {
              setActiveTab('LIST');
              setSharingOffer(null);
            }}
            className={`min-h-[40px] rounded-xl py-2 px-3 text-xs font-extrabold transition-all cursor-pointer tabular-nums ${
              activeTab === 'LIST'
                ? 'bg-white text-[#1E1433] shadow-xs'
                : 'text-[#6E5C8A] hover:text-[#1E1433]'
            }`}
          >
            پیشنهادهای ثبت‌شده ({toPersianDigits(activeOffersCount)} فعال)
          </button>
        </div>

        {sharingOffer ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#C4B5FD] bg-[#FAF8FF] p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-black text-[#5B21B6]">
                    <Hourglass className="w-4 h-4 shrink-0" />
                    <span>لینک پیشنهاد آماده ارسال است</span>
                  </div>
                  <p className="text-xs font-bold text-[#1E1433] tabular-nums">
                    {sharingOffer.serviceTitle} · {sharingOffer.dateJalali} ساعت{' '}
                    {sharingOffer.timeSlot}
                  </p>
                  <p className="text-[11px] font-semibold text-[#6E5C8A] tabular-nums">
                    مهلت باقی‌مانده:{' '}
                    <strong className="text-[#B45309]">
                      {
                        formatFlashCountdownPersian(
                          sharingOffer.expiresAtMs,
                          nowMs
                        ).compactClock
                      }
                    </strong>{' '}
                    ·{' '}
                    {sharingOffer.holdMode === 'EXCLUSIVE'
                      ? 'قفل اختصاصی موقت'
                      : 'رقابتی برای همه'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSharingOffer(null)}
                  className="p-1.5 rounded-xl text-[#6E5C8A] hover:bg-white cursor-pointer"
                  aria-label="بستن بخش اشتراک‌گذاری"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div
                dir="ltr"
                className="rounded-xl border border-[#DDD6FE] bg-white px-3 py-2 text-xs font-mono text-[#334155] truncate select-all"
              >
                {buildFlashOfferPublicUrl(
                  sharingOffer.token,
                  window.location.origin
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  className="min-h-[42px]"
                  onClick={() => void handleCopyOfferMessage(sharingOffer)}
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>کپی متن پیام</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-[42px]"
                  onClick={() => void handleCopyOfferLink(sharingOffer)}
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>کپی فقط لینک</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-[42px]"
                  onClick={() => void handleNativeShare(sharingOffer)}
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>اشتراک‌گذاری</span>
                </Button>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E6E0F5] bg-white p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <MessageSquare className="w-4 h-4 text-[#6D28D9]" />
                    <h4 className="text-xs font-black text-[#1E1433]">
                      ارسال مستقیم از گوشی شما یا کپی متن
                    </h4>
                  </div>
                  <p className="text-[11px] font-medium text-[#6E5C8A]">
                    پیامک از طریق سیم‌کارت گوشی خودتان باز می‌شود؛ همچنین می‌توانید متن و شماره‌ها را کپی کنید.
                  </p>
                </div>
                <div className="flex items-center gap-2 text-[11px] font-bold shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedRecipientPhones(
                        smsEligibleCustomers.map((c) => c.phone)
                      )
                    }
                    className="text-[#6D28D9] hover:underline cursor-pointer"
                  >
                    انتخاب همه ({toPersianDigits(smsEligibleCustomers.length)})
                  </button>
                  <span className="text-[#CBD5E1]">·</span>
                  <button
                    type="button"
                    onClick={() => setSelectedRecipientPhones([])}
                    className="text-[#64748B] hover:underline cursor-pointer"
                  >
                    پاک کردن
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="flash-offer-share-msg"
                    className="text-[11px] font-extrabold text-[#4C3B69]"
                  >
                    متن پیام آماده ارسال (قابل ویرایش)
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleShareWhatsapp(sharingOffer)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>واتساپ</span>
                    </button>
                    <span className="text-[#CBD5E1]">·</span>
                    <button
                      type="button"
                      onClick={() => void handleCopyOfferMessage(sharingOffer)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#6D28D9] hover:underline cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>کپی متن</span>
                    </button>
                  </div>
                </div>
                <textarea
                  id="flash-offer-share-msg"
                  rows={4}
                  value={customShareMessage}
                  onChange={(e) => setCustomShareMessage(e.target.value)}
                  className="w-full rounded-xl border border-[#E6E0F5] bg-[#FCFBFF] p-3 text-xs leading-relaxed text-[#1E1433] focus:border-[#6D28D9] focus:outline-none resize-y"
                />
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={smsSearchQuery}
                  onChange={(e) => setSmsSearchQuery(e.target.value)}
                  placeholder="جستجوی نام یا شماره موبایل مشتری..."
                  className="w-full h-10 rounded-xl border border-[#E6E0F5] bg-[#FCFBFF] pr-9 pl-3 text-xs text-[#1E1433] focus:border-[#6D28D9] focus:outline-none"
                />
              </div>

              {smsEligibleCustomers.length === 0 ? (
                <p className="text-xs text-[#64748B] py-4 text-center">
                  مشتری دارای شماره موبایل معتبر در لیست شما یافت نشد.
                </p>
              ) : (
                <div className="max-h-48 overflow-y-auto divide-y divide-[#F1ECF9] rounded-xl border border-[#F0EBF9]">
                  {smsEligibleCustomers.map((cust) => {
                    const checked = selectedRecipientPhones.includes(cust.phone);
                    return (
                      <div
                        key={cust.phone}
                        className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-[#FAF8FF] min-h-[44px]"
                      >
                        <label className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer py-0.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedRecipientPhones((prev) =>
                                checked
                                  ? prev.filter((p) => p !== cust.phone)
                                  : [...prev, cust.phone]
                              )
                            }
                            className="w-4 h-4 accent-[#6D28D9] rounded shrink-0"
                          />
                          <div className="min-w-0 flex items-center justify-between gap-2 flex-1">
                            <span className="text-xs font-bold text-[#1E1433] truncate">
                              {cust.fullName}
                            </span>
                            <span
                              dir="ltr"
                              className="text-[11px] font-semibold text-[#64748B] tabular-nums shrink-0"
                            >
                              {cust.phone}
                            </span>
                          </div>
                        </label>
                        <button
                          type="button"
                          onClick={() => void handleSendOfferSms([cust.phone])}
                          title={`ارسال مستقیم به ${cust.fullName}`}
                          aria-label={`ارسال مستقیم پیامک به ${cust.fullName}`}
                          className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-[#DDD6FE] bg-[#FAF8FF] px-2 py-1 text-[10px] font-bold text-[#6D28D9] hover:bg-[#6D28D9] hover:text-white transition-colors cursor-pointer"
                        >
                          <Send className="w-3 h-3" />
                          <span className="hidden sm:inline">ارسال</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[11px] font-bold text-[#6E5C8A] tabular-nums">
                    {toPersianDigits(selectedRecipientPhones.length)} مشتری انتخاب شده
                  </span>
                  {selectedRecipientPhones.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => void handleCopySelectedPhones()}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#6D28D9] hover:underline cursor-pointer shrink-0"
                    >
                      <Copy className="w-3 h-3" />
                      <span>کپی شماره‌ها</span>
                    </button>
                  ) : null}
                </div>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  className="min-h-[42px]"
                  onClick={() => void handleSendOfferSms()}
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {selectedRecipientPhones.length > 0
                      ? `ارسال از گوشی (${toPersianDigits(selectedRecipientPhones.length)})`
                      : 'باز کردن پیامک گوشی'}
                  </span>
                </Button>
              </div>
            </div>
          </div>
        ) : activeTab === 'CREATE' ? (
          <form
            onSubmit={(e) => void handleCreateOffer(e)}
            className="space-y-4"
          >
            {formError ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-bold text-rose-700">
                {formError}
              </div>
            ) : null}

            <div className="space-y-1.5">
              <label className="text-xs font-extrabold text-[#1E1433]">
                ۱. انتخاب تاریخ ساعت خالی
              </label>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                {upcomingDays.map((day) => {
                  const active = day.dateJalali === selectedDateJalali;
                  return (
                    <button
                      key={day.dateJalali}
                      type="button"
                      onClick={() => setSelectedDateJalali(day.dateJalali)}
                      className={`shrink-0 min-h-[44px] rounded-xl border px-3 py-1.5 text-right transition-colors cursor-pointer ${
                        active
                          ? 'border-[#6D28D9] bg-[#FAF8FF] text-[#5B21B6]'
                          : 'border-[#E6E0F5] bg-white text-[#4C3B69] hover:border-[#C4B5FD]'
                      }`}
                    >
                      <div className="text-[11px] font-black">
                        {day.dayName}
                      </div>
                      <div className="text-[10px] font-semibold tabular-nums">
                        {day.dayNumberPersian} {day.monthNamePersian}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="min-w-0 space-y-1.5">
                <label
                  htmlFor="flash-service-select"
                  className="text-xs font-extrabold text-[#1E1433]"
                >
                  ۲. خدمت قابل رزرو
                </label>
                <select
                  id="flash-service-select"
                  value={selectedService?.id || ''}
                  onChange={(e) => setSelectedServiceId(e.target.value)}
                  className="w-full min-w-0 max-w-full h-11 rounded-xl border border-[#E6E0F5] bg-white px-2.5 sm:px-3 text-[11px] sm:text-xs font-bold text-[#1E1433] truncate focus:border-[#6D28D9] focus:outline-none"
                >
                  {activeServices.map((srv) => (
                    <option key={srv.id} value={srv.id}>
                      {srv.title} ({formatPriceToman(srv.priceToman)})
                    </option>
                  ))}
                </select>
              </div>

              {specialists.length > 0 ? (
                <div className="space-y-1.5">
                  <label
                    htmlFor="flash-spec-select"
                    className="text-xs font-extrabold text-[#1E1433]"
                  >
                    متخصص ارائه‌دهنده
                  </label>
                  <select
                    id="flash-spec-select"
                    value={selectedSpecialist?.id || ''}
                    onChange={(e) => setSelectedSpecialistId(e.target.value)}
                    className="w-full h-11 rounded-xl border border-[#E6E0F5] bg-white px-3 text-xs font-bold text-[#1E1433] focus:border-[#6D28D9] focus:outline-none"
                  >
                    {specialists.map((sp) => (
                      <option key={sp.id} value={sp.id}>
                        {sp.fullName}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-extrabold text-[#1E1433]">
                  ۳. انتخاب ساعت خالی
                </label>
                <span className="text-[11px] font-semibold text-[#6E5C8A] tabular-nums">
                  {toPersianDigits(availableTimeSlots.length)} ساعت آزاد
                </span>
              </div>
              {availableTimeSlots.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                  {availableTimeSlots.map((slot) => {
                    const active =
                      !customTimeInput.trim() &&
                      selectedTimeSlot === slot.time;
                    return (
                      <button
                        key={slot.time}
                        type="button"
                        onClick={() => {
                          setSelectedTimeSlot(slot.time);
                          setCustomTimeInput('');
                        }}
                        className={`min-h-[38px] rounded-xl border px-3 py-1.5 text-xs font-extrabold tabular-nums transition-colors cursor-pointer ${
                          active
                            ? 'border-[#6D28D9] bg-[#6D28D9] text-white'
                            : 'border-[#E6E0F5] bg-white text-[#1E1433] hover:border-[#C4B5FD]'
                        }`}
                      >
                        {slot.time}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-[11px] font-semibold text-amber-700">
                  در ساعات کاری عادی این روز تایم خالی یافت نشد؛ می‌توانید ساعت دلخواه وارد کنید:
                </p>
              )}
              <Input
                dir="ltr"
                value={customTimeInput}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setCustomTimeInput(e.target.value)
                }
                placeholder="ساعت دلخواه (مثلاً 17:30 — اختیاری)"
                className="text-xs tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-extrabold text-[#1E1433]">
                ۴. مهلت اعتبار پیشنهاد (پس از پایان مهلت منقضی می‌شود)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {FLASH_OFFER_DURATION_PRESETS_MINUTES.map((preset) => {
                  const active = expiresInMinutes === preset.minutes;
                  return (
                    <button
                      key={preset.minutes}
                      type="button"
                      onClick={() => setExpiresInMinutes(preset.minutes)}
                      className={`min-h-[40px] rounded-xl border px-3 py-1.5 text-xs font-extrabold tabular-nums transition-colors cursor-pointer ${
                        active
                          ? 'border-[#6D28D9] bg-[#FAF8FF] text-[#5B21B6]'
                          : 'border-[#E6E0F5] bg-white text-[#4C3B69] hover:border-[#C4B5FD]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-extrabold text-[#1E1433]">
                ۵. وضعیت این ساعت در تقویم تا پایان مهلت
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setHoldMode('COMPETITIVE')}
                  className={`rounded-2xl border p-3 text-right transition-colors cursor-pointer ${
                    holdMode === 'COMPETITIVE'
                      ? 'border-[#6D28D9] bg-[#FAF8FF]'
                      : 'border-[#E6E0F5] bg-white hover:border-[#C4B5FD]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-black text-[#1E1433]">
                    <Users className="w-3.5 h-3.5 text-[#6D28D9]" />
                    <span>رقابتی برای همه</span>
                  </div>
                  <p className="mt-1 text-[11px] font-medium text-[#64748B] leading-relaxed">
                    ساعت در تقویم باز می‌ماند و اولین مشتری که بیعانه پرداخت کند برنده آن می‌شود.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setHoldMode('EXCLUSIVE')}
                  className={`rounded-2xl border p-3 text-right transition-colors cursor-pointer ${
                    holdMode === 'EXCLUSIVE'
                      ? 'border-[#6D28D9] bg-[#FAF8FF]'
                      : 'border-[#E6E0F5] bg-white hover:border-[#C4B5FD]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-black text-[#1E1433]">
                    <Lock className="w-3.5 h-3.5 text-[#6D28D9]" />
                    <span>قفل اختصاصی موقت</span>
                  </div>
                  <p className="mt-1 text-[11px] font-medium text-[#64748B] leading-relaxed">
                    ساعت تا پایان مهلت از تقویم عمومی مخفی می‌شود و فقط از طریق همین لینک قابل رزرو است.
                  </p>
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-[#EDE8F8] bg-[#FCFBFF] p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[#1E1433] inline-flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-[#6D28D9]" />
                  <span>تخفیف ویژه برای پر شدن سریع‌تر (اختیاری)</span>
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'NONE', label: 'بدون تخفیف' },
                    { id: 'PERCENT', label: 'تخفیف درصدی' },
                    { id: 'FIXED', label: 'تخفیف مبلغی' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setDiscountType(opt.id);
                      if (opt.id === 'NONE') setDiscountValueInput('');
                    }}
                    className={`min-h-[38px] rounded-xl border px-2 py-1.5 text-[11px] font-extrabold transition-colors cursor-pointer ${
                      discountType === opt.id
                        ? 'border-[#6D28D9] bg-white text-[#5B21B6]'
                        : 'border-[#E6E0F5] bg-transparent text-[#6E5C8A]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {discountType !== 'NONE' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <Input
                    dir="ltr"
                    inputMode="numeric"
                    value={discountValueInput}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setDiscountValueInput(e.target.value)
                    }
                    placeholder={
                      discountType === 'PERCENT'
                        ? 'مثلاً 15 (درصد)'
                        : 'مثلاً 100000 (تومان)'
                    }
                  />
                  <Input
                    value={discountCodeInput}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setDiscountCodeInput(e.target.value)
                    }
                    placeholder="عنوان یا کد نمایشی (اختیاری)"
                  />
                </div>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-[#4C3B69] tabular-nums pt-1 border-t border-[#F0EBF9]">
                <span>
                  قیمت نهایی:{' '}
                  <strong className="text-[#1E1433]">
                    {formatPriceToman(livePricing.finalPriceToman)}
                  </strong>
                  {livePricing.discountAmountToman > 0 ? (
                    <span className="text-emerald-700 mr-1.5">
                      ({formatPriceToman(livePricing.discountAmountToman)} تخفیف)
                    </span>
                  ) : null}
                </span>
                <span>
                  بیعانه آنلاین:{' '}
                  <strong className="text-[#0057FF]">
                    {formatPriceToman(depositPreview)}
                  </strong>
                </span>
              </div>
            </div>

            <Input
              value={noteInput}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setNoteInput(e.target.value)
              }
              placeholder="یادداشت کوتاه برای مشتری (مثلاً: به‌علت کنسلی مشتری، این ساعت امروز آزاد شد)"
            />

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#F0EBF9]">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onClose}
              >
                بستن
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                className="min-h-[42px]"
                disabled={isCreating}
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  {isCreating
                    ? 'در حال ساخت...'
                    : 'ساخت لینک و ارسال به مشتریان'}
                </span>
              </Button>
            </div>
          </form>
        ) : (
          <div className="space-y-3">
            {isLoadingOffers ? (
              <p className="text-xs text-center text-[#64748B] py-8">
                در حال دریافت لیست پیشنهادها...
              </p>
            ) : offers.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#DDD6FE] bg-[#FCFBFF] p-6 text-center space-y-2">
                <Hourglass className="w-7 h-7 text-[#8B7AA8] mx-auto" />
                <p className="text-xs font-extrabold text-[#1E1433]">
                  هنوز پیشنهاد ساعت خالی ثبت نکرده‌اید
                </p>
                <p className="text-[11px] text-[#64748B]">
                  ساعت‌های خالی امروز یا فردا را با مهلت محدود بسازید و لینک یا پیامک آن را برای مشتریانتان بفرستید.
                </p>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => setActiveTab('CREATE')}
                >
                  ساخت اولین پیشنهاد
                </Button>
              </div>
            ) : (
              <div className="max-h-[420px] overflow-y-auto space-y-2.5">
                {offers.map((offer) => {
                  const effectiveStatus = resolveEffectiveFlashOfferStatus(
                    offer,
                    nowMs
                  );
                  const offerPricing = computeFlashOfferPricing({
                    servicePriceToman: offer.servicePriceToman,
                    discountType: offer.discountType,
                    discountValue: offer.discountValue,
                  });
                  const countdown = formatFlashCountdownPersian(
                    offer.expiresAtMs,
                    nowMs
                  );
                  const statusLabel =
                    effectiveStatus === 'ACTIVE'
                      ? 'فعال'
                      : effectiveStatus === 'CLAIMED'
                        ? 'رزرو شد'
                        : effectiveStatus === 'EXPIRED'
                          ? 'منقضی'
                          : 'لغو شده';
                  const statusClass =
                    effectiveStatus === 'ACTIVE'
                      ? 'text-emerald-700'
                      : effectiveStatus === 'CLAIMED'
                        ? 'text-[#0057FF]'
                        : 'text-[#64748B]';

                  return (
                    <div
                      key={offer.id}
                      className="rounded-2xl border border-[#EAE4F6] bg-white p-3.5 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5 text-xs font-black text-[#1E1433]">
                            <span>{offer.serviceTitle}</span>
                            <span className="text-[#CBD5E1]">·</span>
                            <span className={statusClass}>{statusLabel}</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-[#64748B] tabular-nums">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 text-[#6D28D9]" />
                              {offer.dateJalali} ساعت {offer.timeSlot}
                            </span>
                            <span>·</span>
                            <span>
                              {offer.holdMode === 'EXCLUSIVE'
                                ? 'قفل اختصاصی'
                                : 'رقابتی'}
                            </span>
                            <span>·</span>
                            <span>
                              {formatPriceToman(offerPricing.finalPriceToman)}
                            </span>
                            {offer.smsSentCount ? (
                              <>
                                <span>·</span>
                                <span>
                                  {toPersianDigits(offer.smsSentCount)} پیامک
                                </span>
                              </>
                            ) : null}
                          </div>
                        </div>

                        {effectiveStatus === 'ACTIVE' ? (
                          <div className="text-left shrink-0 tabular-nums">
                            <div className="text-[10px] font-bold text-[#64748B]">
                              مهلت باقی‌مانده
                            </div>
                            <div className="text-xs font-black text-[#B45309]">
                              {countdown.compactClock}
                            </div>
                          </div>
                        ) : null}
                      </div>

                      {effectiveStatus === 'ACTIVE' ? (
                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#F4F0FC]">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => void handleCopyOfferLink(offer)}
                          >
                            <Copy className="w-3.5 h-3.5" />
                            <span>کپی لینک</span>
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setSharingOffer(offer);
                              setSelectedRecipientPhones([]);
                            }}
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>ارسال پیامک / اشتراک</span>
                          </Button>
                          <button
                            type="button"
                            onClick={() => void handleCancelOffer(offer)}
                            className="mr-auto inline-flex items-center gap-1 text-xs font-bold text-rose-600 hover:text-rose-700 px-2 py-1.5 rounded-xl hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>لغو</span>
                          </button>
                        </div>
                      ) : offer.claimedByName ? (
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#0057FF] pt-1 border-t border-[#F4F0FC]">
                          <Check className="w-3.5 h-3.5" />
                          <span>توسط {offer.claimedByName} رزرو شد</span>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
};
