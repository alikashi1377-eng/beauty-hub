import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  FileText,
  HelpCircle,
  Image as ImageIcon,
  KeyRound,
  Link2,
  Plus,
  Trash2,
  Upload,
  Video,
  Wrench,
} from 'lucide-react';
import {
  WorkshopAcademyConfig,
  WorkshopCurriculumLesson,
  WorkshopCurriculumModule,
  WorkshopLessonType,
  WorkshopToolChecklistItem,
  WorkshopVideoProvider,
} from '../../types';
import { sanitizeCourseMediaUrl } from '../../utils/workshopLogic';
import { toEnglishDigitsClient, toPersianDigits } from '../../utils/formatters';
import { WorkshopVideoUploadAssistant } from './WorkshopInstructorGuideSection';

interface WorkshopCourseContentBuilderProps {
  config: WorkshopAcademyConfig;
  onChange: (nextConfig: WorkshopAcademyConfig) => void;
  onPreviewStudentView?: () => void;
}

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
  if (file.size > 1.5 * 1024 * 1024) {
    throw new Error(
      'حجم فایل PDF نباید بیشتر از ۱.۵ مگابایت باشد؛ برای فایل‌های حجیم از لینک ابری استفاده کنید.'
    );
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

const LESSON_TYPE_CHOICES: Array<{
  id: WorkshopLessonType;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'CLOUD_VIDEO', label: 'ویدیوی آموزشی', Icon: Video },
  { id: 'PDF_HANDOUT', label: 'جزوه PDF', Icon: FileText },
  { id: 'IMAGE_GUIDE', label: 'تصویر راهنما', Icon: ImageIcon },
  { id: 'TEXT_NOTE', label: 'متن و تمرین', Icon: BookOpenIconFallback },
];

function BookOpenIconFallback({ className }: { className?: string }) {
  return <FileText className={className} />;
}

const VIDEO_PROVIDERS: Array<{ id: WorkshopVideoProvider; label: string }> = [
  { id: 'APARAT', label: 'آپارات (رایگان)' },
  { id: 'ARVAN', label: 'آروان کلود' },
  { id: 'DIRECT_HLS_MP4', label: 'لینک مستقیم MP4' },
  { id: 'OTHER', label: 'درایو / سایر' },
];

export const WorkshopCourseContentBuilder: React.FC<
  WorkshopCourseContentBuilderProps
> = ({ config, onChange, onPreviewStudentView }) => {
  const [newModuleTitle, setNewModuleTitle] = useState('');
  const [expandedModuleId, setExpandedModuleId] = useState<string | null>(
    config.modules[0]?.id || null
  );
  const [addingLessonModuleId, setAddingLessonModuleId] = useState<string | null>(
    null
  );

  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonType, setLessonType] =
    useState<WorkshopLessonType>('CLOUD_VIDEO');
  const [lessonProvider, setLessonProvider] =
    useState<WorkshopVideoProvider>('APARAT');
  const [lessonMediaUrl, setLessonMediaUrl] = useState('');
  const [lessonDuration, setLessonDuration] = useState('20');
  const [lessonNote, setLessonNote] = useState('');
  const [lessonFreePreview, setLessonFreePreview] = useState(false);
  const [mediaUploadError, setMediaUploadError] = useState<string | null>(null);
  const [showVideoGuide, setShowVideoGuide] = useState(false);

  // بخش اختیاری تاشو: ابزار مورد نیاز و لینک‌های پشتیبانی/کلاس زنده
  const [showExtraToolsPanel, setShowExtraToolsPanel] = useState(false);
  const [newToolTitle, setNewToolTitle] = useState('');
  const [newToolNote, setNewToolNote] = useState('');
  const [newToolMandatory, setNewToolMandatory] = useState(true);

  const totalLessonsCount = config.modules.reduce(
    (sum, m) => sum + (m.lessons?.length || 0),
    0
  );

  const handleAddModule = (presetTitle?: string) => {
    const clean = (presetTitle ?? newModuleTitle).trim();
    if (!clean) return;
    const mod: WorkshopCurriculumModule = {
      id: makeLocalId('mod'),
      title: clean,
      orderIndex: config.modules.length + 1,
      lessons: [],
    };
    onChange({
      ...config,
      modules: [...config.modules, mod],
    });
    setExpandedModuleId(mod.id);
    setAddingLessonModuleId(mod.id);
    if (!presetTitle) setNewModuleTitle('');
  };

  const handleRemoveModule = (modId: string) => {
    const nextMods = config.modules.filter((m) => m.id !== modId);
    onChange({ ...config, modules: nextMods });
    if (expandedModuleId === modId) {
      setExpandedModuleId(nextMods[0]?.id || null);
    }
    if (addingLessonModuleId === modId) {
      setAddingLessonModuleId(null);
    }
  };

  const handleMoveModule = (index: number, dir: -1 | 1) => {
    const targetIdx = index + dir;
    if (targetIdx < 0 || targetIdx >= config.modules.length) return;
    const copy = [...config.modules];
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIdx, 0, moved);
    onChange({
      ...config,
      modules: copy.map((m, idx) => ({ ...m, orderIndex: idx + 1 })),
    });
  };

  const resetLessonDraft = () => {
    setLessonTitle('');
    setLessonMediaUrl('');
    setLessonNote('');
    setLessonDuration('20');
    setLessonFreePreview(false);
    setMediaUploadError(null);
    setShowVideoGuide(false);
  };

  const handleAddLesson = (modId: string) => {
    const cleanTitle = lessonTitle.trim();
    if (!cleanTitle) return;
    const safeUrl = sanitizeCourseMediaUrl(lessonMediaUrl);
    const parsedDur = Number(toEnglishDigitsClient(lessonDuration));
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
      durationMinutes: parsedDur > 0 ? parsedDur : undefined,
      noteText: lessonNote.trim() || undefined,
      isFreePreview: lessonFreePreview,
    };
    onChange({
      ...config,
      modules: config.modules.map((m) =>
        m.id === modId ? { ...m, lessons: [...m.lessons, newLesson] } : m
      ),
    });
    resetLessonDraft();
    setAddingLessonModuleId(null);
  };

  const handleRemoveLesson = (modId: string, lesId: string) => {
    onChange({
      ...config,
      modules: config.modules.map((m) =>
        m.id === modId
          ? { ...m, lessons: m.lessons.filter((l) => l.id !== lesId) }
          : m
      ),
    });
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
          'برای ویدیو از لینک آپارات یا آروان کلود استفاده کنید تا بارگذاری سریع باشد.'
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
    onChange({
      ...config,
      requiredTools: [...(config.requiredTools || []), item],
    });
    setNewToolTitle('');
    setNewToolNote('');
  };

  return (
    <div data-testid="wizard-course-content-step" className="space-y-4">
      {/* نوار خلاصه محتوا + پیش‌نمایش نمای هنرجو */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 px-3.5 py-2.5 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-extrabold text-[#061138] dark:text-white">
            سرفصل‌ها و ویدیوهای دوره
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
            {config.modules.length === 0
              ? 'اول یک فصل بسازید و داخلش ویدیو یا جزوه اضافه کنید.'
              : `${toPersianDigits(config.modules.length)} فصل · ${toPersianDigits(totalLessonsCount)} جلسه ثبت‌شده`}
          </p>
        </div>

        {onPreviewStudentView ? (
          <button
            type="button"
            onClick={onPreviewStudentView}
            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#061138] dark:text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap hover:border-[#0057FF]"
          >
            <Eye className="w-3.5 h-3.5 text-[#0057FF]" />
            <span>نمای هنرجو</span>
          </button>
        ) : null}
      </div>

      {/* افزودن فصل جدید — ساده و موبایل‌پسند */}
      <div className="space-y-2">
        <div className="flex items-stretch gap-2">
          <input
            type="text"
            value={newModuleTitle}
            onChange={(e) => setNewModuleTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddModule();
              }
            }}
            data-testid="wizard-new-module-input"
            placeholder="نام فصل جدید (مثلاً فصل ۱: مبانی و ابزار)"
            className="flex-1 min-w-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-xs sm:text-sm font-bold text-[#061138] dark:text-white placeholder:text-[10px] sm:placeholder:text-xs placeholder:font-medium placeholder:text-slate-400 focus:border-[#0057FF] focus:outline-none"
          />
          <button
            type="button"
            data-testid="wizard-add-module-btn"
            onClick={() => handleAddModule()}
            className="px-3.5 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>افزودن فصل</span>
          </button>
        </div>

        {/* پیشنهاد سریع شروع برای مدرس وقتی هنوز فصلی نیست */}
        {config.modules.length === 0 ? (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleAddModule('فصل ۱: مبانی و آماده‌سازی')}
              className="h-9 px-2.5 rounded-xl border border-dashed border-[#BFDBFE] dark:border-blue-800 bg-[#F0F7FF] dark:bg-blue-950/30 text-[#0057FF] dark:text-[#38BDF8] text-[11px] font-bold truncate cursor-pointer hover:bg-[#DBEAFE]/60"
            >
              + فصل ۱: مبانی و آماده‌سازی
            </button>
            <button
              type="button"
              onClick={() => handleAddModule('فصل ۲: اجرای تکنیک اصلی')}
              className="h-9 px-2.5 rounded-xl border border-dashed border-[#BFDBFE] dark:border-blue-800 bg-[#F0F7FF] dark:bg-blue-950/30 text-[#0057FF] dark:text-[#38BDF8] text-[11px] font-bold truncate cursor-pointer hover:bg-[#DBEAFE]/60"
            >
              + فصل ۲: اجرای تکنیک اصلی
            </button>
          </div>
        ) : null}
      </div>

      {/* لیست فصل‌ها (آکاردئونی بهینه برای موبایل) */}
      {config.modules.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 p-4 text-center text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
          اگر ویدیوها هنوز آماده نیستند، می‌توانید همین‌جا ادامه دهید و بعد از ساخت دوره از بخش «محتوای دوره» اضافه کنید.
        </div>
      ) : (
        <div className="space-y-2.5">
          {config.modules.map((mod, mIdx) => {
            const isExpanded = expandedModuleId === mod.id;
            const isAddingHere = addingLessonModuleId === mod.id;
            return (
              <div
                key={mod.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
              >
                {/* هدر فصل */}
                <div className="px-3.5 py-2.5 bg-slate-50/80 dark:bg-slate-800/50 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedModuleId(isExpanded ? null : mod.id)
                    }
                    className="flex-1 min-w-0 flex items-center gap-2 text-right cursor-pointer"
                  >
                    <span className="w-6 h-6 rounded-lg bg-[#EFF6FF] dark:bg-blue-950/60 text-[#0057FF] dark:text-[#38BDF8] text-[11px] font-black flex items-center justify-center shrink-0 tabular-nums">
                      {toPersianDigits(mIdx + 1)}
                    </span>
                    <div className="min-w-0">
                      <h4 className="text-xs sm:text-sm font-black text-[#061138] dark:text-white truncate">
                        {mod.title}
                      </h4>
                      <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                        {mod.lessons.length === 0
                          ? 'بدون جلسه'
                          : `${toPersianDigits(mod.lessons.length)} جلسه`}
                      </span>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    {config.modules.length > 1 ? (
                      <>
                        <button
                          type="button"
                          disabled={mIdx === 0}
                          onClick={() => handleMoveModule(mIdx, -1)}
                          className="w-7 h-7 rounded-lg text-slate-400 hover:text-[#061138] disabled:opacity-30 inline-flex items-center justify-center cursor-pointer"
                          title="بالاتر"
                        >
                          <ChevronUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={mIdx === config.modules.length - 1}
                          onClick={() => handleMoveModule(mIdx, 1)}
                          className="w-7 h-7 rounded-lg text-slate-400 hover:text-[#061138] disabled:opacity-30 inline-flex items-center justify-center cursor-pointer"
                          title="پایین‌تر"
                        >
                          <ChevronDown className="w-3.5 h-3.5" />
                        </button>
                      </>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => handleRemoveModule(mod.id)}
                      className="w-7 h-7 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 inline-flex items-center justify-center cursor-pointer"
                      title="حذف فصل"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* محتوای داخل فصل */}
                {isExpanded ? (
                  <div className="p-3 space-y-2.5 border-t border-slate-100 dark:border-slate-800">
                    {mod.lessons.length > 0 ? (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-100 dark:border-slate-800">
                        {mod.lessons.map((les, lIdx) => (
                          <div
                            key={les.id}
                            className="px-3 py-2 flex items-center justify-between gap-2.5 text-xs"
                          >
                            <div className="flex items-center gap-2 min-w-0">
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
                                <p className="font-bold text-[#061138] dark:text-white truncate">
                                  {toPersianDigits(lIdx + 1)}. {les.title}
                                </p>
                                <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                                  {les.type === 'CLOUD_VIDEO'
                                    ? 'ویدیو'
                                    : les.type === 'PDF_HANDOUT'
                                      ? 'جزوه PDF'
                                      : les.type === 'IMAGE_GUIDE'
                                        ? 'تصویر راهنما'
                                        : les.type === 'SPOTPLAYER'
                                          ? 'اسپات‌پلیر'
                                          : 'متن و تمرین'}
                                  {les.durationMinutes
                                    ? ` · ${toPersianDigits(les.durationMinutes)} دقیقه`
                                    : ''}
                                  {les.isFreePreview ? ' · پیش‌نمایش رایگان' : ''}
                                </p>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleRemoveLesson(mod.id, les.id)}
                              className="w-7 h-7 rounded-lg text-slate-400 hover:text-rose-600 inline-flex items-center justify-center cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : null}

                    {!isAddingHere ? (
                      <button
                        type="button"
                        data-testid={`wizard-open-add-lesson-${mod.id}`}
                        onClick={() => {
                          resetLessonDraft();
                          setAddingLessonModuleId(mod.id);
                        }}
                        className="w-full h-9 rounded-xl border border-dashed border-[#BFDBFE] dark:border-blue-800 bg-[#F8FAFC] dark:bg-slate-800/60 hover:border-[#0057FF] text-[#0057FF] dark:text-[#38BDF8] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>افزودن جلسه به این فصل</span>
                      </button>
                    ) : (
                      <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60 p-3 space-y-3">
                        <div className="space-y-1.5">
                          <span className="block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                            نوع محتوای جلسه
                          </span>
                          <div className="grid grid-cols-2 gap-1.5">
                            {LESSON_TYPE_CHOICES.map(({ id, label, Icon }) => (
                              <button
                                key={id}
                                type="button"
                                onClick={() => {
                                  setLessonType(id);
                                  setMediaUploadError(null);
                                }}
                                className={`h-9 px-2.5 rounded-xl border text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                                  lessonType === id
                                    ? 'border-[#0057FF] bg-[#EFF6FF] dark:bg-blue-950/60 text-[#0057FF] dark:text-[#38BDF8]'
                                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                <Icon className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">{label}</span>
                              </button>
                            ))}
                          </div>
                        </div>

                        <input
                          type="text"
                          value={lessonTitle}
                          onChange={(e) => setLessonTitle(e.target.value)}
                          data-testid="wizard-lesson-title-input"
                          placeholder="عنوان جلسه (مثلاً زیرسازی پوست عروس)"
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs sm:text-sm font-bold text-[#061138] dark:text-white placeholder:text-[10px] sm:placeholder:text-xs placeholder:font-medium placeholder:text-slate-400 focus:border-[#0057FF] focus:outline-none"
                        />

                        {lessonType === 'CLOUD_VIDEO' ? (
                          <div className="space-y-2">
                            <div className="grid grid-cols-2 gap-1.5">
                              {VIDEO_PROVIDERS.map((pv) => (
                                <button
                                  key={pv.id}
                                  type="button"
                                  onClick={() => setLessonProvider(pv.id)}
                                  className={`h-8 px-2 rounded-lg border text-[10px] sm:text-[11px] font-bold truncate cursor-pointer transition-colors ${
                                    lessonProvider === pv.id
                                      ? 'border-[#0057FF] bg-[#EFF6FF] dark:bg-blue-950/60 text-[#0057FF] dark:text-[#38BDF8]'
                                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                                  }`}
                                >
                                  {pv.label}
                                </button>
                              ))}
                            </div>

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
                              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-[#061138] dark:text-white placeholder:text-[10px] sm:placeholder:text-xs focus:border-[#0057FF] focus:outline-none"
                            />

                            <button
                              type="button"
                              onClick={() => setShowVideoGuide((p) => !p)}
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0057FF] dark:text-[#38BDF8] cursor-pointer"
                            >
                              <HelpCircle className="w-3.5 h-3.5" />
                              <span>
                                {showVideoGuide
                                  ? 'بستن راهنمای آپلود ویدیو'
                                  : 'چطور ویدیو بگذارم؟ (راهنمای سریع)'}
                              </span>
                            </button>

                            {showVideoGuide ? (
                              <WorkshopVideoUploadAssistant
                                selectedProvider={lessonProvider}
                                mediaUrl={lessonMediaUrl}
                                onSelectProvider={setLessonProvider}
                              />
                            ) : null}
                          </div>
                        ) : null}

                        {lessonType === 'IMAGE_GUIDE' ||
                        lessonType === 'PDF_HANDOUT' ? (
                          <div className="space-y-2">
                            <input
                              type="url"
                              dir="ltr"
                              value={
                                lessonMediaUrl.startsWith('data:')
                                  ? 'فایل ضمیمه انتخاب شد ✓'
                                  : lessonMediaUrl
                              }
                              onChange={(e) => setLessonMediaUrl(e.target.value)}
                              placeholder="لینک فایل یا از دکمه زیر بارگذاری کنید..."
                              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-[#061138] dark:text-white placeholder:text-[10px] sm:placeholder:text-xs focus:border-[#0057FF] focus:outline-none"
                            />
                            <label className="w-full h-9 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 text-[#061138] dark:text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer">
                              <Upload className="w-3.5 h-3.5 text-[#0057FF]" />
                              <span>
                                {lessonType === 'PDF_HANDOUT'
                                  ? 'انتخاب فایل PDF (تا ۱.۵ مگابایت)'
                                  : 'انتخاب تصویر از دستگاه'}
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

                        <div className="grid grid-cols-3 gap-2">
                          <input
                            type="text"
                            dir="ltr"
                            inputMode="numeric"
                            value={lessonDuration}
                            onChange={(e) =>
                              setLessonDuration(
                                toEnglishDigitsClient(e.target.value).replace(
                                  /\D/g,
                                  ''
                                )
                              )
                            }
                            placeholder="دقیقه"
                            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs font-bold text-[#061138] dark:text-white placeholder:text-[10px] tabular-nums text-center focus:border-[#0057FF] focus:outline-none"
                          />
                          <input
                            type="text"
                            value={lessonNote}
                            onChange={(e) => setLessonNote(e.target.value)}
                            placeholder="نکات یا تکلیف جلسه (اختیاری)"
                            className="col-span-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-[#061138] dark:text-white placeholder:text-[10px] sm:placeholder:text-xs focus:border-[#0057FF] focus:outline-none"
                          />
                        </div>

                        <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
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

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              resetLessonDraft();
                              setAddingLessonModuleId(null);
                            }}
                            className="h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 text-xs font-bold cursor-pointer"
                          >
                            انصراف
                          </button>
                          <button
                            type="button"
                            data-testid="wizard-save-lesson-btn"
                            onClick={() => handleAddLesson(mod.id)}
                            disabled={!lessonTitle.trim()}
                            className="h-9 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] disabled:opacity-45 text-white text-xs font-extrabold cursor-pointer"
                          >
                            ثبت جلسه در فصل
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      {/* بخش اختیاری تاشو: ابزار مورد نیاز + لینک کلاس آنلاین و گروه پشتیبانی */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowExtraToolsPanel((p) => !p)}
          className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
        >
          <span className="inline-flex items-center gap-1.5">
            <Wrench className="w-3.5 h-3.5 text-[#0057FF]" />
            <span>
              وسایل مورد نیاز و لینک کلاس آنلاین (اختیاری)
            </span>
          </span>
          {showExtraToolsPanel ? (
            <ChevronUp className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          )}
        </button>

        {showExtraToolsPanel ? (
          <div className="p-3.5 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1">
                  <Link2 className="w-3 h-3 text-[#0057FF]" />
                  <span>لینک کلاس زنده (Meet / Skyroom)</span>
                </label>
                <input
                  type="url"
                  dir="ltr"
                  value={config.liveClassUrl || ''}
                  onChange={(e) =>
                    onChange({ ...config, liveClassUrl: e.target.value })
                  }
                  placeholder="https://meet.google.com/..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-medium text-[#061138] dark:text-white placeholder:text-[10px]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1">
                  <Link2 className="w-3 h-3 text-[#0057FF]" />
                  <span>لینک گروه پشتیبانی هنرجویان</span>
                </label>
                <input
                  type="url"
                  dir="ltr"
                  value={config.supportGroupUrl || ''}
                  onChange={(e) =>
                    onChange({ ...config, supportGroupUrl: e.target.value })
                  }
                  placeholder="https://t.me/..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-medium text-[#061138] dark:text-white placeholder:text-[10px]"
                />
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <span className="block text-[11px] font-bold text-slate-700 dark:text-slate-300">
                چک‌لیست ابزار و متریال مورد نیاز ({toPersianDigits((config.requiredTools || []).length)})
              </span>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={newToolTitle}
                  onChange={(e) => setNewToolTitle(e.target.value)}
                  placeholder="نام ابزار یا متریال..."
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-bold text-[#061138] dark:text-white placeholder:text-[10px]"
                />
                <input
                  type="text"
                  value={newToolNote}
                  onChange={(e) => setNewToolNote(e.target.value)}
                  placeholder="برند یا توضیح کوتاه"
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-medium text-[#061138] dark:text-white placeholder:text-[10px]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2 items-center">
                <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newToolMandatory}
                    onChange={(e) => setNewToolMandatory(e.target.checked)}
                    className="rounded border-slate-300 text-[#0057FF]"
                  />
                  <span>تهیه ابزار الزامی است</span>
                </label>
                <button
                  type="button"
                  onClick={handleAddTool}
                  className="h-9 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-extrabold cursor-pointer"
                >
                  + افزودن ابزار
                </button>
              </div>

              {(config.requiredTools || []).length > 0 ? (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-100 dark:border-slate-800">
                  {(config.requiredTools || []).map((tool) => (
                    <div
                      key={tool.id}
                      className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-bold text-[#061138] dark:text-white">
                          {tool.title}
                        </span>
                        {tool.isMandatory ? (
                          <span className="text-[10px] font-bold text-rose-600 mr-1.5">
                            · الزامی
                          </span>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onChange({
                            ...config,
                            requiredTools: (config.requiredTools || []).filter(
                              (t) => t.id !== tool.id
                            ),
                          })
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
      </div>
    </div>
  );
};
