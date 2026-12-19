import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BookOpen,
  Check,
  CheckCircle2,
  CreditCard,
  Eye,
  FileText,
  Image as ImageIcon,
  KeyRound,
  Lock,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Unlock,
  Upload,
  Video,
  Wrench,
} from 'lucide-react';
import {
  BusinessWorkshopItem,
  WorkshopAcademyConfig,
  WorkshopAnnouncementItem,
  WorkshopCurriculumLesson,
  WorkshopCurriculumModule,
  WorkshopLessonType,
  WorkshopRegistrationItem,
  WorkshopToolChecklistItem,
  WorkshopVideoProvider,
} from '../../types';
import {
  getTodayJalaliString,
  resolveWorkshopClassroomAccess,
  sanitizeCourseMediaUrl,
} from '../../utils/workshopLogic';
import { formatPriceToman, toPersianDigits } from '../../utils/formatters';
import { Modal } from '../ui/Modal';
import { WorkshopVideoUploadAssistant } from './WorkshopInstructorGuideSection';

interface WorkshopAcademyManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  workshop: BusinessWorkshopItem | null;
  registrations: WorkshopRegistrationItem[];
  onSaveAcademyConfig: (
    workshopId: string,
    config: WorkshopAcademyConfig
  ) => Promise<boolean>;
  onReviewHomework: (
    registrationId: string,
    homeworkId: string,
    input: { status: 'APPROVED' | 'NEEDS_REVISION'; feedback?: string }
  ) => Promise<void>;
  onAnswerLessonQuestion?: (
    workshopId: string,
    questionId: string,
    answerText: string
  ) => Promise<BusinessWorkshopItem | null>;
  onPreviewStudentView?: (workshop: BusinessWorkshopItem) => void;
  onUpdateRegistrationAdmin: (
    registrationId: string,
    patch: {
      manualAccessOverride?: boolean;
      resetDeviceLock?: boolean;
      spotPlayerLicenseKey?: string;
      attended?: boolean;
      markInstallmentPaidNumber?: number;
    }
  ) => Promise<WorkshopRegistrationItem | null>;
  onSendInstallmentReminderSms: (
    registrationId: string
  ) => Promise<{ sent: boolean; message?: string }>;
}

type ManagerTab = 'CURRICULUM' | 'TOOLS_AND_NOTICES' | 'HOMEWORK' | 'INSTALLMENTS';

const DEFAULT_ACADEMY_CONFIG: WorkshopAcademyConfig = {
  spotPlayerEnabled: false,
  singleDeviceLockEnabled: true,
  maxAllowedDevices: 1,
  autoLockOnOverdue: true,
  installmentGraceDays: 3,
  autoWelcomeSmsEnabled: true,
  modules: [],
  requiredTools: [],
  announcements: [],
};

function makeLocalId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
}

async function compressImageToDataUrl(file: File): Promise<string> {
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

async function readPdfToDataUrl(file: File): Promise<string> {
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('حجم فایل PDF نباید بیشتر از ۱۰ مگابایت باشد؛ برای جزوه‌های حجیم‌تر از لینک ابری استفاده کنید.');
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve(typeof reader.result === 'string' ? reader.result : '');
    };
    reader.onerror = () => reject(new Error('FILE_READ_FAILED'));
    reader.readAsDataURL(file);
  });
}

export const WorkshopAcademyManagerModal: React.FC<WorkshopAcademyManagerModalProps> = ({
  isOpen,
  onClose,
  workshop,
  registrations,
  onSaveAcademyConfig,
  onReviewHomework,
  onAnswerLessonQuestion,
  onPreviewStudentView,
  onUpdateRegistrationAdmin,
  onSendInstallmentReminderSms,
}) => {
  const [activeTab, setActiveTab] = useState<ManagerTab>('CURRICULUM');
  const [qaSubTab, setQaSubTab] = useState<'QUESTIONS' | 'HOMEWORKS'>('QUESTIONS');
  const [config, setConfig] = useState<WorkshopAcademyConfig>(DEFAULT_ACADEMY_CONFIG);
  const [saving, setSaving] = useState(false);

  // Add module / lesson inline inputs
  const [newModuleTitle, setNewModuleTitle] = useState('');
  const [activeModuleIdForLesson, setActiveModuleIdForLesson] = useState<string | null>(null);
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonType, setLessonType] = useState<WorkshopLessonType>('CLOUD_VIDEO');
  const [lessonProvider, setLessonProvider] = useState<WorkshopVideoProvider>('APARAT');
  const [lessonMediaUrl, setLessonMediaUrl] = useState('');
  const [lessonDuration, setLessonDuration] = useState('25');
  const [lessonNote, setLessonNote] = useState('');
  const [lessonFreePreview, setLessonFreePreview] = useState(false);
  const [mediaUploadError, setMediaUploadError] = useState<string | null>(null);

  // Tools & Announcements inputs
  const [newToolTitle, setNewToolTitle] = useState('');
  const [newToolNote, setNewToolNote] = useState('');
  const [newToolMandatory, setNewToolMandatory] = useState(true);
  const [newAnnTitle, setNewAnnTitle] = useState('');
  const [newAnnBody, setNewAnnBody] = useState('');
  const [newAnnPinned, setNewAnnPinned] = useState(true);

  // Homework review feedback drafts, Q&A answer drafts & SpotPlayer license drafts
  const [feedbackDrafts, setFeedbackDrafts] = useState<Record<string, string>>({});
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({});
  const [answeringQuestionId, setAnsweringQuestionId] = useState<string | null>(null);
  const [licenseDrafts, setLicenseDrafts] = useState<Record<string, string>>({});
  const [busyRegId, setBusyRegId] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && workshop) {
      const base = workshop.academyConfig || DEFAULT_ACADEMY_CONFIG;
      setConfig({
        spotPlayerEnabled: Boolean(base.spotPlayerEnabled),
        spotPlayerCourseCode: base.spotPlayerCourseCode || '',
        spotPlayerDownloadUrl: base.spotPlayerDownloadUrl || '',
        liveClassUrl: base.liveClassUrl || '',
        supportGroupUrl: base.supportGroupUrl || '',
        singleDeviceLockEnabled: base.singleDeviceLockEnabled !== false,
        maxAllowedDevices: base.maxAllowedDevices || 1,
        autoLockOnOverdue: base.autoLockOnOverdue !== false,
        installmentGraceDays: base.installmentGraceDays ?? 3,
        autoWelcomeSmsEnabled: base.autoWelcomeSmsEnabled !== false,
        modules: base.modules || [],
        requiredTools: base.requiredTools || [],
        announcements: base.announcements || [],
        lessonQuestions: base.lessonQuestions || [],
      });
      setActiveModuleIdForLesson(base.modules?.[0]?.id || null);
      setMediaUploadError(null);
    }
  }, [isOpen, workshop?.id, workshop?.academyConfig?.lessonQuestions?.length]);

  const workshopRegs = useMemo(() => {
    if (!workshop) return [];
    return registrations.filter((r) => r.workshopId === workshop.id);
  }, [registrations, workshop]);

  const allHomeworks = useMemo(() => {
    const items: Array<{
      reg: WorkshopRegistrationItem;
      hw: NonNullable<WorkshopRegistrationItem['homeworkSubmissions']>[number];
    }> = [];
    for (const reg of workshopRegs) {
      for (const hw of reg.homeworkSubmissions || []) {
        items.push({ reg, hw });
      }
    }
    return items.sort((a, b) => b.hw.submittedAtMs - a.hw.submittedAtMs);
  }, [workshopRegs]);

  const pendingHomeworkCount = useMemo(
    () => allHomeworks.filter((x) => x.hw.status === 'PENDING_REVIEW').length,
    [allHomeworks]
  );

  const lessonQuestions = useMemo(
    () =>
      [...(config.lessonQuestions || [])].sort(
        (a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)
      ),
    [config.lessonQuestions]
  );

  const unansweredQuestionsCount = useMemo(
    () => lessonQuestions.filter((q) => !q.answerText?.trim()).length,
    [lessonQuestions]
  );

  const totalActionAttentionCount =
    pendingHomeworkCount + unansweredQuestionsCount;

  if (!workshop) return null;

  const handleSaveConfig = async () => {
    setSaving(true);
    try {
      await onSaveAcademyConfig(workshop.id, config);
    } finally {
      setSaving(false);
    }
  };

  const handleAddModule = () => {
    const clean = newModuleTitle.trim();
    if (!clean) return;
    const mod: WorkshopCurriculumModule = {
      id: makeLocalId('mod'),
      title: clean,
      orderIndex: config.modules.length + 1,
      lessons: [],
    };
    setConfig((prev) => ({
      ...prev,
      modules: [...prev.modules, mod],
    }));
    setActiveModuleIdForLesson(mod.id);
    setNewModuleTitle('');
  };

  const handleRemoveModule = (modId: string) => {
    setConfig((prev) => ({
      ...prev,
      modules: prev.modules.filter((m) => m.id !== modId),
    }));
  };

  const handleAddLessonToModule = (modId: string) => {
    const cleanTitle = lessonTitle.trim();
    if (!cleanTitle) return;
    const safeUrl = sanitizeCourseMediaUrl(lessonMediaUrl);
    const newLesson: WorkshopCurriculumLesson = {
      id: makeLocalId('les'),
      title: cleanTitle,
      type: lessonType,
      videoProvider:
        lessonType === 'CLOUD_VIDEO' || lessonType === 'SPOTPLAYER'
          ? lessonProvider
          : undefined,
      mediaUrl: safeUrl || undefined,
      downloadUrl:
        lessonType === 'PDF_HANDOUT' || lessonType === 'IMAGE_GUIDE'
          ? safeUrl || undefined
          : undefined,
      durationMinutes: Number(lessonDuration) > 0 ? Number(lessonDuration) : undefined,
      noteText: lessonNote.trim() || undefined,
      isFreePreview: lessonFreePreview,
    };
    setConfig((prev) => ({
      ...prev,
      modules: prev.modules.map((m) =>
        m.id === modId ? { ...m, lessons: [...m.lessons, newLesson] } : m
      ),
    }));
    setLessonTitle('');
    setLessonMediaUrl('');
    setLessonNote('');
    setLessonFreePreview(false);
    setMediaUploadError(null);
  };

  const handleRemoveLesson = (modId: string, lesId: string) => {
    setConfig((prev) => ({
      ...prev,
      modules: prev.modules.map((m) =>
        m.id === modId
          ? { ...m, lessons: m.lessons.filter((l) => l.id !== lesId) }
          : m
      ),
    }));
  };

  const handleUploadLessonFile = async (file: File) => {
    setMediaUploadError(null);
    try {
      if (lessonType === 'PDF_HANDOUT' || file.type === 'application/pdf') {
        const dataUrl = await readPdfToDataUrl(file);
        setLessonMediaUrl(dataUrl);
      } else if (file.type.startsWith('image/')) {
        const compressed = await compressImageToDataUrl(file);
        setLessonMediaUrl(compressed);
      } else {
        setMediaUploadError(
          'برای ویدیو لطفاً لینک استریم ابری (آروان کلود / آپارات / اسپات‌پلیر) را وارد کنید تا حجم سایت سبک بماند.'
        );
      }
    } catch (err) {
      setMediaUploadError(
        err instanceof Error ? err.message : 'خطا در آماده‌سازی فایل'
      );
    }
  };

  const handleAddTool = () => {
    const clean = newToolTitle.trim();
    if (!clean) return;
    const item: WorkshopToolChecklistItem = {
      id: makeLocalId('tool'),
      title: clean,
      note: newToolNote.trim() || undefined,
      isMandatory: newToolMandatory,
    };
    setConfig((prev) => ({
      ...prev,
      requiredTools: [...(prev.requiredTools || []), item],
    }));
    setNewToolTitle('');
    setNewToolNote('');
  };

  const handleAddAnnouncement = () => {
    const cleanTitle = newAnnTitle.trim();
    const cleanBody = newAnnBody.trim();
    if (!cleanTitle || !cleanBody) return;
    const ann: WorkshopAnnouncementItem = {
      id: makeLocalId('ann'),
      title: cleanTitle,
      body: cleanBody,
      createdAtJalali: getTodayJalaliString(),
      isPinned: newAnnPinned,
    };
    setConfig((prev) => ({
      ...prev,
      announcements: [ann, ...prev.announcements],
    }));
    setNewAnnTitle('');
    setNewAnnBody('');
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`مدیریت محتوا و کلاس: ${workshop.title}`}
      size="lg"
    >
      <div className="space-y-4">
        {/* نوار پیش‌نمایش سریع هنرجو + تب‌های مدیریت */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('CURRICULUM')}
              className={`px-3 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                activeTab === 'CURRICULUM'
                  ? 'bg-[#0057FF] text-white'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>سرفصل‌ها و ویدیوها</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('HOMEWORK')}
              className={`px-3 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                activeTab === 'HOMEWORK'
                  ? 'bg-[#0057FF] text-white'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>پرسش‌وپاسخ و تمرین</span>
              {totalActionAttentionCount > 0 ? (
                <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-[#061138] text-[10px] font-black tabular-nums">
                  {toPersianDigits(totalActionAttentionCount)}
                </span>
              ) : null}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('TOOLS_AND_NOTICES')}
              className={`px-3 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                activeTab === 'TOOLS_AND_NOTICES'
                  ? 'bg-[#0057FF] text-white'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>تنظیمات و امنیت</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('INSTALLMENTS')}
              className={`px-3 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                activeTab === 'INSTALLMENTS'
                  ? 'bg-[#0057FF] text-white'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>هنرجویان و اقساط ({toPersianDigits(workshopRegs.length)})</span>
            </button>
          </div>

          {onPreviewStudentView ? (
            <button
              type="button"
              data-testid="academy-preview-student-view-btn"
              onClick={() =>
                onPreviewStudentView({
                  ...workshop,
                  academyConfig: config,
                })
              }
              className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-[#061138] dark:text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Eye className="w-3.5 h-3.5 text-[#0057FF]" />
              <span>پیش‌نمایش نمای هنرجو</span>
            </button>
          ) : null}
        </div>

        {/* تب ۱: سرفصل‌ها و محتوای آموزشی */}
        {activeTab === 'CURRICULUM' ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] text-slate-600 flex items-start gap-2">
              <Sparkles className="w-4 h-4 text-[#0057FF] shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                ویدیوهای دوره از طریق لینک استریم ابری (آروان کلود، آپارات، لینک مستقیم HLS/MP4) یا کلید اسپات‌پلیر روی این کلاس پخش می‌شوند تا سرعت سایت و موبایل هنرجویان همیشه در بالاترین سطح بماند.
              </p>
            </div>

            {/* افزودن فصل جدید */}
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newModuleTitle}
                onChange={(e) => setNewModuleTitle(e.target.value)}
                placeholder="عنوان فصل جدید (مثلاً فصل اول: آماده‌سازی پوست)"
                className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-[#061138] focus:border-[#0057FF] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddModule}
                className="h-9 px-3.5 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>افزودن فصل</span>
              </button>
            </div>

            {config.modules.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
                هنوز سرفصلی ایجاد نشده است. ابتدا یک فصل اضافه کنید و جلسات ویدیویی، جزوه یا راهنمای تصویری آن را قرار دهید.
              </div>
            ) : (
              <div className="space-y-3">
                {config.modules.map((mod, mIdx) => {
                  const isAddingHere = activeModuleIdForLesson === mod.id;
                  return (
                    <div
                      key={mod.id}
                      className="rounded-2xl border border-slate-200 bg-white overflow-hidden"
                    >
                      <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-[11px] font-bold text-[#0057FF]">
                            فصل {toPersianDigits(mIdx + 1)}
                          </span>
                          <h4 className="text-xs sm:text-sm font-black text-[#061138] truncate">
                            {mod.title}
                          </h4>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setActiveModuleIdForLesson(
                                isAddingHere ? null : mod.id
                              )
                            }
                            className="h-8 px-2.5 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#0057FF] text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>جلسه جدید</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveModule(mod.id)}
                            className="h-8 w-8 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 text-rose-500 inline-flex items-center justify-center cursor-pointer"
                            title="حذف فصل"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* لیست جلسات */}
                      <div className="divide-y divide-slate-100">
                        {mod.lessons.length === 0 ? (
                          <p className="px-4 py-3 text-[11px] text-slate-400">
                            این فصل هنوز جلسه‌ای ندارد.
                          </p>
                        ) : (
                          mod.lessons.map((les) => (
                            <div
                              key={les.id}
                              className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                {les.type === 'CLOUD_VIDEO' ? (
                                  <Video className="w-4 h-4 text-[#0057FF] shrink-0" />
                                ) : les.type === 'SPOTPLAYER' ? (
                                  <KeyRound className="w-4 h-4 text-[#7C3AED] shrink-0" />
                                ) : les.type === 'IMAGE_GUIDE' ? (
                                  <ImageIcon className="w-4 h-4 text-[#059669] shrink-0" />
                                ) : (
                                  <FileText className="w-4 h-4 text-slate-500 shrink-0" />
                                )}
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-bold text-[#061138] truncate">
                                      {les.title}
                                    </span>
                                    {les.isFreePreview ? (
                                      <span className="text-[10px] font-extrabold text-[#059669]">
                                        · پیش‌نمایش رایگان
                                      </span>
                                    ) : null}
                                  </div>
                                  <p className="text-[11px] text-slate-500 truncate">
                                    {les.type === 'SPOTPLAYER'
                                      ? 'پخش امن در اسپات‌پلیر'
                                      : les.type === 'CLOUD_VIDEO'
                                        ? `ویدیوی ابری (${les.videoProvider || 'استریم'})`
                                        : les.type === 'IMAGE_GUIDE'
                                          ? 'تصویر راهنما'
                                          : les.type === 'PDF_HANDOUT'
                                            ? 'جزوه PDF'
                                            : 'متن و نکات جلسه'}
                                    {les.durationMinutes
                                      ? ` · ${toPersianDigits(les.durationMinutes)} دقیقه`
                                      : ''}
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleRemoveLesson(mod.id, les.id)}
                                className="h-7 w-7 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 inline-flex items-center justify-center cursor-pointer shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))
                        )}
                      </div>

                      {/* فرم افزودن جلسه به این فصل */}
                      {isAddingHere ? (
                        <div className="p-4 bg-slate-50 border-t border-slate-200 space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <input
                              type="text"
                              value={lessonTitle}
                              onChange={(e) => setLessonTitle(e.target.value)}
                              placeholder="عنوان جلسه (مثلاً زیرسازی پوست عروس)"
                              className="sm:col-span-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-[#061138] focus:border-[#0057FF] focus:outline-none"
                            />
                            <select
                              value={lessonType}
                              onChange={(e) =>
                                setLessonType(e.target.value as WorkshopLessonType)
                              }
                              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-[#061138] focus:border-[#0057FF] focus:outline-none"
                            >
                              <option value="CLOUD_VIDEO">ویدیوی ابری (آروان/آپارات/لینک)</option>
                              <option value="SPOTPLAYER">پخش امن اسپات‌پلیر</option>
                              <option value="IMAGE_GUIDE">عکس راهنمای مراحل</option>
                              <option value="PDF_HANDOUT">جزوه PDF</option>
                              <option value="TEXT_NOTE">متن آموزشی / تکلیف</option>
                            </select>
                          </div>

                          {lessonType === 'CLOUD_VIDEO' ? (
                            <div className="space-y-2.5">
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                <select
                                  value={lessonProvider}
                                  onChange={(e) =>
                                    setLessonProvider(
                                      e.target.value as WorkshopVideoProvider
                                    )
                                  }
                                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-bold text-[#061138] dark:text-white"
                                >
                                  <option value="APARAT">آپارات (رایگان)</option>
                                  <option value="ARVAN">آروان کلود</option>
                                  <option value="DIRECT_HLS_MP4">لینک مستقیم MP4 / HLS</option>
                                  <option value="OTHER">سایر سرویس‌ها / گوگل‌درایو</option>
                                </select>
                                <input
                                  type="url"
                                  dir="ltr"
                                  value={lessonMediaUrl}
                                  onChange={(e) => {
                                    const nextUrl = e.target.value;
                                    setLessonMediaUrl(nextUrl);
                                    const lower = nextUrl.toLowerCase();
                                    if (lower.includes('aparat.com')) {
                                      setLessonProvider('APARAT');
                                    } else if (lower.includes('arvan')) {
                                      setLessonProvider('ARVAN');
                                    } else if (/\.(mp4|m3u8|webm)(\?|$)/i.test(lower)) {
                                      setLessonProvider('DIRECT_HLS_MP4');
                                    }
                                  }}
                                  placeholder="https://www.aparat.com/v/..."
                                  className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-[#061138] dark:text-white focus:border-[#0057FF] focus:outline-none"
                                />
                              </div>

                              <WorkshopVideoUploadAssistant
                                selectedProvider={lessonProvider}
                                mediaUrl={lessonMediaUrl}
                                onSelectProvider={setLessonProvider}
                              />
                            </div>
                          ) : null}

                          {lessonType === 'IMAGE_GUIDE' || lessonType === 'PDF_HANDOUT' ? (
                            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                              <input
                                type="url"
                                dir="ltr"
                                value={
                                  lessonMediaUrl.startsWith('data:')
                                    ? 'فایل ضمیمه انتخاب شد ✓'
                                    : lessonMediaUrl
                                }
                                onChange={(e) => setLessonMediaUrl(e.target.value)}
                                placeholder="لینک فایل یا از دکمه بارگذاری استفاده کنید..."
                                className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#061138]"
                              />
                              <label className="h-9 px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-[#061138] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                                <Upload className="w-3.5 h-3.5 text-[#0057FF]" />
                                <span>
                                  {lessonType === 'PDF_HANDOUT'
                                    ? 'انتخاب PDF (تا ۱۰ مگابایت)'
                                    : 'انتخاب تصویر'}
                                </span>
                                <input
                                  type="file"
                                  accept={
                                    lessonType === 'PDF_HANDOUT'
                                      ? 'application/pdf'
                                      : 'image/png,image/jpeg,image/webp'
                                  }
                                  className="hidden"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) void handleUploadLessonFile(file);
                                  }}
                                />
                              </label>
                            </div>
                          ) : null}

                          {mediaUploadError ? (
                            <p className="text-[11px] font-bold text-rose-600">
                              {mediaUploadError}
                            </p>
                          ) : null}

                          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                            <input
                              type="number"
                              min={1}
                              value={lessonDuration}
                              onChange={(e) => setLessonDuration(e.target.value)}
                              placeholder="مدت (دقیقه)"
                              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-[#061138] tabular-nums"
                            />
                            <input
                              type="text"
                              value={lessonNote}
                              onChange={(e) => setLessonNote(e.target.value)}
                              placeholder="توضیحات یا نکات کلیدی این جلسه (اختیاری)"
                              className="sm:col-span-3 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#061138]"
                            />
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={lessonFreePreview}
                                onChange={(e) =>
                                  setLessonFreePreview(e.target.checked)
                                }
                                className="rounded border-slate-300 text-[#0057FF]"
                              />
                              <span>پیش‌نمایش رایگان برای جذب هنرجو</span>
                            </label>

                            <button
                              type="button"
                              onClick={() => handleAddLessonToModule(mod.id)}
                              className="h-9 px-4 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-extrabold cursor-pointer"
                            >
                              افزودن به سرفصل
                            </button>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : null}

        {/* تب ۲: ابزارهای مورد نیاز، اطلاعیه‌ها، اسپات‌پلیر و قفل محافظتی */}
        {activeTab === 'TOOLS_AND_NOTICES' ? (
          <div className="space-y-5">
            {/* تنظیمات امنیتی و خودکارسازی مدرس */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#0057FF]" />
                <h4 className="text-xs sm:text-sm font-black text-[#061138]">
                  اتوماسیون ثبت‌نام، اسپات‌پلیر و محافظت تک‌کاربره
                </h4>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.singleDeviceLockEnabled !== false}
                    onChange={(e) =>
                      setConfig((p) => ({
                        ...p,
                        singleDeviceLockEnabled: e.target.checked,
                      }))
                    }
                    className="mt-0.5 rounded border-slate-300 text-[#0057FF]"
                  />
                  <div>
                    <p className="font-bold text-[#061138]">
                      قفل تک‌کاربره و جلوگیری از اشتراک اکانت
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      هر هنرجو تنها روی ۱ دستگاه (با واترمارک نام و موبایل) به کلاس دسترسی دارد.
                    </p>
                  </div>
                </label>

                <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.autoLockOnOverdue !== false}
                    onChange={(e) =>
                      setConfig((p) => ({
                        ...p,
                        autoLockOnOverdue: e.target.checked,
                      }))
                    }
                    className="mt-0.5 rounded border-slate-300 text-[#0057FF]"
                  />
                  <div>
                    <p className="font-bold text-[#061138]">
                      محدودیت خودکار هنگام تاخیر قسط
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      پس از پایان مهلت تنفس ({toPersianDigits(config.installmentGraceDays ?? 3)} روز)، تا زمان پرداخت آنلاین قسط کلاس قفل می‌شود.
                    </p>
                  </div>
                </label>

                <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.autoWelcomeSmsEnabled !== false}
                    onChange={(e) =>
                      setConfig((p) => ({
                        ...p,
                        autoWelcomeSmsEnabled: e.target.checked,
                      }))
                    }
                    className="mt-0.5 rounded border-slate-300 text-[#0057FF]"
                  />
                  <div>
                    <p className="font-bold text-[#061138]">
                      پیامک خودکار خوش‌آمدگویی و بازشدن دسترسی
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      بلافاصله پس از پرداخت موفق، پیامک راهنمای ورود به بخش دوره‌های من ارسال شود.
                    </p>
                  </div>
                </label>

                <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(config.spotPlayerEnabled)}
                    onChange={(e) =>
                      setConfig((p) => ({
                        ...p,
                        spotPlayerEnabled: e.target.checked,
                      }))
                    }
                    className="mt-0.5 rounded border-slate-300 text-[#7C3AED]"
                  />
                  <div>
                    <p className="font-bold text-[#061138]">
                      فعال‌سازی تحویل لایسنس اسپات‌پلیر (SpotPlayer)
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      مناسب دوره‌های جامع با ویدیوهای حجیم و قفل سخت‌افزاری.
                    </p>
                  </div>
                </label>
              </div>

              {config.spotPlayerEnabled ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <input
                    type="text"
                    dir="ltr"
                    value={config.spotPlayerCourseCode || ''}
                    onChange={(e) =>
                      setConfig((p) => ({
                        ...p,
                        spotPlayerCourseCode: e.target.value,
                      }))
                    }
                    placeholder="شناسه دوره در اسپات‌پلیر (مثلاً SP-COURSE-01)"
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-[#061138]"
                  />
                  <input
                    type="url"
                    dir="ltr"
                    value={config.spotPlayerDownloadUrl || ''}
                    onChange={(e) =>
                      setConfig((p) => ({
                        ...p,
                        spotPlayerDownloadUrl: e.target.value,
                      }))
                    }
                    placeholder="لینک دانلود فایل دوره اسپات‌پلیر (اختیاری)"
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-[#061138]"
                  />
                </div>
              ) : null}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                <input
                  type="url"
                  dir="ltr"
                  value={config.liveClassUrl || ''}
                  onChange={(e) =>
                    setConfig((p) => ({ ...p, liveClassUrl: e.target.value }))
                  }
                  placeholder="لینک کلاس آنلاین (Google Meet / Skyroom)"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-[#061138]"
                />
                <input
                  type="url"
                  dir="ltr"
                  value={config.supportGroupUrl || ''}
                  onChange={(e) =>
                    setConfig((p) => ({ ...p, supportGroupUrl: e.target.value }))
                  }
                  placeholder="لینک گروه پشتیبانی / تلگرام هنرجویان"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-[#061138]"
                />
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
                  <span className="text-[11px] font-bold text-slate-600 whitespace-nowrap">
                    مهلت تنفس قسط (روز):
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={config.installmentGraceDays ?? 3}
                    onChange={(e) =>
                      setConfig((p) => ({
                        ...p,
                        installmentGraceDays: Math.max(
                          0,
                          Number(e.target.value) || 0
                        ),
                      }))
                    }
                    className="w-16 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-black text-[#061138] tabular-nums text-center"
                  />
                </div>
              </div>
            </div>

            {/* چک‌لیست ابزار و متریال قبل از شروع */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
              <h4 className="text-xs sm:text-sm font-black text-[#061138]">
                چک‌لیست ابزار و متریال مورد نیاز هنرجو ({toPersianDigits((config.requiredTools || []).length)})
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <input
                  type="text"
                  value={newToolTitle}
                  onChange={(e) => setNewToolTitle(e.target.value)}
                  placeholder="نام ابزار یا متریال..."
                  className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-[#061138]"
                />
                <input
                  type="text"
                  value={newToolNote}
                  onChange={(e) => setNewToolNote(e.target.value)}
                  placeholder="توضیح یا برند پیشنهادی"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-[#061138]"
                />
                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700 cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={newToolMandatory}
                      onChange={(e) => setNewToolMandatory(e.target.checked)}
                    />
                    <span>الزامی</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleAddTool}
                    className="flex-1 h-9 px-3 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-extrabold cursor-pointer"
                  >
                    افزودن
                  </button>
                </div>
              </div>

              {(config.requiredTools || []).length > 0 ? (
                <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl">
                  {(config.requiredTools || []).map((tool) => (
                    <div
                      key={tool.id}
                      className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-bold text-[#061138]">
                          {tool.title}
                        </span>
                        {tool.isMandatory ? (
                          <span className="text-[10px] font-bold text-rose-600 mr-1.5">
                            · الزامی
                          </span>
                        ) : null}
                        {tool.note ? (
                          <p className="text-[11px] text-slate-500">
                            {tool.note}
                          </p>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setConfig((p) => ({
                            ...p,
                            requiredTools: (p.requiredTools || []).filter(
                              (t) => t.id !== tool.id
                            ),
                          }))
                        }
                        className="text-slate-400 hover:text-rose-600 cursor-pointer p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>

            {/* بخش اطلاعیه‌های دوره */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#D97706]" />
                <h4 className="text-xs sm:text-sm font-black text-[#061138]">
                  اطلاعیه‌ها و برنامه‌ریزی جلسات ({toPersianDigits(config.announcements.length)})
                </h4>
              </div>

              <div className="space-y-2">
                <input
                  type="text"
                  value={newAnnTitle}
                  onChange={(e) => setNewAnnTitle(e.target.value)}
                  placeholder="تیتر اطلاعیه (مثلاً تغییر ساعت جلسه دوم)"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-[#061138]"
                />
                <div className="flex flex-col sm:flex-row gap-2">
                  <textarea
                    rows={2}
                    value={newAnnBody}
                    onChange={(e) => setNewAnnBody(e.target.value)}
                    placeholder="متن کامل اطلاعیه برای هنرجویان..."
                    className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-[#061138]"
                  />
                  <div className="flex sm:flex-col justify-between gap-2 shrink-0">
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newAnnPinned}
                        onChange={(e) => setNewAnnPinned(e.target.checked)}
                      />
                      <span>سنجاق در بالا</span>
                    </label>
                    <button
                      type="button"
                      onClick={handleAddAnnouncement}
                      className="h-9 px-4 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-extrabold cursor-pointer"
                    >
                      ثبت اطلاعیه
                    </button>
                  </div>
                </div>
              </div>

              {config.announcements.length > 0 ? (
                <div className="space-y-2">
                  {config.announcements.map((ann) => (
                    <div
                      key={ann.id}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 flex items-start justify-between gap-2 text-xs"
                    >
                      <div className="space-y-0.5">
                        <p className="font-black text-[#061138]">
                          {ann.title}
                          {ann.isPinned ? (
                            <span className="text-[10px] font-bold text-[#0057FF] mr-1.5">
                              · سنجاق‌شده
                            </span>
                          ) : null}
                        </p>
                        <p className="text-[11px] text-slate-600 leading-relaxed">
                          {ann.body}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setConfig((p) => ({
                            ...p,
                            announcements: p.announcements.filter(
                              (a) => a.id !== ann.id
                            ),
                          }))
                        }
                        className="text-slate-400 hover:text-rose-600 cursor-pointer p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* تب ۳: صندوق پرسش و پاسخ جلسات و بررسی تمرین هنرجویان */}
        {activeTab === 'HOMEWORK' ? (
          <div className="space-y-4">
            {/* زیرتب تمیز بین پرسش و پاسخ هر جلسه و تمرین‌ها */}
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setQaSubTab('QUESTIONS')}
                data-testid="manager-qa-subtab"
                className={`h-9 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  qaSubTab === 'QUESTIONS'
                    ? 'bg-white dark:bg-slate-900 text-[#061138] dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <span>پرسش و پاسخ جلسات ({toPersianDigits(lessonQuestions.length)})</span>
                {unansweredQuestionsCount > 0 ? (
                  <span className="text-[10px] font-black text-amber-600 dark:text-amber-400 tabular-nums">
                    · {toPersianDigits(unansweredQuestionsCount)} بی‌پاسخ
                  </span>
                ) : null}
              </button>

              <button
                type="button"
                onClick={() => setQaSubTab('HOMEWORKS')}
                data-testid="manager-homework-subtab"
                className={`h-9 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  qaSubTab === 'HOMEWORKS'
                    ? 'bg-white dark:bg-slate-900 text-[#061138] dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <span>تکالیف ارسالی ({toPersianDigits(allHomeworks.length)})</span>
                {pendingHomeworkCount > 0 ? (
                  <span className="text-[10px] font-black text-amber-600 dark:text-amber-400 tabular-nums">
                    · {toPersianDigits(pendingHomeworkCount)} جدید
                  </span>
                ) : null}
              </button>
            </div>

            {qaSubTab === 'QUESTIONS' ? (
              lessonQuestions.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  هنوز سوالی زیر جلسات این دوره ثبت نشده است. وقتی هنرجو زیر یک جلسه سوال بپرسد، اینجا برای پاسخ‌گویی ظاهر می‌شود.
                </div>
              ) : (
                <div className="space-y-3">
                  {lessonQuestions.map((q) => {
                    const draft = answerDrafts[q.id] ?? q.answerText ?? '';
                    const isBusy = answeringQuestionId === q.id;
                    return (
                      <div
                        key={q.id}
                        data-testid={`manager-lesson-question-${q.id}`}
                        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-black text-[#061138] dark:text-white">
                              {q.studentName}
                            </span>
                            {q.lessonTitle ? (
                              <>
                                <span className="text-slate-300">·</span>
                                <span className="font-bold text-[#0057FF] dark:text-[#38BDF8]">
                                  {q.lessonTitle}
                                </span>
                              </>
                            ) : null}
                          </div>
                          <span
                            className={`text-[11px] font-extrabold ${
                              q.answerText
                                ? 'text-[#059669] dark:text-emerald-400'
                                : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {q.answerText ? 'پاسخ داده‌شده ✓' : 'در انتظار پاسخ شما'}
                          </span>
                        </div>

                        <p className="text-slate-700 dark:text-slate-200 leading-relaxed bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3">
                          {q.questionText}
                        </p>

                        <div className="flex flex-col sm:flex-row gap-2 pt-1">
                          <input
                            type="text"
                            value={draft}
                            onChange={(e) =>
                              setAnswerDrafts((p) => ({
                                ...p,
                                [q.id]: e.target.value,
                              }))
                            }
                            placeholder="پاسخ خود را بنویسید تا زیر همان جلسه نمایش داده شود..."
                            className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-medium text-[#061138] dark:text-white focus:border-[#0057FF] focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async () => {
                              const clean = draft.trim();
                              if (clean.length < 2) return;
                              setAnsweringQuestionId(q.id);
                              try {
                                if (onAnswerLessonQuestion) {
                                  const resWs = await onAnswerLessonQuestion(
                                    workshop.id,
                                    q.id,
                                    clean
                                  );
                                  if (resWs?.academyConfig) {
                                    setConfig(resWs.academyConfig);
                                  }
                                } else {
                                  setConfig((p) => ({
                                    ...p,
                                    lessonQuestions: (p.lessonQuestions || []).map(
                                      (item) =>
                                        item.id === q.id
                                          ? {
                                              ...item,
                                              answerText: clean,
                                              answeredAtJalali:
                                                getTodayJalaliString(),
                                              answeredAtMs: Date.now(),
                                              answeredByName:
                                                workshop.instructorName,
                                            }
                                          : item
                                    ),
                                  }));
                                }
                              } finally {
                                setAnsweringQuestionId(null);
                              }
                            }}
                            className="h-9 px-4 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>
                              {isBusy
                                ? 'در حال ثبت...'
                                : q.answerText
                                  ? 'ویرایش پاسخ'
                                  : 'ثبت پاسخ'}
                            </span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            ) : allHomeworks.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                هنوز تمرینی توسط هنرجویان این دوره ارسال نشده است. هنرجویان از بخش «ارسال تمرین» داخل کلاس درس عکس و توضیح کار خود را می‌فرستند.
              </div>
            ) : (
              allHomeworks.map(({ reg, hw }) => (
                <div
                  key={hw.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-black text-[#061138] dark:text-white">
                        {reg.attendeeName}
                      </span>
                      <span className="text-slate-400 mx-1.5">·</span>
                      <span className="text-slate-500 tabular-nums" dir="ltr">
                        {toPersianDigits(reg.attendeePhone)}
                      </span>
                      {hw.lessonTitle ? (
                        <span className="text-slate-500 mr-2">
                          · {hw.lessonTitle}
                        </span>
                      ) : null}
                    </div>

                    <span
                      className={`text-[11px] font-extrabold ${
                        hw.status === 'APPROVED'
                          ? 'text-[#059669]'
                          : hw.status === 'NEEDS_REVISION'
                            ? 'text-rose-600'
                            : 'text-amber-600'
                      }`}
                    >
                      {hw.status === 'APPROVED'
                        ? 'تاییدشده توسط مدرس ✓'
                        : hw.status === 'NEEDS_REVISION'
                          ? 'نیاز به تمرین مجدد'
                          : 'در انتظار بازخورد'}
                    </span>
                  </div>

                  {hw.note ? (
                    <p className="text-slate-700 dark:text-slate-200 leading-relaxed bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3">
                      {hw.note}
                    </p>
                  ) : null}

                  {hw.imageUrl ? (
                    <img
                      src={hw.imageUrl}
                      alt={hw.lessonTitle || 'تمرین هنرجو'}
                      className="max-h-56 rounded-xl border border-slate-200 dark:border-slate-700 object-contain bg-slate-50"
                    />
                  ) : null}

                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <input
                      type="text"
                      value={
                        feedbackDrafts[hw.id] ?? hw.instructorFeedback ?? ''
                      }
                      onChange={(e) =>
                        setFeedbackDrafts((p) => ({
                          ...p,
                          [hw.id]: e.target.value,
                        }))
                      }
                      placeholder="بازخورد اصلاحی یا تشویقی مدرس برای این تمرین..."
                      className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-medium text-[#061138] dark:text-white"
                    />
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          void onReviewHomework(reg.id, hw.id, {
                            status: 'APPROVED',
                            feedback:
                              feedbackDrafts[hw.id] ?? hw.instructorFeedback,
                          })
                        }
                        className="h-9 px-3 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>تایید تمرین</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void onReviewHomework(reg.id, hw.id, {
                            status: 'NEEDS_REVISION',
                            feedback:
                              feedbackDrafts[hw.id] ?? hw.instructorFeedback,
                          })
                        }
                        className="h-9 px-3 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 text-xs font-bold cursor-pointer"
                      >
                        اصلاح مجدد
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        ) : null}

        {/* تب ۴: مدیریت اقساط، پیامک یادآور، اسپات‌پلیر و قفل دستگاه */}
        {activeTab === 'INSTALLMENTS' ? (
          <div className="space-y-3">
            {workshopRegs.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
                هنوز هنرجویی در این دوره ثبت‌نام نکرده است.
              </div>
            ) : (
              workshopRegs.map((reg) => {
                const access = resolveWorkshopClassroomAccess({
                  workshop,
                  registration: reg,
                });
                const isLocked = access.accessState === 'LOCKED_OVERDUE_INSTALLMENT';
                const nextPending = access.nextPendingInstallment;
                const licenseVal =
                  licenseDrafts[reg.id] ?? reg.spotPlayerLicenseKey ?? '';

                return (
                  <div
                    key={reg.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 text-xs"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-black text-[#061138]">
                            {reg.attendeeName}
                          </span>
                          <span dir="ltr" className="text-slate-500 tabular-nums">
                            {toPersianDigits(reg.attendeePhone)}
                          </span>
                          <span className="text-slate-300">·</span>
                          <span
                            className={`font-extrabold ${
                              isLocked ? 'text-rose-600' : 'text-[#059669]'
                            }`}
                          >
                            {isLocked
                              ? 'قفل به دلیل قسط معوق'
                              : 'کلاس درس باز'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                          پیشرفت مشاهده: {toPersianDigits(access.progressPercent)}٪ · پرداخت‌شده: {formatPriceToman(access.paidTotalToman)}
                          {access.remainingTotalToman > 0
                            ? ` · مانده اقساط: ${formatPriceToman(access.remainingTotalToman)}`
                            : ' · تسویه کامل ✓'}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {nextPending ? (
                          <>
                            <button
                              type="button"
                              disabled={busyRegId === reg.id}
                              onClick={async () => {
                                setBusyRegId(reg.id);
                                try {
                                  await onUpdateRegistrationAdmin(reg.id, {
                                    markInstallmentPaidNumber:
                                      nextPending.installmentNumber,
                                  });
                                } finally {
                                  setBusyRegId(null);
                                }
                              }}
                              className="h-8 px-2.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>
                                تایید قسط {toPersianDigits(nextPending.installmentNumber)}
                              </span>
                            </button>

                            <button
                              type="button"
                              disabled={busyRegId === reg.id}
                              onClick={async () => {
                                setBusyRegId(reg.id);
                                try {
                                  await onSendInstallmentReminderSms(reg.id);
                                } finally {
                                  setBusyRegId(null);
                                }
                              }}
                              className="h-8 px-2.5 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#0057FF] text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Send className="w-3 h-3" />
                              <span>پیامک یادآور قسط</span>
                            </button>
                          </>
                        ) : null}

                        <button
                          type="button"
                          onClick={() =>
                            void onUpdateRegistrationAdmin(reg.id, {
                              manualAccessOverride: !reg.manualAccessOverride,
                            })
                          }
                          className={`h-8 px-2.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                            reg.manualAccessOverride
                              ? 'border-amber-300 bg-amber-50 text-amber-800'
                              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {reg.manualAccessOverride ? (
                            <>
                              <Lock className="w-3 h-3" />
                              <span>حذف دسترسی موقت</span>
                            </>
                          ) : (
                            <>
                              <Unlock className="w-3 h-3" />
                              <span>بازکردن دستی دسترسی</span>
                            </>
                          )}
                        </button>

                        {reg.activeDeviceToken ? (
                          <button
                            type="button"
                            onClick={() =>
                              void onUpdateRegistrationAdmin(reg.id, {
                                resetDeviceLock: true,
                              })
                            }
                            className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            title="اگر هنرجو گوشی خود را عوض کرده است، قفل دستگاه را ریست کنید"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>ریست دستگاه</span>
                          </button>
                        ) : null}
                      </div>
                    </div>

                    {/* جدول اقساط هنرجو */}
                    {access.effectiveInstallments &&
                    access.effectiveInstallments.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {access.effectiveInstallments.map((inst) => (
                          <div
                            key={inst.installmentNumber}
                            className={`rounded-xl border px-3 py-2 flex items-center justify-between text-[11px] tabular-nums ${
                              inst.status === 'PAID'
                                ? 'border-emerald-200 bg-emerald-50/50 text-emerald-800'
                                : inst.status === 'OVERDUE'
                                  ? 'border-rose-200 bg-rose-50/60 text-rose-800'
                                  : 'border-slate-200 bg-slate-50 text-slate-700'
                            }`}
                          >
                            <div>
                              <p className="font-bold">{inst.title}</p>
                              <p className="text-[10px] opacity-80">
                                سررسید: {inst.dueDateJalali}
                              </p>
                            </div>
                            <div className="text-left">
                              <p className="font-black">
                                {formatPriceToman(inst.amountToman)}
                              </p>
                              <p className="text-[10px] font-bold">
                                {inst.status === 'PAID'
                                  ? 'پرداخت شد ✓'
                                  : inst.status === 'OVERDUE'
                                    ? 'معوق'
                                    : 'در انتظار'}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : null}

                    {/* تخصیص لایسنس اسپات‌پلیر و وضعیت دستگاه */}
                    {config.spotPlayerEnabled || reg.activeDeviceToken ? (
                      <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1">
                        {config.spotPlayerEnabled ? (
                          <div className="flex-1 flex items-center gap-1.5">
                            <KeyRound className="w-3.5 h-3.5 text-[#7C3AED] shrink-0" />
                            <input
                              type="text"
                              dir="ltr"
                              value={licenseVal}
                              onChange={(e) =>
                                setLicenseDrafts((p) => ({
                                  ...p,
                                  [reg.id]: e.target.value,
                                }))
                              }
                              placeholder="کلید لایسنس اسپات‌پلیر این هنرجو"
                              className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-mono text-[#061138]"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                void onUpdateRegistrationAdmin(reg.id, {
                                  spotPlayerLicenseKey: licenseVal,
                                })
                              }
                              className="h-7 px-2.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-[11px] font-bold cursor-pointer"
                            >
                              ثبت کلید
                            </button>
                          </div>
                        ) : null}

                        {reg.activeDeviceToken ? (
                          <div className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                            <Smartphone className="w-3.5 h-3.5 text-slate-400" />
                            <span>
                              دستگاه فعال ثبت شده ({reg.lastDeviceLabel || 'مرورگر'})
                            </span>
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>
        ) : null}

        {/* نوار ذخیره تنظیمات محتوا */}
        {activeTab === 'CURRICULUM' || activeTab === 'TOOLS_AND_NOTICES' ? (
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-600 text-xs font-bold cursor-pointer hover:bg-slate-50"
            >
              بستن
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveConfig()}
              data-testid="save-workshop-academy-btn"
              className="px-5 py-2.5 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] disabled:opacity-60 text-white text-xs font-extrabold cursor-pointer transition-colors"
            >
              {saving ? 'در حال ذخیره...' : 'ذخیره محتوا و تنظیمات دوره'}
            </button>
          </div>
        ) : null}
      </div>
    </Modal>
  );
};

export default WorkshopAcademyManagerModal;
