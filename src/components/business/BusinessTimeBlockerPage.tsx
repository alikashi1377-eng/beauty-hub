import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Ban,
  Calendar,
  CalendarClock,
  Check,
  Clock,
  Plus,
  Repeat,
  Scissors,
  Sparkles,
  Sun,
  Moon,
  Trash2,
} from 'lucide-react';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import { BlockedTimeMode, BlockedTimeSlotItem } from '../../types';
import {
  formatMinutesToPersianTime,
  getUpcomingJalaliDays,
  parseTimeToMinutes,
  toPersianDigits,
} from '../../utils/formatters';
import {
  PERSIAN_WEEKDAYS_ORDERED,
  TIME_BLOCKER_PRESETS,
  validateBlockedTimeSlotInput,
} from '../../utils/timeBlockerLogic';
import { PageHeader } from '../ui/PageHeader';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';

const HALF_HOUR_OPTIONS: string[] = (() => {
  const list: string[] = [];
  for (let m = 7 * 60; m <= 23 * 60 + 30; m += 30) {
    list.push(formatMinutesToPersianTime(m));
  }
  return list;
})();

const TIMELINE_START_MIN = 7 * 60;
const TIMELINE_END_MIN = 23 * 60 + 30;
const TIMELINE_SPAN = TIMELINE_END_MIN - TIMELINE_START_MIN;

export const BusinessTimeBlockerPage: React.FC = () => {
  const {
    currentBusiness,
    services,
    updateBusinessProfile,
    showToast,
  } = usePrototypeData();

  const upcomingDays = useMemo(() => getUpcomingJalaliDays(14), []);
  const bizServices = useMemo(
    () =>
      currentBusiness
        ? services.filter(
            (s) =>
              (s.businessId === currentBusiness.id ||
                s.businessId === currentBusiness.slug) &&
              s.isActive !== false
          )
        : [],
    [currentBusiness, services]
  );

  const [mode, setMode] = useState<BlockedTimeMode>('SINGLE_DAY');
  const [selectedDateJalali, setSelectedDateJalali] = useState<string>(
    () => upcomingDays[0]?.dateJalali || '۱۴۰۵/۰۹/۱۶'
  );
  const [selectedWeekdays, setSelectedWeekdays] = useState<string[]>(['شنبه']);
  const [startTime, setStartTime] = useState<string>('۱۴:۰۰');
  const [endTime, setEndTime] = useState<string>('۱۶:۰۰');
  const [title, setTitle] = useState<string>('');
  const [scope, setScope] = useState<'ALL' | 'SPECIFIC_SERVICES'>('ALL');
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  const savedBlocks = useMemo<BlockedTimeSlotItem[]>(
    () =>
      Array.isArray(currentBusiness?.blockedTimeSlots)
        ? [...currentBusiness.blockedTimeSlots].sort(
            (a, b) => b.createdAtMs - a.createdAtMs
          )
        : [],
    [currentBusiness?.blockedTimeSlots]
  );

  const activeBlocksCount = useMemo(
    () => savedBlocks.filter((b) => b.isActive).length,
    [savedBlocks]
  );

  const startMins = parseTimeToMinutes(startTime);
  const endMins = parseTimeToMinutes(endTime);
  const durationMinutes = endMins > startMins ? endMins - startMins : 0;
  const barLeftPercent = Math.max(
    0,
    Math.min(100, ((startMins - TIMELINE_START_MIN) / TIMELINE_SPAN) * 100)
  );
  const barWidthPercent = Math.max(
    2,
    Math.min(100 - barLeftPercent, (durationMinutes / TIMELINE_SPAN) * 100)
  );

  const toggleWeekday = (dayName: string) => {
    setSelectedWeekdays((prev) =>
      prev.includes(dayName)
        ? prev.filter((d) => d !== dayName)
        : [...prev, dayName]
    );
  };

  const toggleServiceId = (serviceId: string) => {
    setSelectedServiceIds((prev) =>
      prev.includes(serviceId)
        ? prev.filter((id) => id !== serviceId)
        : [...prev, serviceId]
    );
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = TIME_BLOCKER_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setStartTime(preset.startTime);
    setEndTime(preset.endTime);
    setTitle(preset.title);
    setFormError(null);
  };

  const handleCreateBlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentBusiness) return;

    const validation = validateBlockedTimeSlotInput({
      title: title.trim() || 'ساعت بسته‌شده',
      mode,
      dateJalali: selectedDateJalali,
      weekdays: selectedWeekdays,
      startTime,
      endTime,
      scope,
      serviceIds: selectedServiceIds,
    });

    if (!validation.valid) {
      setFormError(validation.error);
      return;
    }

    setFormError(null);
    const newBlock: BlockedTimeSlotItem = {
      id: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: title.trim() || 'استراحت / کار شخصی',
      mode,
      dateJalali: mode === 'SINGLE_DAY' ? selectedDateJalali : undefined,
      weekdays: mode === 'WEEKLY' ? [...selectedWeekdays] : undefined,
      startTime: validation.normalizedStart,
      endTime: validation.normalizedEnd,
      scope,
      serviceIds: scope === 'SPECIFIC_SERVICES' ? [...selectedServiceIds] : undefined,
      isActive: true,
      createdAtMs: Date.now(),
    };

    const nextBlocks = [newBlock, ...savedBlocks];
    updateBusinessProfile(currentBusiness.id, {
      blockedTimeSlots: nextBlocks,
    });
    setTitle('');
    showToast(
      `ساعت ${validation.normalizedStart} تا ${validation.normalizedEnd} با موفقیت بسته شد ✓`
    );
  };

  const handleToggleBlockActive = (blockId: string) => {
    if (!currentBusiness) return;
    const nextBlocks = savedBlocks.map((b) =>
      b.id === blockId ? { ...b, isActive: !b.isActive } : b
    );
    updateBusinessProfile(currentBusiness.id, {
      blockedTimeSlots: nextBlocks,
    });
  };

  const handleDeleteBlock = (blockId: string) => {
    if (!currentBusiness) return;
    const nextBlocks = savedBlocks.filter((b) => b.id !== blockId);
    updateBusinessProfile(currentBusiness.id, {
      blockedTimeSlots: nextBlocks,
    });
    showToast('بازه ساعت بسته‌شده حذف شد.');
  };

  return (
    <div data-testid="business-time-blocker-page" className="space-y-5">
      <PageHeader
        kicker="تقویم و پذیرش · کنترل لحظه‌ای ظرفیت"
        title="بستن ساعت و مرخصی سریع"
        subtitle="بدون تغییر دادن ساعات کاری اصلی هفته، هر بازه ساعتی (ناهار، جلسه یا کار شخصی) را برای یک روز خاص یا هر هفته ببندید تا مشتری نتواند رزرو کند."
        routePattern="/app/time-blocker"
        breadcrumbs={[
          { label: 'پنل کسب‌وکار', href: '/app' },
          { label: 'ساعات کاری', href: '/app/working-hours' },
          { label: 'بستن ساعت' },
        ]}
        actions={
          <Link
            to="/app/working-hours"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#CBD5E1] hover:border-[#0057FF] text-xs font-extrabold text-[#061138] transition-colors"
          >
            <CalendarClock className="w-4 h-4 text-[#0057FF]" />
            <span>ساعات کاری هفته</span>
          </Link>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* ستون فرم ثبت ساعت بسته جدید */}
        <Card padding="lg" className="lg:col-span-7 space-y-5">
          <form onSubmit={handleCreateBlock} className="space-y-5">
            {/* ۱. انتخاب سریع (پریست‌های آماده ۱-کلیکه) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[#061138] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#0057FF]" />
                  <span>انتخاب سریع (۱ کلیک)</span>
                </span>
                <span className="text-[11px] font-semibold text-[#64748B]">
                  قابل ویرایش پس از انتخاب
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {TIME_BLOCKER_PRESETS.map((preset) => {
                  const isSelected =
                    startTime === preset.startTime &&
                    endTime === preset.endTime;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      data-testid={`time-blocker-preset-${preset.id}`}
                      onClick={() => handleApplyPreset(preset.id)}
                      className={`text-right p-2.5 rounded-xl border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#EFF6FF] border-[#0057FF] text-[#0057FF]'
                          : 'bg-[#F8FAFC] border-[#E2E8F0] hover:border-[#94A3B8] text-[#061138]'
                      }`}
                    >
                      <p className="text-xs font-extrabold tabular-nums">
                        {preset.label}
                      </p>
                      <p className="text-[10px] text-[#64748B] mt-0.5 truncate">
                        {preset.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ۲. انتخاب بازه ساعتی + نوار بصری ۲۴ ساعته */}
            <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[#061138] flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-[#0057FF]" />
                  <span>بازه ساعتی بسته</span>
                </span>
                {durationMinutes > 0 ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-[#061138] text-[#00E5FF] text-[11px] font-extrabold tabular-nums">
                    مدت انسداد:{' '}
                    {durationMinutes >= 60
                      ? `${toPersianDigits(Math.floor(durationMinutes / 60))} ساعت${
                          durationMinutes % 60 > 0
                            ? ` و ${toPersianDigits(durationMinutes % 60)} دقیقه`
                            : ''
                        }`
                      : `${toPersianDigits(durationMinutes)} دقیقه`}
                  </span>
                ) : null}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="time-blocker-start"
                    className="block text-[11px] font-bold text-[#475569]"
                  >
                    از ساعت
                  </label>
                  <select
                    id="time-blocker-start"
                    value={startTime}
                    onChange={(e) => {
                      setStartTime(e.target.value);
                      setFormError(null);
                    }}
                    className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2.5 text-xs font-extrabold text-[#061138] tabular-nums focus:border-[#0057FF] focus:outline-none cursor-pointer"
                  >
                    {HALF_HOUR_OPTIONS.map((t) => (
                      <option key={`start-${t}`} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="time-blocker-end"
                    className="block text-[11px] font-bold text-[#475569]"
                  >
                    تا ساعت
                  </label>
                  <select
                    id="time-blocker-end"
                    value={endTime}
                    onChange={(e) => {
                      setEndTime(e.target.value);
                      setFormError(null);
                    }}
                    className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2.5 text-xs font-extrabold text-[#061138] tabular-nums focus:border-[#0057FF] focus:outline-none cursor-pointer"
                  >
                    {HALF_HOUR_OPTIONS.map((t) => (
                      <option key={`end-${t}`} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* نوار بصری ساعت روز (۰۷:۰۰ تا ۲۳:۳۰) */}
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-[10px] font-bold text-[#64748B] tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Sun className="w-3 h-3 text-[#F59E0B]" />
                    ۰۷:۰۰ صبح
                  </span>
                  <span>۱۵:۰۰ ظهر</span>
                  <span className="inline-flex items-center gap-1">
                    ۲۳:۳۰ شب
                    <Moon className="w-3 h-3 text-[#061138]" />
                  </span>
                </div>
                <div
                  dir="ltr"
                  className="relative h-4 rounded-full bg-[#E2E8F0] overflow-hidden"
                >
                  {durationMinutes > 0 ? (
                    <div
                      className="absolute top-0 bottom-0 rounded-full bg-gradient-to-r from-[#0057FF] to-[#00C6FF] transition-all duration-200"
                      style={{
                        left: `${barLeftPercent}%`,
                        width: `${barWidthPercent}%`,
                      }}
                    />
                  ) : null}
                </div>
              </div>
            </div>

            {/* ۳. حالت تکرار: فقط یک روز یا هر هفته */}
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#F1F5F9]">
                <button
                  type="button"
                  onClick={() => setMode('SINGLE_DAY')}
                  className={`py-2 px-3 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    mode === 'SINGLE_DAY'
                      ? 'bg-[#061138] text-white shadow-xs'
                      : 'text-[#475569] hover:text-[#061138]'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>فقط یک روز</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('WEEKLY')}
                  className={`py-2 px-3 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    mode === 'WEEKLY'
                      ? 'bg-[#061138] text-white shadow-xs'
                      : 'text-[#475569] hover:text-[#061138]'
                  }`}
                >
                  <Repeat className="w-3.5 h-3.5" />
                  <span>تکرار هر هفته</span>
                </button>
              </div>

              {mode === 'SINGLE_DAY' ? (
                <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                  {upcomingDays.slice(0, 10).map((day, idx) => {
                    const active = selectedDateJalali === day.dateJalali;
                    return (
                      <button
                        key={day.dateJalali}
                        type="button"
                        onClick={() => setSelectedDateJalali(day.dateJalali)}
                        className={`shrink-0 min-w-[78px] px-3 py-2 rounded-xl border text-center transition-all cursor-pointer ${
                          active
                            ? 'bg-[#0057FF] border-[#0057FF] text-white shadow-xs'
                            : 'bg-white border-[#E2E8F0] text-[#061138] hover:border-[#0057FF]'
                        }`}
                      >
                        <p
                          className={`text-[10px] font-bold ${
                            active ? 'text-[#E0ECFF]' : 'text-[#64748B]'
                          }`}
                        >
                          {idx === 0 ? 'امروز' : idx === 1 ? 'فردا' : day.dayName}
                        </p>
                        <p className="text-xs font-black tabular-nums mt-0.5">
                          {day.dateJalali.split('/').slice(1).join('/')}
                        </p>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {PERSIAN_WEEKDAYS_ORDERED.map((wd) => {
                    const active = selectedWeekdays.includes(wd);
                    return (
                      <button
                        key={wd}
                        type="button"
                        onClick={() => toggleWeekday(wd)}
                        className={`px-3 py-2 rounded-xl border text-xs font-extrabold transition-all cursor-pointer ${
                          active
                            ? 'bg-[#0057FF] border-[#0057FF] text-white'
                            : 'bg-white border-[#E2E8F0] text-[#334155] hover:border-[#0057FF]'
                        }`}
                      >
                        {wd}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* ۴. عنوان و دامنه خدمات */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label
                  htmlFor="time-blocker-title"
                  className="block text-xs font-bold text-[#334155]"
                >
                  عنوان / دلیل (اختیاری)
                </label>
                <input
                  id="time-blocker-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثلاً ناهار، جلسه یا کار شخصی"
                  className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2.5 text-xs font-bold text-[#061138] focus:border-[#0057FF] focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <span className="block text-xs font-bold text-[#334155]">
                  روی کدام خدمات اعمال شود؟
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setScope('ALL')}
                    className={`py-2.5 px-2.5 rounded-xl border text-xs font-extrabold cursor-pointer transition-colors ${
                      scope === 'ALL'
                        ? 'bg-[#EFF6FF] border-[#0057FF] text-[#0057FF]'
                        : 'bg-white border-[#CBD5E1] text-[#475569]'
                    }`}
                  >
                    همه خدمات
                  </button>
                  <button
                    type="button"
                    onClick={() => setScope('SPECIFIC_SERVICES')}
                    className={`py-2.5 px-2.5 rounded-xl border text-xs font-extrabold cursor-pointer transition-colors ${
                      scope === 'SPECIFIC_SERVICES'
                        ? 'bg-[#EFF6FF] border-[#0057FF] text-[#0057FF]'
                        : 'bg-white border-[#CBD5E1] text-[#475569]'
                    }`}
                  >
                    خدمات انتخابی
                  </button>
                </div>
              </div>
            </div>

            {scope === 'SPECIFIC_SERVICES' ? (
              <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 space-y-2">
                <p className="text-[11px] font-bold text-[#475569] flex items-center gap-1.5">
                  <Scissors className="w-3.5 h-3.5 text-[#0057FF]" />
                  <span>خدماتی که در این بازه بسته شوند را انتخاب کنید:</span>
                </p>
                {bizServices.length === 0 ? (
                  <p className="text-[11px] text-[#64748B]">
                    هنوز خدمتی ثبت نکرده‌اید؛ حالت «همه خدمات» را انتخاب کنید.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {bizServices.map((srv) => {
                      const picked = selectedServiceIds.includes(srv.id);
                      return (
                        <button
                          key={srv.id}
                          type="button"
                          onClick={() => toggleServiceId(srv.id)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors ${
                            picked
                              ? 'bg-[#0057FF] border-[#0057FF] text-white'
                              : 'bg-white border-[#CBD5E1] text-[#334155] hover:border-[#0057FF]'
                          }`}
                        >
                          {picked ? <Check className="w-3 h-3" /> : null}
                          <span>{srv.title}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : null}

            {formError ? (
              <div
                role="alert"
                className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FCA5A5] text-xs font-bold text-[#B91C1C]"
              >
                {formError}
              </div>
            ) : null}

            <Button
              type="submit"
              variant="primary"
              size="md"
              data-testid="submit-time-block-btn"
              className="w-full justify-center"
            >
              <Plus className="w-4 h-4" />
              <span>
                ثبت بستن ساعت ({startTime} تا {endTime})
              </span>
            </Button>
          </form>
        </Card>

        {/* ستون لیست ساعات بسته‌شده فعال */}
        <Card padding="lg" className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0]">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-[#FEF2F2] text-[#DC2626] inline-flex items-center justify-center">
                <Ban className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-sm font-black text-[#061138]">
                  ساعات بسته‌شده شما
                </h2>
                <p className="text-[11px] font-semibold text-[#64748B] tabular-nums">
                  {toPersianDigits(activeBlocksCount)} بازه فعال از{' '}
                  {toPersianDigits(savedBlocks.length)} مورد
                </p>
              </div>
            </div>
          </div>

          {savedBlocks.length === 0 ? (
            <div
              data-testid="time-blocker-empty-state"
              className="rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-7 text-center space-y-2"
            >
              <Clock className="w-7 h-7 text-[#94A3B8] mx-auto" />
              <p className="text-xs font-extrabold text-[#061138]">
                هنوز ساعتی را نبسته‌اید
              </p>
              <p className="text-[11px] text-[#64748B] leading-relaxed">
                هر زمان وسط روز کار شخصی یا تایم ناهار داشتید، از پنل روبه‌رو با یک کلیک آن بازه را ببندید.
              </p>
            </div>
          ) : (
            <div
              data-testid="time-blocker-list"
              className="space-y-2.5 max-h-[540px] overflow-y-auto pl-0.5"
            >
              {savedBlocks.map((block) => (
                <div
                  key={block.id}
                  data-testid={`blocked-slot-card-${block.id}`}
                  className={`rounded-2xl border p-3.5 transition-all space-y-2 ${
                    block.isActive
                      ? 'bg-white border-[#CBD5E1]'
                      : 'bg-[#F8FAFC] border-[#E2E8F0] opacity-70'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-black text-[#061138] truncate">
                          {block.title}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                            block.mode === 'WEEKLY'
                              ? 'bg-[#EFF6FF] text-[#0057FF]'
                              : 'bg-[#FEF3C7] text-[#B45309]'
                          }`}
                        >
                          {block.mode === 'WEEKLY' ? 'هر هفته' : 'یک روز'}
                        </span>
                      </div>
                      <p className="text-xs font-extrabold text-[#0057FF] tabular-nums">
                        ساعت {block.startTime} تا {block.endTime}
                      </p>
                      <p className="text-[11px] font-semibold text-[#64748B] tabular-nums">
                        {block.mode === 'WEEKLY'
                          ? (block.weekdays || []).join('، ')
                          : `تاریخ: ${toPersianDigits(block.dateJalali || '')}`}
                        {' · '}
                        {block.scope === 'ALL'
                          ? 'همه خدمات'
                          : `${toPersianDigits((block.serviceIds || []).length)} خدمت خاص`}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={block.isActive}
                        aria-label={`تغییر وضعیت ${block.title}`}
                        onClick={() => handleToggleBlockActive(block.id)}
                        className={`relative w-10 h-6 rounded-full transition-colors cursor-pointer ${
                          block.isActive ? 'bg-[#0057FF]' : 'bg-[#CBD5E1]'
                        }`}
                      >
                        <span
                          className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow-xs transition-all ${
                            block.isActive ? 'right-1' : 'right-5'
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        aria-label={`حذف ${block.title}`}
                        onClick={() => handleDeleteBlock(block.id)}
                        className="p-1.5 rounded-lg border border-[#FECACA] text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};

export default BusinessTimeBlockerPage;
