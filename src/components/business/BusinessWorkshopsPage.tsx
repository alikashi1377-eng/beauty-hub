import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  CreditCard,
  Crown,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FlaskConical,
  GraduationCap,
  HelpCircle,
  Link2,
  Loader2,
  Lock,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  Video,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import {
  BusinessWorkshopItem,
  WorkshopAcademyConfig,
  WorkshopDeliveryMode,
  WorkshopLevel,
  WorkshopPricingType,
  WorkshopRegistrationItem,
} from '../../types';
import {
  WORKSHOPS_ADDON_DURATION_DAYS,
  WORKSHOPS_ADDON_MONTHLY_PRICE_TOMAN,
  addDaysToJalaliApprox,
  buildWorkshopDirectSharePath,
  buildWorkshopInstallmentSchedule,
  computeWorkshopCapacityStats,
  computeWorkshopInstallmentPlanPreview,
  formatRemainingSeatsPersian,
  getTodayJalaliString,
  getWorkshopModeLabel,
  getWorkshopPricingSummary,
  getWorkshopsAccessSource,
} from '../../utils/workshopLogic';
import {
  formatCompactPriceToman,
  formatNumericInputWithCommas,
  formatPriceToman,
  parseNumericInput,
  toEnglishDigitsClient,
  toPersianDigits,
} from '../../utils/formatters';
import { WorkshopAcademyManagerModal } from './WorkshopAcademyManagerModal';
import {
  WorkshopInstructorGuideHub,
  createDemoWorkshopScenario,
} from './WorkshopInstructorGuideSection';
import { WorkshopClassroomModal } from '../customer/WorkshopClassroomModal';
import { JalaliDateCalendarPicker } from './JalaliDateCalendarPicker';
import { WorkshopCourseContentBuilder } from './WorkshopCourseContentBuilder';

function formatAddonExpiryJalali(ms: number): string {
  try {
    return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(ms));
  } catch {
    return '۳۰ روز آینده';
  }
}

type CourseDurationUnit = 'ساعت' | 'روز' | 'دقیقه';

function createDefaultAcademyConfig(): WorkshopAcademyConfig {
  return {
    spotPlayerEnabled: false,
    singleDeviceLockEnabled: true,
    maxAllowedDevices: 1,
    autoLockOnOverdue: true,
    installmentGraceDays: 3,
    autoWelcomeSmsEnabled: true,
    modules: [],
    requiredTools: [],
    announcements: [],
    lessonQuestions: [],
  };
}

interface WorkshopFormState {
  title: string;
  category: string;
  level: WorkshopLevel;
  instructorName: string;
  dateJalali: string;
  isRecordedVideo: boolean;
  startTime: string;
  endTime: string;
  durationValue: string;
  durationUnit: CourseDurationUnit;
  sessionCount: string;
  mode: WorkshopDeliveryMode;
  locationText: string;
  capacity: string;
  pricingType: WorkshopPricingType;
  priceToman: string;
  installmentCount: number;
  installmentIntervalDays: number;
  secondInstallmentDateJalali: string;
  syllabus: string;
  certificateIncluded: boolean;
  isPublished: boolean;
  academyConfig: WorkshopAcademyConfig;
}

const DEFAULT_WORKSHOP_FORM: WorkshopFormState = {
  title: '',
  category: 'میکاپ و گریم تخصصی',
  level: 'ALL',
  instructorName: '',
  dateJalali: '',
  isRecordedVideo: false,
  startTime: '۱۰:۰۰',
  endTime: '۱۶:۰۰',
  durationValue: '6',
  durationUnit: 'ساعت',
  sessionCount: '',
  mode: 'HYBRID',
  locationText: '',
  capacity: '',
  pricingType: 'PAID_DEPOSIT',
  priceToman: '3,500,000',
  installmentCount: 3,
  installmentIntervalDays: 30,
  secondInstallmentDateJalali: '',
  syllabus: '',
  certificateIncluded: true,
  isPublished: true,
  academyConfig: createDefaultAcademyConfig(),
};

const COURSE_TIME_HOURS: string[] = (() => {
  const list: string[] = [];
  for (let h = 7; h <= 23; h += 1) {
    const hh = String(h).padStart(2, '0');
    list.push(toPersianDigits(`${hh}:00`));
    if (h < 23) {
      list.push(toPersianDigits(`${hh}:30`));
    }
  }
  return list;
})();

function parseClockMinutes(clock: string): number {
  const en = toEnglishDigitsClient(clock).trim();
  const m = en.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return -1;
  return Number(m[1]) * 60 + Number(m[2]);
}

function parseTimeLabelToFields(raw?: string): {
  isRecordedVideo: boolean;
  startTime: string;
  endTime: string;
} {
  const text = (raw || '').trim();
  if (
    text.includes('ضبط') ||
    text.includes('همیشه باز') ||
    text.includes('آفلاین')
  ) {
    return { isRecordedVideo: true, startTime: '۱۰:۰۰', endTime: '۱۶:۰۰' };
  }
  const en = toEnglishDigitsClient(text);
  const matches = en.match(/\d{1,2}:\d{2}/g);
  if (matches && matches.length >= 2) {
    const [s, e] = matches;
    const pad = (v: string) => {
      const [h, m] = v.split(':');
      return toPersianDigits(`${h.padStart(2, '0')}:${m}`);
    };
    return { isRecordedVideo: false, startTime: pad(s), endTime: pad(e) };
  }
  if (matches && matches.length === 1) {
    const [h, m] = matches[0].split(':');
    const startP = toPersianDigits(`${h.padStart(2, '0')}:${m}`);
    return { isRecordedVideo: false, startTime: startP, endTime: '۱۶:۰۰' };
  }
  return { isRecordedVideo: false, startTime: '۱۰:۰۰', endTime: '۱۶:۰۰' };
}

function parseDurationLabelToFields(raw?: string): {
  durationValue: string;
  durationUnit: CourseDurationUnit;
  sessionCount: string;
} {
  const en = toEnglishDigitsClient(raw || '').trim();
  const sessMatch = en.match(/(\d+)\s*جلسه/);
  const hourMatch = en.match(/(\d+)\s*ساعت/);
  const dayMatch = en.match(/(\d+)\s*روز/);
  const minMatch = en.match(/(\d+)\s*دقیقه/);

  let durationValue = '';
  let durationUnit: CourseDurationUnit = 'ساعت';
  if (hourMatch) {
    durationValue = hourMatch[1];
    durationUnit = 'ساعت';
  } else if (minMatch) {
    durationValue = minMatch[1];
    durationUnit = 'دقیقه';
  } else if (dayMatch) {
    durationValue = dayMatch[1];
    durationUnit = 'روز';
  }

  return {
    durationValue,
    durationUnit,
    sessionCount: sessMatch ? sessMatch[1] : '',
  };
}

function composeDurationLabel(
  durationValue: string,
  durationUnit: CourseDurationUnit,
  sessionCount: string
): string {
  const durNum = parseNumericInput(durationValue);
  const sessNum = parseNumericInput(sessionCount);
  const parts: string[] = [];
  if (sessNum > 0) parts.push(`${toPersianDigits(sessNum)} جلسه`);
  if (durNum > 0) parts.push(`${toPersianDigits(durNum)} ${durationUnit}`);
  return parts.join(' · ');
}

const WORKSHOP_LEVEL_LABEL: Record<WorkshopLevel, string> = {
  ALL: 'همه سطوح',
  BEGINNER: 'مقدماتی',
  INTERMEDIATE: 'متوسط',
  ADVANCED: 'پیشرفته',
};

const WORKSHOP_CATEGORIES = [
  'میکاپ و گریم تخصصی',
  'رنگ و لایت و کراتین',
  'کاشت و طراحی ناخن',
  'اکستنشن و لیفت مژه',
  'فیشال و مراقبت پوست',
  'میکروبلیدینگ و آرایش دائم',
  'شینیون و کوتاهی ژورنالی',
  'مدیریت سالن و جذب مشتری',
  'سایر دوره‌های تخصصی',
];

const ADDON_COMPACT_FEATURES = [
  {
    icon: <Link2 className="w-4 h-4 text-[#0057FF]" />,
    title: 'لینک ثبت‌نام مستقیم برای بیو و استوری',
    desc: 'ثبت‌نام آنلاین هنرجو بدون نیاز به پاسخ‌گویی دستی در دایرکت.',
  },
  {
    icon: <CreditCard className="w-4 h-4 text-[#059669]" />,
    title: 'دریافت آنلاین شهریه کامل، بیعانه یا اقساطی',
    desc: 'پشتیبانی از پیش‌پرداخت، اقساط ۲ یا ۳ مرحله‌ای و قفل خودکار سررسید با کارمزد ۰٪.',
  },
  {
    icon: <Users className="w-4 h-4 text-[#7C3AED]" />,
    title: 'کلاس درس اختصاصی و پرسش و پاسخ هر جلسه',
    desc: 'ویدیوی ابری (آپارات/آروان)، جزوه PDF، تمرین، و پاسخ مدرس زیر هر جلسه.',
  },
  {
    icon: <Award className="w-4 h-4 text-[#D97706]" />,
    title: 'نمایش در ویترین سالن و صدور گواهینامه',
    desc: 'انتشار در پروفایل عمومی تایم‌تو و صدور گواهی دیجیتال با کد تایید.',
  },
];

export const BusinessWorkshopsPage: React.FC = () => {
  const {
    dataMode,
    authUser,
    currentBusiness,
    workshops,
    workshopRegistrations,
    paymentOrders,
    addBusinessWorkshop,
    updateBusinessWorkshop,
    deleteBusinessWorkshop,
    toggleWorkshopRegistrationAttended,
    issueWorkshopCertificate,
    updateWorkshopAcademyConfig,
    reviewWorkshopHomework,
    answerWorkshopLessonQuestion,
    updateWorkshopRegistrationAdmin,
    sendWorkshopInstallmentReminderSms,
    refreshBusinessWorkshopsFromServer,
    showToast,
  } = usePrototypeData();

  const [activeTab, setActiveTab] = useState<'courses' | 'attendees' | 'guide'>(
    'courses'
  );
  const [showLockedFeatures, setShowLockedFeatures] = useState(false);
  const [showLockedGuide, setShowLockedGuide] = useState(false);
  const [expandedCourseIds, setExpandedCourseIds] = useState<
    Record<string, boolean>
  >({});

  // پرداخت مستقیم زیبال برای فعال‌سازی افزونه
  const [isConnectingZibal, setIsConnectingZibal] = useState(false);
  const [zibalError, setZibalError] = useState<string | null>(null);
  const [zibalPaymentUrl, setZibalPaymentUrl] = useState<string | null>(null);

  // حالت تست مدرس (ایزوله بدون تغییر دیتابیس واقعی)
  const [isTestMode, setIsTestMode] = useState(false);
  const [testWorkshops, setTestWorkshops] = useState<BusinessWorkshopItem[]>([]);
  const [testRegistrations, setTestRegistrations] = useState<
    WorkshopRegistrationItem[]
  >([]);

  // ویزارد ۴ مرحله‌ای ساخت / ویرایش دوره
  const [editorOpen, setEditorOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3 | 4>(1);
  const [activeTimePicker, setActiveTimePicker] = useState<
    'start' | 'end' | null
  >(null);
  const [editingWorkshopId, setEditingWorkshopId] = useState<string | null>(
    null
  );
  const [formState, setFormState] = useState<WorkshopFormState>(
    DEFAULT_WORKSHOP_FORM
  );

  const [selectedWorkshopFilterId, setSelectedWorkshopFilterId] =
    useState<string>('ALL');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [academyManagerWorkshopId, setAcademyManagerWorkshopId] = useState<
    string | null
  >(null);

  // پیش‌نمایش کلاس درس با نمای هنرجو
  const [studentPreviewWorkshop, setStudentPreviewWorkshop] =
    useState<BusinessWorkshopItem | null>(null);
  const [previewDoneLessonIds, setPreviewDoneLessonIds] = useState<string[]>(
    []
  );
  const [previewCheckedToolIds, setPreviewCheckedToolIds] = useState<string[]>(
    []
  );

  const biz = currentBusiness;

  useEffect(() => {
    if (biz?.id) {
      void refreshBusinessWorkshopsFromServer(biz.id);
    }
  }, [biz?.id]);

  const [isCustomCategory, setIsCustomCategory] = useState(false);
  const [publishUnlockModalOpen, setPublishUnlockModalOpen] = useState(false);
  const [publishUnlockReason, setPublishUnlockReason] = useState<
    'publish' | 'copy_link' | 'registration_page'
  >('publish');

  const accessSource = useMemo(() => getWorkshopsAccessSource(biz), [biz]);
  const addonUnlocked = accessSource !== 'LOCKED';
  const hasPaidPublishAccess =
    accessSource === 'PAID_ADDON' || accessSource === 'VIP_PLAN';
  const canPublishLive = !isTestMode && hasPaidPublishAccess;

  const openPublishUnlockGate = (
    reason: 'publish' | 'copy_link' | 'registration_page'
  ) => {
    setPublishUnlockReason(reason);
    setPublishUnlockModalOpen(true);
  };

  const bizWorkshopOrders = useMemo(() => {
    if (!biz) return [];
    return paymentOrders.filter(
      (o) => o.businessId === biz.id && o.itemType === 'WORKSHOPS_ADDON'
    );
  }, [paymentOrders, biz]);

  const pendingWorkshopsOrder = useMemo(
    () => bizWorkshopOrders.find((o) => o.status === 'PENDING'),
    [bizWorkshopOrders]
  );

  const latestRejectedOrder = useMemo(
    () =>
      pendingWorkshopsOrder
        ? undefined
        : bizWorkshopOrders.find((o) => o.status === 'REJECTED'),
    [bizWorkshopOrders, pendingWorkshopsOrder]
  );

  const liveBizWorkshops = useMemo(() => {
    if (!biz) return [];
    return workshops
      .filter((w) => w.businessId === biz.id)
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [workshops, biz]);

  const liveBizRegistrations = useMemo(() => {
    if (!biz) return [];
    return workshopRegistrations
      .filter((r) => r.businessId === biz.id)
      .sort((a, b) => b.registeredAtMs - a.registeredAtMs);
  }, [workshopRegistrations, biz]);

  const effectiveWorkshops = isTestMode ? testWorkshops : liveBizWorkshops;
  const effectiveRegistrations = isTestMode
    ? testRegistrations
    : liveBizRegistrations;

  const filteredRegistrations = useMemo(() => {
    if (selectedWorkshopFilterId === 'ALL') return effectiveRegistrations;
    return effectiveRegistrations.filter(
      (r) => r.workshopId === selectedWorkshopFilterId
    );
  }, [effectiveRegistrations, selectedWorkshopFilterId]);

  const totalRevenueToman = useMemo(
    () =>
      effectiveRegistrations.reduce(
        (sum, r) => sum + Math.max(0, Number(r.amountPaidToman) || 0),
        0
      ),
    [effectiveRegistrations]
  );

  const publishedCount = useMemo(
    () =>
      canPublishLive ? effectiveWorkshops.filter((w) => w.isPublished).length : 0,
    [canPublishLive, effectiveWorkshops]
  );

  const enableTestMode = () => {
    if (!biz) return;
    const scenario = createDemoWorkshopScenario(biz);
    setTestWorkshops([scenario.workshop]);
    setTestRegistrations(scenario.registrations);
    setIsTestMode(true);
    setActiveTab('courses');
    showToast(
      'حالت تست مدرس فعال شد؛ می‌توانید همه مراحل دوره و نمای هنرجو را امتحان کنید ✓'
    );
  };

  const exitTestMode = () => {
    setIsTestMode(false);
    setAcademyManagerWorkshopId(null);
    setStudentPreviewWorkshop(null);
    setEditorOpen(false);
  };

  const toggleCourseExpanded = (courseId: string) => {
    setExpandedCourseIds((prev) => ({
      ...prev,
      [courseId]: !prev[courseId],
    }));
  };

  const openCreateModal = () => {
    setEditingWorkshopId(null);
    setIsCustomCategory(false);
    setWizardStep(1);
    setActiveTimePicker(null);
    const todayJalali = getTodayJalaliString();
    const defaultStartDate = addDaysToJalaliApprox(todayJalali, 7);
    setFormState({
      ...DEFAULT_WORKSHOP_FORM,
      dateJalali: defaultStartDate,
      secondInstallmentDateJalali: addDaysToJalaliApprox(
        defaultStartDate,
        DEFAULT_WORKSHOP_FORM.installmentIntervalDays
      ),
      instructorName: biz?.ownerName || biz?.name || '',
      locationText: biz
        ? `${biz.city}، ${biz.neighborhood || biz.address}`
        : '',
      academyConfig: createDefaultAcademyConfig(),
    });
    setEditorOpen(true);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const openEditModal = (workshop: BusinessWorkshopItem) => {
    setEditingWorkshopId(workshop.id);
    setIsCustomCategory(
      Boolean(workshop.categoryLabel) &&
        !WORKSHOP_CATEGORIES.includes(workshop.categoryLabel)
    );
    setWizardStep(1);
    setActiveTimePicker(null);
    const parsedTime = parseTimeLabelToFields(workshop.timeLabel);
    const parsedDur = parseDurationLabelToFields(workshop.durationLabel);
    const normalizedInstallmentCount =
      workshop.pricingType === 'PAID_DEPOSIT'
        ? Math.max(2, Math.min(12, Math.round(Number(workshop.installmentCount) || 2)))
        : Math.max(1, Math.min(12, Math.round(Number(workshop.installmentCount) || 1)));
    const normalizedIntervalDays = Math.max(
      7,
      Math.min(90, Math.round(Number(workshop.installmentIntervalDays) || 30))
    );
    const baseCfg = workshop.academyConfig || createDefaultAcademyConfig();

    setFormState({
      title: workshop.title,
      category: workshop.categoryLabel,
      level: workshop.level || 'ALL',
      instructorName: workshop.instructorName,
      dateJalali: workshop.dateJalali,
      isRecordedVideo: parsedTime.isRecordedVideo,
      startTime: parsedTime.startTime,
      endTime: parsedTime.endTime,
      durationValue: parsedDur.durationValue,
      durationUnit: parsedDur.durationUnit,
      sessionCount: parsedDur.sessionCount,
      mode: workshop.mode,
      locationText: workshop.locationText,
      capacity: String(workshop.capacity),
      pricingType: workshop.pricingType,
      priceToman: workshop.priceToman
        ? formatNumericInputWithCommas(workshop.priceToman)
        : '',
      installmentCount: normalizedInstallmentCount,
      installmentIntervalDays: normalizedIntervalDays,
      secondInstallmentDateJalali:
        workshop.installmentDueDatesJalali?.[0] ||
        workshop.secondInstallmentDateJalali ||
        '',
      syllabus: workshop.syllabus,
      certificateIncluded: workshop.certificateIncluded,
      isPublished: workshop.isPublished,
      academyConfig: {
        ...createDefaultAcademyConfig(),
        ...baseCfg,
        modules: baseCfg.modules || [],
        requiredTools: baseCfg.requiredTools || [],
        announcements: baseCfg.announcements || [],
        lessonQuestions: baseCfg.lessonQuestions || [],
      },
    });
    setEditorOpen(true);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleWizardNext = () => {
    if (wizardStep === 1) {
      if (formState.title.trim().length < 3) {
        showToast('لطفاً ابتدا عنوان دوره یا ورکشاپ را وارد کنید.', 'warning');
        return;
      }
      setWizardStep(2);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }
    if (wizardStep === 2) {
      if (formState.pricingType !== 'FREE') {
        const priceNum = parseNumericInput(formState.priceToman);
        if (priceNum < 10000) {
          showToast(
            'برای دوره‌های غیررایگان حداقل شهریه ۱۰,۰۰۰ تومان وارد کنید.',
            'warning'
          );
          return;
        }
      }
      setWizardStep(3);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }
    if (wizardStep === 3) {
      setWizardStep(4);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  };

  const buildWorkshopPayloadFromForm = (publishOverride?: boolean) => {
    if (!biz) return null;
    const cleanTitle = formState.title.trim();
    const capacityNum = Math.max(
      1,
      Math.min(500, parseNumericInput(formState.capacity) || 10)
    );
    const priceNum =
      formState.pricingType === 'FREE'
        ? 0
        : Math.max(0, parseNumericInput(formState.priceToman));
    const safeInstallmentCount =
      formState.pricingType === 'PAID_DEPOSIT'
        ? Math.max(2, Math.min(12, Math.round(formState.installmentCount || 2)))
        : 1;
    const safeIntervalDays = Math.max(
      7,
      Math.min(90, Math.round(formState.installmentIntervalDays || 30))
    );
    const installmentPlanRows =
      formState.pricingType === 'PAID_DEPOSIT' && priceNum > 0
        ? computeWorkshopInstallmentPlanPreview({
            totalPriceToman: priceNum,
            installmentCount: safeInstallmentCount,
            firstDueDateJalali:
              formState.secondInstallmentDateJalali.trim() || undefined,
            anchorStartDateJalali: formState.dateJalali.trim() || undefined,
            intervalDays: safeIntervalDays,
          })
        : [];
    const upcomingDueDates = installmentPlanRows
      .slice(1)
      .map((row) => row.dueDateJalali);
    const depositNum =
      formState.pricingType === 'PAID_DEPOSIT'
        ? installmentPlanRows[0]?.amountToman ||
          Math.round(priceNum / Math.max(2, safeInstallmentCount))
        : formState.pricingType === 'PAID_FULL'
          ? priceNum
          : 0;

    const composedTimeLabel =
      formState.mode !== 'IN_PERSON' && formState.isRecordedVideo
        ? 'ویدیو ضبط‌شده (همیشه باز)'
        : `${formState.startTime} تا ${formState.endTime}`;
    const composedDurationLabel =
      composeDurationLabel(
        formState.durationValue,
        formState.durationUnit,
        formState.sessionCount
      ) || 'منعطف';

    return {
      businessId: biz.id,
      businessSlug: biz.slug,
      businessName: biz.name,
      title: cleanTitle || 'پیش‌نمایش دوره آموزشی',
      categoryLabel: formState.category.trim() || 'دوره تخصصی زیبایی',
      level: formState.level,
      instructorName:
        formState.instructorName.trim() || biz.ownerName || biz.name,
      dateJalali: formState.dateJalali.trim() || 'به‌زودی',
      timeLabel: composedTimeLabel,
      durationLabel: composedDurationLabel,
      mode: formState.mode,
      locationText:
        formState.locationText.trim() ||
        (formState.mode === 'ONLINE'
          ? 'بستر وبینار آنلاین (ارسال لینک پس از ثبت‌نام)'
          : `${biz.city}، ${biz.neighborhood || biz.address}`),
      capacity: capacityNum,
      pricingType: formState.pricingType,
      priceToman: priceNum,
      depositToman: depositNum,
      installmentCount: safeInstallmentCount,
      installmentIntervalDays:
        formState.pricingType === 'PAID_DEPOSIT' ? safeIntervalDays : undefined,
      installmentDueDatesJalali:
        formState.pricingType === 'PAID_DEPOSIT' ? upcomingDueDates : undefined,
      secondInstallmentDateJalali:
        formState.pricingType === 'PAID_DEPOSIT'
          ? upcomingDueDates[0] || undefined
          : undefined,
      thirdInstallmentDateJalali:
        formState.pricingType === 'PAID_DEPOSIT' && safeInstallmentCount >= 3
          ? upcomingDueDates[1] || undefined
          : undefined,
      syllabus: formState.syllabus.trim(),
      certificateIncluded: formState.certificateIncluded,
      isPublished:
        publishOverride !== undefined ? publishOverride : formState.isPublished,
      academyConfig: formState.academyConfig,
    };
  };

  const commitSaveWorkshop = (publishOverride?: boolean) => {
    if (!biz) return;
    if (formState.title.trim().length < 3) {
      setWizardStep(1);
      showToast('عنوان دوره یا ورکشاپ را کامل وارد کنید.', 'warning');
      return;
    }
    const wantsPublish =
      publishOverride !== undefined ? publishOverride : formState.isPublished;
    const effectivePublish = canPublishLive ? wantsPublish : false;
    const blockedByUnlockGate = wantsPublish && !canPublishLive;

    const payload = buildWorkshopPayloadFromForm(effectivePublish);
    if (!payload) return;

    if (isTestMode) {
      if (editingWorkshopId) {
        setTestWorkshops((prev) =>
          prev.map((w) =>
            w.id === editingWorkshopId ? { ...w, ...payload } : w
          )
        );
        if (blockedByUnlockGate) {
          showToast(
            hasPaidPublishAccess
              ? 'پیش‌نویس دوره ذخیره شد؛ برای انتشار، از حالت پیش‌نمایش خارج شوید.'
              : 'پیش‌نویس دوره ذخیره شد؛ برای انتشار واقعی، افزونه یا پلن VIP را فعال کنید.',
            'info'
          );
          openPublishUnlockGate('publish');
        } else {
          showToast('تغییرات پیش‌نویس دوره ذخیره شد ✓');
        }
      } else {
        const createdDemo: BusinessWorkshopItem = {
          ...payload,
          id: `demo-ws-${Date.now()}`,
          createdAtJalali: getTodayJalaliString(),
          createdAtMs: Date.now(),
        };
        setTestWorkshops((prev) => [createdDemo, ...prev]);
        if (blockedByUnlockGate) {
          showToast(
            hasPaidPublishAccess
              ? 'پیش‌نویس دوره ذخیره شد؛ برای انتشار، از حالت پیش‌نمایش خارج شوید.'
              : 'پیش‌نویس دوره ذخیره شد؛ برای انتشار و دریافت لینک، افزونه یا پلن VIP را فعال کنید.',
            'info'
          );
          openPublishUnlockGate('publish');
        } else {
          showToast('پیش‌نویس دوره ذخیره شد ✓');
        }
      }
      setEditorOpen(false);
      setEditingWorkshopId(null);
      return;
    }

    if (editingWorkshopId) {
      updateBusinessWorkshop(editingWorkshopId, payload);
      if (blockedByUnlockGate) {
        showToast(
          'پیش‌نویس دوره ذخیره شد؛ برای انتشار عمومی و دریافت لینک، افزونه یا پلن VIP را فعال کنید.',
          'info'
        );
        openPublishUnlockGate('publish');
      } else {
        showToast(
          payload.isPublished
            ? 'تغییرات دوره ذخیره و منتشر شد ✓'
            : 'دوره به‌عنوان پیش‌نویس ذخیره شد ✓'
        );
      }
    } else {
      addBusinessWorkshop(payload);
      if (blockedByUnlockGate) {
        showToast(
          'پیش‌نویس دوره ذخیره شد؛ برای انتشار عمومی و دریافت لینک، افزونه یا پلن VIP را فعال کنید.',
          'info'
        );
        openPublishUnlockGate('publish');
      }
    }
    setEditorOpen(false);
    setEditingWorkshopId(null);
  };

  const handleSaveWorkshop = (e: React.FormEvent) => {
    e.preventDefault();
    commitSaveWorkshop(true);
  };

  const handleCopyShareLink = async (workshop: BusinessWorkshopItem) => {
    if (!biz) return;
    if (!canPublishLive) {
      openPublishUnlockGate('copy_link');
      return;
    }
    const path = buildWorkshopDirectSharePath({
      businessSlug: biz.slug,
      businessType: biz.type,
      workshopId: workshop.id,
    });
    const fullUrl =
      typeof window !== 'undefined' ? `${window.location.origin}${path}` : path;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(fullUrl);
      }
    } catch {
      // ignore clipboard errors
    }
    setCopiedId(workshop.id);
    showToast(
      'لینک ثبت‌نام دوره کپی شد؛ آماده درج در بیو یا استوری ✓',
      'success'
    );
    window.setTimeout(() => setCopiedId(null), 2200);
  };

  /** اتصال مستقیم و آنی به درگاه پرداخت زیبال بدون مودال میانی */
  const handleDirectZibalPurchase = async () => {
    if (!biz || isConnectingZibal) return;
    setIsConnectingZibal(true);
    setZibalError(null);
    setZibalPaymentUrl(null);

    const orderId = `ZBL-WSADDON-${Date.now()}`;
    const orderPayload = {
      itemType: 'WORKSHOPS_ADDON',
      itemId: 'workshops-addon-monthly',
      packageTitle: 'افزونه تخصصی دوره‌ها و ورکشاپ‌های آموزشی (ماهانه)',
      durationDays: WORKSHOPS_ADDON_DURATION_DAYS,
    };

    try {
      const callbackUrlObj = new URL(window.location.href);
      callbackUrlObj.searchParams.set('zibal_order', orderId);
      const callbackUrl = callbackUrlObj.toString();

      const res = await fetch('/api/v1/payments/zibal/request', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          purpose: 'workshops_addon',
          businessId: biz.id,
          businessSlug: biz.slug || '',
          businessName: biz.name,
          mobile: biz.ownerPhone || authUser?.phone || undefined,
          amountToman: WORKSHOPS_ADDON_MONTHLY_PRICE_TOMAN,
          description: `فعال‌سازی افزونه دوره‌ها و ورکشاپ‌ها — ${biz.name}`,
          orderId,
          callbackUrl,
          orderPayload,
        }),
      });

      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        trackId?: string | null;
        paymentUrl?: string | null;
        message?: string;
      } | null;

      if (!res.ok || !data?.ok || !data?.paymentUrl) {
        const errMsg =
          data?.message ||
          'اتصال مستقیم به درگاه پرداخت زیبال برقرار نشد. می‌توانید از «حالت تست مدرس» برای بررسی پنل استفاده کنید.';
        setZibalError(errMsg);
        showToast(errMsg, 'warning');
        return;
      }

      const trackId = String(data.trackId || orderId);
      try {
        window.localStorage.setItem(
          'timeto_pending_business_zibal_order_v1',
          JSON.stringify({
            orderId,
            trackId,
            businessId: biz.id,
            businessName: biz.name,
            amountToman: WORKSHOPS_ADDON_MONTHLY_PRICE_TOMAN,
            purpose: 'workshops_addon',
            orderPayload,
            createdAt: new Date().toISOString(),
          })
        );
      } catch {
        // ignore storage error
      }

      const isEmbedded = (() => {
        try {
          return window.self !== window.top;
        } catch {
          return true;
        }
      })();

      if (isEmbedded) {
        setZibalPaymentUrl(data.paymentUrl);
      } else {
        window.location.href = data.paymentUrl;
      }
    } catch {
      const msg =
        'خطا در ارتباط با سرور برای اتصال به درگاه زیبال. لطفاً دوباره تلاش کنید.';
      setZibalError(msg);
      showToast(msg, 'warning');
    } finally {
      setIsConnectingZibal(false);
    }
  };

  // توابع منطبق بر حالت تست یا حالت واقعی
  const handleSaveAcademyConfigEffective = async (
    workshopId: string,
    nextConfig: WorkshopAcademyConfig
  ): Promise<boolean> => {
    if (isTestMode) {
      setTestWorkshops((prev) =>
        prev.map((w) =>
          w.id === workshopId ? { ...w, academyConfig: nextConfig } : w
        )
      );
      showToast('تنظیمات و محتوای دوره آزمایشی ذخیره شد ✓');
      return true;
    }
    return updateWorkshopAcademyConfig(workshopId, nextConfig);
  };

  const handleReviewHomeworkEffective = async (
    registrationId: string,
    homeworkId: string,
    input: { status: 'APPROVED' | 'NEEDS_REVISION'; feedback?: string }
  ) => {
    if (isTestMode) {
      setTestRegistrations((prev) =>
        prev.map((r) =>
          r.id !== registrationId
            ? r
            : {
                ...r,
                homeworkSubmissions: (r.homeworkSubmissions || []).map((hw) =>
                  hw.id === homeworkId
                    ? {
                        ...hw,
                        status: input.status,
                        instructorFeedback: input.feedback?.trim() || undefined,
                        reviewedAtMs: Date.now(),
                      }
                    : hw
                ),
              }
        )
      );
      showToast('نتیجه بررسی تمرین در پیش‌نمایش ذخیره شد ✓');
      return;
    }
    await reviewWorkshopHomework(registrationId, homeworkId, input);
  };

  const handleAnswerLessonQuestionEffective = async (
    workshopId: string,
    questionId: string,
    answerText: string
  ): Promise<BusinessWorkshopItem | null> => {
    if (isTestMode) {
      let updated: BusinessWorkshopItem | null = null;
      setTestWorkshops((prev) =>
        prev.map((w) => {
          if (w.id !== workshopId) return w;
          const baseCfg = w.academyConfig || { modules: [], announcements: [] };
          updated = {
            ...w,
            academyConfig: {
              ...baseCfg,
              lessonQuestions: (baseCfg.lessonQuestions || []).map((q) =>
                q.id === questionId
                  ? {
                      ...q,
                      answerText: answerText.trim(),
                      answeredAtJalali: getTodayJalaliString(),
                      answeredAtMs: Date.now(),
                      answeredByName: w.instructorName,
                    }
                  : q
              ),
            },
          };
          return updated;
        })
      );
      showToast('پاسخ مدرس زیر جلسه ثبت شد ✓');
      return updated;
    }
    return answerWorkshopLessonQuestion(workshopId, questionId, answerText);
  };

  const handleUpdateRegAdminEffective = async (
    registrationId: string,
    patch: {
      manualAccessOverride?: boolean;
      resetDeviceLock?: boolean;
      spotPlayerLicenseKey?: string;
      attended?: boolean;
      markInstallmentPaidNumber?: number;
    }
  ): Promise<WorkshopRegistrationItem | null> => {
    if (isTestMode) {
      let updated: WorkshopRegistrationItem | null = null;
      setTestRegistrations((prev) =>
        prev.map((r) => {
          if (r.id !== registrationId) return r;
          let nextInst = r.installments;
          if (typeof patch.markInstallmentPaidNumber === 'number' && nextInst) {
            nextInst = nextInst.map((i) =>
              i.installmentNumber === patch.markInstallmentPaidNumber
                ? {
                    ...i,
                    status: 'PAID' as const,
                    paidAtMs: Date.now(),
                    trackingCode: 'DEMO-MANUAL',
                  }
                : i
            );
          }
          updated = {
            ...r,
            manualAccessOverride:
              typeof patch.manualAccessOverride === 'boolean'
                ? patch.manualAccessOverride
                : r.manualAccessOverride,
            spotPlayerLicenseKey:
              typeof patch.spotPlayerLicenseKey === 'string'
                ? patch.spotPlayerLicenseKey
                : r.spotPlayerLicenseKey,
            attended:
              typeof patch.attended === 'boolean' ? patch.attended : r.attended,
            installments: nextInst,
          };
          return updated;
        })
      );
      showToast('تغییرات هنرجو در پیش‌نمایش اعمال شد ✓');
      return updated;
    }
    return updateWorkshopRegistrationAdmin(registrationId, patch);
  };

  const handleRemindInstallmentEffective = async (
    registrationId: string
  ): Promise<{ sent: boolean; message?: string }> => {
    if (isTestMode) {
      showToast('ارسال خودکار پیامک اقساط فعلاً فعال نیست؛ یادآوری را مستقیم به هنرجو اطلاع دهید.', 'info');
      return { sent: false };
    }
    return sendWorkshopInstallmentReminderSms(registrationId);
  };

  const openStudentPreviewForWorkshop = (w: BusinessWorkshopItem) => {
    setPreviewDoneLessonIds(
      w.academyConfig?.modules?.[0]?.lessons?.[0]?.id
        ? [w.academyConfig.modules[0].lessons[0].id]
        : []
    );
    setPreviewCheckedToolIds([]);
    setStudentPreviewWorkshop(w);
  };

  // ساخت آبجکت ثبت‌نام مجازی برای پیش‌نمایش دقیق کلاس هنرجو
  const studentPreviewRegistration =
    useMemo<WorkshopRegistrationItem | null>(() => {
      if (!studentPreviewWorkshop || !biz) return null;
      const pricing = getWorkshopPricingSummary(studentPreviewWorkshop);
      const today = getTodayJalaliString();
      return {
        id: `preview-reg-${studentPreviewWorkshop.id}`,
        workshopId: studentPreviewWorkshop.id,
        businessId: biz.id,
        attendeeName: 'هنرجوی نمونه (پیش‌نمایش شما)',
        attendeePhone: '۰۹۱۲۰۰۰۰۰۰۰',
        paymentStatus: pricing.paymentStatusOnSuccess,
        amountPaidToman: pricing.payableNowToman,
        trackingCode: 'PREVIEW-MODE',
        attended: true,
        registeredAtJalali: today,
        registeredAtMs: Date.now(),
        certificateIssued: studentPreviewWorkshop.certificateIncluded,
        certificateCode: studentPreviewWorkshop.certificateIncluded
          ? 'TM-PREVIEW-904'
          : undefined,
        completedLessonIds: previewDoneLessonIds,
        checkedToolIds: previewCheckedToolIds,
        installments: buildWorkshopInstallmentSchedule({
          workshop: studentPreviewWorkshop,
          initialPaymentStatus: pricing.paymentStatusOnSuccess,
          amountPaidToman: pricing.payableNowToman,
          registeredAtJalali: today,
          trackingCode: 'PREVIEW-MODE',
        }),
        homeworkSubmissions: [],
      };
    }, [
      studentPreviewWorkshop,
      biz,
      previewDoneLessonIds,
      previewCheckedToolIds,
    ]);

  // محاسبه خودکار برنامه کامل اقساط (مبلغ هر قسط و تاریخ سررسید) در مرحله ۲ ویزارد
  const wizardInstallmentSchedule = useMemo(() => {
    if (formState.pricingType !== 'PAID_DEPOSIT') return [];
    const price = parseNumericInput(formState.priceToman);
    if (price <= 0) return [];
    return computeWorkshopInstallmentPlanPreview({
      totalPriceToman: price,
      installmentCount: formState.installmentCount,
      firstDueDateJalali:
        formState.secondInstallmentDateJalali.trim() || undefined,
      anchorStartDateJalali: formState.dateJalali.trim() || undefined,
      intervalDays: formState.installmentIntervalDays,
    });
  }, [
    formState.pricingType,
    formState.priceToman,
    formState.installmentCount,
    formState.secondInstallmentDateJalali,
    formState.dateJalali,
    formState.installmentIntervalDays,
  ]);

  if (!biz) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-xs text-slate-500">
        ابتدا وارد پنل کسب‌وکار شوید.
      </div>
    );
  }

  const renderPublishUnlockModal = () => {
    if (!publishUnlockModalOpen) return null;

    const modalTitle = hasPaidPublishAccess
      ? 'در حال مشاهده حالت تست هستید'
      : publishUnlockReason === 'copy_link'
        ? 'برای دریافت لینک ثبت‌نام، افزونه را فعال کنید'
        : publishUnlockReason === 'registration_page'
          ? 'برای فعال‌سازی صفحه ثبت‌نام، قفل را باز کنید'
          : 'برای انتشار دوره، قفل افزونه را باز کنید';

    return (
      <div
        data-testid="workshops-publish-unlock-modal"
        className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-[#061138]/55 backdrop-blur-xs"
        onClick={() => setPublishUnlockModalOpen(false)}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="workshops-unlock-modal-title"
          className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200/80 dark:border-amber-800/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                {hasPaidPublishAccess ? (
                  <FlaskConical className="w-5 h-5" />
                ) : (
                  <Lock className="w-5 h-5" />
                )}
              </span>
              <div className="min-w-0">
                <h2
                  id="workshops-unlock-modal-title"
                  className="text-sm sm:text-[15px] font-black text-[#061138] dark:text-white leading-snug"
                >
                  {modalTitle}
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                  {hasPaidPublishAccess
                    ? 'افزونه شما فعال است، اما برای انتشار واقعی و لینک معتبر باید از محیط تست خارج شوید.'
                    : 'ساخت دوره و پیش‌نمایش هنرجو در حالت تست کامل است؛ برای انتشار عمومی و در دسترس قرار دادن لینک برای هنرجویان، یکی از دو مسیر زیر را انتخاب کنید.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPublishUnlockModalOpen(false)}
              aria-label="بستن"
              className="w-8 h-8 rounded-lg text-slate-400 hover:text-[#061138] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 space-y-4">
            {hasPaidPublishAccess ? (
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPublishUnlockModalOpen(false);
                    exitTestMode();
                  }}
                  className="w-full h-11 px-4 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>خروج از حالت تست و انتشار واقعی</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPublishUnlockModalOpen(false)}
                  className="w-full h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold cursor-pointer hover:bg-slate-50"
                >
                  ادامه بررسی حالت تست
                </button>
              </div>
            ) : (
              <>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 p-3.5 flex items-center justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <span className="block text-[11px] font-bold text-[#0057FF] dark:text-[#38BDF8]">
                      افزونه دوره‌ها و ورکشاپ‌ها
                    </span>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                      انتشار نامحدود، لینک ثبت‌نام اختصاصی، کارمزد ۰٪
                    </span>
                  </div>
                  <div className="text-left shrink-0 tabular-nums">
                    <strong className="block text-base font-black text-[#061138] dark:text-white leading-none">
                      {toPersianDigits(
                        WORKSHOPS_ADDON_MONTHLY_PRICE_TOMAN.toLocaleString('en-US')
                      )}
                    </strong>
                    <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                      تومان / ۳۰ روز
                    </span>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    data-testid="modal-unlock-workshops-addon-btn"
                    disabled={Boolean(pendingWorkshopsOrder) || isConnectingZibal}
                    onClick={() => void handleDirectZibalPurchase()}
                    className="w-full h-11 px-4 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] disabled:bg-amber-500 text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
                  >
                    {isConnectingZibal ? (
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    ) : (
                      <CreditCard className="w-4 h-4 shrink-0" />
                    )}
                    <span>
                      {pendingWorkshopsOrder
                        ? 'سفارش قبلی در دست بررسی است...'
                        : isConnectingZibal
                          ? 'در حال اتصال به درگاه زیبال...'
                          : 'خرید افزونه و باز کردن قفل انتشار'}
                    </span>
                  </button>

                  <Link
                    to="/app/subscription?tab=plans"
                    data-testid="modal-workshops-vip-plan-link"
                    onClick={() => setPublishUnlockModalOpen(false)}
                    className="w-full h-11 px-4 rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 hover:bg-amber-100/80 dark:hover:bg-amber-950/50 text-[#061138] dark:text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <Crown className="w-4 h-4 text-amber-500 shrink-0" />
                    <span>تهیه پلن VIP (این افزونه رایگان است)</span>
                    <ArrowLeft className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </Link>
                </div>

                {zibalPaymentUrl ? (
                  <div className="rounded-xl border border-[#BFDBFE] dark:border-blue-900 bg-[#F0F7FF] dark:bg-blue-950/30 p-3 space-y-2 text-xs">
                    <p className="font-bold text-[#061138] dark:text-white">
                      لینک پرداخت زیبال آماده شد؛ برای تکمیل خرید کلیک کنید:
                    </p>
                    <a
                      href={zibalPaymentUrl}
                      target="_top"
                      rel="noopener noreferrer"
                      className="w-full h-9 px-3 rounded-lg bg-[#0057FF] hover:bg-[#0044CC] text-white font-extrabold inline-flex items-center justify-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>ورود به درگاه پرداخت زیبال</span>
                    </a>
                  </div>
                ) : null}

                {zibalError ? (
                  <div className="rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 p-3 text-[11px] font-bold text-rose-700 dark:text-rose-300 leading-relaxed">
                    {zibalError}
                  </div>
                ) : null}

                <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center leading-relaxed">
                  {isTestMode
                    ? 'این بخش محیط آزمایشی است؛ پس از فعال‌سازی افزونه می‌توانید دوره خود را واقعی منتشر کنید.'
                    : 'پیش‌نویس دوره شما ذخیره شده و بلافاصله بعد از فعال‌سازی آماده انتشار است.'}
                </p>

                <button
                  type="button"
                  onClick={() => setPublishUnlockModalOpen(false)}
                  className="w-full h-9 rounded-lg text-[11px] font-bold text-slate-500 hover:text-[#061138] dark:hover:text-white cursor-pointer"
                >
                  فعلاً ادامه تست و بررسی
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  // حالت قفل‌شده (و غیرتست): صفحه خرید مستقیم زیبال + لینک مستقیم پلن VIP + حالت تست مدرس + راهنمای مدرس
  if (!addonUnlocked && !isTestMode) {
    return (
      <div
        data-testid="workshops-locked-paywall"
        className="space-y-4 max-w-3xl mx-auto"
      >
        {/* سربرگ فشرده صفحه */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-4 sm:px-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-[#061138] dark:text-[#38BDF8] flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-black text-[#061138] dark:text-white truncate">
                دوره‌ها و ورکشاپ‌های آموزشی
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                برگزاری دوره، فروش قسطی، کلاس درس ویدیویی و گواهینامه با کارمزد ۰٪
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400 text-[11px] font-bold shrink-0">
            <Lock className="w-3.5 h-3.5" />
            <span>غیرفعال</span>
          </span>
        </div>

        {/* وضعیت سفارش معلق قدیمی یا ردشده در صورت وجود */}
        {pendingWorkshopsOrder ? (
          <section
            data-testid="workshops-pending-approval-banner"
            className="rounded-2xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/30 p-4 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 min-w-0 text-xs text-amber-950 dark:text-amber-200">
              <Clock className="w-4 h-4 text-amber-600 shrink-0" />
              <p className="truncate">
                سفارش قبلی شما با کد رهگیری{' '}
                <strong dir="ltr" className="font-mono">
                  {pendingWorkshopsOrder.trackingCode}
                </strong>{' '}
                ثبت شده و در دست بررسی است.
              </p>
            </div>
          </section>
        ) : latestRejectedOrder ? (
          <section className="rounded-2xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 flex items-center gap-2.5 text-xs text-rose-900 dark:text-rose-200">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>
              تراکنش قبلی (کد{' '}
              <span dir="ltr" className="font-mono font-bold">
                {latestRejectedOrder.trackingCode}
              </span>
              ) تایید نشد؛ می‌توانید مجدداً پرداخت را انجام دهید.
            </span>
          </section>
        ) : null}

        {/* کارت اصلی و تک‌ستونی خرید مستقیم زیبال + تست رایگان */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="space-y-1">
                <span className="text-[11px] font-bold text-[#0057FF] dark:text-[#38BDF8]">
                  افزونه تخصصی آکادمی و آموزش
                </span>
                <h2 className="text-base sm:text-lg font-black text-[#061138] dark:text-white">
                  فعال‌سازی ماهانه بخش دوره‌ها و ورکشاپ‌ها
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  بدون نیاز به تغییر پلن فعلی · تسویه ۱۰۰٪ مستقیم بدون کارمزد
                </p>
              </div>
              <div className="sm:text-left shrink-0">
                <div className="flex items-baseline gap-1.5 tabular-nums">
                  <span className="text-2xl font-black text-[#061138] dark:text-white">
                    {toPersianDigits(
                      WORKSHOPS_ADDON_MONTHLY_PRICE_TOMAN.toLocaleString('en-US')
                    )}
                  </span>
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                    تومان / ۳۰ روز
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <button
                type="button"
                data-testid="unlock-workshops-addon-btn"
                disabled={Boolean(pendingWorkshopsOrder) || isConnectingZibal}
                onClick={() => void handleDirectZibalPurchase()}
                className="sm:flex-1 h-11 px-5 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] disabled:bg-amber-500 text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                {isConnectingZibal ? (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                ) : (
                  <CreditCard className="w-4 h-4 shrink-0" />
                )}
                <span>
                  {pendingWorkshopsOrder
                    ? 'در انتظار بررسی سفارش قبلی...'
                    : isConnectingZibal
                      ? 'در حال اتصال مستقیم به درگاه زیبال...'
                      : 'خرید و فعال‌سازی آنی با درگاه زیبال'}
                </span>
              </button>

              <Link
                to="/app/subscription?tab=plans"
                data-testid="workshops-vip-plan-link"
                className="h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[#061138] dark:text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span>در پلن VIP رایگان است</span>
                <ArrowLeft className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </Link>
            </div>

            {/* لینک مستقیم درگاه زیبال در صورت باز شدن درون آیفریم پیش‌نمایش */}
            {zibalPaymentUrl ? (
              <div
                data-testid="workshops-zibal-direct-link-box"
                className="rounded-xl border border-[#BFDBFE] dark:border-blue-900 bg-[#F0F7FF] dark:bg-blue-950/30 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <p className="font-bold text-[#061138] dark:text-white">
                  تراکنش درگاه زیبال آماده شد؛ برای پرداخت مستقیم کلیک کنید:
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={zibalPaymentUrl}
                    target="_top"
                    rel="noopener noreferrer"
                    className="h-9 px-4 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] text-white font-extrabold inline-flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>ورود به صفحه پرداخت زیبال</span>
                  </a>
                </div>
              </div>
            ) : null}

            {zibalError ? (
              <div className="rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs font-bold text-rose-700 dark:text-rose-300">
                {zibalError}
              </div>
            ) : null}

            {/* نوار حالت تست مدرس + راهنمای مدرس قبل از خرید */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#059669] shrink-0" />
                <span>
                  بلافاصله پس از تایید پرداخت زیبال قفل باز می‌شود؛ همچنین می‌توانید قبل از خرید پنل را آزمایش کنید.
                </span>
              </p>

              <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto shrink-0">
                <button
                  type="button"
                  data-testid="enter-workshop-test-mode-btn"
                  onClick={enableTestMode}
                  className="h-9 px-3 rounded-xl border border-[#BFDBFE] dark:border-blue-800 bg-[#EFF6FF] dark:bg-blue-950/40 hover:bg-[#DBEAFE] dark:hover:bg-blue-950/70 text-[#0057FF] dark:text-[#38BDF8] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <FlaskConical className="w-3.5 h-3.5 shrink-0" />
                  <span>حالت تست مدرس</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowLockedGuide((p) => !p)}
                  className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <HelpCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>راهنمای مدرسان</span>
                </button>
              </div>
            </div>
          </div>

          {/* بخش کشویی امکانات */}
          <div className="border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
            <button
              type="button"
              onClick={() => setShowLockedFeatures((prev) => !prev)}
              className="w-full px-5 py-3 flex items-center justify-between text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-[#061138] dark:hover:text-white cursor-pointer transition-colors"
            >
              <span>
                مشاهده امکانات افزونه ({toPersianDigits(ADDON_COMPACT_FEATURES.length)} مورد)
              </span>
              {showLockedFeatures ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </button>

            {showLockedFeatures ? (
              <div className="px-5 pb-5 grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-slate-100 dark:border-slate-800 pt-4">
                {ADDON_COMPACT_FEATURES.map((feat) => (
                  <div
                    key={feat.title}
                    className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 flex items-start gap-2.5"
                  >
                    <div className="w-8 h-8 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 flex items-center justify-center shrink-0">
                      {feat.icon}
                    </div>
                    <div className="space-y-0.5 min-w-0">
                      <h3 className="text-xs font-extrabold text-[#061138] dark:text-white">
                        {feat.title}
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                        {feat.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </section>

        {showLockedGuide ? (
          <WorkshopInstructorGuideHub
            onEnableTestMode={enableTestMode}
            isTestMode={isTestMode}
          />
        ) : null}
      </div>
    );
  }

  // حالت صفحه اختصاصی ساخت / ویرایش دوره (بدون پاپ‌آپ) با نوار پیشرفت مینیمال ۴ مرحله‌ای
  if (editorOpen) {
    const progressWidth = `${wizardStep * 25}%`;
    const isInPersonMode = formState.mode === 'IN_PERSON';
    const wizardStepsMeta = [
      { step: 1 as const, label: 'اطلاعات پایه', Icon: BookOpen },
      { step: 2 as const, label: 'شهریه', Icon: CreditCard },
      {
        step: 3 as const,
        label: isInPersonMode ? 'سرفصل و پیش‌نیاز' : 'محتوای دوره',
        Icon: isInPersonMode ? BookOpen : Video,
      },
      { step: 4 as const, label: 'انتشار نهایی', Icon: CheckCircle2 },
    ];
    const parsedPriceNum = parseNumericInput(formState.priceToman);
    const totalContentModulesCount = formState.academyConfig.modules.length;
    const totalContentLessonsCount = formState.academyConfig.modules.reduce(
      (sum, m) => sum + (m.lessons?.length || 0),
      0
    );

    const openDraftStudentPreview = () => {
      const snap = buildWorkshopPayloadFromForm();
      if (!snap) return;
      openStudentPreviewForWorkshop({
        ...snap,
        id: editingWorkshopId || 'draft-preview-ws',
        createdAtJalali: getTodayJalaliString(),
        createdAtMs: Date.now(),
      });
    };

    return (
      <div
        data-testid="workshop-editor-page"
        className="max-w-3xl mx-auto space-y-4 sm:space-y-5"
      >
        {/* سربرگ مینیمال صفحه ساخت/ویرایش دوره + نوار پیشرفت باریک در بالا */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="h-1 w-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full bg-[#0057FF] transition-all duration-300"
              style={{ width: progressWidth }}
            />
          </div>

          <div className="px-4 py-3.5 sm:px-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                data-testid="workshop-editor-back-btn"
                onClick={() => setEditorOpen(false)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-[#0057FF] dark:hover:text-[#38BDF8] cursor-pointer transition-colors"
              >
                <ArrowRight className="w-4 h-4" />
                <span>بازگشت به دوره‌ها</span>
              </button>

              <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 tabular-nums">
                گام {toPersianDigits(wizardStep)} از {toPersianDigits(4)}
              </span>
            </div>

            <div className="space-y-2.5">
              <h1 className="text-sm sm:text-base font-black text-[#061138] dark:text-white">
                {editingWorkshopId
                  ? 'ویرایش دوره آموزشی'
                  : 'ساخت دوره یا ورکشاپ جدید'}
              </h1>

              {/* آیکون‌های مینیمال مراحل ۴گانه با خط پیشرفت افقی متصل */}
              <div className="relative grid grid-cols-4 gap-1.5 sm:gap-3 pt-1">
                {/* خط پس‌زمینه و خط پیشرفت بین آیکون‌های مراحل */}
                <div
                  aria-hidden="true"
                  className="absolute top-[15px] right-[12.5%] left-[12.5%] h-[2px] bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden pointer-events-none"
                >
                  <div
                    className="absolute inset-y-0 right-0 bg-[#0057FF] transition-all duration-300"
                    style={{
                      width: `${((wizardStep - 1) / 3) * 100}%`,
                    }}
                  />
                </div>

                {wizardStepsMeta.map(({ step, label, Icon }) => {
                  const isCurrent = wizardStep === step;
                  const isPassed = wizardStep > step;
                  const canJump = step < wizardStep || Boolean(editingWorkshopId);
                  return (
                    <button
                      key={step}
                      type="button"
                      data-testid={`wizard-step-${step}`}
                      onClick={() => {
                        if (canJump) setWizardStep(step);
                      }}
                      className={`relative z-10 flex flex-col items-center justify-center gap-1.5 text-[10px] sm:text-xs font-bold transition-colors min-w-0 ${
                        isCurrent
                          ? 'text-[#0057FF] dark:text-[#38BDF8]'
                          : isPassed
                            ? 'text-[#059669] dark:text-emerald-400 cursor-pointer'
                            : canJump
                              ? 'text-slate-500 hover:text-[#061138] cursor-pointer'
                              : 'text-slate-400 dark:text-slate-500 cursor-default'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ring-2 ring-white dark:ring-slate-900 transition-colors ${
                          isCurrent
                            ? 'bg-[#0057FF] text-white'
                            : isPassed
                              ? 'bg-[#059669] text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                        }`}
                      >
                        {isPassed ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Icon className="w-3.5 h-3.5" />
                        )}
                      </span>
                      <span className="truncate max-w-full text-center">
                        {label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* بدنه فرم مرحله‌ای داخل صفحه اختصاصی */}
        <form
          onSubmit={handleSaveWorkshop}
          data-testid="workshop-editor-form"
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-5"
        >
          {/* گام ۱: اطلاعات پایه، تاریخ، ساعت از/تا و مدت زمان/جلسات مجزا */}
          {wizardStep === 1 ? (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  عنوان دوره یا ورکشاپ *
                </label>
                <input
                  type="text"
                  value={formState.title}
                  onChange={(e) =>
                    setFormState((p) => ({ ...p, title: e.target.value }))
                  }
                  placeholder="مثلاً ورکشاپ تخصصی بالیاژ و آمبره"
                  data-testid="workshop-title-input"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-xs sm:text-sm font-bold text-[#061138] dark:text-white placeholder:text-[10px] sm:placeholder:text-xs placeholder:font-medium placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#0057FF] focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
                  required
                />
              </div>

              {/* نوع برگزاری: حضوری / آنلاین / ترکیبی — واضح و یک‌کلیکی */}
              <div className="space-y-2">
                <label className="block text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">
                  این دوره چطور برگزار می‌شود؟
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    {
                      id: 'IN_PERSON' as WorkshopDeliveryMode,
                      title: 'حضوری',
                      sub: 'در سالن · بدون ویدیو',
                      Icon: MapPin,
                    },
                    {
                      id: 'ONLINE' as WorkshopDeliveryMode,
                      title: 'آنلاین',
                      sub: 'ویدیو یا کلاس زنده',
                      Icon: Video,
                    },
                    {
                      id: 'HYBRID' as WorkshopDeliveryMode,
                      title: 'ترکیبی',
                      sub: 'حضوری + آنلاین',
                      Icon: Users,
                    },
                  ].map(({ id, title, sub, Icon }) => {
                    const selected = formState.mode === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        data-testid={`workshop-mode-btn-${id}`}
                        onClick={() => {
                          setActiveTimePicker(null);
                          setFormState((p) => ({
                            ...p,
                            mode: id,
                            isRecordedVideo:
                              id === 'IN_PERSON' ? false : p.isRecordedVideo,
                          }));
                        }}
                        className={`rounded-xl border px-2 py-2.5 sm:px-3 text-center transition-colors cursor-pointer flex flex-col items-center gap-1 ${
                          selected
                            ? 'border-[#0057FF] bg-[#EFF6FF] dark:bg-blue-950/60 text-[#0057FF] dark:text-[#38BDF8]'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-[#0057FF]/50'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="text-[11px] sm:text-xs font-black leading-tight">
                          {title}
                        </span>
                        <span className="text-[9.5px] sm:text-[10px] font-medium text-slate-500 dark:text-slate-400 leading-tight hidden sm:block">
                          {sub}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {formState.mode === 'IN_PERSON' ? (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    در حالت حضوری نیازی به آپلود ویدیو نیست؛ در مرحله بعد فقط سرفصل‌ها، پیش‌نیاز و وسایل لازم را وارد می‌کنید.
                  </p>
                ) : null}
              </div>

              {/* دسته‌بندی (با امکان ورود دستی) */}
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center justify-between gap-1">
                  <label className="block text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">
                    دسته‌بندی
                  </label>
                  {isCustomCategory ? (
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomCategory(false);
                        if (!WORKSHOP_CATEGORIES.includes(formState.category)) {
                          setFormState((p) => ({
                            ...p,
                            category: WORKSHOP_CATEGORIES[0],
                          }));
                        }
                      }}
                      className="text-[10px] font-bold text-[#0057FF] hover:underline cursor-pointer whitespace-nowrap"
                    >
                      از لیست
                    </button>
                  ) : null}
                </div>
                {isCustomCategory ? (
                  <input
                    type="text"
                    data-testid="workshop-category-custom-input"
                    value={formState.category}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, category: e.target.value }))
                    }
                    placeholder="نام دسته‌بندی دلخواه..."
                    className="w-full rounded-xl border border-[#0057FF]/60 dark:border-blue-500/60 bg-white dark:bg-slate-900 px-2.5 sm:px-3 py-2.5 text-[9.5px] sm:text-xs font-bold text-[#061138] dark:text-white placeholder:text-[9.5px] sm:placeholder:text-xs placeholder:font-medium placeholder:text-slate-400 focus:border-[#0057FF] focus:outline-none"
                  />
                ) : (
                  <select
                    data-testid="workshop-category-select"
                    value={
                      WORKSHOP_CATEGORIES.includes(formState.category)
                        ? formState.category
                        : '__CUSTOM__'
                    }
                    onChange={(e) => {
                      if (e.target.value === '__CUSTOM__') {
                        setIsCustomCategory(true);
                        setFormState((p) => ({
                          ...p,
                          category: WORKSHOP_CATEGORIES.includes(p.category)
                            ? ''
                            : p.category,
                        }));
                        return;
                      }
                      setFormState((p) => ({
                        ...p,
                        category: e.target.value,
                      }));
                    }}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-1.5 sm:px-3 py-2.5 text-[9.5px] sm:text-xs font-bold text-[#061138] dark:text-white focus:border-[#0057FF] focus:outline-none truncate"
                  >
                    {WORKSHOP_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                    <option value="__CUSTOM__">سایر (ورود دستی)...</option>
                  </select>
                )}
              </div>

              {/* نشانی محل برگزاری در گام ۱ برای دوره‌های حضوری و ترکیبی */}
              {formState.mode === 'IN_PERSON' || formState.mode === 'HYBRID' ? (
                <div className="space-y-1.5">
                  <label className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#0057FF]" />
                    <span>محل برگزاری کلاس</span>
                  </label>
                  <input
                    type="text"
                    value={formState.locationText}
                    onChange={(e) =>
                      setFormState((p) => ({
                        ...p,
                        locationText: e.target.value,
                      }))
                    }
                    placeholder="مثلاً اصفهان، خیابان نظر غربی، سالن..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-xs sm:text-sm font-bold text-[#061138] dark:text-white placeholder:text-[10px] sm:placeholder:text-xs placeholder:font-medium placeholder:text-slate-400 focus:border-[#0057FF] focus:outline-none"
                  />
                </div>
              ) : null}

              {/* انتخاب تاریخ شروع با تقویم تعاملی شمسی (کلیک و انتخاب روی تقویم) */}
              <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#0057FF]" />
                  <span>تاریخ شروع / برگزاری</span>
                </label>

                <JalaliDateCalendarPicker
                  value={formState.dateJalali}
                  onChange={(nextDate) =>
                    setFormState((p) => ({ ...p, dateJalali: nextDate }))
                  }
                  placeholder="انتخاب تاریخ شروع از تقویم"
                  dataTestId="workshop-start-date-picker"
                />
              </div>

              {/* ساعت برگزاری: انتخابگر بازه «از ساعت ... تا ساعت ...» + فقط گزینه «ویدیو ضبط‌شده (همیشه باز)» */}
              <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#0057FF]" />
                    <span>ساعت برگزاری</span>
                  </label>

                  {formState.mode !== 'IN_PERSON' ? (
                    <button
                      type="button"
                      data-testid="toggle-recorded-video-btn"
                      onClick={() => {
                        setActiveTimePicker(null);
                        setFormState((p) => ({
                          ...p,
                          isRecordedVideo: !p.isRecordedVideo,
                        }));
                      }}
                      className={`h-8 px-3 rounded-xl border text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                        formState.isRecordedVideo
                          ? 'border-[#0057FF] bg-[#EFF6FF] dark:bg-blue-950/60 text-[#0057FF] dark:text-[#38BDF8]'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-[#0057FF]'
                      }`}
                    >
                      <Video className="w-3.5 h-3.5" />
                      <span>ویدیو ضبط‌شده (همیشه باز)</span>
                    </button>
                  ) : null}
                </div>

                {formState.mode !== 'IN_PERSON' && formState.isRecordedVideo ? (
                  <div className="rounded-xl border border-[#BFDBFE] dark:border-blue-900 bg-[#F0F7FF] dark:bg-blue-950/30 px-3.5 py-2.5 flex items-center justify-between gap-2 text-[11px] sm:text-xs">
                    <span className="font-bold text-[#061138] dark:text-white">
                      کلاس ضبط‌شده است و هنرجو در هر ساعتی می‌تواند ویدیوها را ببیند.
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setFormState((p) => ({ ...p, isRecordedVideo: false }))
                      }
                      className="text-[#0057FF] dark:text-[#38BDF8] font-extrabold whitespace-nowrap cursor-pointer hover:underline"
                    >
                      تعیین ساعت
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        data-testid="workshop-start-time-btn"
                        onClick={() =>
                          setActiveTimePicker((prev) =>
                            prev === 'start' ? null : 'start'
                          )
                        }
                        className={`h-11 px-3 rounded-xl border flex items-center justify-between gap-2 text-right cursor-pointer transition-colors ${
                          activeTimePicker === 'start'
                            ? 'border-[#0057FF] bg-[#EFF6FF] dark:bg-blue-950/50'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-[#0057FF]'
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="block text-[10px] font-bold text-slate-400">
                            از ساعت
                          </span>
                          <span className="block text-xs sm:text-sm font-black text-[#061138] dark:text-white tabular-nums">
                            {formState.startTime}
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                            activeTimePicker === 'start'
                              ? 'rotate-180 text-[#0057FF]'
                              : ''
                          }`}
                        />
                      </button>

                      <button
                        type="button"
                        data-testid="workshop-end-time-btn"
                        onClick={() =>
                          setActiveTimePicker((prev) =>
                            prev === 'end' ? null : 'end'
                          )
                        }
                        className={`h-11 px-3 rounded-xl border flex items-center justify-between gap-2 text-right cursor-pointer transition-colors ${
                          activeTimePicker === 'end'
                            ? 'border-[#0057FF] bg-[#EFF6FF] dark:bg-blue-950/50'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-[#0057FF]'
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="block text-[10px] font-bold text-slate-400">
                            تا ساعت
                          </span>
                          <span className="block text-xs sm:text-sm font-black text-[#061138] dark:text-white tabular-nums">
                            {formState.endTime}
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                            activeTimePicker === 'end'
                              ? 'rotate-180 text-[#0057FF]'
                              : ''
                          }`}
                        />
                      </button>
                    </div>

                    {activeTimePicker ? (
                      <div
                        data-testid="workshop-time-picker-panel"
                        className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/70 p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                          <span>
                            {activeTimePicker === 'start'
                              ? 'ساعت شروع را انتخاب کنید:'
                              : `ساعت پایان را انتخاب کنید (پس از ${formState.startTime}):`}
                          </span>
                          <button
                            type="button"
                            onClick={() => setActiveTimePicker(null)}
                            className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                          >
                            بستن
                          </button>
                        </div>

                        <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5 max-h-44 overflow-y-auto">
                          {COURSE_TIME_HOURS.map((hourLabel) => {
                            const hMin = parseClockMinutes(hourLabel);
                            const startMin = parseClockMinutes(
                              formState.startTime
                            );
                            const isInvalidEnd =
                              activeTimePicker === 'end' && hMin <= startMin;
                            const isSelected =
                              activeTimePicker === 'start'
                                ? formState.startTime === hourLabel
                                : formState.endTime === hourLabel;
                            return (
                              <button
                                key={`${activeTimePicker}-${hourLabel}`}
                                type="button"
                                disabled={isInvalidEnd}
                                onClick={() => {
                                  if (activeTimePicker === 'start') {
                                    const currentEndMin = parseClockMinutes(
                                      formState.endTime
                                    );
                                    let nextEnd = formState.endTime;
                                    if (currentEndMin <= hMin) {
                                      const fallbackHour =
                                        COURSE_TIME_HOURS.find(
                                          (candidate) =>
                                            parseClockMinutes(candidate) >=
                                            hMin + 120
                                        ) ||
                                        COURSE_TIME_HOURS.find(
                                          (candidate) =>
                                            parseClockMinutes(candidate) > hMin
                                        ) ||
                                        '۲۳:۰۰';
                                      nextEnd = fallbackHour;
                                    }
                                    setFormState((p) => ({
                                      ...p,
                                      startTime: hourLabel,
                                      endTime: nextEnd,
                                    }));
                                    setActiveTimePicker('end');
                                  } else {
                                    setFormState((p) => ({
                                      ...p,
                                      endTime: hourLabel,
                                    }));
                                    setActiveTimePicker(null);
                                  }
                                }}
                                className={`h-8 rounded-lg border text-[11px] font-bold tabular-nums transition-colors ${
                                  isSelected
                                    ? 'bg-[#0057FF] border-[#0057FF] text-white cursor-pointer'
                                    : isInvalidEnd
                                      ? 'bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-300 dark:text-slate-600 cursor-not-allowed'
                                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-[#061138] dark:text-white hover:border-[#0057FF] cursor-pointer'
                                }`}
                              >
                                {hourLabel}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ) : null}
                  </div>
                )}
              </div>

              {/* مدت زمان و تعداد جلسات — کاملاً مجزا و هر دو اختیاری */}
              <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5">
                  <div className="space-y-1.5 min-w-0">
                    <label className="block text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">
                      مدت زمان <span className="font-normal text-slate-400">(اختیاری)</span>
                    </label>
                    <div className="flex items-stretch rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 overflow-hidden focus-within:border-[#0057FF]">
                      <input
                        type="text"
                        dir="ltr"
                        inputMode="numeric"
                        data-testid="workshop-duration-value-input"
                        value={formState.durationValue}
                        onChange={(e) =>
                          setFormState((p) => ({
                            ...p,
                            durationValue: toEnglishDigitsClient(
                              e.target.value
                            ).replace(/\D/g, ''),
                          }))
                        }
                        placeholder="مثلاً ۶"
                        className="w-full min-w-0 bg-transparent px-2.5 py-2.5 text-xs sm:text-sm font-bold text-[#061138] dark:text-white placeholder:text-[10px] sm:placeholder:text-xs placeholder:font-medium placeholder:text-slate-400 focus:outline-none tabular-nums text-center"
                      />
                      <select
                        value={formState.durationUnit}
                        onChange={(e) =>
                          setFormState((p) => ({
                            ...p,
                            durationUnit: e.target.value as CourseDurationUnit,
                          }))
                        }
                        className="bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-700 px-2 text-[11px] font-bold text-[#061138] dark:text-white focus:outline-none shrink-0"
                      >
                        <option value="ساعت">ساعت</option>
                        <option value="روز">روز</option>
                        <option value="دقیقه">دقیقه</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5 min-w-0">
                    <label className="block text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">
                      تعداد جلسات <span className="font-normal text-slate-400">(اختیاری)</span>
                    </label>
                    <div className="flex items-stretch rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 overflow-hidden focus-within:border-[#0057FF]">
                      <input
                        type="text"
                        dir="ltr"
                        inputMode="numeric"
                        data-testid="workshop-sessions-count-input"
                        value={formState.sessionCount}
                        onChange={(e) =>
                          setFormState((p) => ({
                            ...p,
                            sessionCount: toEnglishDigitsClient(
                              e.target.value
                            ).replace(/\D/g, ''),
                          }))
                        }
                        placeholder="مثلاً ۸"
                        className="w-full min-w-0 bg-transparent px-2.5 py-2.5 text-xs sm:text-sm font-bold text-[#061138] dark:text-white placeholder:text-[10px] sm:placeholder:text-xs placeholder:font-medium placeholder:text-slate-400 focus:outline-none tabular-nums text-center"
                      />
                      <span className="px-2.5 flex items-center bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-500 dark:text-slate-400 shrink-0">
                        جلسه
                      </span>
                    </div>
                  </div>
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {composeDurationLabel(
                    formState.durationValue,
                    formState.durationUnit,
                    formState.sessionCount
                  )
                    ? `نمایش به هنرجو: ${composeDurationLabel(
                        formState.durationValue,
                        formState.durationUnit,
                        formState.sessionCount
                      )}`
                    : 'می‌توانید فقط تعداد جلسات، فقط مدت زمان، یا هر دو را وارد کنید.'}
                </p>
              </div>

              {/* سطح دوره و ظرفیت کل — دوتا در یک ردیف */}
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <div className="space-y-1.5 min-w-0">
                  <label className="block text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">
                    سطح دوره
                  </label>
                  <select
                    value={formState.level}
                    onChange={(e) =>
                      setFormState((p) => ({
                        ...p,
                        level: e.target.value as WorkshopLevel,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 sm:px-3 py-2.5 text-[10px] sm:text-xs font-bold text-[#061138] dark:text-white focus:border-[#0057FF] focus:outline-none"
                  >
                    <option value="ALL">همه سطوح</option>
                    <option value="BEGINNER">مقدماتی</option>
                    <option value="INTERMEDIATE">متوسط</option>
                    <option value="ADVANCED">پیشرفته</option>
                  </select>
                </div>

                <div className="space-y-1.5 min-w-0">
                  <label className="block text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">
                    ظرفیت کل (نفر)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={formState.capacity}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, capacity: e.target.value }))
                    }
                    placeholder="مثلاً ۱۵ نفر"
                    data-testid="workshop-capacity-input"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-xs sm:text-sm font-bold text-[#061138] dark:text-white placeholder:text-[10px] sm:placeholder:text-xs placeholder:font-medium placeholder:text-slate-400 tabular-nums focus:border-[#0057FF] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          ) : null}

          {/* گام ۲: مدل قیمت‌گذاری و محاسبه خودکار اقساط و تاریخ سررسید */}
          {wizardStep === 2 ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-4">
                <label className="block text-xs font-extrabold text-[#061138] dark:text-white">
                  شیوه دریافت شهریه از هنرجو
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'PAID_DEPOSIT', label: 'قسطی' },
                      { id: 'PAID_FULL', label: 'پرداخت یکجا' },
                      { id: 'FREE', label: 'رایگان' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setFormState((p) => ({ ...p, pricingType: opt.id }))
                      }
                      className={`px-2 py-2.5 rounded-xl border text-[11px] sm:text-xs font-bold cursor-pointer transition-colors ${
                        formState.pricingType === opt.id
                          ? 'border-[#0057FF] bg-[#EFF6FF] dark:bg-blue-950/60 text-[#0057FF] dark:text-[#38BDF8]'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {formState.pricingType !== 'FREE' ? (
                  <div className="space-y-1 pt-1">
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300">
                      شهریه کل دوره (تومان)
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      inputMode="numeric"
                      data-testid="workshop-price-input"
                      value={formState.priceToman}
                      onChange={(e) =>
                        setFormState((p) => ({
                          ...p,
                          priceToman: formatNumericInputWithCommas(
                            e.target.value
                          ),
                        }))
                      }
                      placeholder="3,500,000"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-xs sm:text-sm font-black text-[#061138] dark:text-white placeholder:text-[10px] sm:placeholder:text-xs placeholder:font-medium placeholder:text-slate-400 tabular-nums focus:border-[#0057FF] focus:outline-none"
                    />
                    {parsedPriceNum > 0 ? (
                      <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                        معادل {formatCompactPriceToman(parsedPriceNum)}
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <p className="text-xs text-[#059669] dark:text-emerald-400 font-bold pt-1">
                    هنرجویان بدون پرداخت وجه مستقیماً با شماره موبایل در این دوره ثبت‌نام و وارد کلاس درس می‌شوند.
                  </p>
                )}

                {formState.pricingType === 'PAID_DEPOSIT' ? (
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-4">
                    {/* تعداد اقساط و فاصله بین سررسیدها (ورود مستقیم بدون پیشنهاد) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="workshop-installment-count-input"
                          className="block text-[11px] sm:text-xs font-extrabold text-[#061138] dark:text-white"
                        >
                          تعداد اقساط (مساوی)
                        </label>
                        <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1">
                          <button
                            type="button"
                            aria-label="کاهش تعداد اقساط"
                            data-testid="installment-count-dec"
                            disabled={formState.installmentCount <= 2}
                            onClick={() =>
                              setFormState((p) => ({
                                ...p,
                                installmentCount: Math.max(
                                  2,
                                  (p.installmentCount || 2) - 1
                                ),
                              }))
                            }
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#061138] dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer shrink-0"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <input
                            id="workshop-installment-count-input"
                            type="text"
                            dir="ltr"
                            inputMode="numeric"
                            data-testid="installment-count-input"
                            value={
                              formState.installmentCount > 0
                                ? String(formState.installmentCount)
                                : ''
                            }
                            onChange={(e) => {
                              const digits = toEnglishDigitsClient(
                                e.target.value
                              ).replace(/\D/g, '');
                              const num = digits ? Number(digits) : 0;
                              setFormState((p) => ({
                                ...p,
                                installmentCount: num > 12 ? 12 : num,
                              }));
                            }}
                            onBlur={() =>
                              setFormState((p) => ({
                                ...p,
                                installmentCount: Math.max(
                                  2,
                                  Math.min(12, p.installmentCount || 2)
                                ),
                              }))
                            }
                            placeholder="۲ تا ۱۲"
                            className="flex-1 min-w-0 h-8 bg-transparent text-center text-xs sm:text-sm font-black text-[#0057FF] dark:text-[#38BDF8] placeholder:text-[10.5px] placeholder:font-medium placeholder:text-slate-400 tabular-nums focus:outline-none"
                          />
                          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 shrink-0">
                            قسط
                          </span>
                          <button
                            type="button"
                            aria-label="افزایش تعداد اقساط"
                            data-testid="installment-count-inc"
                            disabled={formState.installmentCount >= 12}
                            onClick={() =>
                              setFormState((p) => ({
                                ...p,
                                installmentCount: Math.min(
                                  12,
                                  (p.installmentCount || 2) + 1
                                ),
                              }))
                            }
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#061138] dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer shrink-0"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="workshop-installment-interval-input"
                          className="block text-[11px] sm:text-xs font-extrabold text-[#061138] dark:text-white"
                        >
                          فاصله بین سررسید اقساط (روز)
                        </label>
                        <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 h-[42px] focus-within:border-[#0057FF]">
                          <input
                            id="workshop-installment-interval-input"
                            type="text"
                            dir="ltr"
                            inputMode="numeric"
                            data-testid="installment-interval-input"
                            value={
                              formState.installmentIntervalDays > 0
                                ? String(formState.installmentIntervalDays)
                                : ''
                            }
                            onChange={(e) => {
                              const digits = toEnglishDigitsClient(
                                e.target.value
                              ).replace(/\D/g, '');
                              const num = digits ? Number(digits) : 0;
                              setFormState((p) => ({
                                ...p,
                                installmentIntervalDays: num > 90 ? 90 : num,
                              }));
                            }}
                            onBlur={() =>
                              setFormState((p) => ({
                                ...p,
                                installmentIntervalDays: Math.max(
                                  7,
                                  Math.min(90, p.installmentIntervalDays || 30)
                                ),
                              }))
                            }
                            placeholder="مثلاً ۳۰"
                            className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm font-black text-[#061138] dark:text-white placeholder:text-[10.5px] placeholder:font-medium placeholder:text-slate-400 tabular-nums focus:outline-none"
                          />
                          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 shrink-0">
                            روز
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* تاریخ سررسید قسط دوم (بدون دکمه‌های پیشنهادی) */}
                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        تاریخ سررسید قسط دوم (بقیه اقساط خودکار محاسبه می‌شوند)
                      </label>
                      <JalaliDateCalendarPicker
                        value={formState.secondInstallmentDateJalali}
                        onChange={(nextDate) =>
                          setFormState((p) => ({
                            ...p,
                            secondInstallmentDateJalali: nextDate,
                          }))
                        }
                        placeholder="انتخاب تاریخ از تقویم"
                        compact={true}
                        dataTestId="second-installment-date-picker"
                      />
                    </div>
                  </div>
                ) : null}
              </div>

              {formState.pricingType === 'PAID_DEPOSIT' &&
              wizardInstallmentSchedule.length > 0 ? (
                <div
                  data-testid="installment-schedule-preview"
                  className="rounded-xl border border-[#BFDBFE] dark:border-blue-900 bg-[#F0F7FF] dark:bg-blue-950/30 p-3.5 text-xs space-y-2.5 tabular-nums"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-extrabold text-[#061138] dark:text-white">
                      محاسبه اقساط و تاریخ سررسید ({toPersianDigits(wizardInstallmentSchedule.length)} قسط)
                    </span>
                    <span className="font-black text-[#0057FF] dark:text-[#38BDF8]">
                      جمع کل {formatPriceToman(parsedPriceNum)}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {wizardInstallmentSchedule.map((row) => (
                      <div
                        key={row.installmentNumber}
                        className="flex items-center justify-between gap-2 rounded-lg bg-white/85 dark:bg-slate-900/75 px-3 py-2 border border-blue-100 dark:border-blue-900/50"
                      >
                        <div className="min-w-0">
                          <span className="block text-[11px] font-bold text-[#061138] dark:text-white truncate">
                            {row.title}
                          </span>
                          <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                            {row.isPaidOnSignup
                              ? 'سررسید: هنگام ثبت‌نام'
                              : `سررسید: ${row.dueDateJalali}`}
                          </span>
                        </div>
                        <span className="text-[11px] sm:text-xs font-black text-[#0057FF] dark:text-[#38BDF8] shrink-0 whitespace-nowrap">
                          {formatPriceToman(row.amountToman)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : formState.pricingType === 'PAID_FULL' && parsedPriceNum > 0 ? (
                <div className="rounded-xl border border-[#BFDBFE] dark:border-blue-900 bg-[#F0F7FF] dark:bg-blue-950/30 p-3.5 text-xs flex items-center justify-between gap-2 tabular-nums">
                  <span className="font-bold text-[#061138] dark:text-white">
                    پرداخت یکجا هنگام ثبت‌نام
                  </span>
                  <span className="font-black text-[#0057FF] dark:text-[#38BDF8]">
                    {formatPriceToman(parsedPriceNum)}
                  </span>
                </div>
              ) : null}
            </div>
          ) : null}

          {/* گام ۳: سرفصل‌ها، پیش‌نیاز و ابزار (یا ویدیو/جزوه برای آنلاین) */}
          {wizardStep === 3 ? (
            <WorkshopCourseContentBuilder
              config={formState.academyConfig}
              mode={formState.mode}
              onChange={(nextCfg) =>
                setFormState((p) => ({ ...p, academyConfig: nextCfg }))
              }
              onPreviewStudentView={openDraftStudentPreview}
            />
          ) : null}

          {/* گام ۴: تنظیمات تکمیلی، خلاصه دوره و انتشار نهایی */}
          {wizardStep === 4 ? (
            <div data-testid="wizard-publish-step" className="space-y-4">
              {/* کارت خلاصه دوره قبل از انتشار */}
              <div className="rounded-xl border border-[#BFDBFE] dark:border-blue-900 bg-[#F0F7FF] dark:bg-blue-950/30 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold text-[#0057FF] dark:text-[#38BDF8]">
                      خلاصه دوره آماده ثبت
                    </span>
                    <h3 className="text-xs sm:text-sm font-black text-[#061138] dark:text-white truncate">
                      {formState.title.trim() || 'بدون عنوان'}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={openDraftStudentPreview}
                    className="h-8 px-2.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-900 text-[#0057FF] dark:text-[#38BDF8] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>پیش‌نمایش هنرجو</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] tabular-nums">
                  <div className="rounded-lg bg-white/80 dark:bg-slate-900/60 px-2.5 py-1.5">
                    <span className="block text-[10px] text-slate-400">تاریخ شروع</span>
                    <span className="font-bold text-[#061138] dark:text-white">
                      {formState.dateJalali || 'به‌زودی'}
                    </span>
                  </div>
                  <div className="rounded-lg bg-white/80 dark:bg-slate-900/60 px-2.5 py-1.5">
                    <span className="block text-[10px] text-slate-400">ساعت</span>
                    <span className="font-bold text-[#061138] dark:text-white truncate block">
                      {formState.isRecordedVideo
                        ? 'ضبط‌شده'
                        : `${formState.startTime} تا ${formState.endTime}`}
                    </span>
                  </div>
                  <div className="rounded-lg bg-white/80 dark:bg-slate-900/60 px-2.5 py-1.5">
                    <span className="block text-[10px] text-slate-400">شهریه</span>
                    <span className="font-bold text-[#061138] dark:text-white truncate block">
                      {formState.pricingType === 'FREE'
                        ? 'رایگان'
                        : formatCompactPriceToman(parsedPriceNum)}
                    </span>
                  </div>
                  <div className="rounded-lg bg-white/80 dark:bg-slate-900/60 px-2.5 py-1.5">
                    <span className="block text-[10px] text-slate-400">
                      {isInPersonMode ? 'سرفصل‌ها' : 'محتوای دوره'}
                    </span>
                    <span className="font-bold text-[#061138] dark:text-white">
                      {isInPersonMode
                        ? totalContentModulesCount === 0
                          ? 'حضوری (ثبت نشده)'
                          : `${toPersianDigits(totalContentModulesCount)} سرفصل`
                        : totalContentLessonsCount === 0
                          ? 'بدون جلسه (تکمیل بعدی)'
                          : `${toPersianDigits(totalContentModulesCount)} فصل · ${toPersianDigits(totalContentLessonsCount)} جلسه`}
                    </span>
                  </div>
                </div>
                {isInPersonMode &&
                (formState.academyConfig.modelNeeded ||
                  formState.academyConfig.cateringIncluded ||
                  formState.academyConfig.prerequisites) ? (
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10.5px] font-bold text-slate-600 dark:text-slate-300 pt-0.5">
                    {formState.academyConfig.prerequisites ? (
                      <span className="truncate max-w-full">
                        پیش‌نیاز: {formState.academyConfig.prerequisites}
                      </span>
                    ) : null}
                    {formState.academyConfig.modelNeeded ? (
                      <span className="text-amber-700 dark:text-amber-300">
                        · مدل زنده لازم است
                      </span>
                    ) : null}
                    {formState.academyConfig.cateringIncluded ? (
                      <span className="text-emerald-700 dark:text-emerald-300">
                        · همراه با پذیرایی
                      </span>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    نام مدرس دوره
                  </label>
                  <input
                    type="text"
                    value={formState.instructorName}
                    onChange={(e) =>
                      setFormState((p) => ({
                        ...p,
                        instructorName: e.target.value,
                      }))
                    }
                    placeholder="نام مدرس دوره"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-xs sm:text-sm font-bold text-[#061138] dark:text-white placeholder:text-[10px] sm:placeholder:text-xs placeholder:font-medium placeholder:text-slate-400 focus:border-[#0057FF] focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    نشانی سالن یا بستر برگزاری
                  </label>
                  <input
                    type="text"
                    value={formState.locationText}
                    onChange={(e) =>
                      setFormState((p) => ({
                        ...p,
                        locationText: e.target.value,
                      }))
                    }
                    placeholder="نشانی سالن یا توضیحات کلاس آنلاین"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-xs sm:text-sm font-bold text-[#061138] dark:text-white placeholder:text-[10px] sm:placeholder:text-xs placeholder:font-medium placeholder:text-slate-400 focus:border-[#0057FF] focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  معرفی کوتاه دوره (برای صفحه ثبت‌نام هنرجو)
                </label>
                <textarea
                  rows={2}
                  value={formState.syllabus}
                  onChange={(e) =>
                    setFormState((p) => ({ ...p, syllabus: e.target.value }))
                  }
                  placeholder="توضیح مختصر درباره مزایای دوره و خروجی هنرجو..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-xs sm:text-sm font-medium text-[#061138] dark:text-white placeholder:text-[10px] sm:placeholder:text-xs placeholder:text-slate-400 focus:border-[#0057FF] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formState.certificateIncluded}
                    onChange={(e) =>
                      setFormState((p) => ({
                        ...p,
                        certificateIncluded: e.target.checked,
                      }))
                    }
                    className="mt-0.5 rounded border-slate-300 text-[#0057FF]"
                  />
                  <div>
                    <span className="block text-xs font-bold text-[#061138] dark:text-white">
                      ارائه گواهینامه پایان دوره
                    </span>
                    <span className="block text-[10px] text-slate-500 mt-0.5">
                      گواهی دیجیتال معتبر با کد پیگیری اختصاصی
                    </span>
                  </div>
                </label>

                {isInPersonMode ? (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-1.5">
                    <label className="block text-xs font-bold text-[#061138] dark:text-white">
                      پشتیبانی پس از کلاس <span className="font-normal text-slate-400">(اختیاری)</span>
                    </label>
                    <input
                      type="text"
                      value={formState.academyConfig.supportLabel || ''}
                      onChange={(e) =>
                        setFormState((p) => ({
                          ...p,
                          academyConfig: {
                            ...p.academyConfig,
                            supportLabel: e.target.value,
                          },
                        }))
                      }
                      placeholder="مثلاً ۳۰ روز رفع اشکال در گروه تلگرام"
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-[#061138] dark:text-white placeholder:text-[10.5px] placeholder:text-slate-400 focus:border-[#0057FF] focus:outline-none"
                    />
                  </div>
                ) : (
                  <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={
                        formState.academyConfig.singleDeviceLockEnabled !== false
                      }
                      onChange={(e) =>
                        setFormState((p) => ({
                          ...p,
                          academyConfig: {
                            ...p.academyConfig,
                            singleDeviceLockEnabled: e.target.checked,
                          },
                        }))
                      }
                      className="mt-0.5 rounded border-slate-300 text-[#0057FF]"
                    />
                    <div>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#061138] dark:text-white">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#0057FF]" />
                        <span>قفل تک‌کاربره و واترمارک</span>
                      </span>
                      <span className="block text-[10px] text-slate-500 mt-0.5">
                        جلوگیری از اشتراک‌گذاری اکانت بین چند نفر
                      </span>
                    </div>
                  </label>
                )}
              </div>
            </div>
          ) : null}

          {/* دکمه‌های ناوبری پایین صفحه اختصاصی — دوتا در یک ردیف */}
          {wizardStep < 4 ? (
            <div className="grid grid-cols-2 sm:flex sm:items-center sm:justify-between gap-2.5 pt-4 border-t border-slate-100 dark:border-slate-800">
              {wizardStep > 1 ? (
                <button
                  type="button"
                  onClick={() => {
                    setWizardStep((prev) =>
                      prev === 3 ? 2 : prev === 2 ? 1 : 1
                    );
                    if (typeof window !== 'undefined') {
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                  }}
                  className="h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-slate-50"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                  <span>مرحله قبل</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold inline-flex items-center justify-center cursor-pointer hover:bg-slate-50"
                >
                  انصراف
                </button>
              )}

              <button
                type="button"
                data-testid="wizard-next-step-btn"
                onClick={handleWizardNext}
                className="h-11 px-5 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <span>
                  {wizardStep === 3 ? 'تایید محتوا و ادامه' : 'مرحله بعد'}
                </span>
                <ArrowLeft className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="space-y-2.5 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  data-testid="workshop-save-draft-btn"
                  onClick={() => commitSaveWorkshop(false)}
                  className="h-11 px-3 sm:px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[#061138] dark:text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-slate-50 whitespace-nowrap"
                >
                  <EyeOff className="w-4 h-4 text-slate-500 shrink-0" />
                  <span>ذخیره پیش‌نویس</span>
                </button>

                {canPublishLive ? (
                  <button
                    type="submit"
                    data-testid="workshop-save-submit-btn"
                    className="h-11 px-3 sm:px-5 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      {editingWorkshopId ? 'ذخیره و انتشار' : 'ثبت و انتشار نهایی'}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid="workshop-save-submit-locked-btn"
                    onClick={() => commitSaveWorkshop(true)}
                    className="h-11 px-3 sm:px-5 rounded-xl bg-[#061138] hover:bg-[#0b1b56] text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>انتشار و دریافت لینک</span>
                  </button>
                )}
              </div>

              {!canPublishLive && !hasPaidPublishAccess ? (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center">
                  برای انتشار عمومی دوره و در اختیار گذاشتن لینک برای هنرجویان، فعال‌سازی افزونه یا پلن VIP لازم است.
                </p>
              ) : null}

              <button
                type="button"
                onClick={() => {
                  setWizardStep(3);
                  if (typeof window !== 'undefined') {
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }
                }}
                className="w-full h-9 rounded-xl text-[11px] font-bold text-slate-500 hover:text-[#0057FF] inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <ArrowRight className="w-3.5 h-3.5" />
                <span>بازگشت به ویرایش محتوای دوره</span>
              </button>
            </div>
          )}
        </form>

        {/* پیش‌نمایش نمای هنرجو هنگام ساخت یا ویرایش دوره */}
        <WorkshopClassroomModal
          isOpen={Boolean(studentPreviewWorkshop && studentPreviewRegistration)}
          onClose={() => setStudentPreviewWorkshop(null)}
          workshop={studentPreviewWorkshop}
          registration={studentPreviewRegistration}
          businessName={biz.name}
          businessSlug={biz.slug}
          dataMode="mock"
          isPreviewMode={true}
          onVerifyAccess={async () => null}
          onToggleLessonDone={async (_regId, lessonId) => {
            setPreviewDoneLessonIds((prev) =>
              prev.includes(lessonId)
                ? prev.filter((id) => id !== lessonId)
                : [...prev, lessonId]
            );
          }}
          onToggleToolChecked={async (_regId, toolId) => {
            setPreviewCheckedToolIds((prev) =>
              prev.includes(toolId)
                ? prev.filter((id) => id !== toolId)
                : [...prev, toolId]
            );
          }}
          onSubmitHomework={async () => {
            showToast('در نمای واقعی هنرجو، تمرین برای مدرس ارسال می‌شود ✓');
            return studentPreviewRegistration;
          }}
          onPayInstallmentMock={async () => {
            showToast('در نمای واقعی هنرجو، به درگاه پرداخت زیبال هدایت می‌شود ✓');
            return studentPreviewRegistration;
          }}
          onNotify={showToast}
        />

        {renderPublishUnlockModal()}
      </div>
    );
  }

  // حالت فعال (یا حالت تست مدرس): فضای کار مرحله‌ای با تب‌های خطی
  return (
    <div
      data-testid="workshops-unlocked-workspace"
      className="space-y-4 max-w-5xl mx-auto"
    >
      {/* نوار هشدار حالت تست مدرس یا دوره هدیه ۷ روزه */}
      {isTestMode ? (
        <div
          data-testid="workshops-test-mode-banner"
          className="rounded-2xl border border-[#BFDBFE] dark:border-blue-900 bg-[#EFF6FF] dark:bg-blue-950/40 px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 text-xs"
        >
          <div className="flex items-center gap-2 text-[#061138] dark:text-white min-w-0">
            <FlaskConical className="w-4 h-4 text-[#0057FF] shrink-0" />
            <span className="font-bold leading-relaxed">
              حالت تست فعال است — همه مراحل ساخت و نمای هنرجو باز است؛ انتشار و لینک ثبت‌نام پس از فعال‌سازی افزونه یا پلن VIP باز می‌شود.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!hasPaidPublishAccess ? (
              <>
                <button
                  type="button"
                  data-testid="test-banner-unlock-addon-btn"
                  onClick={() => openPublishUnlockGate('publish')}
                  className="h-8 px-3 rounded-lg bg-[#0057FF] hover:bg-[#0044CC] text-white text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Lock className="w-3 h-3 shrink-0" />
                  <span>خرید افزونه</span>
                </button>
                <Link
                  to="/app/subscription?tab=plans"
                  data-testid="test-banner-vip-link"
                  className="h-8 px-3 rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50/80 dark:bg-amber-950/40 text-[#061138] dark:text-white text-[11px] font-extrabold inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Crown className="w-3 h-3 text-amber-500 shrink-0" />
                  <span>پلن VIP</span>
                </Link>
              </>
            ) : null}
            <button
              type="button"
              data-testid="exit-workshop-test-mode-btn"
              onClick={exitTestMode}
              className="h-8 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[#061138] dark:text-white text-[11px] font-extrabold cursor-pointer hover:bg-slate-50 whitespace-nowrap"
            >
              خروج از حالت تست
            </button>
          </div>
        </div>
      ) : accessSource === 'FREE_TRIAL' ? (
        <div
          data-testid="workshops-trial-publish-banner"
          className="rounded-2xl border border-[#BFDBFE] dark:border-blue-900 bg-[#EFF6FF] dark:bg-blue-950/40 px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 text-xs"
        >
          <div className="flex items-center gap-2 text-[#061138] dark:text-white min-w-0">
            <FlaskConical className="w-4 h-4 text-[#0057FF] shrink-0" />
            <span className="font-bold leading-relaxed">
              در دوره هدیه ۷ روزه می‌توانید دوره بسازید و پیش‌نمایش هنرجو را تست کنید؛ برای انتشار عمومی و دریافت لینک ثبت‌نام، افزونه یا پلن VIP را فعال کنید.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="trial-banner-unlock-addon-btn"
              onClick={() => openPublishUnlockGate('publish')}
              className="h-8 px-3 rounded-lg bg-[#0057FF] hover:bg-[#0044CC] text-white text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Lock className="w-3 h-3 shrink-0" />
              <span>خرید افزونه</span>
            </button>
            <Link
              to="/app/subscription?tab=plans"
              data-testid="trial-banner-vip-link"
              className="h-8 px-3 rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50/80 dark:bg-amber-950/40 text-[#061138] dark:text-white text-[11px] font-extrabold inline-flex items-center gap-1 whitespace-nowrap"
            >
              <Crown className="w-3 h-3 text-amber-500 shrink-0" />
              <span>پلن VIP</span>
            </Link>
          </div>
        </div>
      ) : null}

      {/* سربرگ فشرده + نوار آمار یک‌خطی */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-4 py-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-[#EFF6FF] dark:bg-blue-950/60 text-[#0057FF] dark:text-[#38BDF8] flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base font-black text-[#061138] dark:text-white">
                  دوره‌ها و ورکشاپ‌های آموزشی
                </h1>
                {isTestMode ? (
                  <span className="text-[11px] font-bold text-[#0057FF] dark:text-[#38BDF8]">
                    · محیط آزمایشی (انتشار قفل است)
                  </span>
                ) : accessSource === 'VIP_PLAN' ? (
                  <span className="text-[11px] font-bold text-[#6D28D9] dark:text-violet-400 inline-flex items-center gap-1">
                    <Crown className="w-3.5 h-3.5 text-amber-500" />
                    <span>فعال روی پلن VIP</span>
                  </span>
                ) : accessSource === 'FREE_TRIAL' ? (
                  <span className="text-[11px] font-bold text-[#0057FF] dark:text-[#38BDF8]">
                    · تست در دوره هدیه (انتشار قفل است)
                  </span>
                ) : (
                  <span className="text-[11px] font-bold text-[#059669] dark:text-emerald-400 tabular-nums">
                    · افزونه فعال
                    {biz.workshopsAddonExpiresAtMs
                      ? ` تا ${formatAddonExpiryJalali(biz.workshopsAddonExpiresAtMs)}`
                      : ''}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                ساخت مرحله‌ای دوره، آپلود ویدیو و جزوه، مدیریت پرسش‌وپاسخ و گواهینامه
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 shrink-0 w-full sm:w-auto">
            {!isTestMode ? (
              <button
                type="button"
                data-testid="enter-workshop-test-mode-btn"
                onClick={enableTestMode}
                className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[#061138] dark:text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <FlaskConical className="w-3.5 h-3.5 text-[#0057FF]" />
                <span>حالت تست</span>
              </button>
            ) : null}

            <button
              type="button"
              data-testid="create-workshop-btn"
              onClick={openCreateModal}
              className={`inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isTestMode ? 'col-span-2 sm:col-span-1' : ''
              }`}
            >
              <Plus className="w-4 h-4" />
              <span>دوره جدید</span>
            </button>
          </div>
        </div>

        {/* نوار آمار فشرده */}
        <div className="grid grid-cols-3 divide-x divide-x-reverse divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
          <div className="px-4 py-2.5 flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              دوره منتشرشده
            </span>
            <span className="text-sm font-black text-[#061138] dark:text-white tabular-nums">
              {toPersianDigits(publishedCount)}
              <span className="text-[11px] font-normal text-slate-400 mr-1">
                / {toPersianDigits(effectiveWorkshops.length)}
              </span>
            </span>
          </div>
          <div className="px-4 py-2.5 flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              ثبت‌نام هنرجو
            </span>
            <span className="text-sm font-black text-[#0057FF] dark:text-[#38BDF8] tabular-nums">
              {toPersianDigits(effectiveRegistrations.length)} نفر
            </span>
          </div>
          <div className="px-4 py-2.5 flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              درآمد ثبت‌شده
            </span>
            <span className="text-xs sm:text-sm font-black text-[#059669] dark:text-emerald-400 tabular-nums truncate">
              {formatPriceToman(totalRevenueToman)}
            </span>
          </div>
        </div>
      </div>

      {/* نوار تب‌های خطی ساده: دوره‌ها / هنرجویان / آموزش و راهنمای مدرسان */}
      <div className="flex items-center gap-1 border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
        <button
          type="button"
          data-testid="workshops-tab-courses"
          onClick={() => setActiveTab('courses')}
          className={`relative px-4 py-2.5 text-xs sm:text-sm font-extrabold transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'courses'
              ? 'text-[#0057FF] dark:text-[#38BDF8]'
              : 'text-slate-500 dark:text-slate-400 hover:text-[#061138] dark:hover:text-white'
          }`}
        >
          <GraduationCap className="w-4 h-4" />
          <span>دوره‌های من ({toPersianDigits(effectiveWorkshops.length)})</span>
          {activeTab === 'courses' ? (
            <span className="absolute inset-x-2 bottom-0 h-0.5 bg-[#0057FF] rounded-t-full" />
          ) : null}
        </button>

        <button
          type="button"
          data-testid="workshops-tab-attendees"
          onClick={() => setActiveTab('attendees')}
          className={`relative px-4 py-2.5 text-xs sm:text-sm font-extrabold transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'attendees'
              ? 'text-[#0057FF] dark:text-[#38BDF8]'
              : 'text-slate-500 dark:text-slate-400 hover:text-[#061138] dark:hover:text-white'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>
            هنرجویان ({toPersianDigits(effectiveRegistrations.length)})
          </span>
          {activeTab === 'attendees' ? (
            <span className="absolute inset-x-2 bottom-0 h-0.5 bg-[#0057FF] rounded-t-full" />
          ) : null}
        </button>

        <button
          type="button"
          data-testid="workshops-tab-guide"
          onClick={() => setActiveTab('guide')}
          className={`relative px-4 py-2.5 text-xs sm:text-sm font-extrabold transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'guide'
              ? 'text-[#0057FF] dark:text-[#38BDF8]'
              : 'text-slate-500 dark:text-slate-400 hover:text-[#061138] dark:hover:text-white'
          }`}
        >
          <HelpCircle className="w-4 h-4" />
          <span>آموزش و راهنمای مدرسان</span>
          {activeTab === 'guide' ? (
            <span className="absolute inset-x-2 bottom-0 h-0.5 bg-[#0057FF] rounded-t-full" />
          ) : null}
        </button>
      </div>

      {/* تب ۳: آموزش و سوالات متداول مدرسان */}
      {activeTab === 'guide' ? (
        <WorkshopInstructorGuideHub
          onStartCreateCourse={openCreateModal}
          onEnableTestMode={enableTestMode}
          isTestMode={isTestMode}
        />
      ) : null}

      {/* تب ۱: لیست دوره‌ها */}
      {activeTab === 'courses' ? (
        effectiveWorkshops.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-10 text-center space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-[#EFF6FF] dark:bg-blue-950/60 text-[#0057FF] mx-auto flex items-center justify-center">
              <GraduationCap className="w-5 h-5" />
            </div>
            <h2 className="text-sm font-black text-[#061138] dark:text-white">
              هنوز دوره‌ای تعریف نکرده‌اید
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
              اولین دوره یا ورکشاپ را با ویزارد ۳ مرحله‌ای بسازید تا لینک ثبت‌نام و کلاس درس آن آماده شود.
            </p>
            <div className="grid grid-cols-2 sm:flex sm:items-center sm:justify-center gap-2 pt-1 max-w-md mx-auto">
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center justify-center gap-1.5 h-10 px-3 sm:px-4 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-extrabold cursor-pointer transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>ساخت اولین دوره</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('guide')}
                className="inline-flex items-center justify-center gap-1.5 h-10 px-3 sm:px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[#061138] dark:text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                <HelpCircle className="w-4 h-4 text-[#0057FF] shrink-0" />
                <span>راهنمای مدرسان</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {effectiveWorkshops.map((w) => {
              const stats = computeWorkshopCapacityStats(
                w,
                effectiveRegistrations
              );
              const pricing = getWorkshopPricingSummary(w);
              const directPath = buildWorkshopDirectSharePath({
                businessSlug: biz.slug,
                businessType: biz.type,
                workshopId: w.id,
              });
              const isExpanded = Boolean(expandedCourseIds[w.id]);
              const pendingQsCount = (
                w.academyConfig?.lessonQuestions || []
              ).filter((q) => !q.answerText?.trim()).length;

              return (
                <article
                  key={w.id}
                  data-testid={`workshop-card-${w.id}`}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
                >
                  <div className="p-4 sm:p-5 space-y-3">
                    {/* خلاصه خوانا و ساخت‌یافته دوره (Zero-Pill) */}
                    {(() => {
                      const modulesCount = w.academyConfig?.modules?.length || 0;
                      const lessonsCount = (w.academyConfig?.modules || []).reduce(
                        (sum, m) => sum + (m.lessons?.length || 0),
                        0
                      );
                      const capacityPercent =
                        w.capacity > 0
                          ? Math.min(
                              100,
                              Math.round((stats.registeredCount / w.capacity) * 100)
                            )
                          : 0;
                      const hasInstallments =
                        w.pricingType === 'PAID_DEPOSIT' &&
                        Boolean(w.installmentCount && w.installmentCount > 1);

                      return (
                        <div className="space-y-3.5">
                          {/* ردیف عنوان + وضعیت + شهریه */}
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                            <div className="space-y-1.5 min-w-0">
                              <div className="flex items-center gap-x-2 gap-y-0.5 flex-wrap text-[11px]">
                                <span
                                  className={`font-extrabold ${
                                    canPublishLive && w.isPublished
                                      ? 'text-[#059669] dark:text-emerald-400'
                                      : !canPublishLive
                                        ? 'text-amber-700 dark:text-amber-400'
                                        : 'text-slate-500 dark:text-slate-400'
                                  }`}
                                >
                                  {!canPublishLive
                                    ? isTestMode
                                      ? 'پیش‌نویس آزمایشی (قفل انتشار)'
                                      : 'پیش‌نویس (نیاز به فعال‌سازی)'
                                    : w.isPublished
                                      ? 'منتشرشده در ویترین'
                                      : 'پیش‌نویس'}
                                </span>
                                <span className="text-slate-300 dark:text-slate-600">·</span>
                                <span className="font-semibold text-slate-500 dark:text-slate-400">
                                  {w.categoryLabel}
                                </span>
                                {pendingQsCount > 0 ? (
                                  <>
                                    <span className="text-slate-300 dark:text-slate-600">·</span>
                                    <span className="font-extrabold text-amber-600 dark:text-amber-400 tabular-nums">
                                      {toPersianDigits(pendingQsCount)} سوال بی‌پاسخ
                                    </span>
                                  </>
                                ) : null}
                              </div>

                              <h3 className="text-sm sm:text-base font-black text-[#061138] dark:text-white leading-snug">
                                {w.title}
                              </h3>
                            </div>

                            <div className="flex items-baseline justify-between gap-2 sm:flex-col sm:items-end sm:gap-0.5 pt-2.5 sm:pt-0 border-t sm:border-t-0 border-slate-100 dark:border-slate-800 shrink-0 tabular-nums">
                              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 sm:hidden">
                                شهریه کل
                              </span>
                              <div className="text-left space-y-0.5">
                                <p className="text-sm sm:text-[15px] font-black text-[#061138] dark:text-white">
                                  {pricing.primaryLabel}
                                </p>
                                {hasInstallments ? (
                                  <p className="text-[11px] font-bold text-[#0057FF] dark:text-[#38BDF8]">
                                    {toPersianDigits(w.installmentCount || 0)} قسط · قسط اول:{' '}
                                    {formatPriceToman(pricing.payableNowToman)}
                                  </p>
                                ) : pricing.subLabel ? (
                                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                    {pricing.subLabel}
                                  </p>
                                ) : null}
                              </div>
                            </div>
                          </div>

                          {/* ردیف ۳ ستونه اطلاعات کلیدی برای اسکن سریع */}
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs tabular-nums">
                            {/* زمان برگزاری */}
                            <div className="flex items-start gap-2 min-w-0">
                              <Calendar className="w-4 h-4 text-[#0057FF] shrink-0 mt-0.5" />
                              <div className="min-w-0">
                                <span className="block text-[10.5px] font-semibold text-slate-400 dark:text-slate-500">
                                  زمان برگزاری
                                </span>
                                <span className="block font-bold text-[#061138] dark:text-white truncate">
                                  {w.dateJalali}
                                </span>
                                <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                  {w.timeLabel}
                                </span>
                              </div>
                            </div>

                            {/* ساختار دوره */}
                            <div className="flex items-start gap-2 min-w-0">
                              <BookOpen className="w-4 h-4 text-[#0057FF] shrink-0 mt-0.5" />
                              <div className="min-w-0">
                                <span className="block text-[10.5px] font-semibold text-slate-400 dark:text-slate-500">
                                  ساختار محتوا
                                </span>
                                <span className="block font-bold text-[#061138] dark:text-white truncate">
                                  {modulesCount > 0 || lessonsCount > 0
                                    ? `${toPersianDigits(modulesCount)} فصل · ${toPersianDigits(lessonsCount)} جلسه`
                                    : 'هنوز جلسه‌ای ثبت نشده'}
                                </span>
                                <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                  {getWorkshopModeLabel(w.mode)}
                                </span>
                              </div>
                            </div>

                            {/* ظرفیت با نوار پیشرفت */}
                            <div className="flex items-start gap-2 min-w-0">
                              <Users className="w-4 h-4 text-[#0057FF] shrink-0 mt-0.5" />
                              <div className="flex-1 min-w-0 space-y-1">
                                <div className="flex items-baseline justify-between gap-2">
                                  <span className="text-[10.5px] font-semibold text-slate-400 dark:text-slate-500">
                                    ظرفیت
                                  </span>
                                  <span
                                    className={`text-[10.5px] font-bold ${
                                      stats.isFull
                                        ? 'text-rose-600 dark:text-rose-400'
                                        : 'text-slate-500 dark:text-slate-400'
                                    }`}
                                  >
                                    {formatRemainingSeatsPersian(
                                      stats.remainingSeats,
                                      w.capacity
                                    )}
                                  </span>
                                </div>
                                <p className="font-bold text-[#061138] dark:text-white leading-tight">
                                  {toPersianDigits(stats.registeredCount)} از{' '}
                                  {toPersianDigits(w.capacity)} نفر ثبت‌نام
                                </p>
                                <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                  <div
                                    className={`h-full rounded-full transition-all duration-300 ${
                                      stats.isFull ? 'bg-rose-500' : 'bg-[#0057FF]'
                                    }`}
                                    style={{ width: `${capacityPercent}%` }}
                                  />
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })()}

                    {/* ردیف اکشن‌های اصلی + پیش‌نمایش نمای هنرجو — دوتا در یک ردیف در موبایل */}
                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 sm:flex-wrap">
                        <button
                          type="button"
                          onClick={() => setAcademyManagerWorkshopId(w.id)}
                          data-testid={`manage-academy-btn-${w.id}`}
                          className="h-9 sm:h-8 px-2.5 sm:px-3 rounded-lg bg-[#0057FF] hover:bg-[#0044CC] text-white text-[11px] sm:text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                        >
                          <BookOpen className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">محتوای دوره</span>
                        </button>

                        <button
                          type="button"
                          data-testid={`preview-student-classroom-btn-${w.id}`}
                          onClick={() => openStudentPreviewForWorkshop(w)}
                          className="h-9 sm:h-8 px-2.5 sm:px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-[#061138] dark:text-white text-[11px] sm:text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#0057FF] shrink-0" />
                          <span>نمای هنرجو</span>
                        </button>

                        {canPublishLive ? (
                          <button
                            type="button"
                            data-testid={`copy-workshop-link-${w.id}`}
                            onClick={() => void handleCopyShareLink(w)}
                            className="h-9 sm:h-8 px-2.5 sm:px-3 rounded-lg bg-[#EFF6FF] dark:bg-blue-950/50 hover:bg-[#DBEAFE] dark:hover:bg-blue-950/80 text-[#0057FF] dark:text-[#38BDF8] text-[11px] sm:text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                          >
                            {copiedId === w.id ? (
                              <Check className="w-3.5 h-3.5 text-[#059669] shrink-0" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 shrink-0" />
                            )}
                            <span>
                              {copiedId === w.id ? 'کپی شد' : 'کپی لینک'}
                            </span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            data-testid={`unlock-publish-workshop-link-${w.id}`}
                            onClick={() => openPublishUnlockGate('copy_link')}
                            className="h-9 sm:h-8 px-2.5 sm:px-3 rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50/80 dark:bg-amber-950/40 hover:bg-amber-100/80 text-[#061138] dark:text-amber-200 text-[11px] sm:text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                          >
                            <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                            <span>انتشار و لینک</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => openEditModal(w)}
                          className="h-9 sm:h-8 px-2.5 sm:px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-[#061138] dark:text-white text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          <span>ویرایش</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleCourseExpanded(w.id)}
                        className="h-8 px-2.5 rounded-lg text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-[#061138] dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <span>
                          {isExpanded ? 'بستن جزئیات' : 'جزئیات و تنظیمات'}
                        </span>
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* بخش کشویی جزئیات تکمیلی */}
                  {isExpanded ? (
                    <div className="border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 px-4 py-3.5 sm:px-5 space-y-3 text-xs">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-slate-600 dark:text-slate-300">
                        <div className="flex items-center gap-1.5">
                          <UserCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>مدرس: {w.instructorName}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Video className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>
                            {getWorkshopModeLabel(w.mode)} · {w.durationLabel}
                            {w.level && w.level !== 'ALL'
                              ? ` · ${WORKSHOP_LEVEL_LABEL[w.level]}`
                              : ''}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{w.locationText}</span>
                        </div>
                      </div>

                      {w.installmentCount && w.installmentCount > 1 ? (
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                          پرداخت قسطی در {toPersianDigits(w.installmentCount)} قسط مساوی
                          {w.installmentIntervalDays
                            ? ` (هر ${toPersianDigits(w.installmentIntervalDays)} روز)`
                            : ''}
                          {w.secondInstallmentDateJalali ||
                          w.installmentDueDatesJalali?.[0]
                            ? ` · سررسید قسط دوم: ${w.installmentDueDatesJalali?.[0] || w.secondInstallmentDateJalali}`
                            : ''}
                        </p>
                      ) : null}

                      {w.syllabus ? (
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 p-3">
                          {w.syllabus}
                        </p>
                      ) : null}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          {canPublishLive ? (
                            <Link
                              to={directPath}
                              className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-[#061138] dark:text-white text-[11px] font-bold inline-flex items-center gap-1"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>صفحه ثبت‌نام</span>
                            </Link>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                openPublishUnlockGate('registration_page')
                              }
                              className="h-8 px-3 rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50/60 dark:bg-amber-950/30 hover:bg-amber-100/70 text-[#061138] dark:text-amber-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Lock className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                              <span>صفحه ثبت‌نام</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              setSelectedWorkshopFilterId(w.id);
                              setActiveTab('attendees');
                            }}
                            className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer tabular-nums"
                          >
                            <Users className="w-3.5 h-3.5 text-slate-400" />
                            <span>
                              هنرجویان ({toPersianDigits(stats.registeredCount)})
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              if (!canPublishLive) {
                                if (!isTestMode && w.isPublished) {
                                  updateBusinessWorkshop(w.id, {
                                    isPublished: false,
                                  });
                                  return;
                                }
                                openPublishUnlockGate('publish');
                                return;
                              }
                              updateBusinessWorkshop(w.id, {
                                isPublished: !w.isPublished,
                              });
                            }}
                            className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-slate-700 dark:text-slate-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            {canPublishLive && w.isPublished ? (
                              <>
                                <EyeOff className="w-3.5 h-3.5" />
                                <span>تبدیل به پیش‌نویس</span>
                              </>
                            ) : !canPublishLive ? (
                              <>
                                <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                                <span>انتشار در ویترین</span>
                              </>
                            ) : (
                              <>
                                <Eye className="w-3.5 h-3.5" />
                                <span>انتشار در ویترین</span>
                              </>
                            )}
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            if (isTestMode) {
                              setTestWorkshops((prev) =>
                                prev.filter((item) => item.id !== w.id)
                              );
                            } else {
                              deleteBusinessWorkshop(w.id);
                            }
                          }}
                          className="h-8 px-3 rounded-lg border border-rose-200 dark:border-rose-900/50 bg-white dark:bg-slate-900 hover:bg-rose-50 text-rose-600 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>حذف دوره</span>
                        </button>
                      </div>
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        )
      ) : null}

      {/* تب ۲: هنرجویان */}
      {activeTab === 'attendees' ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-xs sm:text-sm font-black text-[#061138] dark:text-white">
              ثبت‌نام‌ها و حضور هنرجویان ({toPersianDigits(filteredRegistrations.length)})
            </h2>
            <select
              value={selectedWorkshopFilterId}
              onChange={(e) => setSelectedWorkshopFilterId(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-bold text-[#061138] dark:text-white focus:border-[#0057FF] focus:outline-none"
            >
              <option value="ALL">همه دوره‌ها</option>
              {effectiveWorkshops.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.title}
                </option>
              ))}
            </select>
          </div>

          {filteredRegistrations.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              {canPublishLive
                ? 'هنوز هنرجویی ثبت‌نام نکرده است. لینک ثبت‌نام دوره را کپی و منتشر کنید.'
                : 'هنوز هنرجویی ثبت‌نام نکرده است. برای انتشار دوره و دریافت لینک ثبت‌نام، افزونه یا پلن VIP را فعال کنید.'}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredRegistrations.map((reg) => {
                const workshop = effectiveWorkshops.find(
                  (w) => w.id === reg.workshopId
                );
                return (
                  <div
                    key={reg.id}
                    data-testid={`workshop-registration-row-${reg.id}`}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs sm:text-sm font-black text-[#061138] dark:text-white">
                          {reg.attendeeName}
                        </span>
                        <span
                          dir="ltr"
                          className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums"
                        >
                          {toPersianDigits(reg.attendeePhone)}
                        </span>
                        <span className="text-slate-300 dark:text-slate-600">·</span>
                        <span
                          className={`text-[11px] font-bold tabular-nums ${
                            reg.paymentStatus === 'PAID'
                              ? 'text-[#059669] dark:text-emerald-400'
                              : reg.paymentStatus === 'DEPOSIT_PAID'
                                ? 'text-[#0057FF] dark:text-[#38BDF8]'
                                : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {reg.paymentStatus === 'PAID'
                            ? `پرداخت کامل · ${formatPriceToman(reg.amountPaidToman)}`
                            : reg.paymentStatus === 'DEPOSIT_PAID'
                              ? `پیش‌پرداخت · ${formatPriceToman(reg.amountPaidToman)}`
                              : 'ثبت‌نام رایگان'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {workshop?.title || 'دوره'} · {reg.registeredAtJalali}
                        {reg.trackingCode ? ` · کد پیگیری: ${reg.trackingCode}` : ''}
                      </p>
                      {reg.notes ? (
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 rounded-lg px-2.5 py-1 inline-block">
                          {reg.notes}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (isTestMode) {
                            setTestRegistrations((prev) =>
                              prev.map((r) =>
                                r.id === reg.id
                                  ? { ...r, attended: !r.attended }
                                  : r
                              )
                            );
                          } else {
                            toggleWorkshopRegistrationAttended(reg.id);
                          }
                        }}
                        className={`h-8 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                          reg.attended
                            ? 'bg-[#059669] text-white hover:bg-[#047857]'
                            : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{reg.attended ? 'حاضر ✓' : 'ثبت حضور'}</span>
                      </button>

                      <button
                        type="button"
                        data-testid={`issue-certificate-btn-${reg.id}`}
                        onClick={() => {
                          if (isTestMode) {
                            setTestRegistrations((prev) =>
                              prev.map((r) =>
                                r.id === reg.id
                                  ? {
                                      ...r,
                                      certificateIssued: !r.certificateIssued,
                                      certificateCode: r.certificateIssued
                                        ? undefined
                                        : 'TM-DEMO-2026',
                                    }
                                  : r
                              )
                            );
                            showToast('وضعیت گواهینامه در حالت تست به‌روزرسانی شد ✓');
                          } else {
                            issueWorkshopCertificate(reg.id);
                          }
                        }}
                        className={`h-8 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                          reg.certificateIssued
                            ? 'bg-amber-500 text-white hover:bg-amber-600'
                            : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[#061138] dark:text-white hover:bg-slate-50'
                        }`}
                      >
                        <Award className="w-3.5 h-3.5" />
                        <span>
                          {reg.certificateIssued
                            ? `گواهی (${reg.certificateCode || 'صادرشده'})`
                            : 'صدور گواهی'}
                        </span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {/* پنجره مدیریت محتوا، ویدیوها، پرسش و پاسخ، تمرین‌ها و اقساط */}
      <WorkshopAcademyManagerModal
        isOpen={Boolean(academyManagerWorkshopId)}
        onClose={() => setAcademyManagerWorkshopId(null)}
        workshop={
          effectiveWorkshops.find((w) => w.id === academyManagerWorkshopId) ||
          null
        }
        registrations={effectiveRegistrations}
        onSaveAcademyConfig={handleSaveAcademyConfigEffective}
        onReviewHomework={handleReviewHomeworkEffective}
        onAnswerLessonQuestion={handleAnswerLessonQuestionEffective}
        onPreviewStudentView={(previewWs) => {
          openStudentPreviewForWorkshop(previewWs);
        }}
        onUpdateRegistrationAdmin={handleUpdateRegAdminEffective}
        onSendInstallmentReminderSms={handleRemindInstallmentEffective}
      />

      {/* پنجره پیش‌نمایش دقیق کلاس درس از نگاه هنرجو */}
      <WorkshopClassroomModal
        isOpen={Boolean(studentPreviewWorkshop && studentPreviewRegistration)}
        onClose={() => setStudentPreviewWorkshop(null)}
        workshop={studentPreviewWorkshop}
        registration={studentPreviewRegistration}
        businessName={biz.name}
        businessSlug={biz.slug}
        dataMode="mock"
        isPreviewMode={true}
        onVerifyAccess={async () => null}
        onToggleLessonDone={async (_regId, lessonId) => {
          setPreviewDoneLessonIds((prev) =>
            prev.includes(lessonId)
              ? prev.filter((id) => id !== lessonId)
              : [...prev, lessonId]
          );
        }}
        onToggleToolChecked={async (_regId, toolId) => {
          setPreviewCheckedToolIds((prev) =>
            prev.includes(toolId)
              ? prev.filter((id) => id !== toolId)
              : [...prev, toolId]
          );
        }}
        onSubmitHomework={async () => {
          showToast('در نمای واقعی هنرجو، تمرین برای مدرس ارسال می‌شود ✓');
          return studentPreviewRegistration;
        }}
        onPayInstallmentMock={async () => {
          showToast('در نمای واقعی هنرجو، به درگاه پرداخت زیبال هدایت می‌شود ✓');
          return studentPreviewRegistration;
        }}
        onNotify={showToast}
      />

      {renderPublishUnlockModal()}
    </div>
  );
};

export default BusinessWorkshopsPage;
