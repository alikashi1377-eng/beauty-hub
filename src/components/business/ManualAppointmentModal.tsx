import React, { useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  CalendarPlus,
  Check,
  ChevronDown,
  Clock,
  Lock,
  Search,
  UserPlus,
} from 'lucide-react';
import {
  AppointmentItem,
  BusinessItem,
  CustomerRecord,
  ServiceItem,
  SpecialistItem,
} from '../../types';
import {
  findWorkingHourForDay,
  formatDurationMinutes,
  formatNumericInputWithCommas,
  formatPriceToman,
  formatWorkingHourBreakLabel,
  getUpcomingJalaliDays,
  isValidIranMobile,
  normalizeIranMobileInput,
  parseNumericInput,
  toPersianDigits,
} from '../../utils/formatters';
import {
  buildManualBookingSlots,
  computeAppointmentReminderSchedule,
  normalizeJalaliDateKey,
} from '../../utils/manualBookingEngine';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { FormField } from '../ui/FormField';
import { Input, Textarea } from '../ui/Input';

export interface ManualAppointmentPrefill {
  customerName?: string;
  customerPhone?: string;
  serviceId?: string;
  serviceTitle?: string;
  specialistId?: string;
  dateJalali?: string;
  timeSlot?: string;
  durationMinutes?: number;
  priceToman?: number;
  dayOffset?: number;
  modeTitle?: string;
}

interface ManualAppointmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  business: BusinessItem | null | undefined;
  services: ServiceItem[];
  specialists: SpecialistItem[];
  customers: CustomerRecord[];
  appointments: AppointmentItem[];
  prefill?: ManualAppointmentPrefill | null;
  onCreateManualAppointment: (input: {
    businessId?: string;
    customerName: string;
    customerPhone: string;
    serviceId?: string;
    serviceTitle: string;
    specialistId?: string;
    specialistName?: string;
    dateJalali: string;
    timeSlot: string;
    durationMinutes: number;
    priceToman: number;
    inPersonDepositToman?: number;
    notes?: string;
    autoReminderEnabled: boolean;
    reminderOffsetsHours?: number[];
    sendConfirmationSmsNow?: boolean;
    allowOutsideHours?: boolean;
  }) => Promise<{ ok: boolean; appointment?: AppointmentItem; error?: string }>;
  onSuccess?: (appointment: AppointmentItem) => void;
}

const DURATION_OPTIONS = [15, 30, 45, 60, 75, 90, 120, 150, 180];

const REMINDER_PRESETS: Array<{
  id: 'BOTH' | '24H' | '3H';
  label: string;
  offsets: number[];
}> = [
  { id: 'BOTH', label: '۲۴ ساعت و ۳ ساعت قبل', offsets: [24, 3] },
  { id: '24H', label: '۲۴ ساعت قبل', offsets: [24] },
  { id: '3H', label: '۳ ساعت قبل', offsets: [3] },
];

export const ManualAppointmentModal: React.FC<ManualAppointmentModalProps> = ({
  isOpen,
  onClose,
  business,
  services,
  specialists,
  customers,
  appointments,
  prefill,
  onCreateManualAppointment,
  onSuccess,
}) => {
  const upcomingDays = useMemo(() => getUpcomingJalaliDays(60), []);

  const [customerSearch, setCustomerSearch] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [customServiceTitle, setCustomServiceTitle] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [priceInput, setPriceInput] = useState('');
  const [selectedSpecialistId, setSelectedSpecialistId] = useState('');
  const [selectedDateJalali, setSelectedDateJalali] = useState(
    upcomingDays[0]?.dateJalali || ''
  );
  const [selectedTimeSlot, setSelectedTimeSlot] = useState('');
  const [allowOutsideHours, setAllowOutsideHours] = useState(false);
  const [autoReminderEnabled, setAutoReminderEnabled] = useState(true);
  const [reminderPresetId, setReminderPresetId] = useState<'BOTH' | '24H' | '3H'>(
    'BOTH'
  );
  const [sendConfirmationSmsNow, setSendConfirmationSmsNow] = useState(true);
  const [showOptionalExtra, setShowOptionalExtra] = useState(false);
  const [inPersonDepositInput, setInPersonDepositInput] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const activeServices = useMemo(
    () => services.filter((s) => s.isActive !== false),
    [services]
  );

  // مقداردهی اولیه هنگام باز شدن مودال (پشتیبانی از کلیک روی بازه خالی تقویم یا دکمه «رزرو جلسه بعدی»)
  useEffect(() => {
    if (!isOpen) return;
    setFormError('');
    setCustomerSearch('');
    setShowOptionalExtra(false);
    setInPersonDepositInput('');
    setNotes('');
    setAllowOutsideHours(false);
    setAutoReminderEnabled(true);
    setReminderPresetId('BOTH');
    setSendConfirmationSmsNow(true);

    setCustomerName(prefill?.customerName || '');
    setCustomerPhone(prefill?.customerPhone || '');

    const matchedService =
      (prefill?.serviceId
        ? activeServices.find((s) => s.id === prefill.serviceId)
        : undefined) ??
      (prefill?.serviceTitle
        ? activeServices.find((s) => s.title === prefill.serviceTitle)
        : undefined) ??
      activeServices[0];

    if (matchedService) {
      setSelectedServiceId(matchedService.id);
      setCustomServiceTitle(matchedService.title);
      setDurationMinutes(
        prefill?.durationMinutes || matchedService.durationMinutes || 45
      );
      setPriceInput(
        formatNumericInputWithCommas(
          prefill?.priceToman ?? matchedService.priceToman ?? 0
        )
      );
    } else {
      setSelectedServiceId('CUSTOM');
      setCustomServiceTitle(prefill?.serviceTitle || '');
      setDurationMinutes(prefill?.durationMinutes || 45);
      setPriceInput(
        prefill?.priceToman ? formatNumericInputWithCommas(prefill.priceToman) : ''
      );
    }

    const matchedSpec =
      (prefill?.specialistId
        ? specialists.find((sp) => sp.id === prefill.specialistId)
        : undefined) ?? specialists[0];
    setSelectedSpecialistId(matchedSpec?.id || '');

    let initialDate = upcomingDays[0]?.dateJalali || '';
    if (prefill?.dateJalali) {
      const norm = normalizeJalaliDateKey(prefill.dateJalali);
      const found = upcomingDays.find(
        (d) => normalizeJalaliDateKey(d.dateJalali) === norm
      );
      initialDate = found ? found.dateJalali : prefill.dateJalali;
    } else if (typeof prefill?.dayOffset === 'number') {
      const clampedIdx = Math.max(
        0,
        Math.min(upcomingDays.length - 1, prefill.dayOffset)
      );
      initialDate = upcomingDays[clampedIdx]?.dateJalali || initialDate;
    }
    setSelectedDateJalali(initialDate);
    setSelectedTimeSlot(prefill?.timeSlot ? toPersianDigits(prefill.timeSlot) : '');
  }, [isOpen, prefill, activeServices, specialists, upcomingDays]);

  const selectedDayMeta = useMemo(() => {
    const norm = normalizeJalaliDateKey(selectedDateJalali);
    return (
      upcomingDays.find((d) => normalizeJalaliDateKey(d.dateJalali) === norm) ??
      upcomingDays[0]
    );
  }, [upcomingDays, selectedDateJalali]);

  const dayWorkingHour = useMemo(() => {
    if (!business?.workingHours || !selectedDayMeta) return undefined;
    return findWorkingHourForDay(business.workingHours, selectedDayMeta.dayName);
  }, [business, selectedDayMeta]);

  const dayBreakLabel = useMemo(
    () => formatWorkingHourBreakLabel(dayWorkingHour),
    [dayWorkingHour]
  );

  const selectedSpecialist = useMemo(
    () =>
      specialists.find((sp) => sp.id === selectedSpecialistId) ?? specialists[0],
    [specialists, selectedSpecialistId]
  );

  const slotOptions = useMemo(
    () =>
      buildManualBookingSlots({
        dayWorkingHour,
        appointments,
        businessId: business?.id || '',
        businessSlug: business?.slug,
        businessName: business?.name,
        dateJalali: selectedDateJalali,
        durationMinutes,
        specialistId: selectedSpecialist?.id,
        specialistName: selectedSpecialist?.fullName,
        totalSpecialistsCount: Math.max(1, specialists.length),
        allowOutsideWorkingHours: allowOutsideHours,
      }),
    [
      dayWorkingHour,
      appointments,
      business?.id,
      business?.slug,
      business?.name,
      selectedDateJalali,
      durationMinutes,
      selectedSpecialist?.id,
      selectedSpecialist?.fullName,
      specialists.length,
      allowOutsideHours,
    ]
  );

  const availableSlotsCount = useMemo(
    () => slotOptions.filter((s) => s.available).length,
    [slotOptions]
  );

  // اگر ساعت انتخاب‌شده دیگر آزاد نبود، به‌صورت خودکار اولین بازه آزاد را پیشنهاد بده
  useEffect(() => {
    if (!isOpen) return;
    const isStillFree = slotOptions.some(
      (s) => s.time === selectedTimeSlot && s.available
    );
    if (!isStillFree) {
      const firstFree = slotOptions.find((s) => s.available);
      setSelectedTimeSlot(firstFree?.time || '');
    }
  }, [isOpen, slotOptions, selectedTimeSlot]);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    const list = customers.filter((c) => {
      if (!q) return true;
      const phone = normalizeIranMobileInput(c.phone || c.phoneMasked || '');
      return (
        c.fullName.toLowerCase().includes(q) ||
        phone.includes(normalizeIranMobileInput(q))
      );
    });
    return list.slice(0, 6);
  }, [customers, customerSearch]);

  const activeReminderPreset =
    REMINDER_PRESETS.find((p) => p.id === reminderPresetId) ??
    REMINDER_PRESETS[0];

  const reminderPreview = useMemo(
    () =>
      computeAppointmentReminderSchedule({
        dateJalali: selectedDateJalali,
        timeSlot: selectedTimeSlot || '۱۰:۰۰',
        autoReminderEnabled,
        reminderOffsetsHours: activeReminderPreset.offsets,
      }),
    [
      selectedDateJalali,
      selectedTimeSlot,
      autoReminderEnabled,
      activeReminderPreset.offsets,
    ]
  );

  const selectedSlotDetail = slotOptions.find(
    (s) => s.time === selectedTimeSlot
  );

  const handleSelectService = (val: string) => {
    setSelectedServiceId(val);
    if (val === 'CUSTOM') {
      setCustomServiceTitle('');
      return;
    }
    const srv = activeServices.find((s) => s.id === val);
    if (srv) {
      setCustomServiceTitle(srv.title);
      setDurationMinutes(srv.durationMinutes || 45);
      setPriceInput(formatNumericInputWithCommas(srv.priceToman || 0));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanName = customerName.trim();
    if (cleanName.length < 2) {
      setFormError('لطفاً نام و نام خانوادگی مشتری را وارد کنید.');
      return;
    }

    const cleanPhone = normalizeIranMobileInput(customerPhone);
    if (
      (autoReminderEnabled || sendConfirmationSmsNow) &&
      !isValidIranMobile(cleanPhone)
    ) {
      setFormError(
        'برای ارسال پیامک یادآور خودکار، شماره موبایل معتبر ۱۱ رقمی (مثلاً ۰۹۱۳۱۲۳۴۵۶۷) وارد کنید یا یادآور را غیرفعال کنید.'
      );
      return;
    }

    const resolvedServiceTitle =
      selectedServiceId === 'CUSTOM'
        ? customServiceTitle.trim()
        : activeServices.find((s) => s.id === selectedServiceId)?.title ||
          customServiceTitle.trim();
    if (!resolvedServiceTitle) {
      setFormError('لطفاً خدمت موردنظر مشتری را انتخاب یا وارد کنید.');
      return;
    }

    if (!selectedDateJalali || !selectedTimeSlot) {
      setFormError('لطفاً یک بازه زمانی آزاد از تقویم انتخاب کنید.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await onCreateManualAppointment({
        businessId: business?.id,
        customerName: cleanName,
        customerPhone: cleanPhone,
        serviceId:
          selectedServiceId && selectedServiceId !== 'CUSTOM'
            ? selectedServiceId
            : undefined,
        serviceTitle: resolvedServiceTitle,
        specialistId: selectedSpecialist?.id,
        specialistName: selectedSpecialist?.fullName,
        dateJalali: selectedDateJalali,
        timeSlot: selectedTimeSlot,
        durationMinutes,
        priceToman: parseNumericInput(priceInput),
        inPersonDepositToman: parseNumericInput(inPersonDepositInput),
        notes: notes.trim() || undefined,
        autoReminderEnabled: autoReminderEnabled && isValidIranMobile(cleanPhone),
        reminderOffsetsHours: activeReminderPreset.offsets,
        sendConfirmationSmsNow:
          sendConfirmationSmsNow && isValidIranMobile(cleanPhone),
        allowOutsideHours,
      });

      if (!res.ok) {
        setFormError(res.error || 'امکان ثبت نوبت در این بازه زمانی وجود ندارد.');
        return;
      }

      if (res.appointment && onSuccess) {
        onSuccess(res.appointment);
      }
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const quickDateShortcuts = [
    { label: 'امروز', offset: 0 },
    { label: 'فردا', offset: 1 },
    { label: 'هفته بعد (+۷ روز)', offset: 7 },
    { label: '۲ هفته بعد', offset: 14 },
    { label: '۳ هفته بعد', offset: 21 },
    { label: 'ماه بعد (+۳۰ روز)', offset: 30 },
  ];

  const dayAppointmentCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const apt of appointments) {
      if (apt.status === 'CANCELLED') continue;
      const key = normalizeJalaliDateKey(apt.dateJalali);
      map.set(key, (map.get(key) || 0) + 1);
    }
    return map;
  }, [appointments]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={prefill?.modeTitle || 'ثبت نوبت دستی / جلسه بعدی مشتری'}
      description="بازه انتخابی بلافاصله در تقویم سالن و صفحه رزرو آنلاین قفل می‌شود"
      size="lg"
    >
      <form
        id="manual-appointment-form"
        onSubmit={(e) => void handleSubmit(e)}
        className="space-y-3"
      >
        {/* ۱. اطلاعات مشتری + انتخاب سریع از باشگاه مشتریان */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-[#1E1B2E] inline-flex items-center gap-1.5">
              <UserPlus className="w-3.5 h-3.5 text-[#0057FF]" />
              <span>مشخصات مشتری</span>
            </span>
            {customers.length > 0 ? (
              <span className="text-[11px] text-[#64748B]">
                انتخاب سریع یا ورود مشتری جدید
              </span>
            ) : null}
          </div>

          {customers.length > 0 ? (
            <div className="space-y-1.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  placeholder="جستجو در مشتریان قبلی سالن (نام یا شماره)..."
                  aria-label="جستجو در مشتریان قبلی سالن"
                  className="w-full pr-8 pl-3 py-1.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#061138] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0057FF]"
                />
              </div>
              {filteredCustomers.length > 0 ? (
                <div
                  data-no-swipe="true"
                  className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
                >
                  {filteredCustomers.map((c) => {
                    const cPhone = normalizeIranMobileInput(
                      c.phone || c.phoneMasked || ''
                    );
                    const isPicked =
                      customerName.trim() === c.fullName.trim() &&
                      normalizeIranMobileInput(customerPhone) === cPhone;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setCustomerName(c.fullName);
                          if (isValidIranMobile(cPhone)) {
                            setCustomerPhone(cPhone);
                          }
                        }}
                        className={`px-2.5 py-1 rounded-xl text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                          isPicked
                            ? 'bg-[#0057FF] text-white border-[#0057FF]'
                            : 'bg-white text-[#334155] border-[#E2E8F0] hover:border-[#0057FF]/50'
                        }`}
                      >
                        {c.fullName}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <FormField
              id="manual-apt-customer-name"
              label="نام و نام خانوادگی مشتری"
              required
            >
              <Input
                id="manual-apt-customer-name"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="مثلاً: نیلوفر کاظمی"
              />
            </FormField>
            <FormField
              id="manual-apt-customer-phone"
              label="شماره موبایل (جهت پیامک یادآور)"
              required={autoReminderEnabled}
            >
              <Input
                id="manual-apt-customer-phone"
                dir="ltr"
                inputMode="tel"
                value={customerPhone}
                onChange={(e) =>
                  setCustomerPhone(normalizeIranMobileInput(e.target.value))
                }
                placeholder="09131234567"
              />
            </FormField>
          </div>
        </div>

        {/* ۲. خدمت، مدت زمان و متخصص */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-2 border-t border-[#E6E0F5]">
          <div className={specialists.length > 1 ? 'sm:col-span-5' : 'sm:col-span-6'}>
            <FormField id="manual-apt-service" label="انتخاب خدمت" required>
              <div className="relative">
                <select
                  id="manual-apt-service"
                  value={selectedServiceId}
                  onChange={(e) => handleSelectService(e.target.value)}
                  className="w-full h-10 pr-3 pl-8 rounded-xl border border-[#CBD5E1] bg-white text-xs font-bold text-[#1E1B2E] appearance-none truncate focus:outline-none focus:border-[#0057FF]"
                >
                  {activeServices.map((srv) => (
                    <option key={srv.id} value={srv.id}>
                      {srv.title} ({formatDurationMinutes(srv.durationMinutes)} ·{' '}
                      {formatPriceToman(srv.priceToman)})
                    </option>
                  ))}
                  <option value="CUSTOM">+ خدمت دلخواه / ترمیم ویژه</option>
                </select>
                <ChevronDown className="w-4 h-4 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </FormField>
          </div>

          {specialists.length > 1 ? (
            <div className="sm:col-span-4">
              <FormField id="manual-apt-specialist" label="متخصص انجام‌دهنده">
                <div className="relative">
                  <select
                    id="manual-apt-specialist"
                    value={selectedSpecialistId}
                    onChange={(e) => setSelectedSpecialistId(e.target.value)}
                    className="w-full h-10 pr-3 pl-8 rounded-xl border border-[#CBD5E1] bg-white text-xs font-bold text-[#1E1B2E] appearance-none truncate focus:outline-none focus:border-[#0057FF]"
                  >
                    {specialists.map((sp) => (
                      <option key={sp.id} value={sp.id}>
                        {sp.fullName}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </FormField>
            </div>
          ) : null}

          <div className={specialists.length > 1 ? 'sm:col-span-3' : 'sm:col-span-3'}>
            <FormField id="manual-apt-duration" label="مدت اشغال تقویم">
              <div className="relative">
                <select
                  id="manual-apt-duration"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="w-full h-10 pr-3 pl-8 rounded-xl border border-[#CBD5E1] bg-white text-xs font-bold text-[#1E1B2E] tabular-nums appearance-none focus:outline-none focus:border-[#0057FF]"
                >
                  {DURATION_OPTIONS.map((m) => (
                    <option key={m} value={m}>
                      {formatDurationMinutes(m)}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </FormField>
          </div>

          {specialists.length <= 1 ? (
            <div className="sm:col-span-3">
              <FormField id="manual-apt-price" label="مبلغ خدمت (تومان)">
                <Input
                  id="manual-apt-price"
                  dir="ltr"
                  inputMode="numeric"
                  value={priceInput}
                  onChange={(e) =>
                    setPriceInput(formatNumericInputWithCommas(e.target.value))
                  }
                  placeholder="450,000"
                />
              </FormField>
            </div>
          ) : null}
        </div>

        {selectedServiceId === 'CUSTOM' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <FormField
              id="manual-apt-custom-service"
              label="عنوان خدمت دلخواه"
              required
            >
              <Input
                id="manual-apt-custom-service"
                value={customServiceTitle}
                onChange={(e) => setCustomServiceTitle(e.target.value)}
                placeholder="مثلاً: ترمیم جلسه دوم ناخن یا شارژ لیزر"
              />
            </FormField>
            {specialists.length > 1 ? (
              <FormField id="manual-apt-price-multi" label="مبلغ خدمت (تومان)">
                <Input
                  id="manual-apt-price-multi"
                  dir="ltr"
                  inputMode="numeric"
                  value={priceInput}
                  onChange={(e) =>
                    setPriceInput(formatNumericInputWithCommas(e.target.value))
                  }
                  placeholder="450,000"
                />
              </FormField>
            ) : null}
          </div>
        ) : null}

        {/* ۳. انتخاب تاریخ (تا ۶۰ روز آینده با میانبرهای جلسه بعدی) */}
        <div className="space-y-2 pt-2 border-t border-[#E6E0F5]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-[#1E1B2E] inline-flex items-center gap-1.5">
              <CalendarPlus className="w-3.5 h-3.5 text-[#7C3AED]" />
              <span>تاریخ جلسه</span>
            </span>
            <span className="text-[11px] font-bold text-[#6D28D9] tabular-nums">
              {selectedDayMeta?.fullLabel} ({selectedDateJalali})
            </span>
          </div>

          {/* میانبرهای سریع رزرو جلسه بعدی (هفته بعد، دو هفته بعد، ماه بعد) */}
          <div
            data-no-swipe="true"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
          >
            {quickDateShortcuts.map((sc) => {
              const targetDay = upcomingDays[sc.offset];
              if (!targetDay) return null;
              const isSelected =
                normalizeJalaliDateKey(selectedDateJalali) ===
                normalizeJalaliDateKey(targetDay.dateJalali);
              return (
                <button
                  key={sc.label}
                  type="button"
                  data-quick-date-offset={sc.offset}
                  onClick={() => setSelectedDateJalali(targetDay.dateJalali)}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                    isSelected
                      ? 'bg-[#7C3AED] text-white border-[#7C3AED]'
                      : 'bg-[#FAF8FF] text-[#4C1D95] border-[#DDD6FE] hover:border-[#7C3AED]'
                  }`}
                >
                  {sc.label}
                </button>
              );
            })}
          </div>

          {/* نوار افقی تقویم ۶۰ روز آینده */}
          <div
            data-no-swipe="true"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1"
          >
            {upcomingDays.map((day) => {
              const normKey = normalizeJalaliDateKey(day.dateJalali);
              const isSelected =
                normalizeJalaliDateKey(selectedDateJalali) === normKey;
              const bookedCount = dayAppointmentCounts.get(normKey) || 0;
              return (
                <button
                  key={day.dateJalali}
                  type="button"
                  onClick={() => setSelectedDateJalali(day.dateJalali)}
                  className={`min-w-[66px] px-2 py-1.5 rounded-xl border text-center transition-all cursor-pointer shrink-0 ${
                    isSelected
                      ? 'bg-[#061138] text-white border-[#061138] shadow-xs'
                      : 'bg-white text-[#1E1B2E] border-[#E2E8F0] hover:border-[#8B5CF6]'
                  }`}
                >
                  <span
                    className={`block text-[10px] font-bold truncate ${
                      isSelected ? 'text-white/80' : 'text-[#64748B]'
                    }`}
                  >
                    {day.dayName}
                  </span>
                  <span className="block text-sm font-extrabold tabular-nums mt-0.5">
                    {day.dayNumberPersian}
                  </span>
                  <span
                    className={`block text-[10px] truncate ${
                      isSelected ? 'text-[#38BDF8]' : 'text-[#64748B]'
                    }`}
                  >
                    {day.monthNamePersian}
                  </span>
                  {bookedCount > 0 ? (
                    <span
                      className={`block text-[9px] font-bold mt-0.5 tabular-nums ${
                        isSelected ? 'text-[#FDE68A]' : 'text-[#7C3AED]'
                      }`}
                    >
                      {toPersianDigits(bookedCount)} نوبت
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        {/* ۴. انتخاب ساعت بدون تداخل با تقویم آنلاین و حضوری */}
        <div className="space-y-2 pt-2 border-t border-[#E6E0F5]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-[#1E1B2E] inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#0057FF]" />
              <span>انتخاب ساعت آزاد</span>
              <span className="text-[11px] font-bold text-[#64748B] tabular-nums">
                ({toPersianDigits(availableSlotsCount)} بازه آزاد)
              </span>
            </span>
            {selectedSlotDetail?.available ? (
              <span className="text-[11px] font-extrabold text-[#059669] tabular-nums">
                بازه قفل‌شده: {selectedSlotDetail.time} تا{' '}
                {selectedSlotDetail.endLabel}
              </span>
            ) : null}
          </div>

          {dayBreakLabel && dayWorkingHour?.isOpen !== false ? (
            <div className="px-3 py-1.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[11px] font-bold text-[#92400E] tabular-nums">
              ساعت استراحت {selectedDayMeta?.dayName}: {dayBreakLabel} (خارج از بازه پذیرش)
            </div>
          ) : null}

          {dayWorkingHour && !dayWorkingHour.isOpen && !allowOutsideHours ? (
            <div className="p-3 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[#92400E]">
                روز {selectedDayMeta?.dayName} در ساعات کاری سالن تعطیل تنظیم شده است.
              </span>
              <button
                type="button"
                onClick={() => setAllowOutsideHours(true)}
                className="px-2.5 py-1 rounded-lg bg-white border border-[#F59E0B] text-[#92400E] text-[11px] font-extrabold cursor-pointer hover:bg-[#FEF3C7]"
              >
                ثبت نوبت ویژه در روز تعطیل
              </button>
            </div>
          ) : (
            <div
              data-manual-slot-grid
              className="grid grid-cols-3 sm:grid-cols-5 gap-1.5 max-h-36 overflow-y-auto p-1"
            >
              {slotOptions.map((slot) => {
                const isSelected =
                  slot.available && selectedTimeSlot === slot.time;
                const isBooked = slot.reason === 'BOOKED';
                return (
                  <button
                    key={slot.time}
                    type="button"
                    disabled={!slot.available}
                    data-manual-slot={slot.time}
                    data-slot-status={
                      slot.available ? 'free' : isBooked ? 'booked' : 'outside'
                    }
                    title={
                      isBooked && slot.conflictingAppointment
                        ? `اشغال توسط ${slot.conflictingAppointment.customerName} (${slot.conflictingAppointment.serviceTitle})`
                        : slot.reason === 'OUTSIDE_HOURS'
                          ? 'مدت خدمت از ساعت پایان شیفت بیشتر است'
                          : `انتخاب ساعت ${slot.time} تا ${slot.endLabel}`
                    }
                    onClick={() => {
                      if (slot.available) setSelectedTimeSlot(slot.time);
                    }}
                    className={`px-2 py-2 rounded-xl border text-center transition-all tabular-nums ${
                      isSelected
                        ? 'bg-[#0057FF] text-white border-[#0057FF] shadow-xs cursor-pointer'
                        : slot.available
                          ? 'bg-white text-[#1E1B2E] border-[#CBD5E1] hover:border-[#0057FF] hover:bg-[#EFF6FF] cursor-pointer'
                          : isBooked
                            ? 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA] cursor-not-allowed opacity-85'
                            : 'bg-[#F1F5F9] text-[#94A3B8] border-[#E2E8F0] cursor-not-allowed opacity-65'
                    }`}
                  >
                    <span className="block text-xs font-extrabold">
                      {slot.time}
                    </span>
                    {isBooked ? (
                      <span className="mt-0.5 inline-flex items-center justify-center gap-0.5 text-[9px] font-bold text-[#B91C1C] truncate max-w-full">
                        <Lock className="w-2.5 h-2.5 shrink-0" />
                        <span className="truncate">
                          {slot.conflictingAppointment?.customerName.split(' ')[0] ||
                            'رزرو شده'}
                        </span>
                      </span>
                    ) : slot.reason === 'OUTSIDE_HOURS' ? (
                      <span className="block text-[9px] mt-0.5">پایان شیفت</span>
                    ) : (
                      <span
                        className={`block text-[9px] mt-0.5 ${
                          isSelected ? 'text-white/85' : 'text-[#059669]'
                        }`}
                      >
                        آزاد
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* ۵. یادآور خودکار پیامکی (تضمین ارسال حتی برای نوبت‌های هفته یا ماه آینده) */}
        <div className="p-3 rounded-2xl bg-[#F8FAFF] border border-[#BFDBFE] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoReminderEnabled}
                onChange={(e) => setAutoReminderEnabled(e.target.checked)}
                className="w-4 h-4 accent-[#0057FF] cursor-pointer"
              />
              <span className="text-xs font-extrabold text-[#061138] inline-flex items-center gap-1.5">
                <BellRing className="w-3.5 h-3.5 text-[#0057FF]" />
                <span>پیامک یادآور خودکار پیش از نوبت فعال باشد</span>
              </span>
            </label>
          </div>

          {autoReminderEnabled ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {REMINDER_PRESETS.map((preset) => {
                  const active = reminderPresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setReminderPresetId(preset.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer border ${
                        active
                          ? 'bg-[#0057FF] text-white border-[#0057FF]'
                          : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#0057FF]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] font-bold text-[#1E40AF] leading-relaxed">
                {reminderPreview.nextReminderLabel} — حتی اگر نوبت برای هفته یا ماه آینده باشد، سیستم به‌صورت خودکار یادآور را ارسال می‌کند.
              </p>
            </div>
          ) : null}

          <label className="inline-flex items-center gap-2 pt-1 border-t border-[#DBEAFE] w-full cursor-pointer select-none text-[11px] font-bold text-[#334155]">
            <input
              type="checkbox"
              checked={sendConfirmationSmsNow}
              onChange={(e) => setSendConfirmationSmsNow(e.target.checked)}
              className="w-3.5 h-3.5 accent-[#0057FF] cursor-pointer"
            />
            <span>ارسال پیامک تایید رزرو همین الان به شماره مشتری</span>
          </label>
        </div>

        {/* ۶. گزینه‌های اختیاری (بیعانه حضوری / یادداشت) */}
        <div className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
          <button
            type="button"
            aria-expanded={showOptionalExtra}
            onClick={() => setShowOptionalExtra((v) => !v)}
            className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-[#475569] hover:bg-[#F8FAFC] cursor-pointer"
          >
            <span>یادداشت جلسه یا بیعانه دریافتی حضوری (اختیاری)</span>
            <ChevronDown
              className={`w-4 h-4 transition-transform ${
                showOptionalExtra ? 'rotate-180 text-[#0057FF]' : ''
              }`}
            />
          </button>
          {showOptionalExtra ? (
            <div className="px-3.5 pb-3.5 pt-2 border-t border-[#E2E8F0] space-y-2.5">
              <FormField
                id="manual-apt-deposit"
                label="بیعانه دریافتی حضوری / کارت‌به‌کارت (تومان — اختیاری)"
              >
                <Input
                  id="manual-apt-deposit"
                  dir="ltr"
                  inputMode="numeric"
                  value={inPersonDepositInput}
                  onChange={(e) =>
                    setInPersonDepositInput(
                      formatNumericInputWithCommas(e.target.value)
                    )
                  }
                  placeholder="0"
                />
              </FormField>
              <FormField id="manual-apt-notes" label="توضیحات یا کد رنگ / یادداشت">
                <Textarea
                  id="manual-apt-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="مثلاً: جلسه دوم شارژ لیزر یا فرمول رنگ موی مشتری..."
                />
              </FormField>
            </div>
          ) : null}
        </div>

        {formError ? (
          <div
            role="alert"
            className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs font-extrabold text-[#B91C1C]"
          >
            {formError}
          </div>
        ) : null}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E6E0F5]">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={submitting}
          >
            انصراف
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={submitting || !selectedTimeSlot}
          >
            <Check className="w-4 h-4" />
            <span>
              {submitting ? 'در حال ثبت و قفل بازه...' : 'ثبت نوبت و قفل در تقویم'}
            </span>
          </Button>
        </div>
      </form>
    </Modal>
  );
};
