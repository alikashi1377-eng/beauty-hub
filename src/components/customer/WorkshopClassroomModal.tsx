import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  FileText,
  GraduationCap,
  Image as ImageIcon,
  KeyRound,
  Loader2,
  Lock,
  MessageSquare,
  PlayCircle,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Upload,
  Video,
  Wrench,
  X,
} from 'lucide-react';
import {
  BusinessWorkshopItem,
  WorkshopCurriculumLesson,
  WorkshopInstallmentItem,
  WorkshopLessonQuestion,
  WorkshopRegistrationItem,
} from '../../types';
import {
  resolveLessonAttachments,
  resolveVideoEmbedInfo,
  resolveWorkshopClassroomAccess,
  sanitizeCourseMediaUrl,
} from '../../utils/workshopLogic';
import { formatPriceToman, toPersianDigits } from '../../utils/formatters';
import { getSavedSessionToken } from '../../services/apiClient';

const CLASSROOM_DEVICE_ID_KEY = 'timeto_classroom_device_id_v1';

function getOrCreateDeviceToken(): string {
  try {
    const existing = window.localStorage.getItem(CLASSROOM_DEVICE_ID_KEY);
    if (existing && existing.length >= 8) return existing;
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `dev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(CLASSROOM_DEVICE_ID_KEY, generated);
    return generated;
  } catch {
    return `dev-session-${Date.now()}`;
  }
}

function detectDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'مرورگر وب';
  const ua = navigator.userAgent || '';
  if (/Android/i.test(ua)) return 'موبایل اندروید';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'آیفون / آیپد';
  if (/Windows/i.test(ua)) return 'مرورگر ویندوز';
  if (/Mac/i.test(ua)) return 'مرورگر مک';
  return 'مرورگر وب';
}

async function compressHomeworkImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1200;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(typeof reader.result === 'string' ? reader.result : '');
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = () => reject(new Error('IMAGE_DECODE_FAILED'));
      img.src = typeof reader.result === 'string' ? reader.result : '';
    };
    reader.onerror = () => reject(new Error('FILE_READ_FAILED'));
    reader.readAsDataURL(file);
  });
}

type ClassroomTab = 'CURRICULUM' | 'TOOLS_AND_NOTICES' | 'HOMEWORK' | 'INSTALLMENTS';

interface WorkshopClassroomModalProps {
  isOpen: boolean;
  onClose: () => void;
  workshop: BusinessWorkshopItem | null;
  registration: WorkshopRegistrationItem | null;
  businessName?: string;
  businessSlug?: string;
  dataMode: 'mock' | 'real';
  isPreviewMode?: boolean;
  onVerifyAccess: (
    registrationId: string,
    deviceToken: string,
    deviceLabel?: string
  ) => Promise<{
    registration: WorkshopRegistrationItem;
    workshop: BusinessWorkshopItem;
    deviceLockedOut: boolean;
    isBusinessActor: boolean;
  } | null>;
  onToggleLessonDone: (registrationId: string, lessonId: string) => Promise<void>;
  onToggleToolChecked: (registrationId: string, toolId: string) => Promise<void>;
  onSubmitHomework: (
    registrationId: string,
    input: {
      lessonId?: string;
      lessonTitle?: string;
      note: string;
      imageUrl?: string;
    }
  ) => Promise<WorkshopRegistrationItem | null>;
  onAskQuestion?: (
    registrationId: string,
    input: {
      lessonId: string;
      lessonTitle?: string;
      questionText: string;
    }
  ) => Promise<BusinessWorkshopItem | null>;
  onPayInstallmentMock: (
    registrationId: string,
    installmentNumber?: number,
    trackingCode?: string
  ) => Promise<WorkshopRegistrationItem | null>;
  onNotify: (msg: string, tone?: 'success' | 'warning') => void;
}

export const WorkshopClassroomModal: React.FC<WorkshopClassroomModalProps> = ({
  isOpen,
  onClose,
  workshop: propWorkshop,
  registration: propRegistration,
  businessName,
  dataMode,
  isPreviewMode = false,
  onVerifyAccess,
  onToggleLessonDone,
  onToggleToolChecked,
  onSubmitHomework,
  onAskQuestion,
  onPayInstallmentMock,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<ClassroomTab>('CURRICULUM');
  const [isVerifying, setIsVerifying] = useState(false);
  const [deviceLockedOut, setDeviceLockedOut] = useState(false);
  const [verifiedWorkshop, setVerifiedWorkshop] =
    useState<BusinessWorkshopItem | null>(null);
  const [verifiedRegistration, setVerifiedRegistration] =
    useState<WorkshopRegistrationItem | null>(null);
  const [selectedLessonId, setSelectedLessonId] = useState<string>('');

  // فرم پرسش و پاسخ هر جلسه
  const [questionDraft, setQuestionDraft] = useState('');
  const [isSubmittingQuestion, setIsSubmittingQuestion] = useState(false);
  const [previewQuestions, setPreviewQuestions] = useState<
    WorkshopLessonQuestion[]
  >([]);

  // فرم ارسال تمرین
  const [hwLessonId, setHwLessonId] = useState<string>('');
  const [hwNote, setHwNote] = useState('');
  const [hwImageDataUrl, setHwImageDataUrl] = useState('');
  const [isCompressingHwImg, setIsCompressingHwImg] = useState(false);
  const [isSubmittingHw, setIsSubmittingHw] = useState(false);

  // پرداخت قسط آنلاین
  const [payingInstallmentNum, setPayingInstallmentNum] = useState<number | null>(
    null
  );
  const [installmentZibalCard, setInstallmentZibalCard] = useState<{
    paymentUrl: string;
    amountToman: number;
    installmentNumber: number;
  } | null>(null);

  const liveWorkshop = useMemo(() => {
    if (isPreviewMode) return propWorkshop;
    if (
      verifiedWorkshop &&
      propWorkshop &&
      verifiedWorkshop.id === propWorkshop.id
    ) {
      const propQs = propWorkshop.academyConfig?.lessonQuestions;
      const verQs = verifiedWorkshop.academyConfig?.lessonQuestions;
      if (
        Array.isArray(propQs) &&
        (!Array.isArray(verQs) || propQs.length >= verQs.length)
      ) {
        return {
          ...verifiedWorkshop,
          academyConfig: verifiedWorkshop.academyConfig
            ? {
                ...verifiedWorkshop.academyConfig,
                lessonQuestions: propQs,
              }
            : propWorkshop.academyConfig,
        };
      }
      return verifiedWorkshop;
    }
    return verifiedWorkshop || propWorkshop;
  }, [isPreviewMode, verifiedWorkshop, propWorkshop]);

  const liveRegistration = useMemo(() => {
    if (propRegistration && verifiedRegistration) {
      return propRegistration.id === verifiedRegistration.id
        ? propRegistration
        : verifiedRegistration;
    }
    return propRegistration || verifiedRegistration;
  }, [propRegistration, verifiedRegistration]);

  useEffect(() => {
    if (!isOpen || !propRegistration?.id) {
      setVerifiedWorkshop(null);
      setVerifiedRegistration(null);
      setDeviceLockedOut(false);
      setInstallmentZibalCard(null);
      setPreviewQuestions([]);
      setQuestionDraft('');
      return;
    }
    if (isPreviewMode) {
      setIsVerifying(false);
      setVerifiedWorkshop(propWorkshop);
      setVerifiedRegistration(propRegistration);
      setDeviceLockedOut(false);
      setActiveTab('CURRICULUM');
      return;
    }
    let alive = true;
    setIsVerifying(true);
    setActiveTab('CURRICULUM');
    setInstallmentZibalCard(null);
    const run = async () => {
      try {
        const token = getOrCreateDeviceToken();
        const label = detectDeviceLabel();
        const res = await onVerifyAccess(propRegistration.id, token, label);
        if (!alive) return;
        if (res) {
          setVerifiedWorkshop(res.workshop);
          setVerifiedRegistration(res.registration);
          setDeviceLockedOut(Boolean(res.deviceLockedOut));
        }
      } finally {
        if (alive) setIsVerifying(false);
      }
    };
    void run();
    return () => {
      alive = false;
    };
  }, [isOpen, propRegistration?.id, isPreviewMode]);

  const modules = liveWorkshop?.academyConfig?.modules || [];
  const allLessons = useMemo(
    () =>
      modules.flatMap((mod) =>
        (mod.lessons || []).map((les) => ({
          ...les,
          moduleTitle: mod.title,
        }))
      ),
    [modules]
  );

  useEffect(() => {
    if (!selectedLessonId && allLessons.length > 0) {
      setSelectedLessonId(allLessons[0].id);
    } else if (
      selectedLessonId &&
      allLessons.length > 0 &&
      !allLessons.some((l) => l.id === selectedLessonId)
    ) {
      setSelectedLessonId(allLessons[0].id);
    }
  }, [allLessons, selectedLessonId]);

  const activeLesson = useMemo(
    () => allLessons.find((l) => l.id === selectedLessonId) || allLessons[0] || null,
    [allLessons, selectedLessonId]
  );

  if (!isOpen || !liveWorkshop || !liveRegistration) return null;

  const accessSummary = resolveWorkshopClassroomAccess({
    workshop: liveWorkshop,
    registration: liveRegistration,
  });

  const isLockedOverdue =
    accessSummary.accessState === 'LOCKED_OVERDUE_INSTALLMENT';
  const isClassroomBlocked = deviceLockedOut || isLockedOverdue;

  const completedLessonSet = new Set(liveRegistration.completedLessonIds || []);
  const checkedToolSet = new Set(liveRegistration.checkedToolIds || []);
  const requiredTools =
    liveWorkshop.academyConfig?.requiredTools ||
    liveWorkshop.academyConfig?.toolsChecklist ||
    [];
  const announcements = [...(liveWorkshop.academyConfig?.announcements || [])].sort(
    (a, b) =>
      Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned)) ||
      (b.createdAtMs || 0) - (a.createdAtMs || 0)
  );

  const safeLiveClassUrl = sanitizeCourseMediaUrl(
    liveWorkshop.academyConfig?.liveClassUrl
  );
  const safeSupportGroupUrl = sanitizeCourseMediaUrl(
    liveWorkshop.academyConfig?.supportGroupUrl
  );

  const watermarkText = `${liveRegistration.attendeeName} · ${toPersianDigits(
    liveRegistration.attendeePhone
  )}`;

  const handleCopyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(`${label} کپی شد ✓`, 'success');
    } catch {
      onNotify('امکان کپی خودکار در این مرورگر نبود.', 'warning');
    }
  };

  const handleHomeworkImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsCompressingHwImg(true);
    try {
      const compressed = await compressHomeworkImageToDataUrl(file);
      setHwImageDataUrl(compressed);
    } catch {
      onNotify('فایل انتخاب‌شده معتبر نیست.', 'warning');
    } finally {
      setIsCompressingHwImg(false);
      e.target.value = '';
    }
  };

  const handleSubmitHomeworkForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hwNote.trim() && !hwImageDataUrl) {
      onNotify('حداقل یک توضیح یا عکس تمرین برای مدرس ثبت کنید.', 'warning');
      return;
    }
    const targetLesson = allLessons.find((l) => l.id === hwLessonId);
    setIsSubmittingHw(true);
    try {
      const res = await onSubmitHomework(liveRegistration.id, {
        lessonId: targetLesson?.id,
        lessonTitle: targetLesson?.title,
        note: hwNote.trim() || 'ارسال تصویر تمرین هنرجو',
        imageUrl: hwImageDataUrl || undefined,
      });
      if (res) {
        setHwNote('');
        setHwImageDataUrl('');
        setHwLessonId('');
      }
    } finally {
      setIsSubmittingHw(false);
    }
  };

  const handleAskLessonQuestion = async (
    e: React.FormEvent,
    lesson: WorkshopCurriculumLesson
  ) => {
    e.preventDefault();
    const cleanText = questionDraft.trim();
    if (cleanText.length < 3) {
      onNotify('لطفاً سوال خود را با جزئیات بیشتری بنویسید.', 'warning');
      return;
    }
    if (isPreviewMode || !onAskQuestion) {
      setPreviewQuestions((prev) => [
        {
          id: `preview-q-${Date.now()}`,
          lessonId: lesson.id,
          lessonTitle: lesson.title,
          registrationId: liveRegistration.id,
          studentName: liveRegistration.attendeeName || 'هنرجوی پیش‌نمایش',
          questionText: cleanText,
          createdAtJalali: 'هم‌اکنون',
          createdAtMs: Date.now(),
        },
        ...prev,
      ]);
      setQuestionDraft('');
      onNotify('سوال آزمایشی زیر این جلسه اضافه شد ✓', 'success');
      return;
    }
    setIsSubmittingQuestion(true);
    try {
      const updatedWs = await onAskQuestion(liveRegistration.id, {
        lessonId: lesson.id,
        lessonTitle: lesson.title,
        questionText: cleanText,
      });
      if (updatedWs) {
        setVerifiedWorkshop(updatedWs);
        setQuestionDraft('');
      }
    } finally {
      setIsSubmittingQuestion(false);
    }
  };

  const handlePayInstallment = async (inst: WorkshopInstallmentItem) => {
    if (dataMode === 'mock') {
      setPayingInstallmentNum(inst.installmentNumber);
      try {
        await onPayInstallmentMock(
          liveRegistration.id,
          inst.installmentNumber,
          `MOCK-INST-${Date.now().toString().slice(-6)}`
        );
      } finally {
        setPayingInstallmentNum(null);
      }
      return;
    }

    setPayingInstallmentNum(inst.installmentNumber);
    setInstallmentZibalCard(null);
    try {
      const orderId = `ZBL-WSI-${Date.now()}`;
      const callbackUrl = `${window.location.origin}/me/appointments?tab=workshops&zibal_workshop_installment=1&regId=${encodeURIComponent(
        liveRegistration.id
      )}&inst=${inst.installmentNumber}&orderId=${encodeURIComponent(orderId)}`;
      const sessionToken = getSavedSessionToken();
      const res = await fetch('/api/v1/payments/zibal/request', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
        },
        body: JSON.stringify({
          purpose: 'workshop_installment',
          businessId: liveWorkshop.businessId,
          businessName: businessName || liveWorkshop.businessName || 'آکادمی تایم‌تو',
          amountToman: inst.amountToman,
          description: `پرداخت قسط ${toPersianDigits(
            inst.installmentNumber
          )} دوره «${liveWorkshop.title}»`,
          orderId,
          mobile: liveRegistration.attendeePhone,
          customerPhone: liveRegistration.attendeePhone,
          customerName: liveRegistration.attendeeName,
          callbackUrl,
          orderPayload: {
            registrationId: liveRegistration.id,
            workshopId: liveWorkshop.id,
            installmentNumber: inst.installmentNumber,
            amountToman: inst.amountToman,
          },
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        paymentUrl?: string | null;
        message?: string;
      } | null;

      if (!res.ok || !data?.ok || !data?.paymentUrl) {
        onNotify(
          data?.message ||
            'اتصال به درگاه زیبال برای پرداخت قسط برقرار نشد. لطفاً کلید درگاه را بررسی کنید.',
          'warning'
        );
        return;
      }

      const isEmbedded = (() => {
        try {
          return window.self !== window.top;
        } catch {
          return true;
        }
      })();
      if (isEmbedded) {
        setInstallmentZibalCard({
          paymentUrl: data.paymentUrl,
          amountToman: inst.amountToman,
          installmentNumber: inst.installmentNumber,
        });
      } else {
        window.location.href = data.paymentUrl;
      }
    } catch {
      onNotify('خطا در اتصال به درگاه پرداخت قسط.', 'warning');
    } finally {
      setPayingInstallmentNum(null);
    }
  };

  const renderLessonViewport = (lesson: WorkshopCurriculumLesson & { moduleTitle: string }) => {
    const isCompleted = completedLessonSet.has(lesson.id);
    const lessonKind = lesson.lessonType || lesson.type || 'CLOUD_VIDEO';
    const attachments = resolveLessonAttachments(lesson);
    const videoAttachments = attachments.filter((a) => a.kind === 'VIDEO' && sanitizeCourseMediaUrl(a.url));
    const pdfAttachments = attachments.filter((a) => a.kind === 'PDF' && sanitizeCourseMediaUrl(a.url));
    const imageAttachments = attachments.filter((a) => a.kind === 'IMAGE' && sanitizeCourseMediaUrl(a.url));
    const noteAttachments = attachments.filter((a) => a.kind === 'NOTE' && (a.noteText || '').trim());
    const hasAnyRenderableMedia =
      lessonKind === 'SPOTPLAYER' ||
      videoAttachments.length > 0 ||
      pdfAttachments.length > 0 ||
      imageAttachments.length > 0 ||
      noteAttachments.length > 0;
    const spotEmbed = resolveVideoEmbedInfo(lesson.mediaUrl, lesson.videoProvider);
    const spotKey =
      liveRegistration.spotPlayerLicenseKey ||
      liveWorkshop.academyConfig?.spotPlayerCourseCode ||
      '';

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1 text-right">
            <span className="text-[11px] font-bold text-[#0057FF] dark:text-[#38BDF8]">
              {lesson.moduleTitle}
            </span>
            <h3 className="text-sm sm:text-base font-black text-[#061138] dark:text-white">
              {lesson.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => void onToggleLessonDone(liveRegistration.id, lesson.id)}
            data-testid={`classroom-toggle-lesson-${lesson.id}`}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 ${
              isCompleted
                ? 'bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#059669] dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                : 'bg-[#061138] dark:bg-[#0057FF] text-white hover:bg-[#0057FF]'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{isCompleted ? 'مشاهده و تکمیل شد' : 'علامت‌گذاری به عنوان تکمیل'}</span>
          </button>
        </div>

        {/* پخش ویدیوهای ابری (آپارات / آروان / استریم مستقیم) همراه با واترمارک پویا */}
        {videoAttachments.map((vid, vIdx) => {
          const embed = resolveVideoEmbedInfo(vid.url, vid.provider);
          return (
            <div key={vid.id || `vid-${vIdx}`} className="space-y-1.5">
              {vid.title ? (
                <p className="text-xs font-bold text-[#061138] dark:text-white">
                  {vid.title}
                </p>
              ) : null}
              <div className="relative rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 aspect-video">
                {embed.kind === 'IFRAME_EMBED' ? (
                  <iframe
                    src={embed.src}
                    title={vid.title || lesson.title}
                    className="w-full h-full border-0"
                    allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                    allowFullScreen
                  />
                ) : embed.kind === 'HTML5_VIDEO' ? (
                  <video
                    src={embed.src}
                    controls
                    controlsList="nodownload"
                    disablePictureInPicture
                    playsInline
                    className="w-full h-full object-contain bg-black"
                  />
                ) : embed.kind === 'EXTERNAL_LINK' ? (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center space-y-3 text-white">
                    <Video className="w-9 h-9 text-[#38BDF8]" />
                    <p className="text-xs font-bold leading-relaxed max-w-xs">
                      این ویدیو روی سرویس ابری اختصاصی میزبانی می‌شود. برای تماشا روی دکمه زیر بزنید:
                    </p>
                    <a
                      href={embed.src}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0057FF] text-white text-xs font-extrabold inline-flex items-center gap-2"
                    >
                      <ExternalLink className="w-4 h-4" />
                      <span>پخش ویدیوی جلسه ({embed.providerLabel})</span>
                    </a>
                  </div>
                ) : null}

                {/* واترمارک پویای ضد انتشار غیرمجاز روی مدیا */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute inset-0 flex items-end justify-between p-3"
                >
                  <span className="px-2.5 py-1 rounded-lg bg-black/45 backdrop-blur-xs text-[10px] font-bold text-white/75 tabular-nums">
                    {watermarkText}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-black/35 text-[9.5px] font-semibold text-white/60">
                    {embed.providerLabel}
                  </span>
                </div>
              </div>
            </div>
          );
        })}

        {!hasAnyRenderableMedia ? (
          <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 p-8 text-center text-slate-500 dark:text-slate-400 text-xs">
            محتوای این جلسه هنوز توسط مدرس ثبت نشده است.
          </div>
        ) : null}

        {/* کارت لایسنس و پخش در اسپات‌پلیر (ضد ضبط صفحه و دانلود) */}
        {lessonKind === 'SPOTPLAYER' ? (
          <div className="rounded-2xl bg-gradient-to-br from-[#061138] to-[#0E2460] text-white p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-sky-300">
                  <ShieldCheck className="w-4 h-4" />
                  <span>پخش رمزنگاری‌شده اسپات‌پلیر (SpotPlayer)</span>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">
                  این جلسه برای جلوگیری از ضبط صفحه و انتشار غیرمجاز، از طریق نرم‌افزار امن اسپات‌پلیر (ویندوز، مک، اندروید و iOS) پخش می‌شود.
                </p>
              </div>
            </div>

            {spotKey ? (
              <div className="rounded-xl bg-white/10 border border-white/15 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px] text-sky-200">
                  <span className="inline-flex items-center gap-1 font-bold">
                    <KeyRound className="w-3.5 h-3.5" />
                    کلید لایسنس اختصاصی شما
                  </span>
                  <span>مخصوص یک دستگاه</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <code
                    dir="ltr"
                    className="text-xs font-mono font-bold text-white break-all"
                  >
                    {spotKey}
                  </code>
                  <button
                    type="button"
                    onClick={() => void handleCopyText(spotKey, 'کلید لایسنس اسپات‌پلیر')}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white text-[#061138] text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>کپی لایسنس</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-amber-500/20 border border-amber-400/30 p-3 text-xs text-amber-100">
                لایسنس اختصاصی اسپات‌پلیر شما پس از بررسی مدرس در همین بخش قرار می‌گیرد. می‌توانید به مدرس پیام دهید.
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              {spotEmbed.src ? (
                <a
                  href={spotEmbed.src}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0057FF] hover:bg-blue-600 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                >
                  <PlayCircle className="w-4 h-4" />
                  <span>باز کردن لینک دوره در اسپات‌پلیر</span>
                </a>
              ) : null}
              <a
                href="https://app.spotplayer.ir/"
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[42px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                <span>دانلود / نسخه وب اسپات‌پلیر</span>
              </a>
            </div>
          </div>
        ) : null}

        {/* جزوه‌های PDF پیوست‌شده به جلسه (یک یا چند فایل) */}
        {pdfAttachments.map((pdf, pIdx) => {
          const safeUrl = sanitizeCourseMediaUrl(pdf.url);
          if (!safeUrl) return null;
          return (
            <div
              key={pdf.id || `pdf-${pIdx}`}
              data-testid="classroom-pdf-attachment"
              className="rounded-2xl border border-[#E8EEF6] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/80 p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-[#E0ECFF] dark:bg-blue-950/70 text-[#0057FF] dark:text-[#38BDF8] flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-black text-[#061138] dark:text-white truncate">
                    {pdf.title || 'فایل جزوه و راهنمای PDF این جلسه'}
                  </p>
                  <p className="text-[11px] text-[#64748B] dark:text-slate-400 truncate">
                    {pdf.fileName || 'آماده مشاهده و دریافت روی گوشی یا لپ‌تاپ'}
                  </p>
                </div>
              </div>
              <a
                href={safeUrl}
                download={pdf.fileName || `timeto-handout-${lesson.id}-${pIdx + 1}.pdf`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0057FF] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                <span>دریافت جزوه PDF</span>
              </a>
            </div>
          );
        })}

        {/* تصاویر راهنمای پیوست‌شده همراه با واترمارک */}
        {imageAttachments.map((img, iIdx) => {
          const safeUrl = sanitizeCourseMediaUrl(img.url);
          if (!safeUrl) return null;
          return (
            <div key={img.id || `img-${iIdx}`} className="space-y-1.5">
              {img.title ? (
                <p className="text-xs font-bold text-[#061138] dark:text-white">
                  {img.title}
                </p>
              ) : null}
              <div
                data-testid="classroom-image-attachment"
                className="relative rounded-2xl overflow-hidden border border-[#E8EEF6] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800"
              >
                <img
                  src={safeUrl}
                  alt={img.title || lesson.title}
                  referrerPolicy="no-referrer"
                  className="w-full max-h-[420px] object-contain mx-auto"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-black/50 text-[10px] font-bold text-white/80 tabular-nums"
                >
                  {watermarkText}
                </span>
              </div>
            </div>
          );
        })}

        {/* توضیحات متنی و تمرین‌های جلسه */}
        {noteAttachments.map((note, nIdx) => (
          <div
            key={note.id || `note-${nIdx}`}
            data-testid="classroom-note-attachment"
            className="rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#E8EEF6] dark:border-slate-800 p-4 space-y-1.5"
          >
            {note.title ? (
              <p className="text-xs font-black text-[#061138] dark:text-white">
                {note.title}
              </p>
            ) : null}
            <p className="text-xs text-[#334155] dark:text-slate-200 leading-7 whitespace-pre-line">
              {note.noteText}
            </p>
          </div>
        ))}

        {/* بخش پرسش و پاسخ اختصاصی این جلسه */}
        {(() => {
          const combinedQuestions = [
            ...previewQuestions,
            ...(liveWorkshop.academyConfig?.lessonQuestions || []),
          ].filter((q) => q.lessonId === lesson.id);

          return (
            <div
              data-testid={`classroom-lesson-qa-${lesson.id}`}
              className="pt-4 border-t border-[#E8EEF6] dark:border-slate-800 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-black text-[#061138] dark:text-white flex items-center gap-1.5">
                  <MessageSquare className="w-4 h-4 text-[#0057FF]" />
                  <span>پرسش و پاسخ این جلسه</span>
                </h4>
                <span className="text-[11px] font-bold text-[#64748B] dark:text-slate-400 tabular-nums">
                  {toPersianDigits(combinedQuestions.length)} سوال ثبت‌شده
                </span>
              </div>

              <form
                onSubmit={(e) => void handleAskLessonQuestion(e, lesson)}
                className="flex flex-col sm:flex-row gap-2"
              >
                <input
                  type="text"
                  value={questionDraft}
                  onChange={(e) => setQuestionDraft(e.target.value)}
                  placeholder="سوالی درباره این جلسه دارید؟ همینجا از مدرس بپرسید..."
                  data-testid="classroom-lesson-question-input"
                  className="flex-1 h-10 px-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs font-medium text-[#061138] dark:text-white focus:border-[#0057FF] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isSubmittingQuestion}
                  data-testid="classroom-lesson-question-submit"
                  className="h-10 px-4 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSubmittingQuestion ? 'در حال ثبت...' : 'ثبت سوال'}</span>
                </button>
              </form>

              {combinedQuestions.length === 0 ? (
                <p className="text-[11px] text-[#64748B] dark:text-slate-400 bg-[#F8FAFC] dark:bg-slate-800/40 rounded-xl p-3">
                  هنوز سوالی برای این جلسه ثبت نشده است. اولین سوال را بپرسید تا پاسخ مدرس زیر همین جلسه نمایش داده شود.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {combinedQuestions.map((q) => (
                    <div
                      key={q.id}
                      className="rounded-xl border border-[#E8EEF6] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/50 p-3 space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-black text-[#061138] dark:text-white">
                          {q.studentName}
                        </span>
                        <span className="text-[#64748B] dark:text-slate-400 tabular-nums">
                          {q.createdAtJalali}
                        </span>
                      </div>
                      <p className="text-[#334155] dark:text-slate-200 leading-6">
                        {q.questionText}
                      </p>
                      {q.answerText ? (
                        <div className="rounded-lg bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-blue-900/50 p-2.5 space-y-1">
                          <div className="flex items-center justify-between gap-2 text-[10.5px]">
                            <span className="font-black text-[#0057FF] dark:text-[#38BDF8]">
                              پاسخ {q.answeredByName || liveWorkshop.instructorName}
                            </span>
                            {q.answeredAtJalali ? (
                              <span className="text-[#64748B] tabular-nums">
                                {q.answeredAtJalali}
                              </span>
                            ) : null}
                          </div>
                          <p className="text-[#061138] dark:text-slate-200 leading-6">
                            {q.answerText}
                          </p>
                        </div>
                      ) : (
                        <p className="text-[10.5px] font-bold text-amber-600 dark:text-amber-400">
                          در انتظار پاسخ مدرس...
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })()}
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="student-workshop-classroom-modal"
      onClick={onClose}
      className="fixed inset-0 z-[90] bg-[#061138]/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl h-[92vh] sm:h-auto sm:max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 rounded-t-[28px] sm:rounded-[28px] border border-[#E8EEF6] dark:border-slate-800 shadow-2xl overflow-hidden"
      >
        {/* نوار پیش‌نمایش نمای هنرجو برای مدرس */}
        {isPreviewMode ? (
          <div
            data-testid="classroom-student-preview-banner"
            className="px-4 sm:px-6 py-2 bg-[#EFF6FF] dark:bg-blue-950/50 border-b border-[#BFDBFE] dark:border-blue-900 flex items-center justify-between gap-2 text-[11px] font-extrabold text-[#0057FF] dark:text-[#38BDF8] shrink-0"
          >
            <span>
              حالت پیش‌نمایش نمای هنرجو — تمام ویدیوها، پرسش و پاسخ و مراحل یادگیری دقیقاً با دید هنرجو نمایش داده می‌شوند
            </span>
          </div>
        ) : null}

        {/* هدر کلاس درس */}
        <div className="px-4 sm:px-6 py-4 border-b border-[#E8EEF6] dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0 space-y-1 text-right">
            <div className="flex items-center gap-2 text-[11px] font-bold text-[#0057FF] dark:text-[#38BDF8]">
              <GraduationCap className="w-4 h-4 shrink-0" />
              <span className="truncate">
                کلاس اختصاصی دوره · {liveWorkshop.instructorName}
              </span>
            </div>
            <h2 className="text-sm sm:text-base font-black text-[#061138] dark:text-white truncate">
              {liveWorkshop.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن کلاس درس"
            className="w-10 h-10 rounded-full bg-[#F1F5F9] dark:bg-slate-800 text-[#475569] dark:text-slate-300 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* نوار پیشرفت و تب‌های ناوبری */}
        <div className="px-4 sm:px-6 py-3 bg-[#F8FAFC] dark:bg-slate-950/40 border-b border-[#E8EEF6] dark:border-slate-800 space-y-3 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-3 text-[11.5px] tabular-nums">
            <div className="flex items-center gap-2 text-[#475569] dark:text-slate-300 font-bold">
              <span>
                پیشرفت شما:{' '}
                <strong className="text-[#061138] dark:text-white">
                  {toPersianDigits(accessSummary.progressPercent)}٪
                </strong>
              </span>
              <span className="text-slate-400">·</span>
              <span>
                {toPersianDigits(accessSummary.completedLessonsCount)} از{' '}
                {toPersianDigits(accessSummary.totalLessonsCount)} جلسه
              </span>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-bold">
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>
                  {liveWorkshop.academyConfig?.singleDeviceLockEnabled !== false
                    ? 'محافظت تک‌کاربره فعال'
                    : 'دسترسی آزاد'}
                </span>
              </span>
            </div>
          </div>

          <div className="w-full h-1.5 rounded-full bg-[#E2E8F0] dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#0057FF] transition-all duration-300"
              style={{ width: `${accessSummary.progressPercent}%` }}
            />
          </div>

          <div
            role="tablist"
            className="grid grid-cols-2 sm:grid-cols-4 gap-1.5"
          >
            {(
              [
                { id: 'CURRICULUM', label: 'جلسات و جزوه‌ها', icon: BookOpen },
                {
                  id: 'TOOLS_AND_NOTICES',
                  label: 'ابزار و اطلاعیه‌ها',
                  icon: Wrench,
                },
                { id: 'HOMEWORK', label: 'ارسال تمرین', icon: MessageSquare },
                { id: 'INSTALLMENTS', label: 'اقساط و شهریه', icon: CreditCard },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  data-testid={`classroom-tab-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[42px] px-2.5 py-2 rounded-xl text-[11.5px] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-[#061138] dark:bg-[#0057FF] text-white shadow-xs'
                      : 'bg-white dark:bg-slate-900 text-[#475569] dark:text-slate-300 border border-[#E2E8F0] dark:border-slate-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* بدنه اصلی قابل اسکرول */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {isVerifying ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-xs font-bold text-[#64748B] dark:text-slate-400">
              <Loader2 className="w-7 h-7 animate-spin text-[#0057FF]" />
              <span>در حال بررسی دسترسی و بارگذاری محتوای کلاس...</span>
            </div>
          ) : deviceLockedOut && activeTab !== 'INSTALLMENTS' ? (
            <div
              data-testid="classroom-device-locked-guard"
              className="max-w-lg mx-auto rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 p-6 text-center space-y-3"
            >
              <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-100 dark:bg-amber-900/50 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <Smartphone className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-black text-[#061138] dark:text-white">
                محدودیت استفاده روی بیش از یک دستگاه
              </h3>
              <p className="text-xs text-[#475569] dark:text-slate-300 leading-6">
                طبق تنظیمات امنیتی مدرس، دسترسی این دوره فقط روی{' '}
                {toPersianDigits(
                  liveWorkshop.academyConfig?.maxAllowedDevices || 1
                )}{' '}
                دستگاه مجاز فعال است و حساب شما قبلاً با دستگاه دیگری باز شده است. اگر گوشی خود را عوض کرده‌اید با مدرس هماهنگ کنید تا قفل دستگاه ریست شود.
              </p>
            </div>
          ) : isLockedOverdue && activeTab !== 'INSTALLMENTS' ? (
            <div
              data-testid="classroom-overdue-locked-guard"
              className="max-w-lg mx-auto rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 p-6 text-center space-y-4"
            >
              <div className="w-12 h-12 mx-auto rounded-2xl bg-rose-100 dark:bg-rose-900/50 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                <Lock className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-sm font-black text-[#061138] dark:text-white">
                  دسترسی کلاس به دلیل سررسید قسط موقتاً قفل شده است
                </h3>
                {accessSummary.overdueInstallment ? (
                  <p className="text-xs text-[#475569] dark:text-slate-300 leading-6 tabular-nums">
                    {accessSummary.overdueInstallment.title} به مبلغ{' '}
                    <strong className="text-rose-600 dark:text-rose-400">
                      {formatPriceToman(accessSummary.overdueInstallment.amountToman)}
                    </strong>{' '}
                    (سررسید {accessSummary.overdueInstallment.dueDateJalali}) پرداخت نشده است. بلافاصله پس از تسویه آنلاین، کلاس شما باز می‌شود.
                  </p>
                ) : null}
              </div>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-2">
                {accessSummary.overdueInstallment ? (
                  <button
                    type="button"
                    onClick={() =>
                      void handlePayInstallment(accessSummary.overdueInstallment!)
                    }
                    disabled={payingInstallmentNum !== null}
                    className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0057FF] hover:bg-blue-600 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>پرداخت آنلاین قسط و باز شدن کلاس</span>
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setActiveTab('INSTALLMENTS')}
                  className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs font-bold text-[#061138] dark:text-white cursor-pointer"
                >
                  مشاهده جزئیات اقساط
                </button>
              </div>
            </div>
          ) : null}

          {/* تب ۱: جلسات و جزوه‌ها */}
          {!isVerifying && !isClassroomBlocked && activeTab === 'CURRICULUM' ? (
            modules.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center space-y-2">
                <BookOpen className="w-7 h-7 mx-auto text-slate-400" />
                <p className="text-xs font-bold text-[#475569] dark:text-slate-300">
                  سرفصل‌های ویدیویی و جزوه‌های این دوره هنوز توسط مدرس بارگذاری نشده است.
                </p>
                {liveWorkshop.syllabus ? (
                  <p className="text-xs text-[#64748B] dark:text-slate-400 leading-6 whitespace-pre-line max-w-lg mx-auto pt-2">
                    {liveWorkshop.syllabus}
                  </p>
                ) : null}
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-[270px_1fr] gap-5 items-start">
                {/* ستون فهرست سرفصل‌ها */}
                <div className="space-y-3">
                  {modules.map((mod, mIdx) => (
                    <div
                      key={mod.id}
                      className="rounded-2xl border border-[#E8EEF6] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/40 overflow-hidden"
                    >
                      <div className="px-3.5 py-2.5 border-b border-[#E8EEF6] dark:border-slate-800 flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-[#061138] dark:text-white">
                          فصل {toPersianDigits(mIdx + 1)}: {mod.title}
                        </span>
                        <span className="text-[10.5px] font-bold text-[#64748B] tabular-nums">
                          {toPersianDigits((mod.lessons || []).length)} جلسه
                        </span>
                      </div>
                      <div className="divide-y divide-[#EEF2F6] dark:divide-slate-800">
                        {(mod.lessons || []).map((les) => {
                          const isSelected = activeLesson?.id === les.id;
                          const isDone = completedLessonSet.has(les.id);
                          return (
                            <button
                              key={les.id}
                              type="button"
                              onClick={() => setSelectedLessonId(les.id)}
                              className={`w-full px-3.5 py-2.5 text-right flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                isSelected
                                  ? 'bg-[#E0ECFF]/80 dark:bg-blue-950/60 text-[#0057FF] dark:text-[#38BDF8]'
                                  : 'hover:bg-white dark:hover:bg-slate-800/60 text-[#334155] dark:text-slate-200'
                              }`}
                            >
                              <div className="min-w-0 flex items-center gap-2">
                                <span
                                  className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                                    isDone
                                      ? 'bg-emerald-500 text-white'
                                      : isSelected
                                        ? 'bg-[#0057FF] text-white'
                                        : 'bg-slate-200 dark:bg-slate-700 text-slate-500'
                                  }`}
                                >
                                  {isDone ? (
                                    <Check className="w-3 h-3" />
                                  ) : resolveLessonAttachments(les).some((a) => a.kind === 'VIDEO') ||
                                    (les.lessonType || les.type) === 'SPOTPLAYER' ? (
                                    <PlayCircle className="w-3 h-3" />
                                  ) : resolveLessonAttachments(les).some((a) => a.kind === 'IMAGE') ? (
                                    <ImageIcon className="w-3 h-3" />
                                  ) : resolveLessonAttachments(les).some((a) => a.kind === 'PDF') ? (
                                    <FileText className="w-3 h-3" />
                                  ) : (
                                    <FileText className="w-3 h-3" />
                                  )}
                                </span>
                                <span className="text-xs font-bold truncate">
                                  {les.title}
                                </span>
                              </div>
                              {les.durationLabel || les.durationMinutes ? (
                                <span className="text-[10px] text-[#64748B] shrink-0 tabular-nums">
                                  {les.durationLabel ||
                                    `${toPersianDigits(les.durationMinutes || 0)} دقیقه`}
                                </span>
                              ) : null}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                {/* ستون پخش محتوای جلسه فعال */}
                <div className="rounded-2xl border border-[#E8EEF6] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5">
                  {activeLesson ? (
                    renderLessonViewport(activeLesson)
                  ) : (
                    <p className="text-xs text-[#64748B] text-center py-10">
                      یک جلسه را از فهرست انتخاب کنید.
                    </p>
                  )}
                </div>
              </div>
            )
          ) : null}

          {/* تب ۲: ابزارهای مورد نیاز، کلاس آنلاین و اطلاعیه‌ها */}
          {!isVerifying && !isClassroomBlocked && activeTab === 'TOOLS_AND_NOTICES' ? (
            <div className="space-y-5">
              {/* لینک کلاس زنده و گروه پشتیبانی */}
              {safeLiveClassUrl || safeSupportGroupUrl ? (
                <div className="rounded-2xl border border-[#E0ECFF] dark:border-blue-900/50 bg-[#F5F9FF] dark:bg-blue-950/20 p-4 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-black text-[#061138] dark:text-white">
                    <Sparkles className="w-4 h-4 text-[#0057FF]" />
                    <span>لینک‌های ارتباطی و کلاس آنلاین دوره</span>
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    {safeLiveClassUrl ? (
                      <a
                        href={safeLiveClassUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0057FF] hover:bg-blue-600 text-white text-xs font-extrabold inline-flex items-center gap-2"
                      >
                        <Video className="w-4 h-4" />
                        <span>ورود به کلاس آنلاین / اسکای‌روم / گوگل‌میت</span>
                      </a>
                    ) : null}
                    {safeSupportGroupUrl ? (
                      <a
                        href={safeSupportGroupUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 text-[#061138] dark:text-white text-xs font-extrabold inline-flex items-center gap-2"
                      >
                        <ExternalLink className="w-4 h-4 text-[#0057FF]" />
                        <span>ورود به گروه رفع اشکال و پشتیبانی</span>
                      </a>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {/* اطلاعیه‌های مدرس */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-black text-[#061138] dark:text-white flex items-center gap-1.5">
                  <Bell className="w-4 h-4 text-[#0057FF]" />
                  <span>اطلاعیه‌ها و برنامه‌ریزی مدرس</span>
                </h3>
                {announcements.length === 0 ? (
                  <p className="text-xs text-[#64748B] dark:text-slate-400 bg-[#F8FAFC] dark:bg-slate-800/40 rounded-2xl p-4">
                    هنوز اطلاعیه‌ای ثبت نشده است.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {announcements.map((notice) => (
                      <div
                        key={notice.id}
                        className={`rounded-2xl border p-4 space-y-1.5 text-xs ${
                          notice.isPinned
                            ? 'border-amber-200 dark:border-amber-900/50 bg-amber-50/60 dark:bg-amber-950/20'
                            : 'border-[#E8EEF6] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-black text-[#061138] dark:text-white">
                            {notice.isPinned ? '📌 ' : ''}
                            {notice.title}
                          </span>
                          <span className="text-[10.5px] text-[#64748B] tabular-nums">
                            {notice.createdAtJalali}
                          </span>
                        </div>
                        <p className="text-[#475569] dark:text-slate-300 leading-6 whitespace-pre-line">
                          {notice.body}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* پیش‌نیازها و اطلاعات تکمیلی کلاس (به‌ویژه حضوری) */}
              {liveWorkshop.academyConfig?.prerequisites ||
              liveWorkshop.academyConfig?.modelNeeded ||
              liveWorkshop.academyConfig?.cateringIncluded ||
              liveWorkshop.academyConfig?.supportLabel ? (
                <div className="rounded-2xl border border-[#E8EEF6] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/40 p-4 space-y-2 text-xs">
                  <h3 className="font-black text-[#061138] dark:text-white">
                    پیش‌نیازها و نکات شرکت در دوره
                  </h3>
                  {liveWorkshop.academyConfig.prerequisites ? (
                    <p className="text-[#334155] dark:text-slate-300 leading-relaxed">
                      {liveWorkshop.academyConfig.prerequisites}
                    </p>
                  ) : null}
                  <div className="flex flex-wrap gap-2 pt-0.5 text-[11px] font-bold">
                    {liveWorkshop.academyConfig.modelNeeded ? (
                      <span className="text-amber-700 dark:text-amber-300">
                        · نیازمند مدل زنده توسط هنرجو
                      </span>
                    ) : null}
                    {liveWorkshop.academyConfig.cateringIncluded ? (
                      <span className="text-emerald-700 dark:text-emerald-300">
                        · همراه با پذیرایی
                      </span>
                    ) : null}
                    {liveWorkshop.academyConfig.supportLabel ? (
                      <span className="text-[#0057FF] dark:text-[#38BDF8]">
                        · پشتیبانی: {liveWorkshop.academyConfig.supportLabel}
                      </span>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {/* چک‌لیست ابزار و متریال مورد نیاز */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black text-[#061138] dark:text-white flex items-center gap-1.5">
                    <Wrench className="w-4 h-4 text-[#0057FF]" />
                    <span>چک‌لیست ابزار و متریال پیش از شروع دوره</span>
                  </h3>
                  <span className="text-[11px] font-bold text-[#64748B] tabular-nums">
                    {toPersianDigits(
                      requiredTools.filter((t) => checkedToolSet.has(t.id)).length
                    )}{' '}
                    از {toPersianDigits(requiredTools.length)} آماده شده
                  </span>
                </div>
                {requiredTools.length === 0 ? (
                  <p className="text-xs text-[#64748B] dark:text-slate-400 bg-[#F8FAFC] dark:bg-slate-800/40 rounded-2xl p-4">
                    فهرست ابزار خاصی برای این دوره تعریف نشده است.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {requiredTools.map((tool) => {
                      const isChecked = checkedToolSet.has(tool.id);
                      return (
                        <button
                          key={tool.id}
                          type="button"
                          onClick={() =>
                            void onToggleToolChecked(liveRegistration.id, tool.id)
                          }
                          data-testid={`classroom-tool-${tool.id}`}
                          className={`w-full text-right rounded-2xl border p-3.5 flex items-start justify-between gap-3 cursor-pointer transition-colors ${
                            isChecked
                              ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/20'
                              : 'border-[#E8EEF6] dark:border-slate-800 bg-white dark:bg-slate-900'
                          }`}
                        >
                          <div className="flex items-start gap-2.5">
                            <span
                              className={`mt-0.5 w-5 h-5 rounded-md flex items-center justify-center border shrink-0 ${
                                isChecked
                                  ? 'bg-emerald-500 border-emerald-500 text-white'
                                  : 'border-slate-300 dark:border-slate-600'
                              }`}
                            >
                              {isChecked ? <Check className="w-3.5 h-3.5" /> : null}
                            </span>
                            <div className="space-y-1">
                              <p
                                className={`text-xs font-extrabold ${
                                  isChecked
                                    ? 'line-through text-[#64748B]'
                                    : 'text-[#061138] dark:text-white'
                                }`}
                              >
                                {tool.title}
                              </p>
                              {tool.note ? (
                                <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                                  {tool.note}
                                </p>
                              ) : null}
                            </div>
                          </div>
                          <span
                            className={`text-[10.5px] font-bold shrink-0 ${
                              tool.isEssential || tool.isMandatory || tool.isRequired
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-[#64748B]'
                            }`}
                          >
                            {tool.isEssential || tool.isMandatory || tool.isRequired
                              ? 'ضروری'
                              : 'اختیاری'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : null}

          {/* تب ۳: ارسال تمرین و مشاهده بازخورد مدرس */}
          {!isVerifying && !isClassroomBlocked && activeTab === 'HOMEWORK' ? (
            <div className="space-y-5">
              <form
                onSubmit={handleSubmitHomeworkForm}
                data-testid="classroom-homework-form"
                className="rounded-2xl border border-[#E8EEF6] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/40 p-4 space-y-3 text-xs"
              >
                <h3 className="font-black text-[#061138] dark:text-white">
                  ارسال تمرین جدید برای بررسی مدرس
                </h3>

                {allLessons.length > 0 ? (
                  <div className="space-y-1">
                    <label className="font-bold text-[#475569] dark:text-slate-300">
                      مربوط به کدام جلسه؟ (اختیاری)
                    </label>
                    <select
                      value={hwLessonId}
                      onChange={(e) => setHwLessonId(e.target.value)}
                      className="w-full h-11 px-3 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-xs font-bold text-[#061138] dark:text-white"
                    >
                      <option value="">تمرین عمومی دوره</option>
                      {allLessons.map((les) => (
                        <option key={les.id} value={les.id}>
                          {les.moduleTitle} — {les.title}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}

                <div className="space-y-1">
                  <label className="font-bold text-[#475569] dark:text-slate-300">
                    توضیح شما درباره تمرین یا سوال از مدرس
                  </label>
                  <textarea
                    rows={3}
                    value={hwNote}
                    onChange={(e) => setHwNote(e.target.value)}
                    placeholder="توضیح دهید چه کارهایی انجام دادید یا کجا نیاز به راهنمایی مدرس دارید..."
                    className="w-full p-3 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-xs font-medium text-[#061138] dark:text-white"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-[#CBD5E1] dark:border-slate-700 text-xs font-bold text-[#061138] dark:text-white inline-flex items-center gap-1.5 cursor-pointer">
                    <Upload className="w-4 h-4 text-[#0057FF]" />
                    <span>
                      {isCompressingHwImg
                        ? 'در حال فشرده‌سازی عکس...'
                        : hwImageDataUrl
                          ? 'تغییر عکس تمرین'
                          : 'پیوست عکس تمرین (اختیاری)'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleHomeworkImageUpload}
                      className="hidden"
                    />
                  </label>

                  <button
                    type="submit"
                    disabled={isSubmittingHw || isCompressingHwImg}
                    data-testid="classroom-homework-submit"
                    className="min-h-[42px] px-5 py-2 rounded-xl bg-[#0057FF] hover:bg-blue-600 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>{isSubmittingHw ? 'در حال ارسال...' : 'ارسال تمرین'}</span>
                  </button>
                </div>

                {hwImageDataUrl ? (
                  <div className="relative inline-block">
                    <img
                      src={hwImageDataUrl}
                      alt="پیش‌نمایش تمرین"
                      className="max-h-40 rounded-xl border border-[#E2E8F0] dark:border-slate-700"
                    />
                    <button
                      type="button"
                      onClick={() => setHwImageDataUrl('')}
                      className="mt-1 text-[11px] font-bold text-rose-600 cursor-pointer"
                    >
                      حذف تصویر
                    </button>
                  </div>
                ) : null}
              </form>

              {/* لیست تمرین‌های قبلی و بازخورد مدرس */}
              <div className="space-y-3">
                <h3 className="text-xs font-black text-[#061138] dark:text-white">
                  تمرین‌های ارسالی و بازخورد مدرس
                </h3>
                {(liveRegistration.homeworkSubmissions || []).length === 0 ? (
                  <p className="text-xs text-[#64748B] dark:text-slate-400 bg-[#F8FAFC] dark:bg-slate-800/40 rounded-2xl p-4">
                    هنوز تمرینی ارسال نکرده‌اید.
                  </p>
                ) : (
                  (liveRegistration.homeworkSubmissions || []).map((hw) => (
                    <div
                      key={hw.id}
                      className="rounded-2xl border border-[#E8EEF6] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-[#061138] dark:text-white">
                          {hw.lessonTitle || 'تمرین عمومی دوره'} ·{' '}
                          <span className="text-[#64748B] tabular-nums">
                            {hw.submittedAtJalali}
                          </span>
                        </span>
                        <span
                          className={`text-[11px] font-extrabold ${
                            hw.status === 'APPROVED'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : hw.status === 'NEEDS_REVISION'
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {hw.status === 'APPROVED'
                            ? 'تایید شده توسط مدرس ✓'
                            : hw.status === 'NEEDS_REVISION'
                              ? 'نیاز به اصلاح و ارسال مجدد'
                              : 'در انتظار بازخورد مدرس'}
                        </span>
                      </div>
                      {hw.note ? (
                        <p className="text-[#334155] dark:text-slate-200 leading-6">
                          {hw.note}
                        </p>
                      ) : null}
                      {hw.imageUrl ? (
                        <img
                          src={hw.imageUrl}
                          alt={hw.lessonTitle || 'تصویر تمرین'}
                          className="max-h-52 rounded-xl border border-[#E8EEF6] dark:border-slate-800 object-contain"
                        />
                      ) : null}
                      {hw.instructorFeedback ? (
                        <div className="rounded-xl bg-[#F0F7FF] dark:bg-blue-950/30 border border-[#DBEAFE] dark:border-blue-900/50 p-3 text-[#061138] dark:text-slate-200 leading-6">
                          <span className="font-black text-[#0057FF] dark:text-[#38BDF8]">
                            بازخورد مدرس:{' '}
                          </span>
                          {hw.instructorFeedback}
                        </div>
                      ) : null}
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : null}

          {/* تب ۴: اقساط و وضعیت شهریه */}
          {!isVerifying && activeTab === 'INSTALLMENTS' ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs tabular-nums">
                <div className="rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#E8EEF6] dark:border-slate-800 p-3.5">
                  <span className="text-[11px] text-[#64748B] dark:text-slate-400">
                    کل شهریه دوره
                  </span>
                  <p className="text-sm font-black text-[#061138] dark:text-white mt-1">
                    {liveWorkshop.priceToman > 0
                      ? formatPriceToman(liveWorkshop.priceToman)
                      : 'رایگان'}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#ECFDF5]/60 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-900/50 p-3.5">
                  <span className="text-[11px] text-emerald-700 dark:text-emerald-400">
                    مجموع پرداخت‌شده
                  </span>
                  <p className="text-sm font-black text-emerald-700 dark:text-emerald-300 mt-1">
                    {formatPriceToman(accessSummary.paidTotalToman)}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#E8EEF6] dark:border-slate-800 p-3.5">
                  <span className="text-[11px] text-[#64748B] dark:text-slate-400">
                    مانده قابل تسویه
                  </span>
                  <p className="text-sm font-black text-[#061138] dark:text-white mt-1">
                    {formatPriceToman(accessSummary.remainingTotalToman)}
                  </p>
                </div>
              </div>

              {installmentZibalCard ? (
                <div className="rounded-2xl border border-[#DBEAFE] dark:border-blue-900 bg-[#EFF6FF] dark:bg-blue-950/30 p-4 space-y-2.5 text-xs">
                  <p className="font-black text-[#061138] dark:text-white">
                    درگاه پرداخت قسط {toPersianDigits(installmentZibalCard.installmentNumber)} آماده شد ({formatPriceToman(installmentZibalCard.amountToman)})
                  </p>
                  <a
                    href={installmentZibalCard.paymentUrl}
                    target="_top"
                    rel="noopener noreferrer"
                    className="w-full min-h-[44px] rounded-xl bg-[#0057FF] text-white font-extrabold flex items-center justify-center gap-2"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>انتقال به درگاه پرداخت زیبال</span>
                  </a>
                </div>
              ) : null}

              {(accessSummary.effectiveInstallments || []).length === 0 ? (
                <div className="rounded-2xl border border-[#E8EEF6] dark:border-slate-800 p-5 text-center text-xs text-[#64748B] dark:text-slate-400">
                  این دوره رایگان است یا تمام شهریه در ثبت‌نام اولیه تسویه شده است.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {(accessSummary.effectiveInstallments || []).map((inst) => (
                    <div
                      key={inst.installmentNumber}
                      data-testid={`classroom-installment-${inst.installmentNumber}`}
                      className="rounded-2xl border border-[#E8EEF6] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3 text-xs tabular-nums"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-black text-[#061138] dark:text-white">
                            {inst.title}
                          </span>
                          <span
                            className={`text-[11px] font-extrabold ${
                              inst.status === 'PAID' || inst.status === 'WAIVED'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : inst.status === 'OVERDUE'
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {inst.status === 'PAID'
                              ? 'پرداخت‌شده ✓'
                              : inst.status === 'WAIVED'
                                ? 'بخشیده‌شده ✓'
                                : inst.status === 'OVERDUE'
                                  ? 'سررسید گذشته'
                                  : 'در انتظار پرداخت'}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                          سررسید: {inst.dueDateJalali}
                          {inst.trackingCode ? ` · کد پیگیری: ${inst.trackingCode}` : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="font-black text-[#061138] dark:text-white">
                          {formatPriceToman(inst.amountToman)}
                        </span>
                        {inst.status === 'PENDING' || inst.status === 'OVERDUE' ? (
                          <button
                            type="button"
                            disabled={payingInstallmentNum === inst.installmentNumber}
                            onClick={() => void handlePayInstallment(inst)}
                            data-testid={`classroom-pay-installment-${inst.installmentNumber}`}
                            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0057FF] hover:bg-blue-600 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            <span>
                              {payingInstallmentNum === inst.installmentNumber
                                ? 'در حال اتصال...'
                                : 'پرداخت آنلاین'}
                            </span>
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {liveRegistration.manualAccessOverride ? (
                <div className="rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900/50 p-3 flex items-center gap-2 text-[11px] font-bold text-sky-800 dark:text-sky-300">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>دسترسی این کلاس توسط مدرس دوره به صورت ویژه باز نگه داشته شده است.</span>
                </div>
              ) : null}

              {/* کارت گواهینامه پایان دوره در صورت صدور */}
              {liveRegistration.certificateIssued ? (
                <div
                  data-testid="classroom-issued-certificate-card"
                  className="rounded-2xl border border-emerald-200 dark:border-emerald-900/50 bg-[#ECFDF5] dark:bg-emerald-950/30 p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 font-black text-emerald-800 dark:text-emerald-300">
                      <GraduationCap className="w-4 h-4" />
                      <span>گواهینامه پایان دوره شما صادر شد</span>
                    </div>
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-400 tabular-nums">
                      به نام: {liveRegistration.attendeeName} · کد استعلام:{' '}
                      <strong dir="ltr" className="font-mono">
                        {liveRegistration.certificateCode || 'VERIFIED'}
                      </strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyText(
                        liveRegistration.certificateCode || 'VERIFIED',
                        'کد گواهینامه'
                      )
                    }
                    className="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>کپی کد گواهی</span>
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
