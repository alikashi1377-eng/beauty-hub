import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  BellRing,
  CalendarPlus,
  Check,
  ChevronDown,
  Clock,
  Lock,
  Search,
  UserPlus,
  Users,
  X,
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
import { resolveBusinessSubscriptionQuotaStatus } from '../../utils/financialEngine';
import {
  canCreateManualBookingForCustomer,
  extractCustomerMobile11,
  validateManualBookingPhoneInput,
} from '../../utils/panelBusinessLogic';
import { getBlockedIntervalsForDay } from '../../utils/timeBlockerLogic';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { FormField } from '../ui/FormField';
import { Input, Textarea } from '../ui/Input';
import { ClickPopover } from '../ui/ClickPopover';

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
    overwriteExistingCustomerName?: boolean;
  }) => Promise<{ ok: boolean; appointment?: AppointmentItem; error?: string }>;
  onSuccess?: (appointment: AppointmentItem) => void;
}

const DURATION_OPTIONS = [15, 30, 45, 60, 75, 90, 120, 150, 180];

const REMINDER_PRESETS: Array<{
  id: 'BOTH' | '24H' | '3H';
  label: string;
  offsets: number[];
}> = [
  { id: 'BOTH', label: '۲۴ و ۳ ساعت قبل', offsets: [24, 3] },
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
  const submittingRef = useRef(false);
  const [serviceDropdownOpen, setServiceDropdownOpen] = useState(false);
  const [customerPickerOpen, setCustomerPickerOpen] = useState(false);
  const [customerPickerSearch, setCustomerPickerSearch] = useState('');

  const serviceDropdownRef = useRef<HTMLDivElement | null>(null);
  const customerPickerRef = useRef<HTMLDivElement | null>(null);
  const dayChipRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const activeServices = useMemo(
    () => services.filter((s) => s.isActive !== false),
    [services]
  );

  // نگه داشتن آخرین مقادیر در ref تا رفرش‌های دوره‌ای پس‌زمینه هیچ‌وقت فرم در حال تایپ را پاک نکنند
  const activeServicesRef = useRef(activeServices);
  activeServicesRef.current = activeServices;
  const specialistsRef = useRef(specialists);
  specialistsRef.current = specialists;
  const prefillRef = useRef(prefill);
  prefillRef.current = prefill;

  const wasOpenRef = useRef(false);
  const lastPrefillKeyRef = useRef('');

  const prefillKey = useMemo(
    () => (prefill ? JSON.stringify(prefill) : ''),
    [prefill]
  );

  // مقداردهی اولیه فقط هنگام باز شدن مودال (یا تغییر واقعی prefill) — کاملاً مقاوم در برابر رندر مجدد والد
  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      lastPrefillKeyRef.current = '';
      return;
    }

    const justOpened = !wasOpenRef.current;
    const prefillChangedWhileOpen =
      Boolean(prefillKey) && prefillKey !== lastPrefillKeyRef.current;

    if (!justOpened && !prefillChangedWhileOpen) {
      return;
    }

    wasOpenRef.current = true;
    lastPrefillKeyRef.current = prefillKey;

    const currentPrefill = prefillRef.current;
    const currentServices = activeServicesRef.current;
    const currentSpecialists = specialistsRef.current;

    setFormError('');
    setServiceDropdownOpen(false);
    setCustomerPickerOpen(false);
    setCustomerPickerSearch('');
    setShowOptionalExtra(false);
    setInPersonDepositInput('');
    setNotes('');
    setAllowOutsideHours(false);
    setAutoReminderEnabled(true);
    setReminderPresetId('BOTH');
    setSendConfirmationSmsNow(true);

    setCustomerName(currentPrefill?.customerName || '');
    setCustomerPhone(
      currentPrefill?.customerPhone
        ? normalizeIranMobileInput(currentPrefill.customerPhone)
        : ''
    );

    const matchedService =
      (currentPrefill?.serviceId
        ? currentServices.find((s) => s.id === currentPrefill.serviceId)
        : undefined) ??
      (currentPrefill?.serviceTitle
        ? currentServices.find((s) => s.title === currentPrefill.serviceTitle)
        : undefined) ??
      currentServices[0];

    if (matchedService) {
      setSelectedServiceId(matchedService.id);
      setCustomServiceTitle(matchedService.title);
      setDurationMinutes(
        currentPrefill?.durationMinutes || matchedService.durationMinutes || 45
      );
      setPriceInput(
        formatNumericInputWithCommas(
          currentPrefill?.priceToman ?? matchedService.priceToman ?? 0
        )
      );
    } else {
      setSelectedServiceId('CUSTOM');
      setCustomServiceTitle(currentPrefill?.serviceTitle || '');
      setDurationMinutes(currentPrefill?.durationMinutes || 45);
      setPriceInput(
        currentPrefill?.priceToman
          ? formatNumericInputWithCommas(currentPrefill.priceToman)
          : ''
      );
    }

    const matchedSpec =
      (currentPrefill?.specialistId
        ? currentSpecialists.find((sp) => sp.id === currentPrefill.specialistId)
        : undefined) ?? currentSpecialists[0];
    setSelectedSpecialistId(matchedSpec?.id || '');

    let initialDate = upcomingDays[0]?.dateJalali || '';
    if (currentPrefill?.dateJalali) {
      const norm = normalizeJalaliDateKey(currentPrefill.dateJalali);
      const found = upcomingDays.find(
        (d) => normalizeJalaliDateKey(d.dateJalali) === norm
      );
      initialDate = found ? found.dateJalali : currentPrefill.dateJalali;
    } else if (typeof currentPrefill?.dayOffset === 'number') {
      const clampedIdx = Math.max(
        0,
        Math.min(upcomingDays.length - 1, currentPrefill.dayOffset)
      );
      initialDate = upcomingDays[clampedIdx]?.dateJalali || initialDate;
    }
    setSelectedDateJalali(initialDate);
    setSelectedTimeSlot(
      currentPrefill?.timeSlot ? toPersianDigits(currentPrefill.timeSlot) : ''
    );
    userSelectedCustomServiceRef.current = false;
    setOverwriteExistingCustomerName(false);
  }, [isOpen, prefillKey, upcomingDays]);

  const userSelectedCustomServiceRef = useRef(false);
  const [overwriteExistingCustomerName, setOverwriteExistingCustomerName] =
    useState(false);

  // اگر لیست خدمات یا متخصصان با تاخیر لود شد و هنوز انتخابی نشده بود، بدون دست زدن به اطلاعات تایپ‌شده مقدار پیش‌فرض بگذار
  useEffect(() => {
    if (!isOpen) return;
    if (!selectedSpecialistId && specialists.length > 0) {
      setSelectedSpecialistId(specialists[0].id);
    }
  }, [isOpen, specialists, selectedSpecialistId]);

  useEffect(() => {
    if (!isOpen) return;
    if (userSelectedCustomServiceRef.current) return;
    if (
      selectedServiceId === 'CUSTOM' &&
      !customServiceTitle.trim() &&
      activeServices.length > 0
    ) {
      const firstSrv = activeServices[0];
      setSelectedServiceId(firstSrv.id);
      setCustomServiceTitle(firstSrv.title);
      setDurationMinutes(firstSrv.durationMinutes || 45);
      setPriceInput(formatNumericInputWithCommas(firstSrv.priceToman || 0));
    }
  }, [isOpen, activeServices, selectedServiceId, customServiceTitle]);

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

  useEffect(() => {
    if (!serviceDropdownOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (
        serviceDropdownRef.current &&
        !serviceDropdownRef.current.contains(e.target as Node)
      ) {
        setServiceDropdownOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setServiceDropdownOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [serviceDropdownOpen]);

  useEffect(() => {
    if (!customerPickerOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (
        customerPickerRef.current &&
        !customerPickerRef.current.contains(e.target as Node)
      ) {
        setCustomerPickerOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCustomerPickerOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [customerPickerOpen]);

  useEffect(() => {
    if (!isOpen || !selectedDateJalali) return;
    const norm = normalizeJalaliDateKey(selectedDateJalali);
    const chip = dayChipRefs.current[norm];
    if (chip) {
      chip.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  }, [isOpen, selectedDateJalali]);

  const selectedSpecialist = useMemo(
    () =>
      specialists.find((sp) => sp.id === selectedSpecialistId) ?? specialists[0],
    [specialists, selectedSpecialistId]
  );

  const dayBlockedIntervals = useMemo(
    () =>
      getBlockedIntervalsForDay(business?.blockedTimeSlots, {
        dateJalali: selectedDateJalali,
        dayName: selectedDayMeta?.dayName,
        serviceId:
          selectedServiceId && selectedServiceId !== 'CUSTOM'
            ? selectedServiceId
            : undefined,
      }),
    [
      business?.blockedTimeSlots,
      selectedDateJalali,
      selectedDayMeta?.dayName,
      selectedServiceId,
    ]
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
        blockedIntervals: dayBlockedIntervals,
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
      dayBlockedIntervals,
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

  // فهرست مرتب‌شده مشتریان قبلی سالن (پرونده‌های دارای نام معتبر)
  const orderedExistingCustomers = useMemo(() => {
    if (customers.length === 0) return [];
    return [...customers].sort((a, b) => {
      const aHasPhone = extractCustomerMobile11(a.phone, a.phoneMasked) ? 1 : 0;
      const bHasPhone = extractCustomerMobile11(b.phone, b.phoneMasked) ? 1 : 0;
      if (aHasPhone !== bHasPhone) return bHasPhone - aHasPhone;
      return (b.totalVisits || 0) - (a.totalVisits || 0);
    });
  }, [customers]);

  // فیلتر هوشمند مشتریان قبلی در پنل کشویی انتخاب سریع
  const pickerFilteredCustomers = useMemo(() => {
    const rawQ = customerPickerSearch.trim();
    if (!rawQ) return orderedExistingCustomers;
    const nameQ = rawQ.toLowerCase();
    const phoneQ = normalizeIranMobileInput(rawQ);
    return orderedExistingCustomers.filter((c) => {
      const cPhone = extractCustomerMobile11(c.phone, c.phoneMasked);
      const matchesName = c.fullName.toLowerCase().includes(nameQ);
      const matchesPhone = phoneQ ? cPhone.includes(phoneQ) : false;
      return matchesName || matchesPhone;
    });
  }, [orderedExistingCustomers, customerPickerSearch]);

  // تطبیق دقیق مشتری قبلی بر اساس شماره موبایل ۱۱ رقمی یکسان
  const matchedCustomerByPhone = useMemo(() => {
    const typed11 = extractCustomerMobile11(customerPhone, '');
    if (!/^09\d{9}$/.test(typed11)) return null;
    return (
      orderedExistingCustomers.find(
        (c) => extractCustomerMobile11(c.phone, c.phoneMasked) === typed11
      ) ?? null
    );
  }, [orderedExistingCustomers, customerPhone]);

  // پیشنهاد زنده هنگام تایپ در فیلد نام یا موبایل (فقط تا زمان انتخاب قطعی)
  const suggestedCustomers = useMemo(() => {
    if (orderedExistingCustomers.length === 0 || matchedCustomerByPhone) {
      return [];
    }
    const nameQ = customerName.trim().toLowerCase();
    const phoneQ = normalizeIranMobileInput(customerPhone);
    const list = orderedExistingCustomers.filter((c) => {
      if (!nameQ && !phoneQ) return true;
      const cPhone = extractCustomerMobile11(c.phone, c.phoneMasked);
      const matchesName = nameQ
        ? c.fullName.toLowerCase().includes(nameQ)
        : false;
      const matchesPhone = phoneQ ? cPhone.includes(phoneQ) : false;
      return matchesName || matchesPhone;
    });
    return list.slice(0, 6);
  }, [
    orderedExistingCustomers,
    matchedCustomerByPhone,
    customerName,
    customerPhone,
  ]);

  // انتخاب مشتری قبلی: فقط نام و شماره موبایل را پر می‌کند (خدمات، زمان و مالی در اختیار سالن‌دار می‌ماند)
  const handlePickExistingCustomer = (c: CustomerRecord) => {
    const cleanPhone11 = extractCustomerMobile11(c.phone, c.phoneMasked);
    setCustomerName(c.fullName.trim());
    setCustomerPhone(cleanPhone11 || '');
    setCustomerPickerOpen(false);
    setCustomerPickerSearch('');
  };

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
      userSelectedCustomServiceRef.current = true;
      setCustomServiceTitle('');
      return;
    }
    userSelectedCustomServiceRef.current = false;
    const srv = activeServices.find((s) => s.id === val);
    if (srv) {
      setCustomServiceTitle(srv.title);
      setDurationMinutes(srv.durationMinutes || 45);
      setPriceInput(formatNumericInputWithCommas(srv.priceToman || 0));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    setFormError('');

    const cleanName = customerName.trim();
    if (cleanName.length < 2) {
      setFormError('لطفاً نام و نام خانوادگی مشتری را وارد کنید.');
      return;
    }

    const phoneValidation = validateManualBookingPhoneInput({
      rawPhone: customerPhone,
      smsEnabled: autoReminderEnabled || sendConfirmationSmsNow,
    });
    if (!phoneValidation.valid) {
      setFormError(
        phoneValidation.error || 'شماره موبایل واردشده معتبر نیست.'
      );
      return;
    }
    const cleanPhone = phoneValidation.cleanPhone;

    const blockedCheck = canCreateManualBookingForCustomer(
      matchedCustomerByPhone
    );
    if (!blockedCheck.allowed) {
      setFormError(
        blockedCheck.reason ||
          'این مشتری مسدود شده است و امکان ثبت نوبت برای او وجود ندارد.'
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

    submittingRef.current = true;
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
        overwriteExistingCustomerName,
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
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const quickDateShortcuts = [
    { label: 'امروز', offset: 0 },
    { label: 'فردا', offset: 1 },
    { label: 'هفته بعد', offset: 7 },
    { label: '۲ هفته بعد', offset: 14 },
    { label: 'ماه بعد', offset: 30 },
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

  const quotaStatus = useMemo(
    () =>
      resolveBusinessSubscriptionQuotaStatus({
        business,
        appointments,
      }),
    [business, appointments]
  );

  const footerContent = (
    <div className="w-full flex flex-wrap items-center justify-between gap-2.5">
      <div className="text-[11px] font-bold text-[#475569] tabular-nums min-w-0 truncate">
        {quotaStatus.isQuotaExhausted ? (
          <span className="text-[#DC2626] font-extrabold">
            پذیرش نوبت متوقف است — نیازمند خرید پلن
          </span>
        ) : selectedSlotDetail?.available ? (
          <span>
            {selectedDayMeta?.dayName} {selectedDayMeta?.dayNumberPersian}{' '}
            {selectedDayMeta?.monthNamePersian} · ساعت {selectedSlotDetail.time}{' '}
            تا {selectedSlotDetail.endLabel}
          </span>
        ) : (
          <span className="text-amber-700">یک ساعت آزاد انتخاب کنید</span>
        )}
      </div>
      <div className="flex items-center gap-2 shrink-0">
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
          form="manual-appointment-form"
          variant="primary"
          size="sm"
          disabled={
            submitting || !selectedTimeSlot || quotaStatus.isQuotaExhausted
          }
          data-testid="manual-apt-submit-btn"
        >
          <Check className="w-4 h-4" />
          <span>{submitting ? 'در حال ثبت...' : 'ثبت نوبت'}</span>
        </Button>
      </div>
    </div>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={prefill?.modeTitle || 'ثبت نوبت دستی / جلسه بعدی مشتری'}
      size="lg"
      footer={footerContent}
    >
      <form
        id="manual-appointment-form"
        data-testid="manual-appointment-form"
        onSubmit={(e) => void handleSubmit(e)}
        className="space-y-4"
      >
        {quotaStatus.isQuotaExhausted ? (
          <div
            role="alert"
            data-testid="manual-apt-trial-paused-banner"
            className="rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2] p-3.5 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
              <div className="space-y-0.5 text-xs">
                <p className="font-black text-[#991B1B]">
                  {quotaStatus.trialEndReason === 'TIME_EXPIRED'
                    ? 'مهلت ۷ روزه استفاده از ۱۰ نوبت هدیه به پایان رسید.'
                    : quotaStatus.trialEndReason === 'QUOTA_REACHED'
                      ? 'سهمیه ۱۰ نوبت رایگان شما تکمیل شده است.'
                      : 'اشتراک دوره فعلی شما منقضی شده است.'}
                </p>
                <p className="text-[11px] font-semibold text-[#B91C1C]">
                  دسترسی شما به مدیریت پنل همچنان فعال است، اما برای ثبت نوبت جدید لطفاً یک پکیج ماهانه فعال کنید.
                </p>
              </div>
            </div>
            <Link
              to="/app/subscription?tab=plans"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-extrabold transition-colors shrink-0"
            >
              خرید پکیج ماهانه ←
            </Link>
          </div>
        ) : null}
        {/* ۱. مشخصات مشتری با انتخاب سریع مشتریان قبلی (پر شدن خودکار فقط نام و موبایل) */}
        <section ref={customerPickerRef} className="space-y-2.5 relative">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-extrabold text-[#1E1B2E] dark:text-slate-100 inline-flex items-center gap-1.5">
              <UserPlus className="w-3.5 h-3.5 text-[#0057FF]" />
              <span>مشخصات مشتری</span>
            </span>

            <div className="flex items-center gap-2 shrink-0">
              {customerName.trim() || customerPhone.trim() ? (
                <button
                  type="button"
                  data-testid="manual-apt-reset-customer-btn"
                  onClick={() => {
                    setCustomerName('');
                    setCustomerPhone('');
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#64748B] hover:text-[#DC2626] dark:text-slate-400 dark:hover:text-rose-400 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <X className="w-3 h-3" />
                  <span>پاک کردن</span>
                </button>
              ) : null}

              {orderedExistingCustomers.length > 0 ? (
                <button
                  type="button"
                  data-testid="manual-apt-open-customer-picker-btn"
                  aria-expanded={customerPickerOpen}
                  onClick={() => {
                    setCustomerPickerOpen((prev) => !prev);
                    setCustomerPickerSearch('');
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    customerPickerOpen
                      ? 'border-[#0057FF] bg-[#EFF6FF] text-[#0057FF] dark:bg-[#0057FF]/15 dark:text-[#38BDF8]'
                      : 'border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#061138] dark:text-slate-100 hover:border-[#0057FF] hover:text-[#0057FF]'
                  }`}
                >
                  <Users className="w-3.5 h-3.5 text-[#0057FF]" />
                  <span>
                    مشتریان قبلی ({toPersianDigits(orderedExistingCustomers.length)})
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-150 ${
                      customerPickerOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              ) : null}
            </div>
          </div>

          {customerPickerOpen ? (
            <div
              data-testid="manual-apt-customer-picker-panel"
              data-no-swipe="true"
              className="rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 shadow-[0_12px_28px_-8px_rgba(6,17,56,0.16)] overflow-hidden"
            >
              <div className="p-2 border-b border-[#E2E8F0] dark:border-slate-800 flex items-center gap-2 bg-[#F8FAFC] dark:bg-slate-950/60">
                <Search className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                <input
                  type="text"
                  autoFocus
                  data-testid="manual-apt-customer-picker-search"
                  value={customerPickerSearch}
                  onChange={(e) => setCustomerPickerSearch(e.target.value)}
                  placeholder="جست‌وجوی نام یا شماره موبایل مشتری..."
                  className="w-full bg-transparent text-xs font-semibold text-[#061138] dark:text-slate-100 placeholder:text-[#94A3B8] focus:outline-none"
                />
                {customerPickerSearch ? (
                  <button
                    type="button"
                    aria-label="پاک کردن جست‌وجو"
                    onClick={() => setCustomerPickerSearch('')}
                    className="text-[#94A3B8] hover:text-[#061138] dark:hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                ) : null}
              </div>

              <div className="max-h-52 overflow-y-auto divide-y divide-[#F1F5F9] dark:divide-slate-800">
                {pickerFilteredCustomers.length === 0 ? (
                  <div className="px-3 py-4 text-center text-[11px] text-[#64748B] dark:text-slate-400">
                    مشتری با این مشخصات پیدا نشد؛ می‌توانید نام و شماره را مستقیم وارد کنید.
                  </div>
                ) : (
                  pickerFilteredCustomers.map((c) => {
                    const cPhone11 = extractCustomerMobile11(
                      c.phone,
                      c.phoneMasked
                    );
                    const phoneDisplay = cPhone11
                      ? toPersianDigits(cPhone11)
                      : c.phoneMasked || 'بدون شماره';
                    const isCurrentMatch =
                      Boolean(cPhone11) &&
                      extractCustomerMobile11(customerPhone, '') === cPhone11;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        data-testid={`manual-apt-pick-customer-${c.id}`}
                        onClick={() => handlePickExistingCustomer(c)}
                        className={`w-full min-h-[42px] px-3 py-2 flex items-center justify-between gap-3 text-right transition-colors cursor-pointer ${
                          isCurrentMatch
                            ? 'bg-[#EFF6FF] dark:bg-[#0057FF]/20'
                            : 'hover:bg-[#F8FAFC] dark:hover:bg-slate-800/80'
                        }`}
                      >
                        <span className="text-xs font-bold text-[#061138] dark:text-slate-100 truncate">
                          {c.fullName}
                        </span>
                        <div className="flex items-center gap-1.5 text-[11px] text-[#64748B] dark:text-slate-400 shrink-0 tabular-nums">
                          <span dir="ltr" className="font-mono">
                            {phoneDisplay}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{toPersianDigits(c.totalVisits || 1)} مراجعه</span>
                          {isCurrentMatch ? (
                            <Check className="w-3.5 h-3.5 text-[#0057FF] shrink-0" />
                          ) : null}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <FormField
              id="manual-apt-customer-name"
              label="نام و نام خانوادگی"
              required
            >
              <Input
                id="manual-apt-customer-name"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="مثلاً: نیلوفر کاظمی"
                autoComplete="off"
              />
            </FormField>
            <FormField
              id="manual-apt-customer-phone"
              label="شماره موبایل"
              required={autoReminderEnabled || sendConfirmationSmsNow}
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
                autoComplete="off"
              />
            </FormField>
          </div>

          {matchedCustomerByPhone ? (
            <div className="space-y-2">
              {matchedCustomerByPhone.isBlocked ? (
                <div
                  role="alert"
                  data-testid="manual-apt-blocked-customer-warning"
                  className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-[11px] font-extrabold text-[#B91C1C] flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    مشتری «{matchedCustomerByPhone.fullName}» مسدود شده است و امکان ثبت نوبت تا زمان رفع مسدودیت از بخش مشتریان وجود ندارد.
                  </span>
                </div>
              ) : (
                <p
                  data-testid="manual-apt-existing-customer-match"
                  className="flex items-center gap-1.5 text-[11px] font-bold text-[#059669] dark:text-emerald-400"
                >
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    متصل به پرونده قبلی «{matchedCustomerByPhone.fullName}» ·{' '}
                    <span className="tabular-nums">
                      {toPersianDigits(matchedCustomerByPhone.totalVisits || 1)} مراجعه قبلی
                    </span>{' '}
                    (بدون ثبت مشتری تکراری)
                  </span>
                </p>
              )}

              {customerName.trim().length >= 2 &&
              matchedCustomerByPhone.fullName.trim() &&
              customerName.trim() !== matchedCustomerByPhone.fullName.trim() ? (
                <div
                  data-testid="manual-apt-name-mismatch-warning"
                  className="rounded-xl border border-[#FCD34D] bg-[#FFFBEB] px-3 py-2.5 space-y-2 text-[11px] text-[#92400E]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-extrabold">
                      این شماره قبلاً با نام «{matchedCustomerByPhone.fullName}» ثبت شده است.
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomerName(matchedCustomerByPhone.fullName);
                        setOverwriteExistingCustomerName(false);
                      }}
                      className="px-2 py-0.5 rounded-lg bg-white border border-[#F59E0B] text-[10px] font-black text-[#92400E] hover:bg-[#FEF3C7] cursor-pointer"
                    >
                      استفاده از نام ثبت‌شده
                    </button>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={overwriteExistingCustomerName}
                      onChange={(e) =>
                        setOverwriteExistingCustomerName(e.target.checked)
                      }
                      className="w-3.5 h-3.5 rounded border-[#D97706] text-[#0057FF]"
                    />
                    <span className="font-bold text-[#78350F]">
                      نام پرونده مشتری در باشگاه مشتریان به «{customerName.trim()}» تغییر یابد (در غیر این صورت نام قبلی حفظ می‌شود)
                    </span>
                  </label>
                </div>
              ) : null}
            </div>
          ) : suggestedCustomers.length > 0 ? (
            <div
              data-no-swipe="true"
              className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5"
            >
              <span className="text-[10px] font-bold text-[#64748B] shrink-0">
                انتخاب سریع:
              </span>
              {suggestedCustomers.map((c) => {
                const cPhone = extractCustomerMobile11(c.phone, c.phoneMasked);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handlePickExistingCustomer(c)}
                    className="px-2.5 py-1 rounded-xl text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer border bg-[#F8FAFC] dark:bg-slate-800 text-[#334155] dark:text-slate-200 border-[#E2E8F0] dark:border-slate-700 hover:border-[#0057FF]/60 hover:bg-white dark:hover:bg-slate-700"
                  >
                    <span>{c.fullName}</span>
                    {cPhone ? (
                      <span
                        dir="ltr"
                        className="mr-1.5 font-mono text-[10px] text-[#64748B] dark:text-slate-400 tabular-nums"
                      >
                        {toPersianDigits(cPhone.slice(-4))}***
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          ) : null}
        </section>

        {/* ۲. خدمت، متخصص، مدت و مبلغ در چیدمان متوازن */}
        <section className="space-y-2.5 pt-3 border-t border-[#E2E8F0]">
          <div className="grid grid-cols-2 sm:grid-cols-12 gap-2.5">
            <div
              className={
                specialists.length > 1
                  ? 'col-span-2 sm:col-span-7 min-w-0'
                  : 'col-span-2 sm:col-span-6 min-w-0'
              }
            >
              <FormField id="manual-apt-service" label="خدمت" required>
                <div ref={serviceDropdownRef} className="relative w-full min-w-0">
                  <button
                    id="manual-apt-service"
                    type="button"
                    aria-haspopup="listbox"
                    aria-expanded={serviceDropdownOpen}
                    onClick={() => setServiceDropdownOpen((v) => !v)}
                    className="w-full h-10 pr-3 pl-8 rounded-xl border border-[#CBD5E1] bg-white text-[11px] sm:text-xs font-bold text-[#1E1B2E] text-right flex items-center justify-between gap-2 focus:outline-none focus:border-[#0057FF] cursor-pointer min-w-0"
                  >
                    <span className="truncate">
                      {selectedServiceId === 'CUSTOM'
                        ? '+ خدمت دلخواه / ترمیم ویژه'
                        : activeServices.find((s) => s.id === selectedServiceId)
                            ?.title || 'انتخاب خدمت'}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none transition-transform ${
                        serviceDropdownOpen ? 'rotate-180 text-[#0057FF]' : ''
                      }`}
                    />
                  </button>

                  {serviceDropdownOpen ? (
                    <div
                      role="listbox"
                      aria-label="فهرست خدمات"
                      className="absolute inset-x-0 top-full mt-1 z-30 w-full max-w-full rounded-xl border border-[#CBD5E1] bg-white shadow-lg max-h-52 overflow-y-auto divide-y divide-[#F1F5F9]"
                    >
                      {activeServices.map((srv) => {
                        const isActive = srv.id === selectedServiceId;
                        return (
                          <button
                            key={srv.id}
                            type="button"
                            role="option"
                            aria-selected={isActive}
                            onClick={() => {
                              handleSelectService(srv.id);
                              setServiceDropdownOpen(false);
                            }}
                            className={`w-full px-2.5 py-2 text-right flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                              isActive
                                ? 'bg-[#EFF6FF] text-[#0057FF]'
                                : 'text-[#1E1B2E] hover:bg-[#F8FAFC]'
                            }`}
                          >
                            <span className="text-[11px] font-bold leading-snug truncate min-w-0">
                              {srv.title}
                            </span>
                            <span className="text-[10px] font-semibold text-[#64748B] tabular-nums whitespace-nowrap shrink-0">
                              {formatDurationMinutes(srv.durationMinutes)} ·{' '}
                              {formatPriceToman(srv.priceToman)}
                            </span>
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        role="option"
                        aria-selected={selectedServiceId === 'CUSTOM'}
                        onClick={() => {
                          handleSelectService('CUSTOM');
                          setServiceDropdownOpen(false);
                        }}
                        className={`w-full px-2.5 py-2 text-right text-[11px] font-extrabold transition-colors cursor-pointer ${
                          selectedServiceId === 'CUSTOM'
                            ? 'bg-[#EFF6FF] text-[#0057FF]'
                            : 'text-[#0057FF] hover:bg-[#F8FAFC]'
                        }`}
                      >
                        + خدمت دلخواه / ترمیم ویژه
                      </button>
                    </div>
                  ) : null}
                </div>
              </FormField>
            </div>

            {specialists.length > 1 ? (
              <div className="col-span-2 sm:col-span-5 min-w-0">
                <FormField id="manual-apt-specialist" label="متخصص">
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
            ) : (
              <>
                <div className="col-span-1 sm:col-span-3 min-w-0">
                  <FormField id="manual-apt-duration" label="مدت زمان">
                    <div className="relative">
                      <select
                        id="manual-apt-duration"
                        value={durationMinutes}
                        onChange={(e) =>
                          setDurationMinutes(Number(e.target.value))
                        }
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
                <div className="col-span-1 sm:col-span-3 min-w-0">
                  <FormField id="manual-apt-price" label="مبلغ (تومان)">
                    <Input
                      id="manual-apt-price"
                      dir="ltr"
                      inputMode="numeric"
                      value={priceInput}
                      onChange={(e) =>
                        setPriceInput(
                          formatNumericInputWithCommas(e.target.value)
                        )
                      }
                      placeholder="450,000"
                    />
                  </FormField>
                </div>
              </>
            )}
          </div>

          {specialists.length > 1 || selectedServiceId === 'CUSTOM' ? (
            <div className="grid grid-cols-2 sm:grid-cols-12 gap-2.5">
              {selectedServiceId === 'CUSTOM' ? (
                <div
                  className={
                    specialists.length > 1
                      ? 'col-span-2 sm:col-span-6'
                      : 'col-span-2 sm:col-span-12'
                  }
                >
                  <FormField
                    id="manual-apt-custom-service"
                    label="عنوان خدمت دلخواه"
                    required
                  >
                    <Input
                      id="manual-apt-custom-service"
                      value={customServiceTitle}
                      onChange={(e) => setCustomServiceTitle(e.target.value)}
                      placeholder="مثلاً: ترمیم ناخن یا شارژ لیزر"
                    />
                  </FormField>
                </div>
              ) : null}

              {specialists.length > 1 ? (
                <>
                  <div
                    className={
                      selectedServiceId === 'CUSTOM'
                        ? 'col-span-1 sm:col-span-3'
                        : 'col-span-1 sm:col-span-6'
                    }
                  >
                    <FormField id="manual-apt-duration" label="مدت زمان">
                      <div className="relative">
                        <select
                          id="manual-apt-duration"
                          value={durationMinutes}
                          onChange={(e) =>
                            setDurationMinutes(Number(e.target.value))
                          }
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
                  <div
                    className={
                      selectedServiceId === 'CUSTOM'
                        ? 'col-span-1 sm:col-span-3'
                        : 'col-span-1 sm:col-span-6'
                    }
                  >
                    <FormField id="manual-apt-price-multi" label="مبلغ (تومان)">
                      <Input
                        id="manual-apt-price-multi"
                        dir="ltr"
                        inputMode="numeric"
                        value={priceInput}
                        onChange={(e) =>
                          setPriceInput(
                            formatNumericInputWithCommas(e.target.value)
                          )
                        }
                        placeholder="450,000"
                      />
                    </FormField>
                  </div>
                </>
              ) : null}
            </div>
          ) : null}
        </section>

        {/* ۳. انتخاب روز و ساعت آزاد */}
        <section className="space-y-3 pt-3 border-t border-[#E2E8F0]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-[#1E1B2E] inline-flex items-center gap-1.5">
              <CalendarPlus className="w-3.5 h-3.5 text-[#0057FF]" />
              <span>روز و ساعت نوبت</span>
            </span>

            {/* میانبرهای سریع روز */}
            <div
              data-no-swipe="true"
              className="flex items-center gap-1 overflow-x-auto no-scrollbar"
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
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                      isSelected
                        ? 'bg-[#061138] text-white border-[#061138]'
                        : 'bg-[#F8FAFC] text-[#475569] border-[#E2E8F0] hover:border-[#0057FF] hover:text-[#0057FF]'
                    }`}
                  >
                    {sc.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* نوار افقی تقویم ۶۰ روز آینده */}
          <div
            data-no-swipe="true"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
          >
            {upcomingDays.map((day) => {
              const normKey = normalizeJalaliDateKey(day.dateJalali);
              const isSelected =
                normalizeJalaliDateKey(selectedDateJalali) === normKey;
              const bookedCount = dayAppointmentCounts.get(normKey) || 0;
              return (
                <button
                  key={day.dateJalali}
                  ref={(el) => {
                    dayChipRefs.current[normKey] = el;
                  }}
                  type="button"
                  onClick={() => setSelectedDateJalali(day.dateJalali)}
                  className={`min-w-[62px] px-2 py-1.5 rounded-xl border text-center transition-all cursor-pointer shrink-0 ${
                    isSelected
                      ? 'bg-[#061138] text-white border-[#061138] shadow-xs'
                      : 'bg-white text-[#1E1B2E] border-[#E2E8F0] hover:border-[#0057FF]'
                  }`}
                >
                  <span
                    className={`block text-[10px] font-bold truncate ${
                      isSelected ? 'text-white/75' : 'text-[#64748B]'
                    }`}
                  >
                    {day.dayName}
                  </span>
                  <span className="block text-sm font-black tabular-nums mt-0.5">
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
                        isSelected ? 'text-[#FDE68A]' : 'text-[#0057FF]'
                      }`}
                    >
                      {toPersianDigits(bookedCount)} نوبت
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {/* انتخاب ساعت آزاد */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#475569] inline-flex items-center gap-1 tabular-nums">
                <Clock className="w-3.5 h-3.5 text-[#0057FF]" />
                <span>
                  ساعت‌های آزاد {selectedDayMeta?.dayName}{' '}
                  {selectedDayMeta?.dayNumberPersian}{' '}
                  {selectedDayMeta?.monthNamePersian} (
                  {toPersianDigits(availableSlotsCount)} بازه)
                </span>
              </span>
            </div>

            {dayWorkingHour && !dayWorkingHour.isOpen && !allowOutsideHours ? (
              <div className="p-3 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#92400E]">
                  روز {selectedDayMeta?.dayName} تعطیل تنظیم شده است.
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
                className="grid grid-cols-3 sm:grid-cols-5 gap-1.5 max-h-40 overflow-y-auto p-0.5"
              >
                {slotOptions.map((slot) => {
                  const isSelected =
                    slot.available && selectedTimeSlot === slot.time;
                  const isBooked = slot.reason === 'BOOKED';
                  const isBlocked = slot.reason === 'BLOCKED';
                  return (
                    <button
                      key={slot.time}
                      type="button"
                      disabled={!slot.available}
                      data-manual-slot={slot.time}
                      data-slot-status={
                        slot.available
                          ? 'free'
                          : isBooked
                            ? 'booked'
                            : isBlocked
                              ? 'blocked'
                              : 'outside'
                      }
                      title={
                        isBooked && slot.conflictingAppointment
                          ? `اشغال توسط ${slot.conflictingAppointment.customerName} (${slot.conflictingAppointment.serviceTitle})`
                          : isBlocked
                            ? slot.blockedReason || 'بسته‌شده توسط سالن'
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
                            : isBooked || isBlocked
                              ? 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA] cursor-not-allowed opacity-80'
                              : 'bg-[#F8FAFC] text-[#94A3B8] border-[#E2E8F0] cursor-not-allowed opacity-60'
                      }`}
                    >
                      <span className="block text-xs font-extrabold">
                        {slot.time}
                      </span>
                      {isBooked ? (
                        <span className="mt-0.5 inline-flex items-center justify-center gap-0.5 text-[9px] font-bold text-[#B91C1C] truncate max-w-full">
                          <Lock className="w-2.5 h-2.5 shrink-0" />
                          <span className="truncate">
                            {slot.conflictingAppointment?.customerName.split(
                              ' '
                            )[0] || 'رزرو شده'}
                          </span>
                        </span>
                      ) : isBlocked ? (
                        <span className="mt-0.5 inline-flex items-center justify-center gap-0.5 text-[9px] font-bold text-[#B91C1C]">
                          <Lock className="w-2.5 h-2.5 shrink-0" />
                          <span>بسته‌شده</span>
                        </span>
                      ) : slot.reason === 'OUTSIDE_HOURS' ? (
                        <span className="block text-[9px] mt-0.5">
                          پایان شیفت
                        </span>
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
        </section>

        {/* ۴. تنظیمات پیامک و یادآور — فشرده با پاپ‌اور توضیح */}
        <section className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoReminderEnabled}
                  onChange={(e) => setAutoReminderEnabled(e.target.checked)}
                  className="w-4 h-4 accent-[#0057FF] cursor-pointer"
                />
                <span className="text-xs font-extrabold text-[#061138] inline-flex items-center gap-1">
                  <BellRing className="w-3.5 h-3.5 text-[#0057FF]" />
                  <span>یادآور خودکار پیامکی</span>
                </span>
              </label>
              <ClickPopover
                iconOnly
                title="نحوه ارسال یادآور پیامکی"
                tone="slate"
              >
                <p>{reminderPreview.nextReminderLabel}</p>
                <p>
                  حتی اگر نوبت برای هفته یا ماه آینده باشد، سیستم در موعد مقرر
                  به‌صورت خودکار پیامک یادآور ارسال می‌کند.
                </p>
              </ClickPopover>
            </div>

            <label className="inline-flex items-center gap-1.5 cursor-pointer select-none text-[11px] font-bold text-[#334155]">
              <input
                type="checkbox"
                checked={sendConfirmationSmsNow}
                onChange={(e) => setSendConfirmationSmsNow(e.target.checked)}
                className="w-3.5 h-3.5 accent-[#0057FF] cursor-pointer"
              />
              <span>ارسال پیامک تایید الان</span>
            </label>
          </div>

          {autoReminderEnabled ? (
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
          ) : null}
        </section>

        {/* ۵. بیعانه حضوری و یادداشت (آکاردئون اختیاری) */}
        <div className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
          <button
            type="button"
            aria-expanded={showOptionalExtra}
            data-testid="manual-apt-optional-toggle"
            onClick={() => setShowOptionalExtra((v) => !v)}
            className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-[#475569] hover:bg-[#F8FAFC] cursor-pointer"
          >
            <span>بیعانه حضوری یا یادداشت جلسه (اختیاری)</span>
            <ChevronDown
              className={`w-4 h-4 transition-transform ${
                showOptionalExtra ? 'rotate-180 text-[#0057FF]' : ''
              }`}
            />
          </button>
          {showOptionalExtra ? (
            <div className="px-3.5 pb-3.5 pt-2.5 border-t border-[#E2E8F0] grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <FormField
                id="manual-apt-deposit"
                label="بیعانه دریافتی حضوری (تومان)"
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
              <FormField id="manual-apt-notes" label="یادداشت یا کد رنگ">
                <Textarea
                  id="manual-apt-notes"
                  rows={1}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="مثلاً: جلسه دوم شارژ لیزر..."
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
      </form>
    </Modal>
  );
};
