import React, { useMemo, useState } from 'react';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  getJalaliMonthCalendarGrid,
  normalizeJalaliDateKey,
} from '../../utils/formatters';

export interface JalaliCalendarShortcut {
  label: string;
  dateJalali: string;
}

interface JalaliDateCalendarPickerProps {
  value: string;
  onChange: (dateJalali: string) => void;
  placeholder?: string;
  shortcuts?: JalaliCalendarShortcut[];
  minDateJalali?: string;
  dataTestId?: string;
  compact?: boolean;
}

const WEEKDAY_HEADERS = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];

export const JalaliDateCalendarPicker: React.FC<
  JalaliDateCalendarPickerProps
> = ({
  value,
  onChange,
  placeholder = 'انتخاب تاریخ از تقویم',
  shortcuts = [],
  minDateJalali,
  dataTestId,
  compact = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [monthOffset, setMonthOffset] = useState(0);

  const monthGrid = useMemo(
    () => getJalaliMonthCalendarGrid(monthOffset),
    [monthOffset]
  );

  const selectedKey = normalizeJalaliDateKey(value);
  const minKey = minDateJalali ? normalizeJalaliDateKey(minDateJalali) : '';

  const matchedDay = useMemo(
    () => monthGrid.days.find((d) => d.englishDateKey === selectedKey),
    [monthGrid.days, selectedKey]
  );

  const displayLabel = value.trim()
    ? matchedDay
      ? `${matchedDay.dayName} ${matchedDay.fullDatePersian}`
      : value
    : placeholder;

  return (
    <div className="space-y-2">
      {shortcuts.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
          {shortcuts.map((sc) => {
            const isPicked =
              selectedKey &&
              selectedKey === normalizeJalaliDateKey(sc.dateJalali);
            return (
              <button
                key={`${sc.label}-${sc.dateJalali}`}
                type="button"
                onClick={() => {
                  onChange(sc.dateJalali);
                  setIsOpen(false);
                }}
                className={`h-8 px-2.5 rounded-xl text-[11px] font-bold whitespace-nowrap cursor-pointer border transition-colors text-center truncate ${
                  isPicked
                    ? 'bg-[#061138] dark:bg-[#0057FF] text-white border-[#061138] dark:border-[#0057FF]'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#0057FF]'
                }`}
              >
                {sc.label}
              </button>
            );
          })}
        </div>
      ) : null}

      <button
        type="button"
        data-testid={dataTestId}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-full ${
          compact ? 'h-10 px-3' : 'h-11 px-3.5'
        } rounded-xl border flex items-center justify-between gap-2 text-right cursor-pointer transition-colors ${
          isOpen
            ? 'border-[#0057FF] bg-[#EFF6FF]/60 dark:bg-blue-950/40'
            : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-[#0057FF]'
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <Calendar className="w-4 h-4 text-[#0057FF] shrink-0" />
          <span
            className={`text-xs sm:text-sm font-bold truncate tabular-nums ${
              value.trim()
                ? 'text-[#061138] dark:text-white'
                : 'text-slate-400 dark:text-slate-500 font-medium'
            }`}
          >
            {displayLabel}
          </span>
        </span>
        <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold text-[#0057FF] dark:text-[#38BDF8] shrink-0">
          <span>{isOpen ? 'بستن تقویم' : 'تقویم'}</span>
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform ${
              isOpen ? 'rotate-180' : ''
            }`}
          />
        </span>
      </button>

      {isOpen ? (
        <div
          data-testid={
            dataTestId ? `${dataTestId}-calendar-panel` : 'jalali-calendar-panel'
          }
          className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 space-y-2.5 shadow-sm"
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setMonthOffset((m) => Math.max(0, m - 1))}
              disabled={monthOffset === 0}
              aria-label="ماه قبل"
              className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed text-[#061138] dark:text-white"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <span className="text-xs sm:text-sm font-black text-[#061138] dark:text-white">
              {monthGrid.monthNamePersian} {monthGrid.yearPersian}
            </span>

            <button
              type="button"
              onClick={() => setMonthOffset((m) => Math.min(12, m + 1))}
              disabled={monthOffset >= 12}
              aria-label="ماه بعد"
              className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed text-[#061138] dark:text-white"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-400">
            {WEEKDAY_HEADERS.map((wd) => (
              <span key={wd} className="py-0.5">
                {wd}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {Array.from({ length: monthGrid.firstDayWeekdayOffset }).map(
              (_, idx) => (
                <span key={`empty-${idx}`} />
              )
            )}
            {monthGrid.days.map((day) => {
              const isSelected =
                Boolean(selectedKey) && day.englishDateKey === selectedKey;
              const isBeforeMin =
                Boolean(minKey) && day.englishDateKey < minKey;
              const isDisabled = day.isPast || isBeforeMin;
              return (
                <button
                  key={day.englishDateKey}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => {
                    onChange(day.dateJalali);
                    setIsOpen(false);
                  }}
                  className={`h-8 sm:h-9 rounded-lg text-xs font-bold tabular-nums transition-colors ${
                    isDisabled
                      ? 'text-slate-300 dark:text-slate-700 cursor-not-allowed'
                      : isSelected
                        ? 'bg-[#0057FF] text-white font-black cursor-pointer'
                        : day.isToday
                          ? 'bg-[#EFF6FF] dark:bg-blue-950/60 text-[#0057FF] dark:text-[#38BDF8] border border-[#BFDBFE] dark:border-blue-800 cursor-pointer'
                          : 'text-[#061138] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer'
                  }`}
                >
                  {day.dayNumberPersian}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
};
