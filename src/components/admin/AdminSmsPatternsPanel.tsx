import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  Info,
  Lock,
  RotateCcw,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import {
  DEPRECATED_MELIPAYAMAK_PATTERNS,
  OWNER_RESPONSIBILITY_SMS_NOTES,
  SMS_PATTERN_CATEGORY_LABELS,
  SMS_PATTERN_DEFINITIONS,
  SMS_PATTERN_RECIPIENT_LABELS,
  type SmsPatternCategory,
  type SmsPatternDefinition,
  type SmsPatternKey,
  type SmsPatternRuntimeState,
  buildSmsPatternEnvSnippet,
  normalizeSmsBodyId,
  renderSmsPatternPreview,
} from '../../utils/smsPatterns';
import { toPersianDigits } from '../../utils/formatters';
import { Button } from '../ui/Button';
import { FormField } from '../ui/FormField';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';
import { StatusBadge } from '../ui/StatusBadge';

interface AdminSmsPatternsPanelProps {
  patterns: Record<SmsPatternKey, SmsPatternRuntimeState>;
  onChangePatterns: (
    next: Record<SmsPatternKey, SmsPatternRuntimeState>
  ) => void;
  onSavePatterns: (
    next: Record<SmsPatternKey, SmsPatternRuntimeState>
  ) => Promise<void>;
  saving: boolean;
  defaultTestPhone: string;
  apiKeyHint?: string;
  senderHint?: string;
  buildAuthHeaders: (withJson?: boolean) => Record<string, string>;
  showToast: (msg: string) => void;
}

const CATEGORY_TABS: Array<{ id: 'ALL' | SmsPatternCategory; label: string }> = [
  { id: 'ALL', label: 'همه پترن‌ها' },
  { id: 'AUTH', label: 'ورود و امنیت' },
  { id: 'BOOKING', label: 'نوبت‌دهی' },
  { id: 'WORKSHOP', label: 'دوره و ورکشاپ' },
  { id: 'FINANCE', label: 'مالی و اشتراک' },
  { id: 'SYSTEM', label: 'سیستمی و همکاری' },
];

export const AdminSmsPatternsPanel: React.FC<AdminSmsPatternsPanelProps> = ({
  patterns,
  onChangePatterns,
  onSavePatterns,
  saving,
  defaultTestPhone,
  apiKeyHint,
  senderHint,
  buildAuthHeaders,
  showToast,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<
    'ALL' | SmsPatternCategory
  >('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingTextKey, setEditingTextKey] = useState<SmsPatternKey | null>(
    null
  );
  const [dirty, setDirty] = useState(false);

  // مودال تست زنده یک پترن خاص
  const [testingDef, setTestingDef] = useState<SmsPatternDefinition | null>(
    null
  );
  const [testPhone, setTestPhone] = useState(defaultTestPhone);
  const [testArgs, setTestArgs] = useState<string[]>([]);
  const [testingBusy, setTestingBusy] = useState(false);
  const [testOutcome, setTestOutcome] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const stats = useMemo(() => {
    let activeWithId = 0;
    let missingOptional = 0;
    let paused = 0;
    for (const def of SMS_PATTERN_DEFINITIONS) {
      const st = patterns[def.key];
      if (!st?.bodyId) {
        missingOptional += 1;
      } else if (!st.enabled) {
        paused += 1;
      } else {
        activeWithId += 1;
      }
    }
    return { activeWithId, missingOptional, paused };
  }, [patterns]);

  const filteredDefs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SMS_PATTERN_DEFINITIONS.filter((def) => {
      if (categoryFilter !== 'ALL' && def.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      const st = patterns[def.key];
      return (
        def.title.toLowerCase().includes(q) ||
        def.envVar.toLowerCase().includes(q) ||
        def.defaultBodyId.includes(q) ||
        String(st?.bodyId || '').includes(q) ||
        String(st?.text || '').toLowerCase().includes(q)
      );
    });
  }, [categoryFilter, searchQuery, patterns]);

  const envSnippet = useMemo(
    () =>
      buildSmsPatternEnvSnippet({
        apiKey: apiKeyHint,
        sender: senderHint,
        patterns,
      }),
    [apiKeyHint, senderHint, patterns]
  );

  const updateSinglePattern = (
    key: SmsPatternKey,
    patch: Partial<SmsPatternRuntimeState>
  ) => {
    setDirty(true);
    onChangePatterns({
      ...patterns,
      [key]: {
        ...patterns[key],
        ...patch,
      },
    });
  };

  const handleResetDefaults = () => {
    const next = {} as Record<SmsPatternKey, SmsPatternRuntimeState>;
    for (const def of SMS_PATTERN_DEFINITIONS) {
      next[def.key] = {
        bodyId: def.defaultBodyId,
        enabled: true,
        text: def.defaultText,
      };
    }
    setDirty(true);
    onChangePatterns(next);
    showToast('کدها و متن‌های پیش‌فرض ملی‌پیامک بازنشانی شد. برای اعمال ذخیره کنید.');
  };

  const handleSaveClick = async () => {
    await onSavePatterns(patterns);
    setDirty(false);
  };

  const openTestModal = (def: SmsPatternDefinition) => {
    setTestingDef(def);
    setTestPhone(defaultTestPhone || '09138201042');
    setTestArgs([...def.sampleArgs]);
    setTestOutcome(null);
  };

  const handleRunPatternTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testingDef) return;
    setTestOutcome(null);
    const cleanedPhone = testPhone.trim();
    if (!/^09\d{9}$/.test(cleanedPhone)) {
      setTestOutcome({
        ok: false,
        message: 'شماره موبایل را به صورت ۱۱ رقمی صحیح (مثلاً 09138201042) وارد کنید.',
      });
      return;
    }

    const st = patterns[testingDef.key];
    setTestingBusy(true);
    try {
      const res = await fetch('/api/v1/sms-gateway/test-pattern', {
        method: 'POST',
        headers: buildAuthHeaders(true),
        credentials: 'include',
        body: JSON.stringify({
          patternKey: testingDef.key,
          bodyId: normalizeSmsBodyId(st?.bodyId || ''),
          phone: cleanedPhone,
          args: testArgs,
        }),
      });
      const data = await res.json();
      setTestOutcome({
        ok: Boolean(res.ok && data?.ok),
        message:
          data?.message ||
          (res.ok
            ? 'پیامک تست پترن با موفقیت ارسال شد.'
            : 'ارسال تست این پترن با خطا مواجه شد.'),
      });
    } catch {
      setTestOutcome({
        ok: false,
        message: 'خطا در برقراری ارتباط با سرور برای تست پترن.',
      });
    } finally {
      setTestingBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* نوار خلاصه و اقدامات اصلی مدیریت پترن‌ها */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200">
        <div className="space-y-1">
          <h3 className="text-sm sm:text-base font-black text-[#061138]">
            مدیریت کامل پترن‌های خدماتی ملی‌پیامک
          </h3>
          <p className="text-xs text-slate-600 tabular-nums">
            <strong className="text-emerald-700">
              {toPersianDigits(stats.activeWithId)} پترن فعال
            </strong>
            {stats.paused > 0 ? (
              <>
                {' '}
                ·{' '}
                <strong className="text-amber-700">
                  {toPersianDigits(stats.paused)} موقتاً خاموش
                </strong>
              </>
            ) : null}
            {stats.missingOptional > 0 ? (
              <>
                {' '}
                ·{' '}
                <strong className="text-slate-700">
                  {toPersianDigits(stats.missingOptional)} اختیاری بدون کد
                </strong>
              </>
            ) : null}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleResetDefaults}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>بازنشانی پیش‌فرض‌ها</span>
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={saving}
            onClick={handleSaveClick}
          >
            <Check className="w-3.5 h-3.5" />
            <span>
              {saving
                ? 'در حال ذخیره...'
                : dirty
                  ? 'ذخیره تغییرات پترن‌ها *'
                  : 'ذخیره پترن‌ها'}
            </span>
          </Button>
        </div>
      </div>

      {/* یادآوری پترن اضافی قابل حذف */}
      {DEPRECATED_MELIPAYAMAK_PATTERNS.map((dep) => (
        <div
          key={dep.bodyId}
          className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/80 flex items-start gap-2.5 text-xs text-amber-900"
        >
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-extrabold">
              پترن اضافی قابل حذف در پنل ملی‌پیامک:{' '}
              <span dir="ltr" className="font-mono bg-amber-100 px-1.5 py-0.5 rounded">
                {dep.bodyId}
              </span>
            </p>
            <p className="text-amber-800 leading-relaxed">{dep.reason}</p>
            <p className="text-[11px] text-amber-700 flex items-center gap-1">
              <Trash2 className="w-3 h-3 shrink-0" />
              <span>
                نسخه جایگزین فعال در سرور: کد{' '}
                <strong dir="ltr" className="font-mono">
                  {dep.replacedByBodyId}
                </strong>
              </span>
            </p>
          </div>
        </div>
      ))}

      {/* فیلتر دسته و جست‌وجو */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-1 overflow-x-auto">
          {CATEGORY_TABS.map((tab) => {
            const active = categoryFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#061138] text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-[#061138]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="جست‌وجوی نام، کد یا متغیر..."
            className="w-full h-9 pr-9 pl-3 rounded-xl border border-slate-200 bg-white text-xs text-[#061138] focus:outline-none focus:border-[#0057FF]"
          />
        </div>
      </div>

      {/* فهرست کارت‌های مدیریت پترن */}
      <div className="space-y-3">
        {filteredDefs.map((def) => {
          const state = patterns[def.key] || {
            bodyId: def.defaultBodyId,
            enabled: true,
            text: def.defaultText,
          };
          const preview = renderSmsPatternPreview(state.text, def.sampleArgs);
          const isEditingText = editingTextKey === def.key;
          const isOtp = def.key === 'otp';
          const hasId = Boolean(normalizeSmsBodyId(state.bodyId));

          return (
            <div
              key={def.key}
              className={`rounded-2xl border p-4 transition-colors space-y-3 ${
                !hasId
                  ? 'border-dashed border-slate-300 bg-slate-50/40'
                  : state.enabled
                    ? 'border-slate-200 bg-white'
                    : 'border-amber-200 bg-amber-50/20'
              }`}
            >
              {/* سطر سرصفحه کارت */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-sm font-extrabold text-[#061138]">
                      {def.title}
                    </h4>
                    <StatusBadge
                      label={
                        !hasId
                          ? 'اختیاری · بدون کد'
                          : state.enabled
                            ? 'فعال'
                            : 'خاموش'
                      }
                      tone={
                        !hasId
                          ? 'neutral'
                          : state.enabled
                            ? 'success'
                            : 'warning'
                      }
                    />
                    <span className="text-[11px] font-semibold text-slate-500">
                      {SMS_PATTERN_CATEGORY_LABELS[def.category]} · گیرنده:{' '}
                      {SMS_PATTERN_RECIPIENT_LABELS[def.recipient]}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">{def.description}</p>
                </div>

                {/* کنترل روشن/خاموش و دکمه تست */}
                <div className="flex items-center gap-2 shrink-0">
                  {isOtp ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 px-2.5 py-1.5 rounded-lg bg-slate-100">
                      <Lock className="w-3 h-3" />
                      <span>همیشه فعال</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        updateSinglePattern(def.key, {
                          enabled: !state.enabled,
                        })
                      }
                      className={`h-8 px-3 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                        state.enabled
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                          : 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {state.enabled ? 'فعال (خاموش کردن)' : 'خاموش (روشن کردن)'}
                    </button>
                  )}

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!hasId}
                    onClick={() => openTestModal(def)}
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>تست ارسال</span>
                  </Button>
                </div>
              </div>

              {/* ردیف کد bodyId + متغیر محیطی */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                <div className="md:col-span-4">
                  <FormField
                    id={`sms-pat-id-${def.key}`}
                    label="کد پترن در ملی‌پیامک (bodyId)"
                  >
                    <Input
                      id={`sms-pat-id-${def.key}`}
                      dir="ltr"
                      value={state.bodyId}
                      onChange={(e) =>
                        updateSinglePattern(def.key, {
                          bodyId: e.target.value,
                        })
                      }
                      placeholder="مثلاً 626460"
                      className="font-mono tabular-nums"
                    />
                  </FormField>
                </div>

                <div className="md:col-span-5 flex items-center justify-between gap-2 h-10 px-3 rounded-xl bg-slate-50 border border-slate-200">
                  <span
                    dir="ltr"
                    className="text-[11px] font-mono text-slate-600 truncate"
                  >
                    {def.envVar}={state.bodyId || '...'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(
                        `${def.envVar}=${state.bodyId || ''}`
                      );
                      showToast(`متغیر ${def.envVar} کپی شد.`);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0057FF] hover:underline shrink-0 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    <span>کپی</span>
                  </button>
                </div>

                <div className="md:col-span-3 flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      setEditingTextKey(isEditingText ? null : def.key)
                    }
                    className="inline-flex items-center gap-1.5 h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:border-[#0057FF] hover:text-[#0057FF] transition-colors cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{isEditingText ? 'بستن ویرایش متن' : 'ویرایش متن مرجع'}</span>
                  </button>
                </div>
              </div>

              {/* متن مرجع و پیش‌نمایش زنده */}
              {isEditingText ? (
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-600 block">
                    متن مرجع جهت پیش‌نمایش و مستندسازی (با متن تاییدشده ملی‌پیامک یکسان نگه دارید)
                  </label>
                  <textarea
                    rows={2}
                    value={state.text}
                    onChange={(e) =>
                      updateSinglePattern(def.key, { text: e.target.value })
                    }
                    className="w-full p-2.5 rounded-xl border border-slate-300 bg-white text-xs text-[#061138] leading-relaxed focus:outline-none focus:border-[#0057FF]"
                  />
                </div>
              ) : null}

              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-2">
                <p className="text-xs text-[#061138] leading-relaxed font-medium">
                  {state.text}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {def.placeholders.map((label, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 text-[11px] bg-white border border-slate-200 rounded-md px-2 py-0.5 text-slate-700"
                    >
                      <span
                        dir="ltr"
                        className="font-mono font-bold text-[#0057FF]"
                      >{`{${idx}}`}</span>
                      <span>{label}</span>
                    </span>
                  ))}
                </div>
                <p className="text-[11px] text-slate-500 pt-1 border-t border-slate-200/70">
                  <strong className="text-slate-700">پیش‌نمایش ارسالی:</strong>{' '}
                  {preview}
                </p>
              </div>

              {def.note ? (
                <p className="text-[11px] text-slate-500 flex items-start gap-1.5">
                  <Info className="w-3.5 h-3.5 text-[#0057FF] shrink-0 mt-0.5" />
                  <span>{def.note}</span>
                </p>
              ) : null}
            </div>
          );
        })}

        {filteredDefs.length === 0 ? (
          <div className="p-8 rounded-2xl border border-slate-200 bg-slate-50 text-center text-xs text-slate-500">
            هیچ پترنی با این فیلتر یا عبارت جست‌وجو پیدا نشد.
          </div>
        ) : null}
      </div>

      {/* راهنمای پیامک‌هایی که با خود صاحب سالن است */}
      <details className="rounded-xl border border-slate-200 bg-white p-4">
        <summary className="text-xs font-extrabold text-[#061138] cursor-pointer select-none flex items-center justify-between">
          <span>
            مواردی که عمداً پترن ندارند و بر عهده خود صاحب کسب‌وکار هستند
          </span>
          <span className="text-[11px] font-semibold text-slate-500">
            مشاهده
          </span>
        </summary>
        <ul className="mt-3 space-y-1.5 text-xs text-slate-600 list-disc pr-5">
          {OWNER_RESPONSIBILITY_SMS_NOTES.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </details>

      {/* متغیرهای محیطی کامل آماده استقرار در لیارا */}
      <details className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <summary className="text-xs font-extrabold text-[#061138] cursor-pointer select-none flex items-center justify-between">
          <span>
            کپی کامل متغیرهای محیطی تمام پترن‌ها برای سرور (Liara)
          </span>
          <span className="text-[11px] font-semibold text-slate-500">
            مشاهده / کپی
          </span>
        </summary>
        <div className="mt-3 space-y-2">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(envSnippet);
                showToast('تمام متغیرهای محیطی پترن‌ها کپی شد.');
              }}
              className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-[#061138] hover:border-[#0057FF] cursor-pointer"
            >
              <Copy className="w-3 h-3" />
              <span>کپی همه متغیرها</span>
            </button>
          </div>
          <pre
            dir="ltr"
            className="p-3 rounded-xl bg-[#061138] text-emerald-300 text-[11px] font-mono overflow-x-auto leading-relaxed"
          >
            {envSnippet}
          </pre>
        </div>
      </details>

      {/* مودال تست زنده تکی پترن */}
      <Modal
        isOpen={Boolean(testingDef)}
        onClose={() => setTestingDef(null)}
        title={
          testingDef ? `تست ارسال پترن: ${testingDef.title}` : 'تست ارسال پترن'
        }
        description={
          testingDef
            ? `ارسال آزمایشی با کد ${patterns[testingDef.key]?.bodyId || testingDef.defaultBodyId}`
            : ''
        }
        size="md"
      >
        {testingDef ? (
          <form onSubmit={handleRunPatternTest} className="space-y-4">
            <FormField
              id="test-pattern-phone"
              label="شماره موبایل گیرنده تست"
              required
            >
              <Input
                id="test-pattern-phone"
                dir="ltr"
                value={testPhone}
                onChange={(e) => setTestPhone(e.target.value)}
                placeholder="09138201042"
              />
            </FormField>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {testingDef.placeholders.map((label, idx) => (
                <FormField
                  key={idx}
                  id={`test-pattern-arg-${idx}`}
                  label={`{${idx}} ${label}`}
                >
                  <Input
                    id={`test-pattern-arg-${idx}`}
                    value={testArgs[idx] ?? ''}
                    onChange={(e) => {
                      const next = [...testArgs];
                      next[idx] = e.target.value;
                      setTestArgs(next);
                    }}
                    placeholder={testingDef.sampleArgs[idx] || ''}
                  />
                </FormField>
              ))}
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1">
              <p className="text-[11px] font-bold text-slate-500">
                پیش‌نمایش دقیق پیامک ارسالی:
              </p>
              <p className="text-xs font-semibold text-[#061138] leading-relaxed">
                {renderSmsPatternPreview(
                  patterns[testingDef.key]?.text || testingDef.defaultText,
                  testingDef.placeholders.map(
                    (_, i) => testArgs[i]?.trim() || testingDef.sampleArgs[i] || ''
                  )
                )}
              </p>
            </div>

            {testOutcome ? (
              <div
                className={`p-3 rounded-xl border flex items-start gap-2 text-xs font-bold ${
                  testOutcome.ok
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}
              >
                {testOutcome.ok ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                )}
                <span>{testOutcome.message}</span>
              </div>
            ) : null}

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setTestingDef(null)}
              >
                بستن
              </Button>
              <Button type="submit" variant="primary" disabled={testingBusy}>
                <Send className="w-4 h-4" />
                <span>{testingBusy ? 'در حال ارسال...' : 'ارسال پیامک تست'}</span>
              </Button>
            </div>
          </form>
        ) : null}
      </Modal>
    </div>
  );
};
