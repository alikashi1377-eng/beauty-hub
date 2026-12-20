import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Edit3,
  Eye,
  FileText,
  HelpCircle,
  Image as ImageIcon,
  KeyRound,
  Link2,
  PhoneCall,
  Plus,
  Trash2,
  Upload,
  Video,
  Wrench,
  X,
} from 'lucide-react';
import {
  WorkshopAcademyConfig,
  WorkshopCurriculumLesson,
  WorkshopCurriculumModule,
  WorkshopDeliveryMode,
  WorkshopLessonAttachment,
  WorkshopLessonAttachmentKind,
  WorkshopLessonType,
  WorkshopToolChecklistItem,
  WorkshopVideoProvider,
} from '../../types';
import {
  resolveLessonAttachments,
  sanitizeCourseMediaUrl,
  summarizeLessonAttachmentKinds,
} from '../../utils/workshopLogic';
import { toEnglishDigitsClient, toPersianDigits } from '../../utils/formatters';
import { WorkshopVideoUploadAssistant } from './WorkshopInstructorGuideSection';

interface WorkshopCourseContentBuilderProps {
  config: WorkshopAcademyConfig;
  onChange: (nextConfig: WorkshopAcademyConfig) => void;
  onPreviewStudentView?: () => void;
  mode?: WorkshopDeliveryMode;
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
  if (file.size > 10 * 1024 * 1024) {
    throw new Error(
      'حجم فایل PDF نباید بیشتر از ۱۰ مگابایت باشد؛ برای فایل‌های حجیم‌تر از لینک ابری استفاده کنید.'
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

const ATTACHMENT_ACTIONS: Array<{
  kind: WorkshopLessonAttachmentKind;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { kind: 'VIDEO', label: 'ویدیو', Icon: Video },
  { kind: 'PDF', label: 'جزوه PDF', Icon: FileText },
  { kind: 'IMAGE', label: 'تصویر راهنما', Icon: ImageIcon },
  { kind: 'NOTE', label: 'متن و تمرین', Icon: FileText },
];

const VIDEO_PROVIDERS: Array<{ id: WorkshopVideoProvider; label: string }> = [
  { id: 'APARAT', label: 'آپارات (رایگان)' },
  { id: 'ARVAN', label: 'آروان کلود' },
  { id: 'DIRECT_HLS_MP4', label: 'لینک مستقیم MP4' },
  { id: 'OTHER', label: 'درایو / سایر' },
];

interface ActiveLessonEditorState {
  moduleId: string;
  lessonId: string | null;
  title: string;
  durationMinutes: string;
  isFreePreview: boolean;
  attachments: WorkshopLessonAttachment[];
  isSpotPlayerLegacy: boolean;
}

function getAttachmentDisplayTitle(kind: WorkshopLessonAttachmentKind): string {
  if (kind === 'VIDEO') return 'ویدیوی آموزشی';
  if (kind === 'PDF') return 'جزوه PDF';
  if (kind === 'IMAGE') return 'تصویر راهنما';
  return 'متن و تمرین';
}

function detectVideoProviderFromUrl(
  rawUrl: string,
  fallback: WorkshopVideoProvider = 'APARAT'
): WorkshopVideoProvider {
  const lower = rawUrl.toLowerCase();
  if (lower.includes('aparat.com')) return 'APARAT';
  if (lower.includes('arvan')) return 'ARVAN';
  if (/\.(mp4|m3u8|webm)(\?|$)/i.test(lower)) return 'DIRECT_HLS_MP4';
  return fallback;
}

function renderLessonLeadingIcon(lesson: WorkshopCurriculumLesson) {
  const lessonKind = lesson.lessonType || lesson.type;
  if (lessonKind === 'SPOTPLAYER') {
    return <KeyRound className="w-4 h-4 text-[#7C3AED] shrink-0" />;
  }
  const atts = resolveLessonAttachments(lesson);
  if (atts.some((a) => a.kind === 'VIDEO')) {
    return <Video className="w-4 h-4 text-[#0057FF] shrink-0" />;
  }
  if (atts.some((a) => a.kind === 'IMAGE')) {
    return <ImageIcon className="w-4 h-4 text-[#059669] shrink-0" />;
  }
  return <FileText className="w-4 h-4 text-slate-500 shrink-0" />;
}

export const WorkshopCourseContentBuilder: React.FC<
  WorkshopCourseContentBuilderProps
> = ({ config, onChange, onPreviewStudentView, mode = 'HYBRID' }) => {
  const isInPerson = mode === 'IN_PERSON';
  const [newModuleTitle, setNewModuleTitle] = useState('');
  const [expandedModuleId, setExpandedModuleId] = useState<string | null>(
    config.modules[0]?.id || null
  );

  // پنجره اختصاصی افزودن / ویرایش جلسه (تمام‌صفحه در موبایل)
  const [editor, setEditor] = useState<ActiveLessonEditorState | null>(null);
  const [attachmentErrors, setAttachmentErrors] = useState<
    Record<string, string>
  >({});
  const [openVideoGuideId, setOpenVideoGuideId] = useState<string | null>(null);
  const [editorValidationError, setEditorValidationError] = useState<
    string | null
  >(null);

  // بخش اختیاری تاشو: ابزار مورد نیاز و لینک‌های پشتیبانی/کلاس زنده
  const [showExtraToolsPanel, setShowExtraToolsPanel] = useState(false);
  const [showOptionalVideoInInPerson, setShowOptionalVideoInInPerson] =
    useState(false);
  const [newToolTitle, setNewToolTitle] = useState('');
  const [newToolNote, setNewToolNote] = useState('');
  const [newToolMandatory, setNewToolMandatory] = useState(true);

  // قفل اسکرول پس‌زمینه هنگام باز بودن پنجره تمام‌صفحه جلسه
  useEffect(() => {
    if (!editor || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [Boolean(editor)]);

  const totalLessonsCount = config.modules.reduce(
    (sum, m) => sum + (m.lessons?.length || 0),
    0
  );

  const openNewLessonEditor = (moduleId: string) => {
    setAttachmentErrors({});
    setOpenVideoGuideId(null);
    setEditorValidationError(null);
    setEditor({
      moduleId,
      lessonId: null,
      title: '',
      durationMinutes: '20',
      isFreePreview: false,
      attachments: [],
      isSpotPlayerLegacy: false,
    });
  };

  const openEditLessonEditor = (
    moduleId: string,
    lesson: WorkshopCurriculumLesson
  ) => {
    setAttachmentErrors({});
    setOpenVideoGuideId(null);
    setEditorValidationError(null);
    const resolved = resolveLessonAttachments(lesson).map((att) => ({ ...att }));
    setEditor({
      moduleId,
      lessonId: lesson.id,
      title: lesson.title,
      durationMinutes: lesson.durationMinutes
        ? String(lesson.durationMinutes)
        : '',
      isFreePreview: Boolean(lesson.isFreePreview),
      attachments: resolved,
      isSpotPlayerLegacy: (lesson.lessonType || lesson.type) === 'SPOTPLAYER',
    });
  };

  const closeLessonEditor = () => {
    setEditor(null);
    setAttachmentErrors({});
    setOpenVideoGuideId(null);
    setEditorValidationError(null);
    setShowOptionalVideoInInPerson(false);
  };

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
    if (!presetTitle) setNewModuleTitle('');
  };

  const handleRemoveModule = (modId: string) => {
    const nextMods = config.modules.filter((m) => m.id !== modId);
    onChange({ ...config, modules: nextMods });
    if (expandedModuleId === modId) {
      setExpandedModuleId(nextMods[0]?.id || null);
    }
    if (editor?.moduleId === modId) {
      closeLessonEditor();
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

  const handleAddAttachmentBlock = (kind: WorkshopLessonAttachmentKind) => {
    if (!editor) return;
    if (editor.attachments.length >= 12) {
      setEditorValidationError('حداکثر ۱۲ بخش محتوایی در هر جلسه قابل ثبت است.');
      return;
    }
    setEditorValidationError(null);
    const nextAtt: WorkshopLessonAttachment = {
      id: makeLocalId(`att-${kind.toLowerCase()}`),
      kind,
      provider: kind === 'VIDEO' ? 'APARAT' : undefined,
      title: '',
      url: '',
      noteText: '',
    };
    setEditor((prev) =>
      prev ? { ...prev, attachments: [...prev.attachments, nextAtt] } : null
    );
  };

  const handleUpdateAttachment = (
    attId: string,
    patch: Partial<WorkshopLessonAttachment>
  ) => {
    setEditor((prev) =>
      prev
        ? {
            ...prev,
            attachments: prev.attachments.map((att) =>
              att.id === attId ? { ...att, ...patch } : att
            ),
          }
        : null
    );
  };

  const handleRemoveAttachment = (attId: string) => {
    setAttachmentErrors((prev) => {
      const next = { ...prev };
      delete next[attId];
      return next;
    });
    if (openVideoGuideId === attId) {
      setOpenVideoGuideId(null);
    }
    setEditor((prev) =>
      prev
        ? {
            ...prev,
            attachments: prev.attachments.filter((att) => att.id !== attId),
          }
        : null
    );
  };

  const handleUploadAttachmentFile = async (
    att: WorkshopLessonAttachment,
    file: File
  ) => {
    setAttachmentErrors((prev) => {
      const next = { ...prev };
      delete next[att.id];
      return next;
    });
    try {
      if (att.kind === 'PDF') {
        if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) {
          throw new Error('لطفاً فقط فایل با فرمت PDF انتخاب کنید.');
        }
        const dataUrl = await readPdfToDataUrl(file);
        handleUpdateAttachment(att.id, { url: dataUrl, fileName: file.name });
      } else if (att.kind === 'IMAGE') {
        if (!file.type.startsWith('image/')) {
          throw new Error('لطفاً یک فایل تصویری (PNG / JPG / WebP) انتخاب کنید.');
        }
        const compressed = await compressImageToDataUrl(file);
        handleUpdateAttachment(att.id, {
          url: compressed,
          fileName: file.name,
        });
      }
    } catch (err) {
      setAttachmentErrors((prev) => ({
        ...prev,
        [att.id]:
          err instanceof Error ? err.message : 'خطا در آماده‌سازی فایل',
      }));
    }
  };

  const handleSaveLesson = () => {
    if (!editor) return;
    const cleanTitle = editor.title.trim();
    if (!cleanTitle) {
      setEditorValidationError('لطفاً عنوان جلسه را وارد کنید.');
      return;
    }

    // پاکسازی و اعتبارسنجی امن همه بخش‌های اضافه‌شده
    const sanitizedAttachments: WorkshopLessonAttachment[] = editor.attachments
      .map((att): WorkshopLessonAttachment | null => {
        if (att.kind === 'NOTE') {
          const text = (att.noteText || '').trim();
          if (!text) return null;
          return {
            id: att.id,
            kind: 'NOTE',
            title: att.title?.trim() || undefined,
            noteText: text,
          };
        }
        const safeUrl = sanitizeCourseMediaUrl(att.url || '');
        if (!safeUrl) return null;
        return {
          id: att.id,
          kind: att.kind,
          title: att.title?.trim() || undefined,
          provider:
            att.kind === 'VIDEO'
              ? detectVideoProviderFromUrl(safeUrl, att.provider || 'APARAT')
              : undefined,
          url: safeUrl,
          fileName: att.fileName?.trim() || undefined,
        };
      })
      .filter((x): x is WorkshopLessonAttachment => x !== null);

    // همگام‌سازی فیلدهای قبلی برای سازگاری کامل با گزارش‌ها و کلاس درس قدیمی
    const firstVideo = sanitizedAttachments.find((a) => a.kind === 'VIDEO');
    const firstPdf = sanitizedAttachments.find((a) => a.kind === 'PDF');
    const firstImage = sanitizedAttachments.find((a) => a.kind === 'IMAGE');
    const combinedNotes = sanitizedAttachments
      .filter((a) => a.kind === 'NOTE' && a.noteText)
      .map((a) => (a.title ? `${a.title}\n${a.noteText}` : a.noteText || ''))
      .join('\n\n')
      .trim();

    let primaryType: WorkshopLessonType = 'TEXT_NOTE';
    if (editor.isSpotPlayerLegacy) {
      primaryType = 'SPOTPLAYER';
    } else if (firstVideo) {
      primaryType = 'CLOUD_VIDEO';
    } else if (firstPdf) {
      primaryType = 'PDF_HANDOUT';
    } else if (firstImage) {
      primaryType = 'IMAGE_GUIDE';
    }

    const parsedDur = Number(toEnglishDigitsClient(editor.durationMinutes));
    const savedLesson: WorkshopCurriculumLesson = {
      id: editor.lessonId || makeLocalId('les'),
      title: cleanTitle,
      type: primaryType,
      lessonType: primaryType,
      videoProvider: firstVideo?.provider || (editor.isSpotPlayerLegacy ? 'SPOTPLAYER' : undefined),
      mediaUrl: firstVideo?.url || firstPdf?.url || firstImage?.url || undefined,
      downloadUrl: firstPdf?.url || firstImage?.url || undefined,
      attachments: sanitizedAttachments.length > 0 ? sanitizedAttachments : undefined,
      durationMinutes: parsedDur > 0 ? Math.min(600, Math.round(parsedDur)) : undefined,
      noteText: combinedNotes || undefined,
      isFreePreview: editor.isFreePreview,
    };

    onChange({
      ...config,
      modules: config.modules.map((m) => {
        if (m.id !== editor.moduleId) return m;
        if (editor.lessonId) {
          return {
            ...m,
            lessons: m.lessons.map((les) =>
              les.id === editor.lessonId ? savedLesson : les
            ),
          };
        }
        return { ...m, lessons: [...m.lessons, savedLesson] };
      }),
    });

    closeLessonEditor();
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

  const PREREQUISITE_PRESETS = [
    'بدون پیش‌نیاز (مناسب مبتدی‌ها)',
    'آشنایی پایه با مبانی',
    'نیازمند سابقه کار عملی',
  ];

  return (
    <div data-testid="wizard-course-content-step" className="space-y-4">
      {/* کارت پیش‌نیازها و شرایط عملی (در حالت حضوری همیشه در بالا و ساده؛ در ترکیبی نیز نمایش داده می‌شود) */}
      {isInPerson || mode === 'HYBRID' ? (
        <div
          data-testid="in-person-essentials-card"
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 p-4 space-y-3.5"
        >
          <div className="space-y-0.5">
            <h3 className="text-xs sm:text-sm font-black text-[#061138] dark:text-white">
              {isInPerson
                ? 'پیش‌نیاز و امکانات کلاس حضوری'
                : 'پیش‌نیاز و امکانات بخش حضوری'}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {isInPerson
                ? 'در کلاس حضوری نیازی به آپلود ویدیو نیست؛ فقط موارد لازم برای آمادگی هنرجو را مشخص کنید.'
                : 'برای جلسه حضوری مشخص کنید هنرجو به چه پیش‌نیاز و امکاناتی نیاز دارد.'}
            </p>
          </div>

          <div className="space-y-2">
            <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300">
              پیش‌نیاز شرکت در دوره <span className="font-normal text-slate-400">(اختیاری)</span>
            </label>
            <div className="flex flex-wrap gap-1.5">
              {PREREQUISITE_PRESETS.map((preset) => {
                const active = (config.prerequisites || '').trim() === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() =>
                      onChange({
                        ...config,
                        prerequisites: active ? '' : preset,
                      })
                    }
                    className={`h-7 px-2.5 rounded-lg border text-[10.5px] font-bold cursor-pointer transition-colors ${
                      active
                        ? 'border-[#0057FF] bg-[#EFF6FF] dark:bg-blue-950/60 text-[#0057FF] dark:text-[#38BDF8]'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-[#0057FF]/60'
                    }`}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>
            <textarea
              rows={2}
              data-testid="workshop-prerequisites-input"
              value={config.prerequisites || ''}
              onChange={(e) =>
                onChange({ ...config, prerequisites: e.target.value })
              }
              placeholder="مثلاً: نیازی به سابقه قبلی نیست، یا آشنایی پایه با رنگ و دکلره..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-[#061138] dark:text-white placeholder:text-[10.5px] placeholder:text-slate-400 focus:border-[#0057FF] focus:outline-none resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 cursor-pointer text-xs font-bold text-[#061138] dark:text-white">
              <input
                type="checkbox"
                data-testid="workshop-model-needed-checkbox"
                checked={Boolean(config.modelNeeded)}
                onChange={(e) =>
                  onChange({ ...config, modelNeeded: e.target.checked })
                }
                className="w-4 h-4 rounded border-slate-300 text-[#0057FF] shrink-0"
              />
              <span>نیازمند مدل زنده توسط هنرجو</span>
            </label>
            <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 cursor-pointer text-xs font-bold text-[#061138] dark:text-white">
              <input
                type="checkbox"
                data-testid="workshop-catering-checkbox"
                checked={Boolean(config.cateringIncluded)}
                onChange={(e) =>
                  onChange({ ...config, cateringIncluded: e.target.checked })
                }
                className="w-4 h-4 rounded border-slate-300 text-[#0057FF] shrink-0"
              />
              <span>پذیرایی / ناهار در کلاس دارد</span>
            </label>
          </div>
        </div>
      ) : null}

      {/* نوار خلاصه ساده */}
      <div className="flex items-baseline justify-between gap-3 px-0.5">
        <div className="min-w-0">
          <h3 className="text-sm font-black text-[#061138] dark:text-white">
            {isInPerson ? 'موضوعات و سرفصل‌های کلاس' : 'سرفصل‌ها و جلسات دوره'}
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
            {config.modules.length === 0
              ? isInPerson
                ? 'فقط تیتر موضوعاتی که در کلاس آموزش می‌دهید را بنویسید (افزودن جزوه اختیاری است).'
                : 'یک فصل بسازید و داخل هر جلسه، ویدیو، جزوه یا تصویر اضافه کنید.'
              : `${toPersianDigits(config.modules.length)} ${isInPerson ? 'سرفصل' : 'فصل'} · ${toPersianDigits(totalLessonsCount)} جلسه`}
          </p>
        </div>
      </div>

      {/* افزودن فصل/سرفصل جدید */}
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
            placeholder={
              isInPerson
                ? 'مثلاً تئوری و شناخت ابزار، یا اجرای عملی روی مدل'
                : 'نام فصل جدید (مثلاً فصل ۱: مبانی و ابزار)'
            }
            className="flex-1 min-w-0 h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-xs sm:text-sm font-bold text-[#061138] dark:text-white placeholder:text-[10.5px] sm:placeholder:text-xs placeholder:font-medium placeholder:text-slate-400 focus:border-[#0057FF] focus:outline-none"
          />
          <button
            type="button"
            data-testid="wizard-add-module-btn"
            onClick={() => handleAddModule()}
            className="h-11 px-4 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{isInPerson ? 'افزودن سرفصل' : 'افزودن فصل'}</span>
          </button>
        </div>

        {config.modules.length === 0 ? (
          <div className="grid grid-cols-2 gap-2">
            {isInPerson ? (
              <>
                <button
                  type="button"
                  onClick={() => handleAddModule('تئوری و شناخت ابزار')}
                  className="h-10 px-3 rounded-xl border border-dashed border-[#BFDBFE] dark:border-blue-800 bg-[#F0F7FF] dark:bg-blue-950/30 text-[#0057FF] dark:text-[#38BDF8] text-[11px] font-bold truncate cursor-pointer hover:bg-[#DBEAFE]/60"
                >
                  + تئوری و شناخت ابزار
                </button>
                <button
                  type="button"
                  onClick={() => handleAddModule('اجرای عملی روی مدل')}
                  className="h-10 px-3 rounded-xl border border-dashed border-[#BFDBFE] dark:border-blue-800 bg-[#F0F7FF] dark:bg-blue-950/30 text-[#0057FF] dark:text-[#38BDF8] text-[11px] font-bold truncate cursor-pointer hover:bg-[#DBEAFE]/60"
                >
                  + اجرای عملی روی مدل
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleAddModule('فصل ۱: مبانی و آماده‌سازی')}
                  className="h-10 px-3 rounded-xl border border-dashed border-[#BFDBFE] dark:border-blue-800 bg-[#F0F7FF] dark:bg-blue-950/30 text-[#0057FF] dark:text-[#38BDF8] text-[11px] font-bold truncate cursor-pointer hover:bg-[#DBEAFE]/60"
                >
                  + فصل ۱: مبانی و آماده‌سازی
                </button>
                <button
                  type="button"
                  onClick={() => handleAddModule('فصل ۲: اجرای تکنیک اصلی')}
                  className="h-10 px-3 rounded-xl border border-dashed border-[#BFDBFE] dark:border-blue-800 bg-[#F0F7FF] dark:bg-blue-950/30 text-[#0057FF] dark:text-[#38BDF8] text-[11px] font-bold truncate cursor-pointer hover:bg-[#DBEAFE]/60"
                >
                  + فصل ۲: اجرای تکنیک اصلی
                </button>
              </>
            )}
          </div>
        ) : null}
      </div>

      {/* فهرست خلوت فصل‌ها و ردیف جلسات */}
      {config.modules.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 p-5 text-center text-[11.5px] text-slate-500 dark:text-slate-400 leading-relaxed">
          {isInPerson
            ? 'می‌توانید فقط نام سرفصل‌ها را ثبت کنید و مستقیماً به مرحله انتشار بروید؛ نیازی به بارگذاری فایل یا ویدیو نیست.'
            : 'اگر فایل‌های آموزشی هنوز آماده نیستند، می‌توانید همین‌جا به مرحله بعد بروید و بعد از ثبت دوره هم محتوا را تکمیل کنید.'}
        </div>
      ) : (
        <div className="space-y-3">
          {config.modules.map((mod, mIdx) => {
            const isExpanded = expandedModuleId === mod.id;
            return (
              <div
                key={mod.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
              >
                {/* سربرگ فصل */}
                <div className="px-4 py-3 bg-slate-50/70 dark:bg-slate-800/40 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedModuleId(isExpanded ? null : mod.id)
                    }
                    className="flex-1 min-w-0 flex items-center gap-2.5 text-right cursor-pointer"
                  >
                    <span className="w-6 h-6 rounded-lg bg-[#EFF6FF] dark:bg-blue-950/60 text-[#0057FF] dark:text-[#38BDF8] text-[11px] font-black flex items-center justify-center shrink-0 tabular-nums">
                      {toPersianDigits(mIdx + 1)}
                    </span>
                    <div className="min-w-0">
                      <h4 className="text-xs sm:text-sm font-black text-[#061138] dark:text-white truncate">
                        {mod.title}
                      </h4>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {mod.lessons.length === 0
                          ? 'بدون جلسه'
                          : `${toPersianDigits(mod.lessons.length)} جلسه`}
                      </span>
                    </div>
                  </button>

                  <div className="flex items-center gap-0.5 shrink-0">
                    {config.modules.length > 1 ? (
                      <>
                        <button
                          type="button"
                          disabled={mIdx === 0}
                          onClick={() => handleMoveModule(mIdx, -1)}
                          className="w-9 h-9 rounded-lg text-slate-400 hover:text-[#061138] dark:hover:text-white disabled:opacity-30 inline-flex items-center justify-center cursor-pointer"
                          title="انتقال به بالا"
                        >
                          <ChevronUp className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={mIdx === config.modules.length - 1}
                          onClick={() => handleMoveModule(mIdx, 1)}
                          className="w-9 h-9 rounded-lg text-slate-400 hover:text-[#061138] dark:hover:text-white disabled:opacity-30 inline-flex items-center justify-center cursor-pointer"
                          title="انتقال به پایین"
                        >
                          <ChevronDown className="w-4 h-4" />
                        </button>
                      </>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => handleRemoveModule(mod.id)}
                      className="w-9 h-9 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 inline-flex items-center justify-center cursor-pointer"
                      title="حذف فصل"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* جلسات داخل فصل */}
                {isExpanded ? (
                  <div className="p-3 sm:p-4 space-y-3 border-t border-slate-100 dark:border-slate-800">
                    {mod.lessons.length > 0 ? (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800">
                        {mod.lessons.map((les, lIdx) => {
                          const metaParts = summarizeLessonAttachmentKinds(les);
                          if (les.durationMinutes) {
                            metaParts.push(
                              `${toPersianDigits(les.durationMinutes)} دقیقه`
                            );
                          }
                          if (les.isFreePreview) {
                            metaParts.push('رایگان');
                          }
                          return (
                            <div
                              key={les.id}
                              data-testid={`wizard-lesson-row-${les.id}`}
                              className="py-2.5 flex items-center justify-between gap-2"
                            >
                              <button
                                type="button"
                                onClick={() => openEditLessonEditor(mod.id, les)}
                                className="flex-1 min-w-0 flex items-center gap-2.5 text-right cursor-pointer group"
                              >
                                <span className="w-9 h-9 rounded-xl bg-slate-50 dark:bg-slate-800 flex items-center justify-center shrink-0">
                                  {renderLessonLeadingIcon(les)}
                                </span>
                                <div className="min-w-0">
                                  <p className="text-xs sm:text-[13px] font-bold text-[#061138] dark:text-white truncate group-hover:text-[#0057FF] dark:group-hover:text-[#38BDF8] transition-colors">
                                    {toPersianDigits(lIdx + 1)}. {les.title}
                                  </p>
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums mt-0.5">
                                    {metaParts.join(' · ')}
                                  </p>
                                </div>
                              </button>

                              <div className="flex items-center gap-0.5 shrink-0">
                                <button
                                  type="button"
                                  data-testid={`wizard-edit-lesson-${les.id}`}
                                  onClick={() => openEditLessonEditor(mod.id, les)}
                                  className="w-9 h-9 rounded-lg text-slate-400 hover:text-[#0057FF] hover:bg-blue-50 dark:hover:bg-blue-950/40 inline-flex items-center justify-center cursor-pointer"
                                  title="ویرایش جلسه"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveLesson(mod.id, les.id)}
                                  className="w-9 h-9 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 inline-flex items-center justify-center cursor-pointer"
                                  title="حذف جلسه"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : null}

                    <button
                      type="button"
                      data-testid={`wizard-open-add-lesson-${mod.id}`}
                      onClick={() => openNewLessonEditor(mod.id)}
                      className="w-full h-11 rounded-xl border border-dashed border-[#BFDBFE] dark:border-blue-800 bg-[#F8FAFC] dark:bg-slate-800/50 hover:border-[#0057FF] text-[#0057FF] dark:text-[#38BDF8] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      <span>
                        {isInPerson
                          ? 'افزودن جزئیات / جزوه (اختیاری)'
                          : 'افزودن جلسه به این فصل'}
                      </span>
                    </button>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      {/* بخش ابزار مورد نیاز + لینک گروه پشتیبانی (در حالت حضوری باز است؛ در آنلاین تاشو) */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        {!isInPerson ? (
          <button
            type="button"
            onClick={() => setShowExtraToolsPanel((p) => !p)}
            className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between gap-2 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <Wrench className="w-4 h-4 text-[#0057FF] shrink-0" />
              <span className="truncate">
                وسایل مورد نیاز و لینک کلاس آنلاین (اختیاری)
              </span>
            </span>
            {showExtraToolsPanel ? (
              <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
            )}
          </button>
        ) : (
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2 text-xs font-extrabold text-[#061138] dark:text-white">
            <Wrench className="w-4 h-4 text-[#0057FF] shrink-0" />
            <span>وسایل مورد نیاز هنرجو و گروه پشتیبانی (اختیاری)</span>
          </div>
        )}

        {isInPerson || showExtraToolsPanel ? (
          <div
            className={`p-4 space-y-4 ${
              !isInPerson ? 'border-t border-slate-100 dark:border-slate-800' : ''
            }`}
          >
            <div
              className={`grid grid-cols-1 gap-3 ${
                isInPerson ? '' : 'sm:grid-cols-2'
              }`}
            >
              {!isInPerson ? (
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1">
                    <Link2 className="w-3.5 h-3.5 text-[#0057FF]" />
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
                    className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-xs font-medium text-[#061138] dark:text-white placeholder:text-[10.5px]"
                  />
                </div>
              ) : null}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1">
                  <Link2 className="w-3.5 h-3.5 text-[#0057FF]" />
                  <span>لینک گروه پشتیبانی هنرجویان (اختیاری)</span>
                </label>
                <input
                  type="url"
                  dir="ltr"
                  value={config.supportGroupUrl || ''}
                  onChange={(e) =>
                    onChange({ ...config, supportGroupUrl: e.target.value })
                  }
                  placeholder="https://t.me/..."
                  className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-xs font-medium text-[#061138] dark:text-white placeholder:text-[10.5px]"
                />
              </div>
            </div>

            <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
              <span className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 tabular-nums">
                چک‌لیست ابزار و متریال مورد نیاز ({toPersianDigits((config.requiredTools || []).length)})
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={newToolTitle}
                  onChange={(e) => setNewToolTitle(e.target.value)}
                  placeholder="نام ابزار یا متریال..."
                  className="h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-xs font-bold text-[#061138] dark:text-white placeholder:text-[10.5px]"
                />
                <input
                  type="text"
                  value={newToolNote}
                  onChange={(e) => setNewToolNote(e.target.value)}
                  placeholder="برند یا توضیح کوتاه"
                  className="h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-xs font-medium text-[#061138] dark:text-white placeholder:text-[10.5px]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2 items-center">
                <label className="inline-flex items-center gap-2 min-h-[44px] text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newToolMandatory}
                    onChange={(e) => setNewToolMandatory(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-[#0057FF]"
                  />
                  <span>تهیه ابزار الزامی است</span>
                </label>
                <button
                  type="button"
                  onClick={handleAddTool}
                  className="h-11 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
                >
                  + افزودن ابزار
                </button>
              </div>

              {(config.requiredTools || []).length > 0 ? (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(config.requiredTools || []).map((tool) => (
                    <div
                      key={tool.id}
                      className="py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-bold text-[#061138] dark:text-white">
                          {tool.title}
                        </span>
                        {tool.isMandatory ? (
                          <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400 mr-1.5">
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
                        className="w-9 h-9 text-slate-400 hover:text-rose-600 inline-flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>

      {/* تنها دکمه پیش‌نمایش در انتهای مرحله: پیش‌نمایش کامل کلاس هنرجو */}
      {onPreviewStudentView ? (
        <div className="pt-1">
          <button
            type="button"
            data-testid="wizard-full-student-preview-btn"
            onClick={onPreviewStudentView}
            className="w-full h-12 px-4 rounded-2xl border border-[#BFDBFE] dark:border-blue-900 bg-[#F0F7FF] dark:bg-blue-950/35 hover:bg-[#E0ECFF] dark:hover:bg-blue-950/55 text-[#0057FF] dark:text-[#38BDF8] text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
          >
            <Eye className="w-4 h-4 shrink-0" />
            <span>پیش‌نمایش کامل کلاس هنرجو</span>
          </button>
        </div>
      ) : null}

      {/* پنجره اختصاصی افزودن / ویرایش جلسه (تمام‌صفحه در موبایل، پنجره متمرکز در دسکتاپ) */}
      {editor ? (
        <div
          className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-end sm:items-center justify-center"
          role="dialog"
          aria-modal="true"
          data-testid="lesson-editor-modal"
          onClick={closeLessonEditor}
        >
          <div
            className="w-full h-[100dvh] sm:h-auto sm:max-h-[88vh] sm:max-w-xl bg-white dark:bg-slate-900 sm:rounded-3xl sm:border sm:border-slate-200 dark:sm:border-slate-800 flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* سربرگ ثابت */}
            <header className="h-14 px-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-black text-[#061138] dark:text-white truncate">
                  {editor.lessonId ? 'ویرایش جلسه' : 'افزودن جلسه جدید'}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeLessonEditor}
                aria-label="بستن پنجره جلسه"
                className="w-10 h-10 rounded-xl text-slate-500 hover:text-[#061138] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </header>

            {/* بدنه اسکرول‌شونده */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
              {/* بخش ۱: اطلاعات پایه جلسه */}
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-extrabold text-[#061138] dark:text-white">
                    عنوان جلسه
                  </label>
                  <input
                    type="text"
                    value={editor.title}
                    onChange={(e) => {
                      setEditorValidationError(null);
                      setEditor((p) => (p ? { ...p, title: e.target.value } : null));
                    }}
                    data-testid="wizard-lesson-title-input"
                    placeholder="مثلاً زیرسازی پوست عروس"
                    className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 text-sm font-bold text-[#061138] dark:text-white placeholder:text-xs placeholder:font-medium placeholder:text-slate-400 focus:border-[#0057FF] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
                      مدت زمان تقریبی (دقیقه)
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      inputMode="numeric"
                      value={editor.durationMinutes}
                      onChange={(e) =>
                        setEditor((p) =>
                          p
                            ? {
                                ...p,
                                durationMinutes: toEnglishDigitsClient(
                                  e.target.value
                                ).replace(/\D/g, ''),
                              }
                            : null
                        )
                      }
                      placeholder="20"
                      className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-sm font-bold text-[#061138] dark:text-white placeholder:text-xs tabular-nums text-center focus:border-[#0057FF] focus:outline-none"
                    />
                  </div>

                  <label className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 inline-flex items-center gap-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editor.isFreePreview}
                      onChange={(e) =>
                        setEditor((p) =>
                          p ? { ...p, isFreePreview: e.target.checked } : null
                        )
                      }
                      className="w-4 h-4 rounded border-slate-300 text-[#0057FF]"
                    />
                    <span className="truncate">پیش‌نمایش رایگان برای جذب هنرجو</span>
                  </label>
                </div>
              </div>

              {/* خط جداکننده مویی */}
              <div className="border-t border-slate-100 dark:border-slate-800" />

              {/* بخش ۲: محتوای ترکیبی این جلسه */}
              <div className="space-y-3">
                <div className="space-y-0.5">
                  <h3 className="text-xs sm:text-sm font-black text-[#061138] dark:text-white">
                    {isInPerson ? 'موارد تکمیلی این سرفصل (اختیاری)' : 'محتوای این جلسه'}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {isInPerson
                      ? 'برای کلاس حضوری می‌توانید جزوه PDF، تصویر راهنما یا نکات تمرین اضافه کنید.'
                      : 'می‌توانید همزمان ویدیو، جزوه PDF، تصویر راهنما و متن تمرین اضافه کنید.'}
                  </p>
                </div>

                {/* بلوک‌های اضافه‌شده */}
                {editor.attachments.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 px-4 py-4 text-center text-[11.5px] text-slate-500 dark:text-slate-400">
                    هنوز محتوایی اضافه نکرده‌اید؛ از دکمه‌های زیر یک یا چند بخش انتخاب کنید.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {editor.attachments.map((att) => {
                      const errMsg = attachmentErrors[att.id];
                      const isDataUrl = Boolean(att.url?.startsWith('data:'));
                      return (
                        <div
                          key={att.id}
                          data-testid={`lesson-attachment-block-${att.kind}`}
                          className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-2 text-xs font-extrabold text-[#061138] dark:text-white">
                              {att.kind === 'VIDEO' ? (
                                <Video className="w-4 h-4 text-[#0057FF]" />
                              ) : att.kind === 'PDF' ? (
                                <FileText className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                              ) : att.kind === 'IMAGE' ? (
                                <ImageIcon className="w-4 h-4 text-[#059669]" />
                              ) : (
                                <FileText className="w-4 h-4 text-slate-500" />
                              )}
                              <span>{getAttachmentDisplayTitle(att.kind)}</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveAttachment(att.id)}
                              className="w-9 h-9 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 inline-flex items-center justify-center cursor-pointer"
                              title="حذف این بخش"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>

                          {/* عنوان دلخواه اختیاری برای هر بخش (مفید وقتی چند جزوه یا ویدیو هست) */}
                          <input
                            type="text"
                            value={att.title || ''}
                            onChange={(e) =>
                              handleUpdateAttachment(att.id, {
                                title: e.target.value,
                              })
                            }
                            placeholder={
                              att.kind === 'PDF'
                                ? 'عنوان دلخواه جزوه (مثلاً فرمول رنگ)'
                                : att.kind === 'IMAGE'
                                  ? 'عنوان دلخواه تصویر (مثلاً چارت ترکیب)'
                                  : att.kind === 'VIDEO'
                                    ? 'عنوان دلخواه ویدیو (اختیاری)'
                                    : 'عنوان دلخواه یادداشت یا تمرین'
                            }
                            className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-medium text-[#061138] dark:text-white placeholder:text-[10.5px] placeholder:text-slate-400 focus:border-[#0057FF] focus:outline-none"
                          />

                          {/* فیلدهای اختصاصی ویدیو */}
                          {att.kind === 'VIDEO' ? (
                            <div className="space-y-2.5">
                              <div className="grid grid-cols-2 gap-1.5">
                                {VIDEO_PROVIDERS.map((pv) => (
                                  <button
                                    key={pv.id}
                                    type="button"
                                    onClick={() =>
                                      handleUpdateAttachment(att.id, {
                                        provider: pv.id,
                                      })
                                    }
                                    className={`min-h-[40px] px-2 rounded-xl border text-[11px] font-bold truncate cursor-pointer transition-colors ${
                                      (att.provider || 'APARAT') === pv.id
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
                                data-testid="lesson-video-url-input"
                                value={att.url || ''}
                                onChange={(e) => {
                                  const nextUrl = e.target.value;
                                  handleUpdateAttachment(att.id, {
                                    url: nextUrl,
                                    provider: detectVideoProviderFromUrl(
                                      nextUrl,
                                      att.provider || 'APARAT'
                                    ),
                                  });
                                }}
                                placeholder="https://www.aparat.com/v/..."
                                className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-medium text-[#061138] dark:text-white placeholder:text-[10.5px] focus:border-[#0057FF] focus:outline-none"
                              />

                              <button
                                type="button"
                                onClick={() =>
                                  setOpenVideoGuideId((prev) =>
                                    prev === att.id ? null : att.id
                                  )
                                }
                                className="min-h-[36px] inline-flex items-center gap-1.5 text-[11px] font-bold text-[#0057FF] dark:text-[#38BDF8] cursor-pointer"
                              >
                                <HelpCircle className="w-4 h-4" />
                                <span>
                                  {openVideoGuideId === att.id
                                    ? 'بستن راهنمای آپلود ویدیو'
                                    : 'چطور ویدیو بگذارم؟ (راهنمای سریع)'}
                                </span>
                              </button>

                              {openVideoGuideId === att.id ? (
                                <WorkshopVideoUploadAssistant
                                  selectedProvider={att.provider || 'APARAT'}
                                  mediaUrl={att.url || ''}
                                  defaultGuideOpen={true}
                                  onSelectProvider={(pv) =>
                                    handleUpdateAttachment(att.id, {
                                      provider: pv,
                                    })
                                  }
                                />
                              ) : null}
                            </div>
                          ) : null}

                          {/* فیلدهای اختصاصی جزوه PDF و تصویر راهنما */}
                          {att.kind === 'PDF' || att.kind === 'IMAGE' ? (
                            <div className="space-y-2.5">
                              {att.kind === 'IMAGE' && att.url ? (
                                <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                                  <img
                                    src={att.url}
                                    alt={att.title || 'پیش‌نمایش تصویر'}
                                    referrerPolicy="no-referrer"
                                    className="w-full max-h-40 object-contain"
                                  />
                                </div>
                              ) : null}

                              <input
                                type="url"
                                dir="ltr"
                                data-testid={`lesson-${att.kind.toLowerCase()}-url-input`}
                                value={
                                  isDataUrl
                                    ? att.fileName
                                      ? `فایل انتخاب‌شده: ${att.fileName}`
                                      : 'فایل ضمیمه انتخاب شد ✓'
                                    : att.url || ''
                                }
                                readOnly={isDataUrl}
                                onChange={(e) =>
                                  handleUpdateAttachment(att.id, {
                                    url: e.target.value,
                                    fileName: undefined,
                                  })
                                }
                                placeholder={
                                  att.kind === 'PDF'
                                    ? 'لینک مستقیم PDF یا انتخاب فایل از دکمه زیر...'
                                    : 'لینک تصویر یا انتخاب از گالری...'
                                }
                                className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-medium text-[#061138] dark:text-white placeholder:text-[10.5px] focus:border-[#0057FF] focus:outline-none"
                              />

                              <div className="flex items-center gap-2">
                                <label className="flex-1 h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-[#061138] dark:text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap">
                                  <Upload className="w-4 h-4 text-[#0057FF] shrink-0" />
                                  <span className="truncate">
                                    {att.kind === 'PDF'
                                      ? isDataUrl
                                        ? 'تعویض فایل PDF'
                                        : 'انتخاب فایل PDF (تا ۱۰ مگابایت)'
                                      : isDataUrl
                                        ? 'تعویض تصویر'
                                        : 'انتخاب تصویر از دستگاه'}
                                  </span>
                                  <input
                                    type="file"
                                    accept={
                                      att.kind === 'PDF'
                                        ? 'application/pdf'
                                        : 'image/png,image/jpeg,image/webp'
                                    }
                                    className="hidden"
                                    onChange={(e) => {
                                      const file = e.target.files?.[0];
                                      if (file) {
                                        void handleUploadAttachmentFile(
                                          att,
                                          file
                                        );
                                      }
                                      e.currentTarget.value = '';
                                    }}
                                  />
                                </label>
                                {att.url ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleUpdateAttachment(att.id, {
                                        url: '',
                                        fileName: undefined,
                                      })
                                    }
                                    className="h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer whitespace-nowrap"
                                  >
                                    پاک کردن
                                  </button>
                                ) : null}
                              </div>
                            </div>
                          ) : null}

                          {/* فیلد متن و تمرین */}
                          {att.kind === 'NOTE' ? (
                            <textarea
                              rows={4}
                              data-testid="lesson-note-textarea"
                              value={att.noteText || ''}
                              onChange={(e) =>
                                handleUpdateAttachment(att.id, {
                                  noteText: e.target.value,
                                })
                              }
                              placeholder="نکات کلیدی جلسه، مراحل اجرا یا تمرین هنرجو را اینجا بنویسید..."
                              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-xs sm:text-sm leading-6 text-[#061138] dark:text-white placeholder:text-[11px] placeholder:text-slate-400 focus:border-[#0057FF] focus:outline-none resize-none"
                            />
                          ) : null}

                          {errMsg ? (
                            <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">
                              {errMsg}
                            </p>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* دکمه‌های افزودن ترکیبی — در حالت حضوری بدون ویدیو برای سادگی */}
                <div
                  className={`grid gap-2 pt-1 ${
                    isInPerson && !showOptionalVideoInInPerson
                      ? 'grid-cols-3'
                      : 'grid-cols-2'
                  }`}
                >
                  {ATTACHMENT_ACTIONS.filter(
                    (a) =>
                      !isInPerson ||
                      showOptionalVideoInInPerson ||
                      a.kind !== 'VIDEO'
                  ).map(({ kind, label, Icon }) => (
                    <button
                      key={kind}
                      type="button"
                      data-testid={`add-attachment-${kind}-btn`}
                      onClick={() => handleAddAttachmentBlock(kind)}
                      className="h-11 px-2.5 sm:px-3 rounded-xl border border-[#BFDBFE] dark:border-blue-800 bg-[#F0F7FF] dark:bg-blue-950/35 hover:bg-[#E0ECFF] dark:hover:bg-blue-950/60 text-[#0057FF] dark:text-[#38BDF8] text-[11px] sm:text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5 shrink-0" />
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{label}</span>
                    </button>
                  ))}
                </div>
                {isInPerson && !showOptionalVideoInInPerson ? (
                  <button
                    type="button"
                    onClick={() => {
                      setShowOptionalVideoInInPerson(true);
                      handleAddAttachmentBlock('VIDEO');
                    }}
                    className="text-[11px] font-bold text-slate-500 hover:text-[#0057FF] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>+ می‌خواهم یک ویدیوی تکمیلی هم اضافه کنم (اختیاری)</span>
                  </button>
                ) : null}

                {editorValidationError ? (
                  <p className="text-xs font-bold text-rose-600 dark:text-rose-400">
                    {editorValidationError}
                  </p>
                ) : null}

                <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    در بارگذاری ویدیو یا جزوه مشکل دارید؟
                  </span>
                  <a
                    href="tel:09138201042"
                    data-testid="lesson-editor-support-call-link"
                    className="min-h-[36px] inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[#0057FF] dark:text-[#38BDF8] hover:underline whitespace-nowrap tabular-nums"
                  >
                    <PhoneCall className="w-3.5 h-3.5 shrink-0" />
                    <span>تماس با پشتیبانی · ۰۹۱۳۸۲۰۱۰۴۲</span>
                  </a>
                </div>
              </div>
            </div>

            {/* نوار اکشن ثابت پایین در دسترس انگشت شست */}
            <footer className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 grid grid-cols-2 gap-2.5 shrink-0">
              <button
                type="button"
                onClick={closeLessonEditor}
                className="h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap"
              >
                انصراف
              </button>
              <button
                type="button"
                data-testid="wizard-save-lesson-btn"
                onClick={handleSaveLesson}
                className="h-11 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs sm:text-sm font-extrabold cursor-pointer whitespace-nowrap"
              >
                {editor.lessonId ? 'ذخیره تغییرات' : 'ثبت جلسه'}
              </button>
            </footer>
          </div>
        </div>
      ) : null}
    </div>
  );
};
